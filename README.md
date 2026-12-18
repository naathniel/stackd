<p align="center">
  <img src="build/icon.png" alt="Stackd logo" width="120">
</p>

<h1 align="center">STACKD</h1>

<p align="center"><b>Every game. One launcher.</b></p>

<p align="center">
  A clean, glassy Windows game library that pulls all your games into one place, no matter where you got them.<br>
  Drop in any .exe, get real cover art automatically, and launch everything from one window.
</p>

<p align="center">
  <a href="https://github.com/naathniel/stackd/releases/latest/download/Stackd-Setup.exe"><b>Download Stackd for Windows</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/naathniel/stackd/releases/latest">View release notes & all downloads</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6?style=flat-square&logo=windows11&logoColor=white" alt="Platform">
  <img src="https://img.shields.io/badge/Cost-Free%20%26%20No%20Accounts-0068E8?style=flat-square" alt="Cost">
  <img src="https://img.shields.io/badge/Built%20with-Electron-47848F?style=flat-square&logo=electron&logoColor=white" alt="Built with Electron">
  <img src="https://img.shields.io/badge/License-MIT-34D399?style=flat-square" alt="License: MIT">
</p>

## Quick download & install

1. Click **[Download Stackd for Windows](https://github.com/naathniel/stackd/releases/latest/download/Stackd-Setup.exe)**.
2. Run the installer. It installs for your user account only, so there's no admin prompt, and adds Start menu and desktop shortcuts.
3. Hit **Add game** (or drop an .exe anywhere in the window) and you're set.

> Stackd isn't code-signed yet, so Windows SmartScreen may warn you the first time. Click **More info**, then **Run anyway**.

<p align="center">
  <img src="docs/screenshots/library.png" alt="Stackd library view" width="900">
</p>

## Why Stackd?

Your games are scattered across Steam, Epic, GOG, Xbox, Battle.net, Riot, and random folders full of standalone .exe files. Every store wants you in its own launcher.

Stackd puts them all on one shelf:

- **Any game, any store.** If it has an .exe, .bat, .cmd, or a shortcut, it goes in your library.
- **Looks good without effort.** Covers, banners, and logos are matched automatically from SteamGridDB.
- **Private and local.** No accounts, no telemetry, no cloud. Your library lives on your PC.
- **Out of your way.** Stackd minimizes when you launch a game and comes back when you quit. Nothing runs in the background when it's closed.

## Features

### Library & launching
- **Add anything** - Pick or drag in an `.exe`, `.lnk` shortcut, `.bat`, or `.cmd`. Shortcuts are resolved to their real target, arguments, and working folder.
- **Auto-detection** - Reads the game's name, publisher, and icon straight from the executable, and recognizes Steam, Epic, GOG, Xbox, Ubisoft, EA, Battle.net, and Riot install folders.
- **Launch options** - Per-game launch arguments, working directory, and an optional **Run as administrator** toggle.
- **Jump back in** - Your three most recent games sit at the top of the library, one click from playing.
- **Double-click to play** - Or hit the big Play button in the details panel.

### Artwork
- **SteamGridDB integration** - Search and match games, then pick covers, banners, logos, and icons from community artwork.
- **Auto-picked art** - When you add a game, Stackd finds the best match and fills in cover, banner, and logo for you. Change any of them in a click.
- **Upload your own** - PNG, JPG, WebP, GIF, or ICO for any art slot.
- **Smart fallbacks** - No art? You still get a clean color tile with the game's own icon and name.

### Playtime & stats
- **Playtime tracking** - Total time, sessions, and last played for every game.
- **Launcher-aware** - If your .exe is just a launcher that opens the real game, set **Process to track** so playtime still counts correctly.
- **Live status** - A "Playing" badge and running timer while a game is open.
- **Library stats** - Game count, total install size, and total playtime in the sidebar. Install size is calculated in the background.

### Organizing
- **Filters** - All games, Recently played, Favorites, and Hidden.
- **Collections** - Make your own groups (Co-op nights, Shooters, whatever) and move games in and out from the right-click menu.
- **Search & sort** - Instant search, sorted by recently played, name, playtime, or date added.
- **Grid or list view** - Big cover art, or a compact table with playtime and last played.
- **Remembers you** - Your last filter, sort, view, and selected game are restored every time you open Stackd.

### Quality of life
- **Right-click menu** - Play, favorite, edit, open file location, change collection, hide, or remove.
- **Keyboard shortcuts** - `Ctrl+N` add a game, `Ctrl+F` search, `Esc` close any menu or window, `Enter` to confirm.
- **Drag and drop** - Drop an .exe anywhere on the window to add it.
- **Glass UI** - Frosted panels with a background glow that shifts to match the selected game.
- **Reduced motion** - Animations turn off automatically if you have reduced motion enabled in Windows.

## Getting a SteamGridDB API key

Artwork search needs a free SteamGridDB key. It takes about a minute:

1. Sign in at [steamgriddb.com](https://www.steamgriddb.com) (Steam login works).
2. Go to **[Preferences > API](https://www.steamgriddb.com/profile/preferences/api)** and generate a key.
3. Paste it into Stackd under **Settings**, or right in the **Add game** window.

Without a key, Stackd works fine. You just upload your own artwork instead.

## Build from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/naathniel/stackd.git
cd stackd
npm install
npm start
```

To build the Windows installer and a portable .exe into `dist/`:

```bash
npm run dist
```

## Where your data lives

Your library, settings, and downloaded artwork are stored in `%APPDATA%\Stackd`. Uninstalling Stackd leaves this folder alone, so reinstalling brings everything back. Open it anytime from **Settings > Open data folder**.

## Feedback & suggestions

Have an idea? [Open a feature request](https://github.com/naathniel/stackd/issues/new?labels=enhancement) or upvote [existing suggestions](https://github.com/naathniel/stackd/issues?q=is%3Aissue+is%3Aopen+label%3Aenhancement+sort%3Areactions-%2B1-desc).

Found a bug? [Report it here](https://github.com/naathniel/stackd/issues/new?labels=bug).

## License

[MIT License](LICENSE) - Published by [naathniel](https://github.com/naathniel).

You're free to use, modify, and share Stackd, including in your own projects. Just keep the copyright notice and license text with any copy.

Artwork is provided by [SteamGridDB](https://www.steamgriddb.com) and belongs to its respective creators.
