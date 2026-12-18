<div align="center">

<img src="build/icon.png" alt="Stackd" width="96">

# stackd

**Your whole game library, on one shelf.**

Steam, Epic, GOG, Xbox, Riot, that random .exe on your D: drive.<br>
Stackd puts them all in one good-looking launcher.

<a href="https://github.com/naathniel/stackd/releases/latest/download/Stackd-Setup.exe"><img src="https://img.shields.io/badge/Download%20for%20Windows-0068E8?style=for-the-badge&logo=windows11&logoColor=white" alt="Download for Windows"></a>

<img src="https://img.shields.io/github/v/release/naathniel/stackd?style=flat-square&label=version&color=4CC9FF" alt="Latest version">
<img src="https://img.shields.io/github/downloads/naathniel/stackd/total?style=flat-square&color=0068E8" alt="Downloads">
<img src="https://img.shields.io/badge/license-MIT-34D399?style=flat-square" alt="MIT license">

<br><br>

<img src="docs/screenshots/library.png" alt="Stackd library" width="900">

</div>

<br>

## How it works

| 1. Drop it in | 2. It figures it out | 3. Art fills itself in | 4. Play |
| :-- | :-- | :-- | :-- |
| Drag any `.exe`, shortcut, `.bat` or `.cmd` onto the window. | Name, publisher, icon and store are read straight from the file. | Cover, banner and logo are matched from SteamGridDB. | Double-click and go. Stackd gets out of the way while you play. |

## What you get

**A library that actually looks good.** Frosted glass panels, real cover art, and a background glow that shifts to match whatever game you have selected.

**Every launcher, one place.** Stackd doesn't care where a game came from. If it runs, it goes on the shelf. Shortcuts are resolved to their real target, arguments and working folder automatically.

**Playtime that's right.** Tracks total hours, sessions and last played. If your .exe is only a launcher, point Stackd at the real game process and the hours still count.

**Your way of sorting things.** Favorites, hidden games, and your own collections. Search instantly, sort by recent, name, playtime or date added, and switch between cover grid and compact list. Stackd remembers where you left off.

**Per-game launch control.** Custom launch arguments, working directory, and run as administrator, all per game.

**Nothing in the background.** No accounts, no telemetry, no tray service. Close Stackd and it's gone.

## Keyboard

| Keys | Does |
| :-- | :-- |
| `Ctrl` `N` | Add a game |
| `Ctrl` `F` | Search your library |
| `Enter` | Confirm the open window |
| `Esc` | Close any menu or window |
| Double-click | Play |
| Right-click | Favorite, edit, collections, hide, remove |

## Setting up artwork

Stackd pulls art from [SteamGridDB](https://www.steamgriddb.com), which needs a free API key:

1. Log in at steamgriddb.com (your Steam account works)
2. Open [Preferences, API](https://www.steamgriddb.com/profile/preferences/api) and generate a key
3. Paste it into Stackd's **Settings**, or straight into the **Add game** window

No key? Upload your own images for any game, or let Stackd use a clean color tile with the game's icon.

## FAQ

<details>
<summary><b>Windows says it protected my PC. Is Stackd safe?</b></summary>
<br>
Stackd isn't code-signed yet, so SmartScreen flags it the first time. Click <b>More info</b>, then <b>Run anyway</b>. The full source is right here if you want to check it or build it yourself.
</details>

<details>
<summary><b>Does it replace Steam or Epic?</b></summary>
<br>
No. Stackd launches the game's own executable. If a game needs its store running (most Steam games do), that store still opens in the background like it normally would.
</details>

<details>
<summary><b>My playtime isn't counting.</b></summary>
<br>
Some games start through a small launcher that closes right away. Open <b>Edit</b> on the game and set <b>Process to track</b> to the real game's exe name, for example <code>GTA5.exe</code>.
</details>

<details>
<summary><b>Where is my library saved?</b></summary>
<br>
In <code>%APPDATA%\Stackd</code>. Uninstalling doesn't touch it, so a reinstall brings everything back. You can open it from <b>Settings, Open data folder</b>.
</details>

<details>
<summary><b>Does it need admin to install?</b></summary>
<br>
No. It installs for your user only, with Start menu and desktop shortcuts, and shows up in Apps & features for uninstalling.
</details>

## Build it yourself

Needs [Node.js](https://nodejs.org) 20+.

```bash
git clone https://github.com/naathniel/stackd.git
cd stackd
npm install
npm start          # run it
npm run dist       # build the installer into dist/
```

## Bugs & ideas

[Open an issue](https://github.com/naathniel/stackd/issues/new) for anything broken or anything you want added.

## Credits

Built with [Electron](https://www.electronjs.org). Icons by [Lucide](https://lucide.dev). Artwork from the [SteamGridDB](https://www.steamgriddb.com) community. Fonts are [Inter](https://rsms.me/inter/) and [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk).

<br>

<div align="center">
<sub>MIT licensed. Made by <a href="https://github.com/naathniel">naathniel</a>.</sub>
</div>
