import GLib from 'gi://GLib';

const GREEN = '#1ed760';
const OFF = '#8f9a94';

export const TrackManager = {

    _update() {
        const proxy = this._proxy;
        const meta = proxy?.Metadata;

        if (!meta)
            return;

        const title =
            meta['xesam:title']?.deepUnpack() ?? '';

        const artist =
            meta['xesam:artist']?.deepUnpack()?.[0] ?? '';

        const album =
            meta['xesam:album']?.deepUnpack() ?? '';

        this._length =
            meta['mpris:length']?.deepUnpack() ?? 0;

        this._trackId =
            meta['mpris:trackid']?.deepUnpack() ?? null;

        this._trackUrl =
            meta['xesam:url']?.deepUnpack() ?? null;

        const panelText = album
            ? `${title} - ${artist} · ${album}`
            : `${title} - ${artist}`;

        if (title)
            this._button?.show();

        if (
            title !== this._fullTitle ||
            panelText !== this._panelFullText ||
            this._trackUrl !== this._lyricsTrackUrl
        ) {
            this._lyricsTrackUrl = this._trackUrl;

            this._setTrackText(title, panelText);

            this._lyricsMeta = {
                title,
                artist,
                album,
            };

            this._onTrackChanged();
        }

        this._artistLabel.set_text(
            album ? `${artist} · ${album}` : artist
        );

        this._updateArt(
            meta['mpris:artUrl']?.deepUnpack() ?? null
        );

        // Play / Pause
        const playing = proxy.PlaybackStatus === 'Playing';

        if (playing !== this._playing)
            this._posAt = GLib.get_monotonic_time();

        this._playing = playing;

        this._playIcon.icon_name = playing
            ? 'media-playback-pause-symbolic'
            : 'media-playback-start-symbolic';

        this._setEqualizer(playing);

        // Shuffle
        this._shuffleIcon.style =
            `color: ${proxy.Shuffle ? GREEN : OFF};`;

        // Repeat
        const loop = proxy.LoopStatus ?? 'None';

        this._repeatIcon.icon_name = loop === 'Track'
            ? 'media-playlist-repeat-song-symbolic'
            : 'media-playlist-repeat-symbolic';

        this._repeatIcon.style =
            `color: ${loop === 'None' ? OFF : GREEN};`;

        // Volume
        if (typeof proxy.Volume === 'number') {
            this._updatingVolume = true;
            this._volSlider.value = proxy.Volume;
            this._updatingVolume = false;

            this._updateVolumeUi(proxy.Volume);
        }
    },
};

