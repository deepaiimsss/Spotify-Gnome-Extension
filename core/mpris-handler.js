import Gio from 'gi://Gio';

export const BUS_NAME = 'org.mpris.MediaPlayer2.spotify';

const PLAYER_XML = `
<node>
  <interface name="org.mpris.MediaPlayer2.Player">
    <method name="PlayPause"/>
    <method name="Next"/>
    <method name="Previous"/>
    <method name="SetPosition">
      <arg type="o" direction="in"/>
      <arg type="x" direction="in"/>
    </method>
    <property name="PlaybackStatus" type="s" access="read"/>
    <property name="Metadata" type="a{sv}" access="read"/>
    <property name="Shuffle" type="b" access="readwrite"/>
    <property name="LoopStatus" type="s" access="readwrite"/>
    <property name="Volume" type="d" access="readwrite"/>
  </interface>
</node>`;

export const PlayerProxy =
    Gio.DBusProxy.makeProxyWrapper(PLAYER_XML);

export const MprisHandler = {

    _onAppeared() {
        new PlayerProxy(
            Gio.DBus.session,
            BUS_NAME,
            '/org/mpris/MediaPlayer2',
            (proxy, error) => {
                if (error) {
                    console.error(error);
                    return;
                }

                if (!this._button)
                    return;

                this._proxy = proxy;

                this._propsId = proxy.connect(
                    'g-properties-changed',
                    () => this._update()
                );

                this._update();
            }
        );
    },

    _clearProxy() {
        if (this._proxy && this._propsId)
            this._proxy.disconnect(this._propsId);

        this._proxy = null;
        this._propsId = null;
    },

    _onVanished() {
        this._clearProxy();

        this._stopTimer();
        this._stopPanelMarquee();
        this._stopMenuMarquee();
        this._stopEqualizer();

        if (this._button) {
            this._button.menu.close();
            this._button.hide();
        }

        this._length = 0;
        this._trackId = null;
        this._trackUrl = null;

        this._fullTitle = '-';
        this._panelFullText = 'Spotify band hai';

        this._lyricsCancel?.cancel();
        this._lyrics = null;
        this._lyricsKey = null;
        this._lyricsState = 'idle';

        this._setLyricsVisible(false);

        this._titleChars = [];
        this._panelChars = [];

        this._label?.set_text(this._panelFullText);
        this._titleLabel?.set_text('-');
        this._artistLabel?.set_text('-');

        this._fill?.set_width(0);
        this._knob?.set_position(0, 2);

        this._timeCur?.set_text('0:00');
        this._timeTot?.set_text('0:00');

        if (this._playIcon) {
            this._playIcon.icon_name =
                'media-playback-start-symbolic';
        }

        this._updateArt(null);
    },
};

