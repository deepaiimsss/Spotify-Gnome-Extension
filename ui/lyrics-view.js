import St from 'gi://St';
import Pango from 'gi://Pango';
import Clutter from 'gi://Clutter';

const W = 340;
const ART = 260;
const LYRIC_ROWS = 5;

const GREEN = '#1ed760';
const TEXT_MAIN = '#f5f7f6';
const TEXT_DIM = '#c2cbc6';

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

        this._lyricsBin = new St.Bin({
            child: box,
            y_align: Clutter.ActorAlign.CENTER,
            style: `width: ${W}px; height: ${ART}px;`,
        });

        this._lyricsBin.clip_to_allocation = true;
        this._lyricsBin.hide();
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
        this._lyricIdx = null;
    },
};

