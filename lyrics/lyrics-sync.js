import GLib from 'gi://GLib';

const LYRIC_TICK_MS = 100;
const LYRIC_LEAD = 0.15;
const LYRIC_ROWS = 5;

export const LyricsSync = {

    _currentLyricSeconds() {
        const now = GLib.get_monotonic_time();
        const extra = this._playing
            ? now - (this._posAt || now)
            : 0;

        return ((this._posUs || 0) + extra) / 1000000;
    },

    _syncLyricsBase(posUs) {
        this._posUs = posUs;
        this._posAt = GLib.get_monotonic_time();
        this._lyricSynced = true;

        this._updateLyricsView(posUs / 1000000);
    },

    _lyricTick() {
        if (this._lyricsOn && this._lyrics && this._lyricSynced)
            this._updateLyricsView(this._currentLyricSeconds());

        return GLib.SOURCE_CONTINUE;
    },

    _adjustOffset(delta) {
        if (!this._lyrics)
            return;

        const next = (this._lyrics.user ?? 0) + delta;

        this._lyrics.user = Math.round(next * 10) / 10;

        this._writeLyricsCache(this._lyricsKey, this._lyrics);

        this._lyricIdx = null;

        this._updateLyricsView(this._currentLyricSeconds());
    },

    _syncNow() {
        if (!this._lyrics)
            return;

        const first = this._lyrics.lines.find(line => line.text);

        if (!first)
            return;

        const now = this._currentLyricSeconds();

        const user = first.t -
            now -
            (this._lyrics.offset ?? 0) -
            LYRIC_LEAD;

        this._lyrics.user = Math.round(user * 10) / 10;

        this._writeLyricsCache(this._lyricsKey, this._lyrics);

        this._lyricIdx = null;

        this._updateLyricsView(now);
    },

    _refreshLyricsNote() {
        if (!this._lyricsNote || !this._lyrics)
            return;

        const details = [];
        details.push(`Source: ${(this._lyrics.source ?? 'lrclib').toUpperCase()}`);

        if (this._lyrics.approx) {
            details.push('Timing andaza hai (synced lyrics nahi mile)');
        } else if ((this._lyrics.diff ?? 0) > 2) {
            details.push(`Doosra version ho sakta hai (${Math.round(this._lyrics.diff)}s farak)`);
        }

        this._lyricsNote.set_text(details.join(' · '));

        const user = this._lyrics.user ?? 0;

        this._offsetLabel?.set_text(
            `${user > 0 ? '+' : ''}${user.toFixed(1)}s`
        );
    },

    _updateLyricsView(seconds) {
        this._lastPos = seconds;

        if (!this._lyricsOn || !this._lyrics || !this._lyricRows)
            return;

        const lines = this._lyrics.lines;

        const shift =
            (this._lyrics.offset ?? 0) +
            (this._lyrics.user ?? 0) +
            LYRIC_LEAD;

        const time = seconds + shift;

        let index = -1;

        for (let i = 0; i < lines.length; i++) {
            if (lines[i].t <= time)
                index = i;
            else
                break;
        }

        if (index === this._lyricIdx)
            return;

        this._lyricIdx = index;

        const middle = Math.floor(LYRIC_ROWS / 2);

        this._lyricRows.forEach((label, row) => {
            const line = lines[index - middle + row];

            label.set_text(
                line ? (line.text || '\u266a') : ''
            );
        });

        this._refreshLyricsNote();
    },
};

