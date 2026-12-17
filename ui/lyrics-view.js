import St from 'gi://St';
import Pango from 'gi://Pango';
import Clutter from 'gi://Clutter';

const W = 340;
const ART = 260;
const LYRIC_ROWS = 5;

const GREEN = '#1ed760';
const TEXT_MAIN = '#f5f7f6';
const TEXT_DIM = '#c2cbc6';

const OFFSET_STEP = 0.5;
const OFFSET_BIG = 5;

export const LyricsView = {

    _buildLyricsView() {
        this._lyricsOn = false;
        this._lyrics = null;
        this._lyricsKey = null;
        this._lyricsState = 'idle';
        this._lyricsMeta = null;
        this._lyricsCancel = null;
        this._lyricIdx = null;
        this._lastPos = 0;
        this._posUs = 0;
        this._posAt = 0;
        this._playing = false;
        this._lyricSynced = false;
        this._lyricTickId = null;

        const box = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            style: `spacing: 8px; width: ${W}px;`,
        });

        // Compact lyrics header with a source badge, matching the
        // clean title-left / provider-right layout.
        const lyricsHeader = new St.BoxLayout({
            style: `width: ${W}px; spacing: 8px;`,
        });

        const lyricsTitle = new St.BoxLayout({
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
            style: 'spacing: 7px;',
        });

        lyricsTitle.add_child(new St.Label({
            text: '♫',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${GREEN}; font-size: 120%;`,
        }));

        lyricsTitle.add_child(new St.Label({
            text: 'Lyrics',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_MAIN}; font-weight: bold; font-size: 105%;`,
        }));

        lyricsHeader.add_child(lyricsTitle);

        this._lyricsSourceBadge = new St.Label({
            text: 'LRCLIB',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${GREEN}; background-color: rgba(30, 215, 96, 0.12); border-radius: 10px; padding: 3px 9px; font-size: 80%;`,
        });

        lyricsHeader.add_child(this._lyricsSourceBadge);
        // Keep the title and provider badge aligned, slightly higher
        // within the lyrics area for a cleaner visual balance.
        lyricsHeader.translation_y = -12;
        box.add_child(lyricsHeader);

        const opacities = [90, 170, 255, 170, 90];
        const mid = Math.floor(LYRIC_ROWS / 2);

        this._lyricRows = [];

        for (let i = 0; i < LYRIC_ROWS; i++) {
            const style = i === mid
                ? `color: ${GREEN}; font-weight: bold; font-size: 125%; text-align: center; width: ${W}px;`
                : `color: ${TEXT_MAIN}; text-align: center; width: ${W}px;`;

            const label = new St.Label({
                text: '',
                x_align: Clutter.ActorAlign.CENTER,
                style,
            });

            label.opacity = opacities[i] ?? 120;
            label.clutter_text.line_wrap = true;
            label.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
            label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            label.clutter_text.set_line_alignment(
                Pango.Alignment.CENTER
            );

            box.add_child(label);
            this._lyricRows.push(label);
        }

        this._lyricsNote = new St.Label({
            text: '',
            x_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_DIM}; font-size: 75%;`,
        });

        box.add_child(this._lyricsNote);

        // Per-track timing controls. The selected offset is stored in the
        // lyrics cache, so manual corrections survive track changes/restarts.
        this._offsetRow = new St.BoxLayout({
            x_align: Clutter.ActorAlign.CENTER,
            style: 'spacing: 6px;',
        });

        const offsetButton = (label, callback, extra = '') => {
            const button = new St.Button({
                label,
                can_focus: true,
                style: `color: ${TEXT_MAIN}; background-color: rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 2px 9px; font-size: 80%; ${extra}`,
            });
            button.connect('clicked', callback);
            return button;
        };

        this._offsetLabel = new St.Label({
            text: '0.0s',
            y_align: Clutter.ActorAlign.CENTER,
            style: `color: ${TEXT_DIM}; font-size: 80%; width: 44px; text-align: center;`,
        });

        this._offsetRow.add_child(offsetButton('−5s',
            () => this._adjustOffset(-OFFSET_BIG)));
        this._offsetRow.add_child(offsetButton('−0.5',
            () => this._adjustOffset(-OFFSET_STEP)));
        this._offsetRow.add_child(offsetButton('Sync',
            () => this._syncNow(),
            `color: #04210f; background-color: ${GREEN}; font-weight: bold;`));
        this._offsetRow.add_child(this._offsetLabel);
        this._offsetRow.add_child(offsetButton('+0.5',
            () => this._adjustOffset(OFFSET_STEP)));
        this._offsetRow.add_child(offsetButton('+5s',
            () => this._adjustOffset(OFFSET_BIG)));

        box.add_child(this._offsetRow);
        this._setLyricsSource('lrclib');

        this._lyricsBin = new St.Bin({
            child: box,
            y_align: Clutter.ActorAlign.CENTER,
            style: `width: ${W}px; height: ${ART}px;`,
        });

        this._lyricsBin.clip_to_allocation = true;
        this._lyricsBin.hide();
    },

    _setLyricsSource(source) {
        this._lyricsSource = source === 'spotify' ? 'spotify' : 'lrclib';
        this._lyricsSourceBadge?.set_text(
            this._lyricsSource === 'spotify' ? 'Spotify' : 'LRCLIB'
        );
        this._lyricsSourceBadge?.show();
        if (this._offsetRow) {
            const hasLrclibLyrics =
                this._lyricsSource === 'lrclib' &&
                this._lyricsState === 'ready' &&
                Boolean(this._lyrics?.lines?.length);

            if (hasLrclibLyrics)
                this._offsetRow.show();
            else
                this._offsetRow.hide();
        }
    },

    _setLyricsVisible(on) {
        if (!this._lyricsBin)
            return;

        this._lyricsOn = on;

        if (on) {
            this._art.hide();
            this._lyricsBin.show();
        } else {
            this._lyricsBin.hide();
            this._art.show();
        }

        if (this._lyricsBtn) {
            this._lyricsBtn.child.style =
                `color: ${on ? GREEN : TEXT_MAIN};`;
        }

        if (!on)
            return;

        if (this._lyrics) {
            this._lyricIdx = null;
            this._updateLyricsView(this._lastPos);
        } else if (this._lyricsState === 'none') {
            this._showLyricsMessage(
                'Is gaane ke lyrics nahi mile'
            );
        } else if (this._lyricsState !== 'loading') {
            this._fetchLyrics();
        }
    },

    _showLyricsMessage(text) {
        if (!this._lyricRows)
            return;

        const mid = Math.floor(LYRIC_ROWS / 2);

        this._lyricRows.forEach((label, i) => {
            label.set_text(i === mid ? text : '');
        });

        this._lyricsNote.set_text('');
        this._offsetLabel?.set_text('0.0s');
        this._lyricIdx = null;
    },

    _showLyricsUnavailable() {
        this._showLyricsMessage("Lyrics aren't available for this track.");
        this._lyricsSourceBadge?.hide();
        this._offsetRow?.hide();
    },
};
