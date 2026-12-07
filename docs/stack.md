# Stack and data model

Decided 2026-12-02: the quickest stack, meaning the one already used in Scarlet Market, plus a Chrome-family extension.

## Pieces
| Piece | Choice | Why |
|---|---|---|
| Backend | Python, FastAPI, SQLite, uv | Same as Scarlet Market; Google and Claude calls are simplest from Python |
| Frontend | Vite, React, TypeScript | Same as Scarlet Market; the colorway CSS variables carry over |
| Map | React Flow (@xyflow/react) with ELK.js orthogonal layout | 90-degree roads and camera moves without writing a renderer |
| Browser extension | Chrome Manifest V3, TypeScript | Tabs, windows, tab groups, discard; talks to the backend on localhost |
| App window | Waypoint.app (M11): a Swift window (AppKit + WKWebView) over the same UI, every page | A normal Mac window with a Dock icon; the hotkey popup stays the switcher |
| Google | google-api-python-client, google-auth-oauthlib (installed-app flow, token stored locally, git-ignored) | Gmail, Calendar |
| Models | `backend/llm/` router (K6, K8-K10, K12, K13, docs/model-routing.md): `claude -p` on the Pro login by default, Anthropic API key and optional Ollama as backups, ChatGPT (`codex exec`) and Gemini (`gemini`) on my own logins for any job I pick them for; keys in the macOS Keychain via `keyring` | $0 extra by default; fallbacks when Pro is at its limit |
| Speech to text | whisper.cpp on the Mac, called as a subprocess | Free, on-device, no tokens |
| Dates | dateparser (Python) | Parses most spoken event phrases with zero tokens |
| HTML email | DOMPurify in the frontend | Strips sender styles and scripts before the HUD renders it |
| Scheduler | launchd job on the Mac | Morning digest and syncs |
| App shell | Phase 1: Hammerspoon webview + hotkey. Phase 2 (M11): a Swift Waypoint.app window, the hotkey only the switcher; later a Python sidecar | See docs/plan-windows-switcher.md |
| Window helper | Hammerspoon with a localhost API (pyobjc fallback) | List, minimize, hide, raise and close any app window (N3-N6); Accessibility permission |

## Keeping exact pages without reloading or signing in again (L10, L11)
- Signing in: workspaces reopen tabs in the same Chrome profile, so site cookies keep you logged in. The exceptions are sites whose sessions end when the browser closes or on their own timers; those need a login regardless.
- Exact page state: closing a tab always loses its in-page state, and reopening always reloads. So each tab in a workspace gets a park mode, chosen per tab and remembered:
  - Close: frees the most memory. Reopens with a reload, still signed in. Scroll position is saved before closing and restored after (L11).
  - Sleep: `chrome.tabs.discard`. The tab stays in a collapsed tab group, most of its memory is freed, and it reloads when clicked.
  - Keep live: the tab moves to a minimized "parked" window. Nothing reloads and nothing is lost (forms, notebooks, calls), but it keeps using memory.
- Default: Close for most tabs, Keep live for anything you flag (e.g. a half-filled application form).

## Data model (SQLite, first pass)
- `nodes` (id, name, parent id, x, y, w, h, created_at): districts and sub-nodes, user-editable (N1, N2). Replaces the fixed area list; tasks, applications and windows point at a node.
- `windows` (id, app bundle id, title, macOS window id while open, pointer: url or file or folder, node id or null for Parking lot, mode: bar, stored or closed, locked, last_seen)
- `tasks` (id, node id, title, due, status, importance, link, updated_at)
- `events_cache` (google id, calendar, start, end, title, location)
- `emails` (message id, thread id, rfc822 Message-ID, from, subject, snippet, triage, triaged_at)
- `drafts` (gmail draft id, thread id, body, updated_at, updated_where: hud or gmail)
- `applications` (company, role, track, status, open_date, verified, source_url, deadline, referral)
- `contacts` (name, company, last_contact, next_followup)
- `problems` (name, pattern, last_solved, next_review, result)
- `workspaces` (id, name, note, last_opened, last_closed)
- `workspace_items` (workspace id, kind: tab, folder, file, app, terminal; url or path, title, tab group, pinned, park_mode, scroll_y)
- `snapshots` (workspace id, taken_at, json) for history (L7)
- `runs` (K2 log: ts, job, feature id, backend, model, tokens in/out, est cost, result, error)
- `settings` (colorway, hotkeys, caps, default model, one `provider:model` spec per job, backups per job)
- `cooldowns` (provider or provider:model, kind, until) so fallbacks survive a restart
- Notes stay as markdown files, not rows (I1, M13): `<data dir>/notes/`, a local git repo the backend commits every 5 minutes when something changed and at shutdown. Backlinks and This week are read from the files on each request.
- Not stored: Spotify's state (O14) lives in memory only, pushed by Hammerspoon, and is gone after a restart until the next push. The footer timer is one settings row (`timer`).

## Repo layout (proposed)
```
backend/   FastAPI app, jobs/, google/, llm/ (K6), speech/
frontend/  Vite React app, map/, mail/, theme/ (colorways)
extension/ Chrome MV3 extension
app/       Waypoint.app, a Swift window over the UI (M11)
hammerspoon/ hotkey, switcher popup, window control
docs/      plans and decisions
```
