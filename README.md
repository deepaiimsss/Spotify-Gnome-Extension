# Spotify Companion

A GNOME Shell extension that brings Spotify playback controls, track information, album artwork, a playback progress bar, and synchronized lyrics to your desktop.

## Features

- Spotify playback controls: play/pause, previous, and next
- Shuffle and repeat controls
- Current track, artist, and album information
- Album artwork with local caching
- Playback progress, seeking, and duration
- Volume control and mute
- Synchronized lyrics with automatic highlighting
- LRCLIB lookup with synchronized-LRC preference and plain-lyrics fallback
- Optional Spotify Scraper lyrics provider
- Lyrics caching and per-track timing adjustment
- Track-change detection through Spotify's MPRIS D-Bus interface

## Requirements

- Linux with GNOME Shell (tested with GNOME Shell 51)
- Spotify Desktop running with MPRIS support
- GNOME Shell's `gnome-extensions` command-line tool
- Internet connection for online lyrics lookup

**LRCLIB works out of the box.** It does not require Python, a Spotify cookie, or a separate API key.

The optional Spotify Scraper provider additionally requires Python, `spotifyscraper` 3.9.2, `secret-tool`, and a Spotify `sp_dc` session cookie. See [Optional Spotify Scraper setup](#optional-spotify-scraper-setup).

## Installation

Choose either method below. Both install the same extension.

### Method 1: Download the ZIP (recommended)

1. Open the [Spotify Companion GitHub repository](https://github.com/deepaiimsss/Spotify-Gnome-Extension).
2. Select **Code → Download ZIP**.
3. Extract the downloaded ZIP file.
4. Open a terminal and change into the extracted project folder (the folder containing `metadata.json`).
5. Build and install the GNOME extension:

```bash
gnome-extensions pack --force \
  --extra-source=core \
  --extra-source=ui \
  --extra-source=lyrics

gnome-extensions install --force spotify-companion@deeptech.shell-extension.zip
gnome-extensions enable spotify-companion@deeptech
```

6. Start Spotify and open the extension from the GNOME top panel.

If GNOME does not show the extension after installation, log out of your desktop session and log back in.

### Method 2: Clone with Git

Use this method if you are comfortable with Git and want to update the source with `git pull`.

1. Clone the repository and enter its folder:

```bash
git clone https://github.com/deepaiimsss/Spotify-Gnome-Extension.git
cd Spotify-Gnome-Extension
```

2. Build and install:

```bash
gnome-extensions pack --force \
  --extra-source=core \
  --extra-source=ui \
  --extra-source=lyrics

gnome-extensions install --force spotify-companion@deeptech.shell-extension.zip
gnome-extensions enable spotify-companion@deeptech
```

3. Start Spotify and open the extension from the GNOME top panel.

If GNOME does not show the extension after installation, log out and log back in.

## Configure the extension

Open the preferences window:

```bash
gnome-extensions prefs spotify-companion@deeptech
```

LRCLIB is available without additional setup. If the preferences window is already open, close it before running the command again.

## Updating

### If you installed using Download ZIP

1. Download the latest repository ZIP from GitHub and extract it.
2. Open a terminal in the extracted project folder.
3. Run:

```bash
gnome-extensions disable spotify-companion@deeptech

gnome-extensions pack --force \
  --extra-source=core \
  --extra-source=ui \
  --extra-source=lyrics

gnome-extensions install --force spotify-companion@deeptech.shell-extension.zip
gnome-extensions enable spotify-companion@deeptech
```

### If you installed using Git

Open a terminal in your cloned repository and run:

```bash
git pull origin main
gnome-extensions disable spotify-companion@deeptech

gnome-extensions pack --force \
  --extra-source=core \
  --extra-source=ui \
  --extra-source=lyrics

gnome-extensions install --force spotify-companion@deeptech.shell-extension.zip
gnome-extensions enable spotify-companion@deeptech
```

If the updated code does not appear, log out and log back in.

## Uninstalling

Run:

```bash
gnome-extensions disable spotify-companion@deeptech
gnome-extensions uninstall spotify-companion@deeptech
```

Uninstalling the extension does not automatically remove the optional Spotify Scraper cookie stored in GNOME Keyring. Remove that credential separately from the extension preferences if you no longer need it.

## Optional Spotify Scraper setup

Spotify Scraper is optional. If it is not configured or cannot find lyrics, the extension can fall back to LRCLIB.

1. Install `spotifyscraper` version 3.9.2 in a Python environment.
2. Make sure `secret-tool` is installed and GNOME Keyring is unlocked.
3. Open **Preferences → Lyrics**.
4. Select **Spotify Scraper** and enter the full path to the `spotifyscraper` executable (not the Python interpreter).
5. Enter your own Spotify `sp_dc` session cookie and choose **Save cookie**.
6. Use **Check** to verify that a credential is stored.

The extension runs `spotifyscraper lyrics TRACK_ID` locally and supplies the cookie through the child process environment. The cookie is stored in GNOME Keyring, not in the repository or the extension's plain-text configuration. Never share your session cookie.

## Troubleshooting

Check that the extension is installed and active:

```bash
gnome-extensions info spotify-companion@deeptech
```

Inspect recent GNOME Shell messages:

```bash
journalctl -b --since "5 minutes ago" --no-pager \
  | grep -iE 'spotify-companion|lyrics|JS ERROR|TypeError|ReferenceError'
```

Check that Spotify exposes its MPRIS player:

```bash
busctl --user list | grep org.mpris.MediaPlayer2.spotify
```

## Development

The extension uses JavaScript with GNOME Shell's GJS and GObject Introspection APIs. There is no Node.js build step for normal installation.

The lyric parser has a Node.js test suite. Node.js is only needed to run development tests:

```bash
npm test
```

GitHub Actions runs the test suite on pushes and pull requests.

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

## Lyrics and privacy

- Lyrics are retrieved from the public LRCLIB API. Synchronized LRC data is preferred; plain lyrics may have approximate timing and cannot provide true line-by-line synchronization.
- Track metadata such as title, artist, album, and duration is sent to LRCLIB for lyric lookup.
- Album artwork and lyrics are cached locally in the user's cache directory.
- The optional Spotify Scraper cookie is stored in GNOME Keyring and passed only to the local scraper process when used.

## License

See [LICENSE](LICENSE).
