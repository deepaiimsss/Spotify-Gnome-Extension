import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import {SpotifyLyricsProvider} from './spotify-provider.js';

import {
    cleanTitle,
    parseLrc,
    parseLrcOffset,
    titleVariants,
} from './lyrics-parser.js';

const MAX_DURATION_DIFF = 6;

export const LyricsManager = {

    _onTrackChanged() {
        const meta = this._lyricsMeta;
        const key = `${this._trackUrl}|${meta?.title}|${meta?.artist}|${Math.round(this._length / 1000000)}`;

        if (key === this._lyricsKey)
            return;

        this._lyricsKey = key;
        this._seekGeneration = (this._seekGeneration ?? 0) + 1;
        this._seekPendingAt = 0;
        this._progressDragging = false;
        this._lyrics = null;
        this._lyricsState = 'idle';
        this._lyricsCancel?.cancel();
        this._lyricIdx = null;
        this._posUs = 0;
        this._posAt = GLib.get_monotonic_time();

        if (this._lyricsOn)
            this._fetchLyrics();
    },

    _cleanTitle(title) {
        return cleanTitle(title);
    },

    _parseLrc(text) {
        return parseLrc(text);
    },

    _lyricsFromEntry(entry, duration) {
        if (!entry || entry.instrumental)
            return null;

        if (entry.syncedLyrics) {
            const lines = this._parseLrc(entry.syncedLyrics);

            if (lines.length) {
                return {
                    approx: false,
                    source: 'lrclib',
                    lines,
                    offset: this._parseLrcOffset(entry.syncedLyrics),
                    diff: Math.abs(
                        (entry.duration ?? duration) - duration
                    ),
                };
            }
        }

        if (entry.plainLyrics) {
            const rows = entry.plainLyrics
                .split('\n')
                .map(line => line.trim())
                .filter(Boolean);

            if (!rows.length)
                return null;

            const total = duration > 0 ? duration : 200;

            const lines = rows.map((text, i) => ({
                t: rows.length === 1 ? 0 : i * total / rows.length,
                text,
            }));

            return {
                approx: true,
                source: 'lrclib',
                lines,
                offset: 0,
                diff: Math.abs(
                    (entry.duration ?? duration) - duration
                ),
            };
        }

        return null;
    },

    _lyricsCacheFile(key) {
        const dir = GLib.build_filenamev([
            GLib.get_user_cache_dir(),
            'spotify-demo-lyrics',
        ]);

        GLib.mkdir_with_parents(dir, 0o755);

        const name = GLib.compute_checksum_for_string(
            GLib.ChecksumType.MD5,
            key,
            -1
        );

        return Gio.File.new_for_path(
            GLib.build_filenamev([dir, `${name}.json`])
        );
    },

    _readLyricsCache(key) {
        try {
            const file = this._lyricsCacheFile(key);

            if (!file.query_exists(null))
                return null;

            const [, contents] = file.load_contents(null);

            const data = JSON.parse(
                new TextDecoder().decode(contents)
            );

            if (
                !data ||
                !Array.isArray(data.lines) ||
                !data.lines.every(line =>
                    Number.isFinite(line.t) &&
                    typeof line.text === 'string'
                )
            ) {
                return null;
            }

            return data;
        } catch (e) {
            return null;
        }
    },

    _writeLyricsCache(key, data) {
        try {
            this._lyricsCacheFile(key).replace_contents(
                new TextEncoder().encode(JSON.stringify(data)),
                null,
                false,
                Gio.FileCreateFlags.NONE,
                null
            );
        } catch (e) {
            console.error(
                `spotify-demo: lyrics cache failed: ${e.message}`
            );
        }
    },

    _lrcRequest(url, cancel, callback) {
        if (!this._session)
            this._session = new Soup.Session();

        const message = Soup.Message.new('GET', url);

        if (!message) {
            callback(new Error('bad url'));
            return;
        }

        message.get_request_headers().append(
            'User-Agent',
            'Spotify-GNOME-Extension/1.0 (+https://github.com/deepaiimsss/Spotify-Gnome-Extension)'
        );

        this._session.send_and_read_async(
            message,
            GLib.PRIORITY_DEFAULT,
            cancel,
            (session, res) => {
                try {
                    const bytes = session.send_and_read_finish(res);
                    const status = message.get_status();

                    if (status === 404) {
                        callback(null, null);
                        return;
                    }

                    if (status !== Soup.Status.OK)
                        throw new Error(`HTTP ${status}`);

                    const text = new TextDecoder().decode(
                        bytes.get_data()
                    );

                    callback(null, JSON.parse(text));
                } catch (e) {
                    callback(e);
                }
            }
        );
    },

    _titleVariants(title) {
        return titleVariants(title);
    },

    _rankCandidates(list, duration, album) {
        const seen = new Set();
        const usable = [];

        for (const r of list) {
            if (!r || r.instrumental ||
                !(r.syncedLyrics || r.plainLyrics))
                continue;

            if (r.id !== undefined) {
                if (seen.has(r.id))
                    continue;

                seen.add(r.id);
            }

            if (typeof r.duration !== 'number' || !(duration > 0)) {
                usable.push({r, score: 50});
                continue;
            }

            const diff = Math.abs(r.duration - duration);

            if (diff > MAX_DURATION_DIFF)
                continue;

            let score = diff;

            if (!r.syncedLyrics)
                score += 6;

            if (album && r.albumName &&
                r.albumName.toLowerCase() === album.toLowerCase())
                score -= 1;

            usable.push({r, score});
        }

        usable.sort((a, b) => a.score - b.score);

        return usable.length ? usable[0].r : null;
    },

    _fetchLyrics() {
        const match = this._trackUrl?.match(/track\/([A-Za-z0-9]{22})/);
        const trackId = match?.[1];
        const config = (() => {
            try {
                const file = Gio.File.new_for_path(GLib.build_filenamev([
                    GLib.get_user_config_dir(), 'spotify-demo', 'lyrics-provider.json'
                ]));
                const [, bytes] = file.load_contents(null);
                return JSON.parse(new TextDecoder().decode(bytes));
            } catch (_) { return {provider: 'lrclib'}; }
        })();

        if (config.provider !== 'spotify' || !trackId) {
            this._setLyricsSource('lrclib');
            this._fetchLrclibLyrics();
            return;
        }

        this._setLyricsSource('spotify');
        const key = this._lyricsKey;
        this._lyricsCancel?.cancel();
        const cancel = new Gio.Cancellable();
        this._lyricsCancel = cancel;
        this._lyricsState = 'loading';
        this._showLyricsMessage('Loading lyrics...');

        SpotifyLyricsProvider._fetchSpotifyLyrics(trackId, cancel, (error, data) => {
            if (cancel.is_cancelled() || !this._button || key !== this._lyricsKey)
                return;
            if (error) {
                console.warn(`spotify-demo: Spotify Scraper unavailable; falling back to LRCLIB: ${error.message}`);
                this._setLyricsSource('lrclib');
                this._fetchLrclibLyrics();
                return;
            }
            this._writeLyricsCache(key, data);
            this._lyricsDone(key, data);
        });
    },

    _fetchLrclibLyrics() {
        const meta = this._lyricsMeta;
        const key = this._lyricsKey;

        if (!meta?.title || !key) {
            this._showLyricsMessage('Pehle koi gaana chalao');
            return;
        }

        this._lyricsState = 'loading';

        const cached = this._readLyricsCache(key);
        if (cached && cached.source !== 'spotify') {
            this._lyricsDone(key, cached);
            return;
        }

        this._showLyricsMessage('Loading lyrics...');

        this._lyricsCancel?.cancel();
        const cancel = new Gio.Cancellable();
        this._lyricsCancel = cancel;

        const duration = Math.round(this._length / 1000000);
        const titles = this._titleVariants(meta.title);

        const query = pairs => pairs
            .filter(([, v]) => v)
            .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
            .join('&');

        const queue = [
            'https://lrclib.net/api/get?' + query([
                ['track_name', titles[0]],
                ['artist_name', meta.artist],
                ['album_name', meta.album],
                ['duration', duration || ''],
            ]),
        ];

        for (const t of titles) {
            queue.push('https://lrclib.net/api/search?' + query([
                ['track_name', t],
                ['artist_name', meta.artist],
            ]));
        }

        queue.push('https://lrclib.net/api/search?' + query([
            ['q', `${titles[titles.length - 1]} ${meta.artist ?? ''}`.trim()],
        ]));

        const pool = [];
        let index = 0;
        let failed = 0;

        const done = () => {
            if (cancel.is_cancelled() || !this._button)
                return;

            const best = this._rankCandidates(pool, duration, meta.album);
            const data = this._lyricsFromEntry(best, duration);

            if (data)
                this._writeLyricsCache(key, data);

            if (!data && failed === queue.length && key === this._lyricsKey) {
                this._lyricsState = 'idle';
                this._showLyricsMessage('Lyrics nahi aa paaye (net check karo)');
                return;
            }

            this._lyricsDone(key, data);
        };

        const next = () => {
            if (cancel.is_cancelled() || !this._button)
                return;

            if (index >= queue.length) {
                done();
                return;
            }

            this._lrcRequest(queue[index++], cancel, (err, json) => {
                if (cancel.is_cancelled() || !this._button)
                    return;

                if (err) {
                    failed++;
                    console.error(`spotify-demo: lyrics request failed: ${err.message}`);
                } else if (Array.isArray(json)) {
                    pool.push(...json);
                } else if (json && typeof json === 'object' && !json.statusCode) {
                    pool.push(json);
                }

                const best = this._rankCandidates(pool, duration, meta.album);
                if (best?.syncedLyrics &&
                    typeof best.duration === 'number' &&
                    Math.abs(best.duration - duration) <= 2) {
                    done();
                    return;
                }

                next();
            });
        };

        next();
    },

    _lyricsDone(key, data) {
        if (key !== this._lyricsKey)
            return;

        this._lyrics = data;
        this._lyricsState = data ? 'ready' : 'none';
        this._setLyricsSource(data?.source ?? 'lrclib');

        if (!data) {
            this._showLyricsMessage(
                'Is gaane ke lyrics nahi mile'
            );
            return;
        }

        this._lyricIdx = null;
        this._updateLyricsView(this._lastPos);
    },

    _parseLrcOffset(text) {
        return parseLrcOffset(text);
    },
};

