# Lyrics Helper

This directory contains the optional Python-based lyrics retrieval helper used during development.

## Current implementation

- Uses SpotifyScraper.
- Accepts a Spotify track ID.
- Returns lyrics in JSON format.
- Uses synchronized lyric timestamps when available.

## Requirements

- Python 3.11+
- SpotifyScraper 3.9.2

## Security

The current development implementation relies on an authenticated Spotify session cookie (`sp_dc`).

**Never commit session cookies, passwords, or other authentication credentials.**

## Distribution status

This helper is currently under development and is not yet approved or finalized for public distribution.

A supported and permission-compliant lyrics retrieval method must be established before release.
