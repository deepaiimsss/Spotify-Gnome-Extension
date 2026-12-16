import St from 'gi://St';
import Clutter from 'gi://Clutter';

const GREEN = '#1ed760';
const GREEN_HOVER = '#4ae882';
const GREEN_DARK = '#04210f';
const TEXT_MAIN = '#f5f7f6';
const TEXT_DIM = '#c2cbc6';
const OFF = '#8f9a94';
const ART_BG = '#2a3a30';

const W = 340;
const ART = 260;

export const PlayerPanel = {

    _thumbStyle(fileUri) {
        const base = `
            border-radius: 11px;
            width: 22px;
            height: 22px;
        `;

        if (fileUri) {
            return `${base}
                background-image: url("${fileUri}");
                background-size: 22px 22px;
            `;
        }

        return `${base} background-color: ${GREEN};`;
    },

    _artStyle(fileUri) {
        const base = `
            width: ${ART}px;
            height: ${ART}px;
            border-radius: 20px;
            box-shadow:
                0 18px 40px rgba(0, 0, 0, 0.55),
                0 0 40px rgba(30, 215, 96, 0.28);
        `;

        if (fileUri) {
            return `${base}
                background-image: url("${fileUri}");
                background-size: ${ART}px ${ART}px;
            `;
        }

        return `${base} background-color: ${ART_BG};`;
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

