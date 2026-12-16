# Spotify GNOME Extension

A GNOME Shell extension that brings Spotify playback controls, track information, album artwork, a playback progress bar, and synchronized lyrics to the desktop panel.

## Features

- Spotify playback controls: play/pause, previous, and next
- Shuffle and repeat controls
- Current track, artist, and album information
- Album artwork with local caching
- Playback progress, seeking, and duration
- Volume control and mute
- Synchronized lyric display with automatic highlighting
- LRCLIB lookup with synced-LRC preference and plain-lyrics fallback
- Preferences page explaining the active lyrics provider, timing controls, and privacy
- Local lyrics caching and per-track timing adjustment
- Track-change detection through Spotify's MPRIS D-Bus interface

## Requirements

- Linux with GNOME Shell (tested against GNOME Shell 51)
- Spotify Desktop running with MPRIS support
- Network access when fetching lyrics from LRCLIB

The extension itself has no Python dependency and does not require Spotify API credentials, a Spotify session cookie, or a separate helper process. Open the extension's Preferences to see provider and privacy information. Spotify Scraper is not implemented in this version.

## Installation

Clone the repository:

```bash
git clone https://github.com/deepaiimsss/Spotify-Gnome-Extension.git
cd Spotify-Gnome-Extension
```

Package the extension, including its source modules:

```bash
gnome-extensions pack --force \
  --extra-source=core \
  --extra-source=ui \
  --extra-source=lyrics
```

Install and enable it:

```bash
gnome-extensions install --force spotify-demo@deep.shell-extension.zip
gnome-extensions enable spotify-demo@deep
```

If the extension was already installed, disable it before replacing the package:

```bash
gnome-extensions disable spotify-demo@deep
gnome-extensions install --force spotify-demo@deep.shell-extension.zip
gnome-extensions enable spotify-demo@deep
```

Log out and back in if your GNOME session does not reload the extension cleanly.

## Tests

The lyric parser has a small Node.js test suite. Node.js is only needed for
development tests; it is not a runtime dependency of the GNOME extension.

Run the tests with:

```bash
npm test
```

GitHub Actions runs the same tests on pushes and pull requests.

## Development

The extension is written in JavaScript using GNOME Shell's GJS and GObject Introspection APIs. There is no Node.js build step.

Project layout:

```text
.
├── extension.js
├── metadata.json
├── core/
│   ├── mpris-handler.js
│   ├── spotify-controller.js
│   └── track-manager.js
├── lyrics/
│   ├── lyrics-manager.js
│   ├── lyrics-parser.js
│   └── lyrics-sync.js
└── ui/
    ├── animations.js
    ├── lyrics-view.js
    ├── menu-builder.js
    ├── player-panel.js
    └── progress-bar.js
```

Lyrics are retrieved from the public LRCLIB API. Synchronized LRC data is preferred; when only plain lyrics are available, the extension displays an approximate timing notice. Plain lyrics cannot provide true line-level synchronization.

## Troubleshooting

Inspect recent GNOME Shell logs:

```bash
journalctl -b --since "5 minutes ago" --no-pager \
  | grep -iE 'spotify-demo|lyrics|JS ERROR|TypeError|ReferenceError'
```

Check that Spotify is exposing its MPRIS player:

```bash
busctl --user list | grep org.mpris.MediaPlayer2.spotify
```

## Security and privacy

- No Spotify password, access token, or session cookie is requested or stored.
- Spotify Scraper is not currently available; do not provide a session cookie to this version of the extension.
- Lyrics requests are sent to LRCLIB.
- Track metadata used for lyric lookup (such as title, artist, album, and duration) is included in the LRCLIB query.
- Album artwork and lyrics are cached locally in the user's cache directory.

## License

See [LICENSE](LICENSE).
