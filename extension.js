import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import Pango from 'gi://Pango';
import Clutter from 'gi://Clutter';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

import {BUS_NAME, MprisHandler} from './core/mpris-handler.js';
import {TrackManager} from './core/track-manager.js';
import {SpotifyController} from './core/spotify-controller.js';

import {MenuBuilder} from './ui/menu-builder.js';
import {PlayerPanel} from './ui/player-panel.js';
import {ProgressBar} from './ui/progress-bar.js';
import {Animations} from './ui/animations.js';
import {LyricsView} from './ui/lyrics-view.js';

import {LyricsManager} from './lyrics/lyrics-manager.js';
import {LyricsSync} from './lyrics/lyrics-sync.js';

const GREEN = '#1ed760';
const GREEN_DARK = '#04210f';
const PANEL_BG = '#141816';
const TEXT_MAIN = '#f5f7f6';

const PANEL_MAX_WIDTH = 260;

export default class SpotifyCompanion extends Extension {
    enable() {
        this._length = 0;
        this._trackId = null;
        this._trackUrl = null;
        this._lyricsTrackUrl = null;
        this._artUrl = null;

        this._updatingVolume = false;
        this._savedVolume = 0.5;

        this._timerId = null;
        this._lyricTickId = null;
        this._panelMarqueeId = null;
        this._menuMarqueeId = null;
        this._eqId = null;
        this._copyTimer = null;

        this._eqAmp = 0;
        this._eqTarget = 0;
        this._eqTime = 0;

        this._glass = false;
        this._blur = null;
        this._backdropFile = null;

        this._panelFullText = 'Spotify band hai';
        this._fullTitle = '-';
        this._panelChars = [];
        this._titleChars = [];
        this._panelMarquee = false;
        this._panelFrameChars = 18;

        this._proxy = null;
        this._propsId = null;
        this._watchId = null;
        this._session = null;

        this._cancellable = new Gio.Cancellable();

        this._button = new PanelMenu.Button(0.5, 'Spotify Companion', false);
        this._button.style =
            'background-color: transparent; border: none; padding: 0 2px;';

        const pillBase = `
            spacing: 8px;
            background-color: ${PANEL_BG};
            border: 1px solid rgba(30, 215, 96, 0.28);
            border-radius: 16px;
            padding: 3px 12px 3px 4px;`;

        const pillHover = `
            spacing: 8px;
            background-color: #1d2420;
            border: 1px solid rgba(30, 215, 96, 0.65);
            border-radius: 16px;
            padding: 3px 12px 3px 4px;`;

        const box = new St.BoxLayout({
            style: pillBase,
            y_align: Clutter.ActorAlign.CENTER,
        });

        this._button.connect('notify::hover', () => {
            box.style = this._button.hover ? pillHover : pillBase;
        });

        this._thumb = new St.Bin({
            y_align: Clutter.ActorAlign.CENTER,
            style: this._thumbStyle(null),
        });
        this._thumb.set_size(22, 22);
        this._thumb.set_child(new St.Icon({
            icon_name: 'audio-x-generic-symbolic',
            icon_size: 12,
            style: `color: ${GREEN_DARK};`,
        }));

        this._label = new St.Label({
            text: 'Spotify band hai',
            y_align: Clutter.ActorAlign.CENTER,
            style: `max-width: 300px; color: ${TEXT_MAIN};`,
        });
        this._label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;

        this._eqBox = new St.BoxLayout({
            style: 'spacing: 3px;',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._eqBox.set_height(16);

        this._eqBars = [];
        for (let i = 0; i < 4; i++) {
            const bar = new St.Widget({
                y_align: Clutter.ActorAlign.END,
                style: `background-color: ${GREEN};
                    border-radius: 1px;
                    width: 3px;`,
            });
            bar.set_height(3);
            this._eqBox.add_child(bar);
            this._eqBars.push(bar);
        }

        box.add_child(this._thumb);
        box.add_child(this._label);
        box.add_child(this._eqBox);
        this._button.add_child(box);

        this._buildMenu();

        Main.panel.addToStatusArea(this.uuid, this._button, 1, 'center');
        this._button.hide();

        this._watchId = Gio.bus_watch_name(
            Gio.BusType.SESSION,
            BUS_NAME,
            Gio.BusNameWatcherFlags.NONE,
            () => this._onAppeared(),
            () => this._onVanished()
        );
    }

    _setTrackText(title, panelText) {
        this._fullTitle = title;
        this._panelFullText = panelText;

        this._titleChars = this._splitGraphemes(title);
        this._panelChars = this._splitGraphemes(panelText);

        this._titleLabel?.set_text(title);
        this._label?.set_text(panelText);

        if (!this._label)
            return;

        this._label.style = `color: ${TEXT_MAIN};`;
        this._panelMarquee = false;

        const [, fullWidth] = this._label.get_preferred_width(-1);

        if (fullWidth > PANEL_MAX_WIDTH) {
            let chars = Math.max(
                6,
                Math.floor(
                    this._panelChars.length * PANEL_MAX_WIDTH / fullWidth
                )
            );

            let width = this._panelFrameWidth(chars);

            while (width > PANEL_MAX_WIDTH && chars > 6) {
                chars--;
                width = this._panelFrameWidth(chars);
            }

            this._panelFrameChars = chars;
            this._panelMarquee = true;
            this._label.style =
                `width: ${width + 6}px; color: ${TEXT_MAIN};`;
            this._label.set_text(this._firstPanelFrame());
        }

        this._startPanelMarquee();

        if (this._button?.menu?.isOpen)
            this._startMenuMarquee();
        else
            this._stopMenuMarquee();
    }

    _artFallback(url) {
        if (!this._button || url !== this._artUrl || !this._art)
            return;

        this._art.style = this._artStyle(null);
        this._art.set_child(this._placeholderIcon());
        this._thumb.style = this._thumbStyle(null);
        this._setBackdrop(null);
    }

    _updateArt(url) {
        if (url === this._artUrl)
            return;

        this._artUrl = url;

        if (!this._art || !this._thumb)
            return;

        if (!url) {
            this._art.style = this._artStyle(null);
            this._art.set_child(this._placeholderIcon());
            this._thumb.style = this._thumbStyle(null);
            this._setBackdrop(null);
            return;
        }

        const dir = GLib.build_filenamev([
            GLib.get_user_cache_dir(),
            'spotify-companion-art',
        ]);
        GLib.mkdir_with_parents(dir, 0o755);

        const name = GLib.compute_checksum_for_string(
            GLib.ChecksumType.MD5,
            url,
            -1
        );

        const file = Gio.File.new_for_path(
            GLib.build_filenamev([dir, name])
        );

        if (file.query_exists(null)) {
            this._showArt(file, url);
            return;
        }

        if (!this._session)
            this._session = new Soup.Session();

        const message = Soup.Message.new('GET', url);
        if (!message)
            return;

        this._session.send_and_read_async(
            message,
            GLib.PRIORITY_DEFAULT,
            this._cancellable,
            (session, result) => {
                try {
                    const bytes = session.send_and_read_finish(result);

                    if (message.get_status() !== Soup.Status.OK)
                        throw new Error(`HTTP ${message.get_status()}`);

                    file.replace_contents(
                        bytes.get_data(),
                        null,
                        false,
                        Gio.FileCreateFlags.NONE,
                        null
                    );

                    this._showArt(file, url);
                } catch (e) {
                    if (!e.matches?.(
                        Gio.IOErrorEnum,
                        Gio.IOErrorEnum.CANCELLED
                    )) {
                        console.error(
                            `spotify-companion: art download failed: ${e.message}`
                        );
                        this._artFallback(url);
                    }
                }
            }
        );
    }

    _showArt(file, url) {
        if (!this._button || url !== this._artUrl || !this._art)
            return;

        this._art.set_child(null);
        this._art.style = this._artStyle(file.get_uri());

        this._thumb.set_child(null);
        this._thumb.style = this._thumbStyle(file.get_uri());

        try {
            this._setBackdrop(this._makeBlurFile(file));
        } catch (e) {
            console.error(
                `spotify-companion: backdrop failed: ${e.message}`
            );
        }
    }

    disable() {
        this._stopTimer();
        this._stopPanelMarquee();
        this._stopMenuMarquee();
        this._stopEqualizer();

        this._lyricsCancel?.cancel();
        this._lyricsCancel = null;

        if (this._copyTimer) {
            GLib.Source.remove(this._copyTimer);
            this._copyTimer = null;
        }

        this._cancellable?.cancel();
        this._cancellable = null;

        this._session?.abort();
        this._session = null;

        if (this._watchId)
            Gio.bus_unwatch_name(this._watchId);
        this._watchId = null;

        this._clearProxy();

        this._button?.destroy();
        this._button = null;

        this._label = null;
        this._thumb = null;
        this._art = null;
        this._titleLabel = null;
        this._artistLabel = null;
        this._fill = null;
        this._knob = null;
        this._timeCur = null;
        this._timeTot = null;
        this._playIcon = null;
        this._shuffleIcon = null;
        this._repeatIcon = null;
        this._volIcon = null;
        this._volPercent = null;
        this._volSlider = null;
        this._copyLabel = null;
        this._muteIcon = null;
        this._muteLabel = null;
        this._eqBars = null;
        this._eqBox = null;
        this._bg = null;
        this._col = null;
        this._backdropFile = null;
        this._blur = null;
    }
}

// Each module contributes one focused group of methods to the extension class.
// MenuBuilder owns the menu's shared button/volume/backdrop helper methods.
Object.assign(
    SpotifyCompanion.prototype,
    PlayerPanel,
    MenuBuilder,
    ProgressBar,
    Animations,
    LyricsView,
    LyricsManager,
    LyricsSync,
    SpotifyController,
    TrackManager,
    MprisHandler
);
