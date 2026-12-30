# Waypoint

A personal hub for the Mac: jump to any window or tab, and keep workspaces, to dos, mail, calendar and notes in one place. It runs locally, for one person.

![Waypoint's Map in the Night City design, with sample data](docs/images/night-city.png)

## Features

- **Switcher:** Ctrl-Option-Space opens a popup over any app to jump to a window, a Chrome tab or a workspace.
- **Workspaces:** save a group of windows and tabs, close it to free memory, and open it again later.
- **Today and Calendar:** to dos, events and free time on one page. Google Calendar is read-only.
- **Inbox:** read your Gmail and flag what matters. Waypoint never sends or changes email.
- **Notes:** one blank page that saves itself, with templates. A line that ends in a date gets a due sign and shows on Today and the Calendar. Pages are markdown files in a local git repository.
- **Interview prep:** a practice log with spaced reviews, a log of probability questions, and sync with NeetCode notes in Obsidian.
- **Sync:** one page with a button for each source. By itself, Waypoint syncs mail and calendar once a day, at midnight (every 3 minutes until January 1, 2027).
- **Three designs, many colors:** switch the whole look at any time. Your data stays the same.

## Screenshots

All pictures use sample data.

| Code | Night City |
| --- | --- |
| ![Code](docs/images/code.png) | ![Night City](docs/images/night-city.png) |
| **Terminal** | |
| ![Terminal](docs/images/terminal.png) | |

## Tech stack

- **Backend:** Python, FastAPI, SQLite
- **Frontend:** React, TypeScript, Vite
- **Mac app:** Swift (WKWebView)
- **Hotkey and windows:** Hammerspoon (Lua)
- **Browser tabs:** Chrome extension (Manifest V3)

## Getting started

### Requirements

- macOS 14 or later, with the Xcode command line tools (`xcode-select --install`)
- [uv](https://docs.astral.sh/uv/) and Node.js 22 or later
- [Hammerspoon](https://www.hammerspoon.org/) and Google Chrome, for windows and tabs

### Install

```sh
git clone https://github.com/timmyhsu07/waypoint.git
cd waypoint
(cd backend && uv sync)
(cd frontend && npm ci)
make build
```

### Try it with sample data

This needs no Google account and no Hammerspoon. Open http://127.0.0.1:8797 after it starts.

```sh
cd backend
WAYPOINT_SYNC=0 uv run python -m waypoint.demo /tmp/waypoint-demo
```

### Set it up for real

1. Start the backend with `make run`, or let it start at login with `make install-agent`. It serves http://127.0.0.1:8787.
2. Build the Mac app and put it in Applications: `make install-app`.
3. Load the Hammerspoon part: add `dofile("/path/to/waypoint/hammerspoon/init.lua")` to `~/.hammerspoon/init.lua`, reload Hammerspoon and give it Accessibility access.
4. In Chrome, open `chrome://extensions`, turn on Developer mode and load the `extension/` folder unpacked.
5. For Gmail and Calendar, create a Google client as described in [docs/setup.md](docs/setup.md), then run **Connect Google** from Search.

## Usage

| Keys | What they do |
| --- | --- |
| Ctrl-Option-Space | Show or hide the switcher, from any app |
| Cmd-K | Search inside Waypoint |
| Cmd-1 to Cmd-4 | Go to a group of pages; press again for its other page |
| Cmd-5 | Sync |
| Cmd-, | Settings |
| Cmd with +, - or 0 | Zoom in, out, or back to 100%. The popup and the app keep separate sizes, and the Map has its own + and - buttons |

The popup shows your workspaces with their windows. Its look follows the design (a list in Code, boxes in Terminal, columns in Night City) and its color follows the theme; Control and Settings can change both. Cmd-[ and Cmd-] skip songs in Spotify and Cmd-P pauses. Type to search, press Enter to go to the selected row, and Cmd-K for its other actions, such as hide or close.

**Control**, at the top right of the app, changes the design, colors and size.

If the popup does not appear, choose Reload Config from Hammerspoon's menu bar icon.

## Development

```sh
make dev      # backend with auto-reload
make ui-dev   # UI on http://localhost:5173
make test     # backend, UI and Mac app tests
make lint     # ruff and oxlint
make hooks    # turn on the commit message check
```

Commit titles start with a code, such as `N10` or `ST-G54`. [docs/commits.md](docs/commits.md) explains them.

## Project structure

```
app/               Mac app (Swift)
backend/           API, sync and database (FastAPI, SQLite)
docs/              plans, decisions and guides
extension/         Chrome extension that reports tabs
frontend/          UI (React)
hammerspoon/       hotkey, popup and window control
packaging/         runs the backend at login
proposed-designs/  design drafts
site/              public page and privacy policy
spikes/            early experiments
```

## Documentation

- [Setup](docs/setup.md): tools, Google sign-in and macOS settings
- [Features](docs/features.md): every feature and its code
- [Stack](docs/stack.md): architecture and data model
- [Design](docs/design.md): look and navigation
- [Security](docs/hardening.md): threat model and safeguards
- [Decisions](docs/decisions.md): what changed and why, by date
- [All documents](docs/README.md)

## Privacy

Mail, events and notes stay on your Mac. The server listens only on 127.0.0.1, sign-in tokens live in the macOS Keychain, and Gmail and Calendar access is read-only. The one thing Waypoint can write to Google is a row in an internships Sheet you link, when you click Add. Some optional features send text to the AI model you choose; Settings, Models lists them.

## License

[MIT](LICENSE): anyone may use, change and share this code, as long as the license text stays with it.
