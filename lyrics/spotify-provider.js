import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {readLyricsConfig, runSecretTool, SECRET_SERVICE, SECRET_USERNAME} from './provider-config.js';

export const SpotifyLyricsProvider = {
    _fetchSpotifyLyrics(trackId, cancel, callback) {
        const config = readLyricsConfig();
        if (config.provider !== 'spotify' || !config.executable) {
            callback(new Error('Spotify Scraper is not configured'));
            return;
        }

        runSecretTool([
            'lookup', 'service', SECRET_SERVICE, 'username', SECRET_USERNAME,
        ], null, (secretError, cookie) => {
            if (cancel.is_cancelled())
                return;
            if (secretError || !cookie) {
                callback(new Error('Spotify session cookie is missing from GNOME Keyring'));
                return;
            }

            try {
                const launcher = new Gio.SubprocessLauncher({
                    flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
                });
                launcher.setenv('SPOTIFY_SP_DC', cookie, true);
                const proc = launcher.spawnv([config.executable, 'lyrics', trackId]);
                launcher.setenv('SPOTIFY_SP_DC', '', true);
                proc.communicate_utf8_async(null, cancel, (source, result) => {
                    try {
                        const [ok, stdout, stderr] = source.communicate_utf8_finish(result);
                        if (!ok || !source.get_successful())
                            throw new Error((stderr || 'Spotify Scraper failed').trim());

                        const json = JSON.parse(stdout);
                        const lines = (json.lines ?? [])
                            .filter(line => Number.isFinite(line.start_ms) &&
                                typeof line.text === 'string')
                            .map(line => ({t: line.start_ms / 1000, text: line.text}))
                            .sort((a, b) => a.t - b.t);

                        if (!lines.length)
                            throw new Error('No synchronized lyrics returned');

                        callback(null, {
                            source: 'spotify',
                            approx: false,
                            lines,
                            offset: 0,
                            user: 0,
                            diff: 0,
                        });
                    } catch (e) {
                        callback(e);
                    }
                });
            } catch (e) {
                callback(e);
            }
        });
    },
};
