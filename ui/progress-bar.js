import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const W = 340;
const KNOB = 14;
const SEEK_SETTLE_US = 1500000;
const SEEK_STALE_TOLERANCE_US = 1500000;

const BUS_NAME = 'org.mpris.MediaPlayer2.spotify';

export const ProgressBar = {

    _startTimer() {
        if (this._timerId)
            return;

        this._lyricSynced = false;
        this._tick();

        if (!this._lyricTickId) {
            this._lyricTickId = GLib.timeout_add(
                GLib.PRIORITY_DEFAULT,
                100,
                () => this._lyricTick()
            );
        }

        this._timerId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            500,
            () => {
                this._tick();
                return GLib.SOURCE_CONTINUE;
            }
        );
    },

    _stopTimer() {
        if (this._lyricTickId) {
            GLib.Source.remove(this._lyricTickId);
            this._lyricTickId = null;
        }

        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = null;
        }
    },

    _tick() {
        if (!this._proxy)
            return;

        // Ignore replies from requests started before the latest seek.
        const seekGeneration = this._seekGeneration ?? 0;

        Gio.DBus.session.call(
            BUS_NAME,
            '/org/mpris/MediaPlayer2',
            'org.freedesktop.DBus.Properties',
            'Get',
            new GLib.Variant(
                '(ss)',
                [
                    'org.mpris.MediaPlayer2.Player',
                    'Position',
                ]
            ),
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (conn, res) => {
                try {
                    const reply = conn.call_finish(res);
                    const position = reply.deepUnpack()[0].deepUnpack();

                    if (seekGeneration !== (this._seekGeneration ?? 0))
                        return;

                    this._showProgress(position);
                } catch (e) {
                    // Spotify closed or position unavailable.
                }
            }
        );
    },

    _showProgress(position) {
        if (!this._button || !this._fill)
            return;

        // MPRIS may briefly report the pre-seek position. Keep the
        // optimistic target visible until Spotify has caught up.
        if (this._seekPendingAt) {
            const elapsed = GLib.get_monotonic_time() - this._seekPendingAt;
            if (elapsed < SEEK_SETTLE_US &&
                Math.abs(position - this._seekTarget) > SEEK_STALE_TOLERANCE_US) {
                return;
            }

            if (elapsed >= SEEK_SETTLE_US)
                this._seekPendingAt = 0;
            else
                this._seekPendingAt = 0;
        }

        const ratio = this._length > 0
            ? Math.max(0, Math.min(position / this._length, 1))
            : 0;

        const width = Math.round(W * ratio);

        this._fill.set_width(width);

        this._knob.set_position(
            Math.max(0, Math.min(width - KNOB / 2, W - KNOB)),
            2
        );

        this._timeCur.set_text(this._format(position));

        this._syncLyricsBase(position);

        this._timeTot.set_text(this._format(this._length));
    },

    _format(microseconds) {
        const total = Math.floor(microseconds / 1000000);
        const seconds = String(total % 60).padStart(2, '0');

        return `${Math.floor(total / 60)}:${seconds}`;
    },

    _seek(ratio) {
        if (!this._proxy || !this._trackId || !this._length)
            return;

        const clamped = Math.max(0, Math.min(ratio, 1));
        const position = Math.round(clamped * this._length);

        this._seekGeneration = (this._seekGeneration ?? 0) + 1;
        this._seekTarget = position;
        this._seekPendingAt = GLib.get_monotonic_time();

        this._proxy.SetPositionRemote(this._trackId, position);
        this._showProgress(position);
    },
};
