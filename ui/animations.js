import GLib from 'gi://GLib';

const MARQUEE_MENU_CHARS = 20;
const MARQUEE_HOLD_TICKS = 8;
const MARQUEE_INTERVAL = 250;

const EQ_INTERVAL = 60;
const EQ_MIN = 3;
const EQ_MAX = 16;

const EQ_WAVES = [
    {speed: 6.0, phase: 0.0},
    {speed: 9.5, phase: 1.5},
    {speed: 13.0, phase: 3.0},
    {speed: 7.5, phase: 4.5},
];

export const Animations = {

    _setEqualizer(playing) {
        this._eqTarget = playing ? 1 : 0;

        if (this._eqId)
            return;

        this._eqId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            EQ_INTERVAL,
            () => this._eqTick()
        );
    },

    _eqTick() {
        if (!this._eqBars) {
            this._eqId = null;
            return GLib.SOURCE_REMOVE;
        }

        if (this._eqAmp < this._eqTarget) {
            this._eqAmp = Math.min(
                this._eqTarget,
                this._eqAmp + 0.12
            );
        } else if (this._eqAmp > this._eqTarget) {
            this._eqAmp = Math.max(
                this._eqTarget,
                this._eqAmp - 0.06
            );
        }

        this._eqTime += EQ_INTERVAL / 1000;

        this._eqBars.forEach((bar, i) => {
            const {speed, phase} = EQ_WAVES[i];

            const wave = 0.5 + 0.5 * Math.sin(
                this._eqTime * speed + phase
            );

            const height =
                EQ_MIN + (EQ_MAX - EQ_MIN) * wave * this._eqAmp;

            bar.set_height(Math.round(height));
        });

        if (this._eqTarget === 0 && this._eqAmp === 0) {
            this._eqId = null;
            return GLib.SOURCE_REMOVE;
        }

        return GLib.SOURCE_CONTINUE;
    },

    _stopEqualizer() {
        if (this._eqId) {
            GLib.Source.remove(this._eqId);
            this._eqId = null;
        }

        this._eqAmp = 0;
        this._eqTarget = 0;

        this._eqBars?.forEach(
            bar => bar.set_height(EQ_MIN)
        );
    },

    _splitGraphemes(text) {
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
            const segmenter = new Intl.Segmenter(
                undefined,
                {granularity: 'grapheme'}
            );

            return Array.from(
                segmenter.segment(text),
                part => part.segment
            );
        }

        return Array.from(text);
    },

    _makeMarqueeFrame(chars, position, width) {
        const loop = [
            ...chars,
            ' ', ' ', ' ', '•', ' ', ' ', ' ',
        ];

        const start = position % loop.length;
        const doubled = loop.concat(loop);

        return doubled.slice(start, start + width).join('');
    },

    _startPanelMarquee() {
        this._stopPanelMarquee();

        if (!this._panelMarquee)
            return;

        this._panelMarqueePos = -MARQUEE_HOLD_TICKS;

        this._panelMarqueeId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            MARQUEE_INTERVAL,
            () => {
                if (!this._label)
                    return GLib.SOURCE_REMOVE;

                if (this._panelMarqueePos < 0) {
                    this._panelMarqueePos++;
                    return GLib.SOURCE_CONTINUE;
                }

                const loopLength = this._panelChars.length + 7;

                if (this._panelMarqueePos >= loopLength) {
                    this._panelMarqueePos = -MARQUEE_HOLD_TICKS;
                    this._label.set_text(this._firstPanelFrame());

                    return GLib.SOURCE_CONTINUE;
                }

                this._label.set_text(
                    this._makeMarqueeFrame(
                        this._panelChars,
                        this._panelMarqueePos,
                        this._panelFrameChars
                    )
                );

                this._panelMarqueePos++;

                return GLib.SOURCE_CONTINUE;
            }
        );
    },

    _stopPanelMarquee() {
        if (this._panelMarqueeId) {
            GLib.Source.remove(this._panelMarqueeId);
            this._panelMarqueeId = null;
        }
    },

    _startMenuMarquee() {
        this._stopMenuMarquee();

        if (this._titleChars.length <= MARQUEE_MENU_CHARS)
            return;

        this._menuMarqueePos = -MARQUEE_HOLD_TICKS;

        this._menuMarqueeId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            MARQUEE_INTERVAL,
            () => {
                if (!this._titleLabel || !this._button?.menu?.isOpen)
                    return GLib.SOURCE_REMOVE;

                if (this._menuMarqueePos < 0) {
                    this._menuMarqueePos++;
                    return GLib.SOURCE_CONTINUE;
                }

                const loopLength = this._titleChars.length + 7;

                if (this._menuMarqueePos >= loopLength) {
                    this._menuMarqueePos = -MARQUEE_HOLD_TICKS;
                    this._titleLabel.set_text(this._fullTitle);

                    return GLib.SOURCE_CONTINUE;
                }

                this._titleLabel.set_text(
                    this._makeMarqueeFrame(
                        this._titleChars,
                        this._menuMarqueePos,
                        MARQUEE_MENU_CHARS
                    )
                );

                this._menuMarqueePos++;

                return GLib.SOURCE_CONTINUE;
            }
        );
    },

    _stopMenuMarquee() {
        if (this._menuMarqueeId) {
            GLib.Source.remove(this._menuMarqueeId);
            this._menuMarqueeId = null;
        }
    },

    _panelFrameWidth(chars) {
        let max = 0;
        const frames = this._panelChars.length + 7;

        for (let i = 0; i < frames; i++) {
            this._label.set_text(
                this._makeMarqueeFrame(
                    this._panelChars,
                    i,
                    chars
                )
            );

            const [, natural] =
                this._label.get_preferred_width(-1);

            max = Math.max(max, natural);
        }

        return Math.ceil(max);
    },

    _firstPanelFrame() {
        return this._makeMarqueeFrame(
            this._panelChars,
            0,
            this._panelFrameChars
        );
    },
};

