import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const SECRET_SERVICE = 'spotify-gnome-extension';
export const SECRET_USERNAME = 'default';

export function lyricsConfigFile() {
    const dir = GLib.build_filenamev([GLib.get_user_config_dir(), 'spotify-demo']);
    GLib.mkdir_with_parents(dir, 0o700);
    return Gio.File.new_for_path(GLib.build_filenamev([dir, 'lyrics-provider.json']));
}

export function readLyricsConfig() {
    try {
        const [, bytes] = lyricsConfigFile().load_contents(null);
        const data = JSON.parse(new TextDecoder().decode(bytes));
        return {
            provider: data.provider === 'spotify' ? 'spotify' : 'lrclib',
            executable: typeof data.executable === 'string' ? data.executable : '',
        };
    } catch (_) {
        return {provider: 'lrclib', executable: ''};
    }
}

export function writeLyricsConfig(config) {
    const file = lyricsConfigFile();
    file.replace_contents(
        new TextEncoder().encode(JSON.stringify(config, null, 2)),
        null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null
    );
}

export function runSecretTool(args, input = null, callback) {
    try {
        const proc = Gio.Subprocess.new(
            ['/usr/bin/secret-tool', ...args],
            Gio.SubprocessFlags.STDOUT_PIPE |
            Gio.SubprocessFlags.STDERR_PIPE |
            (input !== null ? Gio.SubprocessFlags.STDIN_PIPE : Gio.SubprocessFlags.NONE)
        );
        proc.communicate_utf8_async(input, null, (source, result) => {
            try {
                const [ok, stdout, stderr] = source.communicate_utf8_finish(result);
                if (!ok || !source.get_successful())
                    callback(new Error((stderr || 'secret-tool failed').trim()), '');
                else
                    callback(null, (stdout || '').trim());
            } catch (e) {
                callback(e, '');
            }
        });
    } catch (e) {
        callback(e, '');
    }
}
