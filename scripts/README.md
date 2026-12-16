# Lyrics provider

The public extension fetches lyrics directly from the LRCLIB API using GNOME's Soup HTTP client.

- No Python helper is required.
- No Spotify session cookie (`sp_dc`) is used.
- No Spotify API key or user login is required.
- Synchronized LRC lyrics are preferred; plain lyrics are shown with approximate timing when synced lyrics are unavailable.

The personal SpotifyScraper helper is intentionally not part of this public repository. Do not add personal helper paths, session cookies, or credentials to this project.
