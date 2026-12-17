import St from 'gi://St';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import GdkPixbuf from 'gi://GdkPixbuf';
import Shell from 'gi://Shell';

import * as PopupMenu from
    'resource:///org/gnome/shell/ui/popupMenu.js';

import {Slider} from
    'resource:///org/gnome/shell/ui/slider.js';

const W = 340;
const ART = 260;
const KNOB = 14;

const GREEN = '#1ed760';
const GREEN_HOVER = '#4ae882';
const GREEN_DARK = '#04210f';
const CARD_BG = '#121513';
const BORDER_GLOW = 'rgba(30, 215, 96, 0.5)';
const TRACK_BG = 'rgba(255, 255, 255, 0.16)';
const TEXT_MAIN = '#f5f7f6';
const TEXT_DIM = '#c2cbc6';
const OFF = '#8f9a94';
const ART_BG = '#2a3a30';

const TINT_TOP = 'rgba(14, 16, 15, 0.62)';
const TINT_BOTTOM = 'rgba(14, 16, 15, 0.95)';

const REAL_BLUR = false;

export const MenuBuilder = {

    _buildMenu() {
        const menu = this._button.menu;

        menu.box.style =
            `padding: 0;
            background-color: ${CARD_BG};
            border: 1px solid ${BORDER_GLOW};
            border-radius: 26px;`;

        const arrowStyle =
            `-arrow-background-color: ${CARD_BG};
            -arrow-border-color: ${BORDER_GLOW};
            -arrow-border-width: 1px;
            -arrow-border-radius: 26px;
            -arrow-box-shadow: 0 0 28px rgba(30, 215, 96, 0.22),
                               0 16px 40px rgba(0, 0, 0, 0.5);`;

        menu.actor.style = arrowStyle;

        if (menu._boxPointer && menu._boxPointer !== menu.actor)
            menu._boxPointer.style = arrowStyle;

        const item = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
        });

        item.style = 'padding: 0; border-radius: 26px;';

        const col = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style: `spacing: 14px; width: ${W}px;`,
        });

        const stack = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            x_expand: true,
            y_expand: true,
        });

        this._bg = new St.Widget({
            x_expand: true,
            y_expand: true,
            style: this._bgBase(),
        });

        const tint = new St.Widget({
            x_expand: true,
            y_expand: true,
            style: `background-gradient-direction: vertical;
                background-gradient-start: ${TINT_TOP};
                background-gradient-end: ${TINT_BOTTOM};
                border-radius: 26px;`,
        });

        const pad = new St.Bin({
            style: 'padding: 16px 20px;',
            child: col,
        });

        stack.add_child(this._bg);
        stack.add_child(tint);
        stack.add_child(pad);
        item.add_child(stack);

        this._col = col;
        this._tryRealBlur();

        // Header
        const header = new St.BoxLayout({
            style: `width: ${W}px;`,
        });

        const left = new St.BoxLayout({
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
            style: 'spacing: 8px;',
        });

        const dot = new St.Widget({
            y_align: Clutter.ActorAlign.CENTER,
            style: `background-color: ${GREEN}; border-radius: 3px;`,
        });

        dot.set_size(6, 6);
        left.add_child(dot);

        left.add_child(new St.Label({
            text: 'Now playing',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_DIM}; font-size: 85%;`,
        }));

        header.add_child(left);

        const headerBtns = new St.BoxLayout({
            style: 'spacing: 8px;',
        });

        this._lyricsBtn = this._makeButton(
            'format-justify-left-symbolic',
            () => this._setLyricsVisible(!this._lyricsOn),
            18,
            'background-color: rgba(255, 255, 255, 0.12); border-radius: 18px; width: 36px; height: 36px;',
            `color: ${TEXT_MAIN};`
        );

        headerBtns.add_child(this._lyricsBtn);

        headerBtns.add_child(this._makeButton(
            'view-fullscreen-symbolic',
            () => this._raise(),
            18,
            `background-color: ${GREEN}; border-radius: 18px; width: 36px; height: 36px;`,
            `color: ${GREEN_DARK};`
        ));

        header.add_child(headerBtns);
        col.add_child(header);

        // Album art
        this._art = new St.Bin({
            x_align: Clutter.ActorAlign.CENTER,
            style: this._artStyle(null),
        });

        this._art.set_child(this._placeholderIcon());
        col.add_child(this._art);

        // Lyrics view
        this._buildLyricsView();
        col.add_child(this._lyricsBin);

        // Track title and artist
        const textCol = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style: 'spacing: 4px;',
        });

        this._titleLabel = new St.Label({
            text: '-',
            style: `color: ${TEXT_MAIN};
                font-weight: bold;
                font-size: 150%;
                text-align: center;
                width: ${W}px;`,
        });

        this._titleLabel.clutter_text.ellipsize =
            Pango.EllipsizeMode.END;

        this._artistLabel = new St.Label({
            text: '-',
            style: `color: ${TEXT_DIM};
                text-align: center;
                width: ${W}px;`,
        });

        this._artistLabel.clutter_text.ellipsize =
            Pango.EllipsizeMode.END;

        textCol.add_child(this._titleLabel);
        textCol.add_child(this._artistLabel);
        col.add_child(textCol);

        // Progress bar
        const bar = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style: 'spacing: 5px;',
        });

        const hit = new St.Widget({
            reactive: true,
            layout_manager: new Clutter.FixedLayout(),
        });

        hit.set_size(W, 18);

        const track = new St.Widget({
            style: `background-color: ${TRACK_BG}; border-radius: 2px;`,
        });

        track.set_size(W, 4);
        track.set_position(0, 7);

        this._fill = new St.Widget({
            style: `background-color: ${GREEN}; border-radius: 2px;`,
        });

        this._fill.set_size(0, 4);
        this._fill.set_position(0, 7);

        this._knob = new St.Widget({
            style: `background-color: #ffffff; border-radius: ${KNOB / 2}px;`,
        });

        this._knob.set_size(KNOB, KNOB);
        this._knob.set_position(0, 2);

        hit.add_child(track);
        hit.add_child(this._fill);
        hit.add_child(this._knob);

        const seekFromEvent = (actor, event) => {
            const [x] = event.get_coords();
            const [actorX] = actor.get_transformed_position();
            this._seek((x - actorX) / W);
        };

        hit.connect('button-press-event', (actor, event) => {
            if (event.get_button() !== 1)
                return Clutter.EVENT_PROPAGATE;

            this._progressDragging = true;
            seekFromEvent(actor, event);
            return Clutter.EVENT_STOP;
        });

        hit.connect('motion-event', (actor, event) => {
            if (!this._progressDragging)
                return Clutter.EVENT_PROPAGATE;

            seekFromEvent(actor, event);
            return Clutter.EVENT_STOP;
        });

        hit.connect('button-release-event', (_actor, event) => {
            if (event.get_button() !== 1 || !this._progressDragging)
                return Clutter.EVENT_PROPAGATE;

            this._progressDragging = false;
            return Clutter.EVENT_STOP;
        });

        const times = new St.BoxLayout({
            style: `width: ${W}px;`,
        });

        this._timeCur = new St.Label({
            text: '0:00',
            x_expand: true,
            style: `color: ${TEXT_DIM}; font-size: 85%;`,
        });

        this._timeTot = new St.Label({
            text: '0:00',
            x_align: Clutter.ActorAlign.END,
            style: `color: ${TEXT_DIM}; font-size: 85%;`,
        });

        times.add_child(this._timeCur);
        times.add_child(this._timeTot);

        bar.add_child(hit);
        bar.add_child(times);
        col.add_child(bar);

        // Playback controls
        const row = new St.BoxLayout({
            x_align: Clutter.ActorAlign.CENTER,
            style: 'spacing: 14px;',
        });

        const smallStyle =
            `background-color: rgba(255, 255, 255, 0.06);
            border-radius: 21px; width: 42px; height: 42px;`;

        const sideStyle =
            `background-color: rgba(255, 255, 255, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 25px; width: 48px; height: 48px;`;

        const playStyle =
            `background-color: ${GREEN};
            border-radius: 34px;
            width: 68px;
            height: 68px;`;

        const shuffleBtn = this._makeButton(
            'media-playlist-shuffle-symbolic',
            () => this._toggleShuffle(),
            20,
            smallStyle,
            `color: ${OFF};`
        );

        this._shuffleIcon = shuffleBtn.child;
        row.add_child(shuffleBtn);

        row.add_child(this._makeButton(
            'media-skip-backward-symbolic',
            () => this._proxy?.PreviousRemote(),
            24,
            sideStyle,
            `color: ${TEXT_MAIN};`
        ));

        const playBtn = this._makeButton(
            'media-playback-start-symbolic',
            () => this._proxy?.PlayPauseRemote(),
            30,
            playStyle,
            `color: ${GREEN_DARK};`
        );

        this._playIcon = playBtn.child;
        row.add_child(playBtn);

        row.add_child(this._makeButton(
            'media-skip-forward-symbolic',
            () => this._proxy?.NextRemote(),
            24,
            sideStyle,
            `color: ${TEXT_MAIN};`
        ));

        const repeatBtn = this._makeButton(
            'media-playlist-repeat-symbolic',
            () => this._cycleRepeat(),
            20,
            smallStyle,
            `color: ${OFF};`
        );

        this._repeatIcon = repeatBtn.child;
        row.add_child(repeatBtn);
        col.add_child(row);

        // Volume
        const volRow = new St.BoxLayout({
            style: `spacing: 12px; width: ${W}px;`,
        });

        this._volIcon = new St.Icon({
            icon_name: 'audio-volume-medium-symbolic',
            icon_size: 18,
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_DIM};`,
        });

        volRow.add_child(this._volIcon);

        this._volSlider = new Slider(0.5);
        this._volSlider.x_expand = true;
        this._volSlider.y_align = Clutter.ActorAlign.CENTER;

        this._volSlider.style =
            `-slider-height: 4px;
            -slider-handle-radius: 7px;
            -slider-background-color: ${TRACK_BG};
            -slider-active-background-color: ${GREEN};
            -barlevel-height: 4px;
            -barlevel-background-color: ${TRACK_BG};
            -barlevel-active-background-color: ${GREEN};
            color: #ffffff;`;

        this._volSlider.connect('notify::value', () => {
            this._updateVolumeUi(this._volSlider.value);

            if (this._updatingVolume || !this._proxy)
                return;

            this._proxy.Volume = this._volSlider.value;
        });

        volRow.add_child(this._volSlider);

        this._volPercent = new St.Label({
            text: '50%',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_DIM}; font-size: 90%; width: 38px; text-align: right;`,
        });

        volRow.add_child(this._volPercent);
        col.add_child(volRow);

        // Bottom actions
        const actions = new St.BoxLayout({
            style: `background-color: rgba(255, 255, 255, 0.05);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 18px;
                width: ${W}px;`,
        });

        const open = this._makeAction(
            'view-fullscreen-symbolic',
            'Open Spotify',
            () => this._raise()
        );

        const copy = this._makeAction(
            'edit-copy-symbolic',
            'Copy link',
            () => this._copyLink()
        );

        const mute = this._makeAction(
            'audio-volume-muted-symbolic',
            'Mute',
            () => this._toggleMute()
        );

        this._copyLabel = copy.label;
        this._muteIcon = mute.icon;
        this._muteLabel = mute.label;

        const divider = () => new St.Widget({
            style: 'background-color: rgba(255, 255, 255, 0.1); width: 1px; margin: 10px 0px;',
        });

        actions.add_child(open.btn);
        actions.add_child(divider());
        actions.add_child(copy.btn);
        actions.add_child(divider());
        actions.add_child(mute.btn);

        col.add_child(actions);

        menu.addMenuItem(item);

        // Menu lifecycle
        menu.connect('open-state-changed', (_menu, open_) => {
            if (open_) {
                this._setBackdrop(this._backdropFile);
                this._startTimer();
                this._startMenuMarquee();
            } else {
                this._stopTimer();
                this._stopMenuMarquee();
                this._titleLabel.set_text(
                    this._fullTitle ?? '-'
                );
            }
        });
    },

    _placeholderIcon() {
        return new St.Icon({
            icon_name: 'audio-x-generic-symbolic',
            icon_size: 72,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${OFF};`,
        });
    },

    _updateVolumeUi(value) {
        if (!this._volIcon)
            return;

        let name;

        if (value <= 0.001)
            name = 'audio-volume-muted-symbolic';
        else if (value < 0.34)
            name = 'audio-volume-low-symbolic';
        else if (value < 0.67)
            name = 'audio-volume-medium-symbolic';
        else
            name = 'audio-volume-high-symbolic';

        this._volIcon.icon_name = name;

        this._volPercent?.set_text(
            `${Math.round(value * 100)}%`
        );

        this._muteLabel?.set_text(
            value <= 0.001 ? 'Unmute' : 'Mute'
        );
    },

    _bgBase() {
        return this._glass
            ? 'background-color: rgba(18, 21, 19, 0.45); border-radius: 26px;'
            : `background-color: ${CARD_BG}; border-radius: 26px;`;
    },

    _tryRealBlur() {
        if (!REAL_BLUR)
            return;

        try {
            this._blur = new Shell.BlurEffect({
                sigma: 28,
                brightness: 0.85,
                mode: Shell.BlurMode.BACKGROUND,
            });

            this._bg.add_effect(this._blur);
            this._glass = true;

            const menu = this._button.menu;

            const clear =
                `-arrow-background-color: rgba(18, 21, 19, 0.01);
                -arrow-border-color: ${BORDER_GLOW};
                -arrow-border-width: 1px;
                -arrow-border-radius: 26px;`;

            menu.actor.style = clear;

            if (menu._boxPointer && menu._boxPointer !== menu.actor)
                menu._boxPointer.style = clear;

            menu.box.style =
                'padding: 0; background-color: transparent; border-radius: 26px;';

            this._bg.style = this._bgBase();
        } catch (e) {
            this._blur = null;
            this._glass = false;

            console.error(
                `spotify-companion: real blur failed: ${e.message}`
            );
        }
    },

    _makeBlurFile(file) {
        const out = Gio.File.new_for_path(
            `${file.get_path()}-blur.png`
        );

        if (out.query_exists(null))
            return out;

        const pixbuf = GdkPixbuf.Pixbuf.new_from_file_at_scale(
            file.get_path(),
            16,
            16,
            false
        );

        pixbuf.savev(out.get_path(), 'png', [], []);

        return out;
    },

    _setBackdrop(file) {
        if (!this._bg)
            return;

        this._backdropFile = file;

        if (!file) {
            this._bg.style = this._bgBase();
            return;
        }

        const [, natural] =
            this._col.get_preferred_height(W);

        const width = W + 40;
        const height = Math.ceil(natural) + 40;

        this._bg.style =
            `${this._bgBase()}
            background-image: url("${file.get_uri()}");
            background-size: ${width}px ${height}px;`;
    },

    _scaleButton(btn, value) {
        btn.ease({
            scale_x: value,
            scale_y: value,
            duration: 120,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    },

    _makeButton(
        iconName,
        callback,
        iconSize,
        style,
        iconStyle = ''
    ) {
        const icon = new St.Icon({
            icon_name: iconName,
            icon_size: iconSize,
            style: iconStyle,
        });

        const btn = new St.Button({
            child: icon,
            can_focus: true,
            y_align: Clutter.ActorAlign.CENTER,
            style,
        });

        btn.set_pivot_point(0.5, 0.5);
        btn.connect('clicked', callback);

        let hoverStyle;

        if (style.includes(GREEN)) {
            hoverStyle = style.replace(
                GREEN,
                GREEN_HOVER
            );
        } else {
            hoverStyle =
                `${style} background-color: rgba(255, 255, 255, 0.2);`;
        }

        btn.connect('notify::hover', () => {
            btn.style = btn.hover ? hoverStyle : style;

            this._scaleButton(
                btn,
                btn.hover ? 1.08 : 1.0
            );
        });

        btn.connect('notify::pressed', () => {
            this._scaleButton(
                btn,
                btn.pressed
                    ? 0.92
                    : (btn.hover ? 1.08 : 1.0)
            );
        });

        return btn;
    },

    _makeAction(iconName, text, callback) {
        const content = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_align: Clutter.ActorAlign.CENTER,
            style: 'spacing: 4px; padding: 8px 4px;',
        });

        const icon = new St.Icon({
            icon_name: iconName,
            icon_size: 20,
            x_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_MAIN};`,
        });

        const label = new St.Label({
            text,
            x_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_MAIN}; font-size: 85%;`,
        });

        content.add_child(icon);
        content.add_child(label);

        const base = 'border-radius: 16px;';

        const btn = new St.Button({
            child: content,
            can_focus: true,
            x_expand: true,
            style: base,
        });

        btn.connect('clicked', callback);

        btn.connect('notify::hover', () => {
            btn.style = btn.hover
                ? `${base} background-color: rgba(255, 255, 255, 0.08);`
                : base;
        });

        return {btn, icon, label};
    },
};

