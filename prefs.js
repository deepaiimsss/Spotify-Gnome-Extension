import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from
    'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class SpotifyDemoPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const page = new Adw.PreferencesPage({
            title: 'Lyrics',
            icon_name: 'audio-x-generic-symbolic',
        });

        const providerGroup = new Adw.PreferencesGroup({
            title: 'Lyrics provider',
            description: 'Choose how this extension currently retrieves lyrics.',
        });

        const lrclibRow = new Adw.ActionRow({
            title: 'LRCLIB',
            subtitle: 'Default and currently supported provider. Looks up lyrics online; no Spotify cookie or login details are needed.',
        });
        lrclibRow.add_suffix(new Gtk.Label({
            label: 'Available',
            css_classes: ['success'],
            valign: Gtk.Align.CENTER,
        }));
        providerGroup.add(lrclibRow);

        const scraperRow = new Adw.ActionRow({
            title: 'Spotify Scraper',
            subtitle: 'Not available yet. Cookie setup and scraper support are not implemented in this version.',
        });
        scraperRow.add_suffix(new Gtk.Label({
            label: 'Coming later',
            css_classes: ['dim-label'],
            valign: Gtk.Align.CENTER,
        }));
        providerGroup.add(scraperRow);

        page.add(providerGroup);

        const privacyGroup = new Adw.PreferencesGroup({
            title: 'Privacy and security',
            description: 'The current LRCLIB provider does not ask for or store your Spotify password, access token, or session cookie. Track details such as title and artist are sent to LRCLIB to find matching lyrics.',
        });

        const timingRow = new Adw.ActionRow({
            title: 'Lyrics timing',
            subtitle: 'Manual timing controls are available for LRCLIB lyrics. Use Sync or the adjustment buttons if the lines are early or late.',
        });
        privacyGroup.add(timingRow);

        const scraperPrivacyRow = new Adw.ActionRow({
            title: 'About session cookies',
            subtitle: 'A Spotify session cookie is sensitive account-access information. Do not share it or paste it into chats, screenshots, or public repositories. This extension does not request one.',
        });
        privacyGroup.add(scraperPrivacyRow);

        page.add(privacyGroup);
        window.add(page);
    }
}
