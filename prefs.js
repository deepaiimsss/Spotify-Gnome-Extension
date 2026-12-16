import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import GLib from 'gi://GLib';

import {ExtensionPreferences} from
    'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const SERVICE = 'spotify-gnome-extension';
const USERNAME = 'default';

function configFile() {
    const dir = GLib.build_filenamev([GLib.get_user_config_dir(), 'spotify-demo']);
    GLib.mkdir_with_parents(dir, 0o700);
    return Gio.File.new_for_path(GLib.build_filenamev([dir, 'lyrics-provider.json']));
}

function readConfig() {
    try {
        const [, bytes] = configFile().load_contents(null);
        const data = JSON.parse(new TextDecoder().decode(bytes));
        return {
            provider: data.provider === 'spotify' ? 'spotify' : 'lrclib',
            executable: typeof data.executable === 'string' ? data.executable : '',
        };
    } catch (_) {
        return {provider: 'lrclib', executable: ''};
    }
}

function saveConfig(config) {
    configFile().replace_contents(
        new TextEncoder().encode(JSON.stringify(config, null, 2)),
        null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null
    );
}

function runSecret(args, input, callback) {
    try {
        const flags = Gio.SubprocessFlags.STDOUT_PIPE |
            Gio.SubprocessFlags.STDERR_PIPE |
            (input !== null ? Gio.SubprocessFlags.STDIN_PIPE : Gio.SubprocessFlags.NONE);
        const proc = Gio.Subprocess.new(['/usr/bin/secret-tool', ...args], flags);
        proc.communicate_utf8_async(input, null, (source, result) => {
            try {
                const [ok, stdout, stderr] = source.communicate_utf8_finish(result);
                if (!ok || !source.get_successful())
                    callback(new Error((stderr || 'secret-tool failed').trim()));
                else
                    callback(null, (stdout || '').trim());
            } catch (e) { callback(e); }
        });
    } catch (e) { callback(e); }
}

export default class SpotifyDemoPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const config = readConfig();
        const page = new Adw.PreferencesPage({
            title: 'Lyrics',
            icon_name: 'audio-x-generic-symbolic',
        });

        const providerGroup = new Adw.PreferencesGroup({
            title: 'Lyrics provider',
            description: 'LRCLIB is the default. Spotify Scraper 3.9.2 is optional and requires your own Spotify session cookie.',
        });

        const providerRow = new Adw.ComboRow({
            title: 'Provider',
            subtitle: 'Choose which lyrics service to use.',
            model: Gtk.StringList.new(['LRCLIB (default)', 'Spotify Scraper']),
            selected: config.provider === 'spotify' ? 1 : 0,
        });
        providerGroup.add(providerRow);

        const pathRow = new Adw.EntryRow({
            title: 'SpotifyScraper executable path',
            text: config.executable || '',
        });
        pathRow.set_tooltip_text('Example: /home/your-user/.venv/bin/spotifyscraper');
        providerGroup.add(pathRow);

        const saveRow = new Adw.ActionRow({
            title: 'Save provider settings',
            subtitle: 'Stores the provider choice and executable path locally.',
        });
        const saveButton = new Gtk.Button({
            label: 'Save',
            valign: Gtk.Align.CENTER,
            css_classes: ['suggested-action'],
        });
        saveButton.connect('clicked', () => {
            try {
                saveConfig({
                    provider: providerRow.selected === 1 ? 'spotify' : 'lrclib',
                    executable: pathRow.text.trim(),
                });
                saveRow.subtitle = 'Saved. Reopen the lyrics panel or restart the extension to apply.';
            } catch (e) {
                saveRow.subtitle = `Could not save: ${e.message}`;
            }
        });
        saveRow.add_suffix(saveButton);
        providerGroup.add(saveRow);
        page.add(providerGroup);

        const cookieGroup = new Adw.PreferencesGroup({
            title: 'Spotify session cookie',
            description: 'The cookie is stored in GNOME Keyring using secret-tool. It is never written to the extension config or repository. A session cookie grants account access: never share it.',
        });

        const cookieRow = new Adw.PasswordEntryRow({
            title: 'sp_dc cookie',
        });
        cookieGroup.add(cookieRow);

        const cookieActions = new Adw.ActionRow({
            title: 'Keyring actions',
            subtitle: 'Save or remove the stored Spotify session cookie.',
        });
        const actions = new Gtk.Box({spacing: 6, valign: Gtk.Align.CENTER});
        const storeButton = new Gtk.Button({label: 'Save cookie'});
        const removeButton = new Gtk.Button({label: 'Remove'});
        actions.append(storeButton);
        actions.append(removeButton);
        cookieActions.add_suffix(actions);
        cookieGroup.add(cookieActions);

        const statusRow = new Adw.ActionRow({
            title: 'Cookie status',
            subtitle: 'Not checked.',
        });
        const checkButton = new Gtk.Button({label: 'Check', valign: Gtk.Align.CENTER});
        checkButton.connect('clicked', () => runSecret(
            ['lookup', 'service', SERVICE, 'username', USERNAME],
            null,
            (error, value) => {
                statusRow.subtitle = !error && value
                    ? 'A cookie is stored in GNOME Keyring.'
                    : 'No cookie found. Save your sp_dc cookie first.';
            }
        ));
        statusRow.add_suffix(checkButton);
        cookieGroup.add(statusRow);

        storeButton.connect('clicked', () => {
            const cookie = cookieRow.text.trim();
            if (!cookie) {
                statusRow.subtitle = 'Paste your sp_dc value first.';
                return;
            }
            runSecret(
                ['store', '--label=Spotify GNOME Extension lyrics cookie',
                    'service', SERVICE, 'username', USERNAME],
                cookie + '\n',
                error => {
                    statusRow.subtitle = error
                        ? `Could not save cookie: ${error.message}`
                        : 'Cookie saved in GNOME Keyring.';
                    if (!error)
                        cookieRow.text = '';
                }
            );
        });

        removeButton.connect('clicked', () => runSecret(
            ['clear', 'service', SERVICE, 'username', USERNAME],
            null,
            error => {
                statusRow.subtitle = error
                    ? `Could not remove cookie: ${error.message}`
                    : 'Stored cookie removed.';
            }
        ));

        page.add(cookieGroup);

        const privacyGroup = new Adw.PreferencesGroup({
            title: 'Privacy and timing',
            description: 'The cookie is passed to the local SpotifyScraper process through its environment. Lyrics and track metadata are fetched by the selected provider. Manual timing controls are shown only for LRCLIB lyrics.',
        });
        privacyGroup.add(new Adw.ActionRow({
            title: 'LRCLIB',
            subtitle: 'No Spotify cookie is needed. Manual timing controls remain available.',
        }));
        privacyGroup.add(new Adw.ActionRow({
            title: 'Spotify Scraper',
            subtitle: 'Returns synchronized timestamps. Manual timing controls are hidden.',
        }));
        page.add(privacyGroup);
        window.add(page);
    }
}
