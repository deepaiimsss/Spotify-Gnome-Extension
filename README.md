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
- Preferences for LRCLIB and optional Spotify Scraper provider
- Spotify session cookie stored in GNOME Keyring (when configured)
- Local lyrics caching and per-track timing adjustment
- Track-change detection through Spotify's MPRIS D-Bus interface

## Requirements

- Linux with GNOME Shell (tested against GNOME Shell 51)
- Spotify Desktop running with MPRIS support
- Network access when fetching lyrics from LRCLIB

LRCLIB works without Python or Spotify credentials. The optional Spotify Scraper provider requires Python, `spotifyscraper` 3.9.2, and `secret-tool` (GNOME Keyring). Configure the executable path and cookie in Preferences. The cookie is stored in GNOME Keyring and is not written to the repository or extension config.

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

**Important: After installing or updating the extension, log out of your Kali/GNOME desktop session and log back in before testing lyrics.** This refreshes the GNOME Shell session so the updated extension and lyrics provider are loaded. Simply closing and reopening Preferences may not be enough. After logging back in, open Spotify, play a track, and check the lyrics panel. If you use Spotify Scraper, make sure GNOME Keyring is unlocked so the saved `sp_dc` cookie can be read.

If the extension still does not reload cleanly, disable and re-enable it, then log out and back in.

## Optional Spotify Scraper setup

1. Install `spotifyscraper` 3.9.2 in a Python environment.
2. Ensure `secret-tool` is installed and GNOME Keyring is unlocked.
3. Open Preferences → Lyrics, select Spotify Scraper, and enter the full path to the `spotifyscraper` executable (not the Python interpreter).
4. Save the provider settings.
5. Paste your own Spotify `sp_dc` session cookie into the password field and choose **Save cookie**. Use **Check** to verify that a credential is stored, or **Remove** to delete it.

The extension invokes `spotifyscraper lyrics TRACK_ID` locally and supplies the cookie through the child process environment. If the provider is not configured or fails, lyrics lookup falls back to LRCLIB. Session cookies grant account access; keep them private and remove them from Keyring when no longer needed.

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

- The optional Spotify Scraper cookie is stored in GNOME Keyring, not in the repository or plain-text extension config.
- When Spotify Scraper is selected, the cookie is passed to the local scraper process through its environment.
- LRCLIB receives track metadata in lookup requests.
- Track metadata used for lyric lookup (such as title, artist, album, and duration) is included in the LRCLIB query.
- Album artwork and lyrics are cached locally in the user's cache directory.

## License

See [LICENSE](LICENSE).
