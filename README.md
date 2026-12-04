<div align="center">

# ☾ Noctify

**WHY NOT?**

Your Spotify. Your colors. Your visual style.

[![Release](https://img.shields.io/github/v/release/Ynotcrasher/Noctify?style=flat-square&color=8b5cf6)](https://github.com/Ynotcrasher/Noctify/releases/latest)
![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-555555?style=flat-square)
[![Build](https://github.com/Ynotcrasher/Noctify/actions/workflows/build.yml/badge.svg)](https://github.com/Ynotcrasher/Noctify/actions/workflows/build.yml)
[![Downloads](https://img.shields.io/github/downloads/Ynotcrasher/Noctify/total?style=flat-square&color=8b5cf6)](https://github.com/Ynotcrasher/Noctify/releases)

**English** · [Русский](README.ru.md)

[**Download Noctify.exe**](https://github.com/Ynotcrasher/Noctify/releases/latest/download/Noctify.exe) · [All releases](https://github.com/Ynotcrasher/Noctify/releases)

<img src="docs/screenshots/playlist.webp" alt="Noctify glass interface with a custom wallpaper" width="100%">

</div>

**A customizable visual layer for Spotify on Windows.** Part of the Why Not? project.

Noctify extends the official desktop Spotify client using [Spicetify](https://github.com/spicetify/cli). It is not an independent streaming client: playback, account access and subscription features remain in Spotify. Noctify is an unofficial project, not affiliated with Spotify or Spicetify.

## Features

- Custom color palette and saved presets, independent panel colors and opacity.
- Local PNG/JPEG/WebP wallpaper, fit modes, glass styling and adjustable background blur.
- Independent controls for native Spotify gradients.
- Capsule mini-player with playback controls and synchronized lyrics when available.
- Dynamic Island at the top of the screen: automatic hiding, hover reveal, two-second expansion delay and smooth transitions.
- Lightweight rendering modes; no second streaming engine.
- Repair and restore shortcuts for recovering from Spotify updates.

## Screenshots

### Glass interface and lyrics

Custom wallpaper, independent panel opacity and a personalized lyrics view.

<img src="docs/screenshots/lyrics.webp" alt="Lyrics view with a custom wallpaper" width="100%">

### Mini-player and Dynamic Island

A compact floating player with playback controls, progress and the current lyric line when available. Dynamic Island hides automatically and expands when the pointer hovers near the top edge of the screen.

<p align="center"><img src="docs/screenshots/mini-player.webp" alt="Compact floating mini-player" width="284"></p>

### Appearance editor

Customize colors, saved palettes, visual effects, opacity, blur and performance.

| Palette | Visual effects | Wallpaper and performance |
| :---: | :---: | :---: |
| <img src="docs/screenshots/palette.webp" alt="Palette editor" width="300"> | <img src="docs/screenshots/effects.webp" alt="Visual effects" width="300"> | <img src="docs/screenshots/performance.webp" alt="Wallpaper and performance settings" width="300"> |

*Actual user screenshots from a pre-release build; one image retains the DEV16.3 label. The wallpaper and music artwork illustrate customization and are not bundled theme assets.*

## Install (Windows 10/11 x64)

1. Install the desktop version of Spotify from spotify.com (not the Microsoft Store version), then launch it once.
2. Close Spotify completely, including its tray icon.
3. Download `Noctify.exe` from Releases and run it as a normal user. Follow the prompts to install Spicetify if necessary.
4. Launch Spotify using the Noctify desktop shortcut to enable the native mini-player window helper.

The installer may offer to enable standard Windows UAC if it is disabled. This requires explicit consent and a restart. It does not bypass Spicetify's administrator protection.

### Controls

- Moon icon: Noctify settings.
- Mini-player icon or `Ctrl + Alt + M` inside Spotify: floating player.
- Dynamic Island icon or `Ctrl + Alt + I` inside Spotify: top-edge island.
- Move the floating player using its header or track area.
- `Noctify Repair`: reapply customization after a Spotify update.
- `Noctify Restore`: restore the original Spotify client. This does not remove the local settings or installed dependencies.

## Build from source

Requires Go 1.23 or later and Node.js for JavaScript syntax checks. On Windows:

```powershell
node --check theme/noctify.js
node --check theme/mini.js
go build -trimpath -ldflags="-s -w -H=windowsgui" -o Noctify.exe .
```

The installer embeds the theme and both extensions. The native helper runs under the current user account. It uses Windows window events and, when the island is active, a small cursor activation check.

## Compatibility and privacy

Noctify relies on Spicetify and Spotify's changing internal UI and lyrics interfaces. Some updates may break customization. The installer can attempt repair when launched from its shortcut; it does not promise compatibility with every Spotify update. External PiP window positioning and animation depend on the Windows and Spotify versions. If external PiP is unavailable, the mini-player can open inside Spotify instead. Lyrics remain subject to Spotify availability and account access. No subscription restrictions are bypassed.

Palettes and wallpapers are stored locally. Optional Cinema diagnostics are exported to a local JSON file. The app downloads Spicetify from its official GitHub release if it is missing and uses Spotify's existing interfaces for music metadata and lyrics. Noctify does not ask for Spotify credentials. The executable is not code-signed.

## License

No license has been selected yet. Public source visibility does not itself grant permission to redistribute or modify the project. Spicetify is a separate project under its own license.
