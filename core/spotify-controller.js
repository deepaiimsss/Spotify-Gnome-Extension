import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {BUS_NAME} from './mpris-handler.js';

export const SpotifyController = {

    _toggleShuffle() {
        if (!this._proxy)
            return;

        this._proxy.Shuffle = !this._proxy.Shuffle;
    },

    _cycleRepeat() {
        if (!this._proxy)
            return;

        const next = {
            None: 'Playlist',
            Playlist: 'Track',
            Track: 'None',
        };

        this._proxy.LoopStatus =
            next[this._proxy.LoopStatus] ?? 'None';
    },

    _raise() {
        Gio.DBus.session.call(
            BUS_NAME,
            '/org/mpris/MediaPlayer2',
            'org.mpris.MediaPlayer2',
            'Raise',
            null,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (conn, res) => {
                try {
                    conn.call_finish(res);
                } catch (e) {
                    console.error(
                        `spotify-companion: raise failed: ${e.message}`
                    );
                }
            }
        );

        this._button?.menu.close();
    },

    _copyLink() {
        if (!this._trackUrl)
            return;

        St.Clipboard.get_default().set_text(
            St.ClipboardType.CLIPBOARD,
            this._trackUrl
        );

        this._copyLabel?.set_text('Copied!');

        if (this._copyTimer)
            GLib.Source.remove(this._copyTimer);

        this._copyTimer = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            1500,
            () => {
                this._copyTimer = null;
                this._copyLabel?.set_text('Copy link');

                return GLib.SOURCE_REMOVE;
            }
        );
    },

    _toggleMute() {
        if (
            !this._proxy ||
            typeof this._proxy.Volume !== 'number'
        ) {
            return;
        }

        if (this._proxy.Volume > 0.001) {
            this._savedVolume = this._proxy.Volume;
            this._proxy.Volume = 0;
        } else {
            this._proxy.Volume =
                this._savedVolume > 0.001
                    ? this._savedVolume
                    : 0.5;
        }
    },
};

