import Adw from 'gi://Adw';

import {
    ExtensionPreferences,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class SpotifyCompanionPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const page = new Adw.PreferencesPage({
            title: 'Lyrics',
            icon_name: 'audio-x-generic-symbolic',
        });

        const group = new Adw.PreferencesGroup({
            title: 'Lyrics provider',
            description: 'Spotify Companion uses LRCLIB for synchronized and plain lyrics. No Spotify session cookie, Python installation, or external scraper is required.',
        });

        group.add(new Adw.ActionRow({
            title: 'LRCLIB',
            subtitle: 'Lyrics are looked up using the current track title, artist, album, and duration.',
        }));

        group.add(new Adw.ActionRow({
            title: 'Privacy',
            subtitle: 'Track metadata is sent to LRCLIB over HTTPS for lyric lookup. No Spotify session cookie is accessed or stored by this extension.',
        }));

        page.add(group);
        window.add(page);
    }
}
