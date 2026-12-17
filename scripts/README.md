# Scripts and local tooling

This directory is reserved for project-maintenance scripts and documentation about local tooling.

## Current status

There are currently no executable scripts in this directory. The public GNOME extension does not need a separate Python helper to retrieve lyrics.

## Lyrics providers

- **LRCLIB** is the public extension's built-in lyrics provider. It is accessed directly through GNOME's Soup HTTP client.
- Synchronized LRC lyrics are preferred. Plain lyrics may be displayed with approximate timing when synchronized lyrics are unavailable.
- The optional, personal SpotifyScraper helper used in some local setups is not included in this repository.

## Privacy and repository boundaries

Do not commit any of the following:

- Personal helper scripts or absolute paths from a developer's machine.
- Spotify session cookies such as `sp_dc`.
- API keys, access tokens, passwords, or other credentials.
- Local configuration files containing private information.

Users who want to use the public extension should be able to install and run it without access to anyone's personal helper, Spotify session, or machine-specific setup.

## When adding scripts

Add a script here only when it provides a repeatable, project-wide development or maintenance task. Document its purpose, prerequisites, usage, and any generated files. Keep personal experiments and machine-specific utilities outside the public repository.
