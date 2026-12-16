import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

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
                .map(line => line.trim());

            const total = duration > 0 ? duration : 200;

            const lines = rows.map((text, i) => ({
                t: i * total / rows.length,
                text,
            }));

            return {
                approx: true,
                lines,
                offset: 0,
                diff: Math.abs(
                    (entry.duration ?? duration) - duration
                ),
            };
        }

        return null;
    },

    _pickBest(results, duration) {
        if (!Array.isArray(results))
            return null;

        const usable = results.filter(r => {
            if (r.instrumental || !(r.syncedLyrics || r.plainLyrics))
                return false;

            if (duration > 0 && typeof r.duration === 'number')
                return Math.abs(r.duration - duration) <= 15;

            return true;
        });

        if (!usable.length)
            return null;

        const score = r =>
            (r.syncedLyrics ? 0 : 1000) +
            Math.abs((r.duration ?? duration) - duration);

        usable.sort((a, b) => score(a) - score(b));

        return usable[0];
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

            return JSON.parse(
                new TextDecoder().decode(contents)
            );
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
            'spotify-demo-gnome-extension (personal use)'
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
        const meta = this._lyricsMeta;
        const key = this._lyricsKey;

        if (!meta?.title || !key) {
            this._showLyricsMessage('Pehle koi gaana chalao');
            return;
        }

        const match = this._trackUrl?.match(
            /track\/([A-Za-z0-9]{22})/
        );

        const trackId = match?.[1];

        if (!trackId) {
            this._lyricsState = 'idle';
            this._showLyricsMessage('Spotify Track ID nahi mila');
            return;
        }

        this._lyricsCancel?.cancel();

        const cancel = new Gio.Cancellable();
        this._lyricsCancel = cancel;
        this._lyricsState = 'loading';

        const cached = this._readLyricsCache(key);

        if (cached) {
            this._lyricsDone(key, cached);
            return;
        }

        this._showLyricsMessage('Spotify lyrics dhundh raha hoon...');

        try {
            const helperPath = GLib.build_filenamev([
                this.path,
                'scripts',
                'spotify-lyrics-helper',
            ]);

            const proc = Gio.Subprocess.new(
                [helperPath, trackId],
                Gio.SubprocessFlags.STDOUT_PIPE |
                Gio.SubprocessFlags.STDERR_PIPE
            );

            proc.communicate_utf8_async(
                null,
                cancel,
                (source, result) => {
                    if (cancel.is_cancelled() ||
                        !this._button ||
                        key !== this._lyricsKey)
                        return;

                    try {
                        const [ok, stdout, stderr] =
                            source.communicate_utf8_finish(result);

                        if (!ok || !source.get_successful()) {
                            console.error(
                                `spotify-demo: SpotifyScraper failed: ${stderr || 'Unknown error'}`
                            );

                            this._lyricsState = 'idle';

                            this._showLyricsMessage(
                                'Spotify lyrics fetch nahi ho paaya'
                            );

                            return;
                        }

                        const json = JSON.parse(stdout);

                        const lines = (json.lines ?? [])
                            .filter(line =>
                                typeof line.start_ms === 'number' &&
                                typeof line.text === 'string'
                            )
                            .map(line => ({
                                t: line.start_ms / 1000,
                                text: line.text,
                            }));

                        if (!lines.length) {
                            this._lyricsDone(key, null);
                            return;
                        }

                        const data = {
                            approx: false,
                            lines,
                            offset: 0,
                            diff: 0,
                        };

                        this._writeLyricsCache(key, data);
                        this._lyricsDone(key, data);

                    } catch (e) {
                        console.error(
                            `spotify-demo: lyrics processing failed: ${e.message}`
                        );

                        this._lyricsState = 'idle';

                        this._showLyricsMessage(
                            'Lyrics process karne mein error'
                        );
                    }
                }
            );

        } catch (e) {
            console.error(
                `spotify-demo: could not start SpotifyScraper: ${e.message}`
            );

            this._lyricsState = 'idle';

            this._showLyricsMessage(
                'SpotifyScraper start nahi hua'
            );
        }
    },

    _lyricsDone(key, data) {
        if (key !== this._lyricsKey)
            return;

        this._lyrics = data;
        this._lyricsState = data ? 'ready' : 'none';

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

