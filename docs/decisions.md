# Decisions

Newest at the bottom. Each entry: date, decision, reason.

## 2026-12-02
- Build the app myself (own code, Google Calendar and Gmail APIs, SQLite, local scheduler) instead of a Claude artifact app. Reason: learning and full control.
- Working name `hsu-board` (renamed to Waypoint on 2026-12-03).
- Instruction file is AGENTS.md, not CLAUDE.md. Reason: Codex, Cursor, Copilot and Gemini CLI read it too, and Claude Code reads it when no CLAUDE.md exists.
- Deterministic work happens in code; the model is only for judgment or writing. Reason: tokens, speed and testability.
- Models: Haiku 5.5 by default, Sonnet 5.5 for reply drafts and chat, no Opus.
- LLM backend: `claude -p` on my Pro login by default; API key only if Pro limits get in the way. Reason: the API is prepaid, credits expire after a year, and normal usage is about $0.02/month, so most of any purchase would expire unused.
- Log every model call and scheduled job (K2), with a daily token cap. Reason: replace estimates with real numbers and catch runaway bugs.
- Email access is drafts only. The app never sends.
- Notes are markdown files, not a block editor.
- Added Workspaces (section L) as a core idea: saved groups of windows and tabs, reopened instantly, closed to free memory, with a "where I left off" note. Workspaces save pointers, not in-app state.
- Design direction "Grid City" (docs/design.md): home screen is a mind map drawn as an angular cyberpunk-style city map with 90-degree roads, navigated by driving between nodes. Retrofuturist HUD style using the Orbital HUD and Scarlet Market palettes and fonts. Reason: one visual system across my projects, and a stable spatial map is easier to navigate than a list.
- Design drafts moved closer to Scarlet Market (its top bar, mission-time bar, tagged panels, red accent, teal and amber signals). Three drafts on a design canvas: A city overview, B district close-up while driving, C console layout arriving at a workspace. Canvas: https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF
- Four colorways (Orbital, Arasaka, Tokyo monotone, Scarlet) switchable in the top bar, all driven by CSS variables. Table in docs/design.md.
- Saved the design drafts and colorways to proposed-designs/ (proposed-designs.md plus canvas source files).
- Gmail and Calendar plan (docs/plan-email-calendar.md): read and reply in the HUD with a one-click Original toggle to the existing Gmail tab; drafts sync both ways. Calendar stays the real Google Calendar tab; events added by voice, with on-device speech to text, a date parser first and Haiku only as fallback.

- Browser extension: Chrome-family only (answered 2026-12-02, 8:45 PM). Safari is out.
- Stack: the quickest stack, with the ability to keep exact pages without reloading or signing in again for some pages (answered 2026-12-02, 8:47 PM). Chosen: Scarlet Market's stack (FastAPI, SQLite, Vite React TypeScript) plus a Chrome MV3 extension; details in docs/stack.md. Exact pages handled by per-tab park mode (L10: Close, Sleep, Keep live) and scroll restore (L11); logins carry over through the Chrome profile's cookies.
- v1 grows to 19 features with L10.

- Districts become user-editable nodes (N1, N2): add RealTorch, keep Research and Internships separate, nest or promote nodes.
- Windows are organized, not replaced (N3-N6): Waypoint lists every Mac window, I file each into a node, and each window is On bar (left in its macOS Space), Stored (hidden, live), or Closed (pointer saved), with an optional Lock. macOS Spaces and the window bar keep working as they do now. Reason: no public API moves windows between Spaces, and I want my existing setup intact.
- Window helper: Hammerspoon with a localhost API. v1 grows to 23 with N1, N3, N4, N5.

- Tokyo colorway now uses the Tokyo editor syntax colors (lavender blocks, lime route, teal roads, amber alerts) instead of all-teal.

- Waypoint is its own hotkey switcher (N9): search, Enter focuses the window and macOS moves to its Space. Cmd-Tab and Mission Control stay. Window tracking is event-driven through Hammerspoon (N10).
- App shell (K7): Chrome app window + launchd backend + Hammerspoon hotkey for v1; Tauri .app later. Not Electron (memory).
- Optimizations (section O): local-first SQLite reads, rules before model with learning from corrections, batched calls, a zero-token template digest by default, eval sets for accuracy, performance budgets.

- Switcher borrows Raycast's model (section P, docs/raycast-notes.md): provider interface, action panel, push/pop navigation, frecency, fallback commands, script commands, aliases, menu bar readout, auto-store. P1 and P2 join v1.

- The switcher is built in-house, working like Raycast (hotkey, type, arrows, Enter drills in, Cmd-K actions, Esc back), in the Grid City look and colorways. Not a Raycast extension. Prototype: canvas board D.
- Development plan: docs/dev-plan.md, prototype done by Sunday Dec 6 night.

- Ready to build (2026-12-03): setup checklist, five spike scripts, session prompts per block, friction log. Spike hotkey Ctrl-Option-Space to avoid Raycast's Option-Space.

- Renamed the project from hsu-board to Waypoint (2026-12-03). Folder ~/Programming/waypoint, design canvas retitled "Waypoint Grid City drafts", brand mark in the drafts now reads Waypoint, CLI quick add is `wp add`, switcher alias `wp`.

- Private Mac app plan (docs/packaging.md): stage 1 launchd agent + Hammerspoon at login + Chrome-installed app; stage 2 Tauri Waypoint.app in /Applications as a menu bar app with a Python sidecar, signed with a free Apple Development certificate so permissions persist across rebuilds. No App Store, no paid developer account.

- Signing: free Apple Development certificate only; no paid developer program or notarization (2026-12-03). Packaging stage 1 lands Sunday evening; stage 2 (Tauri Waypoint.app) is next week's first item.

## 2026-12-03
- Milestones M0-M7 replace the day-by-day schedule (docs/dev-plan.md); dates stay as targets. Claude builds every milestone; I answer questions and do what only I can (permissions, my accounts). Reason: faster than one session per evening block, same order and cut lines.
- Git: milestone work on the `prototype` branch, one commit per feature ID; `main` fast-forwards when a milestone's "done when" passes.
- Google account: my Gmail account (my productive professional account; its address is in `google-account.txt` in the data dir, or comes from the stored sign-in). Its Gmail and Calendar tabs live in Chrome's "Timothy" profile (Default), where it is Google account index 1; the extension goes in that profile.
- OAuth app published for personal use without Google's review, not left in Testing. Reason: Testing mode expires refresh tokens after 7 days. Cost: a one-time "Google hasn't verified this app" screen; 100-user cap.
- Google Cloud has enforced 2-Step Verification for console access since 2026-01-29; timmyhsu07 needs it on (and the Cloud terms accepted) before the OAuth client can be created.
- Hotkey: Ctrl-Option-Space. Raycast keeps Option-Space.
- K7 phase 1 shell: a Hammerspoon webview that joins every Space, instead of a Chrome app window. Reason (S2): 6 of my 7 Spaces are full-screen apps, and the Chrome app window can only live on the desktop Space, so opening it pulled me off whatever I was in; the webview shows on the current Space in 2-4 ms. Packaging stage 1 drops the Chrome "Install page as app" step. Tauri (stage 2) keeps the same behavior with a window visible on all Spaces.
- Window inventory (N3): startup sweep through every Space, rescan of the current Space on each Space change, window events, and Chrome windows from the extension. Reason (S1): Accessibility only reports the current Space's windows.
- K6 Pro backend runs `claude -p` with `--safe-mode --tools "" --strict-mcp-config --no-session-persistence`. Reason (S5b): ~1.5K instead of ~40K input tokens per call, 30% faster, same answer.
- Colorways: Scarlet's values come from the table in docs/design.md. The canvas CSS for Scarlet (and Orbital's `--hot`) refers to itself (`--bg:var(--bg)`), which renders no color.
- Paths: data in `~/Library/Application Support/Waypoint/` (outside the repo), logs in `~/Library/Logs/Waypoint/`. Ports: backend 8787, Hammerspoon helper 8788, both 127.0.0.1 only; Vite dev 5173.
- Each milestone's plan (M2-M7) waits for my review before it is built; M1's plan was approved as written. Reason: I want to see each milestone's scope before code is written.
- K7 shell opens with `hs.focus()` after showing the webview, keeping it at modal-panel level. Reason (M1 check): `bringToFront(true)` raises it to screen-saver level, above menus and input-method candidate windows, and focusing through `hswindow()` cost 30-50 ms per open; now 3-9 ms.
- M2 changes from the spec. Enter goes from the page straight to Hammerspoon through the webview's message handler, not backend to a helper on port 8788; M2 opens no port 8788. Reason: the UI already runs inside Hammerspoon (S2), so no local port a web page could use to move windows, and two fewer HTTP hops. Window scans re-read the whole visible Space and push it (150 ms after window events, at most 1 s behind in a burst; 300 ms after Space changes) instead of per-event diffs; the next push corrects a missed event. A closed window's row is deleted until N5 and N4 turn deletion into a mode change.
- Window sweep: flipping through every Space runs once per Hammerspoon process (login, relaunch) and on command (`waypoint.windows.sweep()`, or Sweep in the switcher), never on a reload or a timer. It replaces only the Spaces it reached, and every push drops rows on Spaces that no longer exist. Scans pause while the screen is locked. Reason: a sweep switches Spaces on screen, about 1 s each; Accessibility sees only the visible Space (S1), and no windows at all while locked.
- Hotkey stays Ctrl-Option-Space. macOS binds the same keys to "Select next source in Input menu" (on here, U.S. + Pinyin); Hammerspoon gets the key first and the input source does not change (10 of 10 presses). Ctrl-Space and the Globe key still switch sources. Keys pressed while Pinyin is composing belong to the input method: Enter commits the text into the box, and Waypoint neither jumps nor hides.
- K7 shell is a non-activating panel (like Spotlight) and no longer calls `hs.focus()`; this replaces the M1 entry above. Reason (M2 check): activating Hammerspoon pulled me off a full-screen Space to the Space where the HUD was last shown. The panel takes keyboard focus without activating any app and opens on whatever Space I'm on in 15-48 ms. Clicking outside hides it. Enter focuses the window from a timer, outside WebKit's message callback, where focusing raised the window without moving to its Space.

- Model usage follows Roamies' design (docs/model-routing.md): connected accounts (Claude Pro via Claude Code by default, Anthropic API key, optional Ollama), one `provider:model` per job with backups, error classification with cooldowns and automatic fallback, per-call usage log. Own Python implementation; Roamies is AGPL-3.0, so no code is copied. K8, K9 join v1; K10 picker UI after.

- Interface uses plain words (Categories, To do, Stats, Unsorted…; table in docs/design.md). Themes cut to Orbital (default), Arasaka, Tokyo; Scarlet dropped. Freeform wordmark font with four choices (default Permanent Marker). Timer in the bottom-right of the status bar (O10). New project in VS Code (N11, v1). Applied to every board on the design canvas (2026-12-03).

- Two dense, serious Ice drafts (Terminal, Poster) on the same layout as the Overview; their colors become themes Ice · Terminal and Ice · Poster on every board. Theme moved from the top bar to a Settings panel under Search (theme, wordmark, timer, scanlines). More design work waits until core features run (2026-12-03).
- Ice drafts rebuilt as brutalist data sheets: hard ruled grid, numbered sections, dense tables, map rulers, Log panel, bracket toggles, IBM Plex Mono body with VT323 / Archivo numerals. Dropped pixel tags, check chips, starburst and soft panels as too playful (2026-12-03).
- Alternate direction G · Code hub: a code-editor hub like timothyhsu.dev with an ASCII map, terminal and status bar; Gasoek One display font; barcodes removed; density reduced; left bar kept; five themes rebuilt on the portfolio's tokens; every control works. Full spec for external tools in docs/design-brief.md (2026-12-03).
- Current direction is Terminal: draft E rebuilt with ASCII rules and logo, boxes on the map, Stats as a list, a token usage chart instead of the wave graph, a memory chart for all categories, a board per category (Internships board = pipeline, to-do = applications) with per-window memory, and four themes: Orbital (default), Ice (Ice Poster colors), Scarlet, Tokyo. G (code hub) removed and archived; barcodes removed (2026-12-03).
- Terminal revised: modular map (drag, resize, add, rename, delete boxes; live connectors; Research always exists; Clubs and Workspaces removed), To do on the left with an add field, Control [+] at the top right with icon panel toggles and settings, footer with time, date and timer only, header without next event or Chinese text, Today hub in plain type linking to the Today page. Drafted 8 more pages in the same style: Today, Inbox, Calendar, Tracker, Prep, Notes, Models, Switcher (2026-12-03).

## 2026-12-04
- M3 changes from the spec. Unsorted is the view of windows with no category, not a stored category. A window that closes keeps its row (Closed, with its category, lock and pointer) only when it is filed or locked; an unfiled, unlocked one is forgotten. A Closed row comes back, same row and category, when a window of the same app opens with the same pointer or title, which is how filing survives quitting an app, a backend restart and a Hammerspoon relaunch. Reason: filing is the state worth keeping, and unfiled Closed rows would crowd search.
- Pointers (what reopens a Closed window): the window's AXDocument when it is a file, http or https URL (Chrome's front tab, native document apps); a VS Code window points at the ~/Programming folder its title names; anything else gets no pointer. Reason: Electron apps expose an empty AXDocument.
- Store minimizes the window; windows of a hidden app also count as Stored. A full-screen window leaves full screen, waits 1.5 s, then minimizes, and Focus brings it back to full screen. Reason (M3 check): isFullScreen() turns false at once, and the end of the exit animation undid a minimize asked for during it.
- Close presses the window's close button, so the app can still ask to save; it never quits the app.
- Switcher root lists categories (then Unsorted), windows, then commands; a blank query still starts on the second window. Enter opens a category (P3); Esc goes back, then clears, then hides. Cmd-K (or Ctrl-K) opens the selected row's actions (P2), and while it is open letters run actions, so an input method such as Pinyin never starts composing them. Locked windows refuse Store, Close and Forget.
- Milestones after M3. M4 adds the Terminal look for the switcher to Chrome tabs. The model router (K6 router, K8, K9) is its own milestone, M7, after Today, and Finish becomes M8. Reason: no prototype feature calls a model before Today, and the Terminal look replaces the M1 look the switcher still has.
- The app says Box, not Category (Boxes, Move to box, New box), as the Terminal drafts do; design.md's plain-words table matches. Code, tables and API paths keep the name node. Reason: the newest drafts use box everywhere.
- Top bar is Map, Workspaces, Inbox, Calendar, Prep, Notes, Models. Tracker page removed; the pipeline lives in the Internships workspace. New Workspaces page lists every workspace (the non-map view). Notes opens on this week's page with a week to-do list. Reason: a separate Tracker duplicated the Internships workspace.
- Chrome tabs (L2) stay in memory only, never in SQLite or a log. The extension sends the whole list on every connect and after each change (200 ms debounce), so a backend restart loses nothing it can't resend. Reason: titles and URLs are personal, and the list is cheap to resend.
- The extension's ID is pinned by a `key` in its manifest, and the tab socket accepts only the Origin chrome-extension://<that ID>; a new connection replaces the old one. Reason: any local web page could otherwise open the socket and read or steer tabs.
- Jumping to a tab is two steps: the backend asks the extension to make the tab active and its window focused (waiting up to 2 s for the answer), then the page has Hammerspoon hide the HUD and activate Chrome. Reason: Chrome focuses its own window but does not switch Spaces; activating the app does (M3 friction). Live: 474 ms from Enter to a background tab in a full-screen window, 460 ms to a desktop window, each including the Space switch.
- Themes are switcher commands (type `theme`) until Control [+] exists; the header buttons are gone. The switcher uses the T-Switcher draft's four themes, Orbital (default), Ice, Scarlet and Tokyo, which replace the earlier Orbital, Arasaka, Tokyo cut. Reason: the Terminal drafts are the current direction and define all four.
- With a query, result groups are ordered by how well their first row matches (P1); with no query they stay Boxes, Windows, Tabs, Commands. Reason: a tab or command that matches best should not sit below a long window list.
- Tab actions in M4 are Focus (Enter), Close (C) and Copy link (U). Tabs show only at the root and only with a query, at most 50. Reason: an empty root stays short; moving tabs into boxes waits for tab boxes later.

## 2026-12-05
- Hardening is the final milestone, MF. It comes after M8 and after every later feature, and is specified in docs/hardening.md with feature IDs Z1-Z17. Each item has a reason, the change and a check. MF ends with an 8-day soak, then the `v1.0` tag. Reason: it hardens the finished app once instead of a moving target. A few rules that cost little now and a lot to retrofit hold from today (AGENTS.md, hardening.md section 0). M8 writes the LaunchAgent from the Z10 template.
- No weekly re-verification:
  - Google stays In production (unverified), and `invalid_grant` shows a one-click Reconnect instead of retrying.
  - No Apple provisioning profiles.
  - Waypoint never needs Screen Recording (macOS 15 re-asks monthly).
  - Keychain items are read through `/usr/bin/security`, so Python upgrades don't prompt.

  Reason: Testing status expires refresh tokens after 7 days, free Personal Team profiles expire after 7 days, and Python `keyring` ties Keychain access to the Python binary.
- Signing for Waypoint.app: a self-signed local code-signing certificate ("Waypoint Local Signing", 10 years). It replaces the free Apple Development certificate. Reason: same cost, but no Apple ID or Xcode, no yearly renewal, no 7-day profiles. The Accessibility grant survives rebuilds because the designated requirement names the certificate.
- Local access control:
  - a per-install API token on every `/api` route and on the UI socket; the UI gets it from Hammerspoon through a URL fragment;
  - the extension is paired once, approved in the UI;
  - the 8788 helper listens on localhost only and requires the token.

  Reason: requests with no Origin are allowed for Hammerspoon and curl, which also admits sandboxed apps and other accounts. Any client can forge an Origin header. `hs.httpserver` listens on every interface by default.
- Secrets: the Google refresh token and the Anthropic API key live in the login Keychain; `token.json` is migrated, then removed. The Desktop client file stays at 0600. Reason: it keeps the token out of file copies (Time Machine, backups, git, sync). Unsandboxed malware running as me is out of scope, as hardening.md states.
- Gmail access goes through one client with a method allowlist, and scopes are added incrementally. Reason: `gmail.compose` also allows sending, and Google has no drafts-only scope.
- Disk and memory limits:
  - logs: rotating, 30 MB in total, with redaction;
  - SQLite: `synchronous=NORMAL` with a WAL size limit; run_log kept 180 days, then rolled up by day; Gmail headers kept 90 days and bodies never stored;
  - backups: nightly `VACUUM INTO`, 7 daily and 4 weekly copies;
  - the backend exits above 1 GB of memory, and launchd restarts it.

  Reason: SQLite writes are tiny for an SSD (about 30 GB a year); unbounded logs and tables were the real risk.
- Cost guards:
  - Claude Pro first, with the daily token cap, per-job caps and a circuit breaker;
  - API fallback limited by a Console spend limit with auto-reload off, an app-side daily spend cap and `--max-budget-usd`;
  - no billing account on the Google Cloud project.
- LeetCode prep (H1), planned in docs/plan-prep.md:
  - attempts from an extension content script on leetcode.com/problems, a daily public GraphQL sync (`recentAcSubmissionList`, no cookie) and manual add;
  - SQLite problems, attempts and reviews; review steps at 1, 3, 7, 14 and 30 days, at most 5 due a day.

  Reason: read-only, zero tokens, and the session cookie is never stored. The extension gains one content-script match and the `storage` permission, both pinned by a manifest test.
- M5 changes from the spec (plan: docs/superpowers/plans/2026-12-05-m5-google-and-the-app-frame.md):
  - The app frame (K7) comes with M5: header, page nav, page, footer, and the M2-M4 switcher as a palette over the page (the hotkey or ⌘K). The done-when "Today shows real events" became "the Calendar page shows this week's real events with free time, today marked"; the Today page is M6.
  - The nav shows built pages only (Inbox, Calendar). Control [+] and the footer timer wait for their milestones; themes stay palette commands.
  - Inbox filters are All and Unread (Needs reply and FYI need triage, C1, after the router in M7), and there is no Reply column until drafts (C7).
  - Calendar sync refetches a window, Monday of last week to 5 weeks ahead, instead of using a sync token: Google refuses a sync token together with a time range, and without a range recurring events expand without bound.
  - The refresh token is in the login Keychain from the start (Python keyring); the Desktop client JSON is in the data dir. MF (Z5) still moves Keychain reads to `/usr/bin/security`.
  - The Calendar page has no voice or typed add (B5, B6 later); its right column shows the free time left today and the next event.
  - The reader shows a message's text/plain part when it has one, else its sanitized HTML.
- M5 keeps the bodies of threads opened in the reader in SQLite, so a thread opens again in under 10 ms. This conflicts with MF's "bodies never stored" (Z12), which decides it then.
- Original (C6) and Google Calendar (B4) go through the extension's show command. It finds the most recently used Gmail tab whose title names my account, keeps its /mail/u/N/ path (so the same account) and sets the hash to `#all/<thread id>`; with no such tab it opens /mail/u/<account>/#all/<thread id> in the last focused window. Google Calendar is found or opened the same way, without a hash. Then Hammerspoon activates Chrome. Live: O to Chrome on the thread in 454 ms; Google Calendar in 766 ms (it opened a tab). The Message-ID search link (`#search/rfc822msgid:`) stays as a fallback and wasn't needed. Reason: the signed-in tab keeps Gmail's own state, and a URL with the account picks the right account.
- Mail is the most hostile input Waypoint shows:
  - HTML parts go through DOMPurify with an allowlist: no scripts, handlers, forms, frames, SVG, styles, classes or ids; links only http, https and mailto.
  - Remote images wait for Load images, and then load only over https.
  - Links open in the default browser; the webview never navigates off its own origin.
  - The UI is served with a CSP: `default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'`.
- K1 sign-in uses Waypoint's own loopback receiver on 127.0.0.1 (a random port), which waits up to 10 minutes and ignores stray connections. Another account is refused and its new token revoked; a reconnect revokes the token it replaces (changed 2026-12-07: no revoke on reconnect, see G2). Reason: the library's receiver served a single connection and failed with "localhost refused to connect".
- The consent screen's home and privacy links point at a two-page static site in `site/`, deployed on Vercel. Reason: the consent screen asks for them.
- Visual checks run against the demo server (`python -m waypoint.demo`, port 8797) with synthetic mail and events, never the real inbox; the demo's own account is me@example.com. Reason: screenshots get shared.
- Both pages stay mounted; the palette opens over them, and the last page is kept in settings (`page`). Esc on a page hides Waypoint. After a hand-off to Chrome, the next show returns to the page without the palette.
- M6 changes from the spec (plan: docs/superpowers/plans/2026-12-05-m6-today.md):
  - Today's email section shows unread mail, not "needs reply": needs-reply comes from triage (C1), which waits for the router (M7). Same call as the M5 Inbox filters.
  - No Review problem or Stale sections yet: they need the LeetCode log (H1) and the tracker (G1-G3). No Plan buttons on free blocks (A3 needs calendar write access and isn't in v1) and no focus timer (O10 is in no milestone).
  - To dos are typed as one line and parsed by code: Today's add field (D2's field, without its hotkey or `wp add`), a click on a to do's label to edit the same line, and in the palette a TO DO group and an Add to do fallback that always comes last.
  - A to do's area is its box (D1's areas are the boxes made in M3). Deleting a box keeps its to dos, with no box.
  - The first show of each local day, and the first after the UI loads, lands on Today with the palette closed (the morning digest). Later shows keep M5's rule: the palette over the last page.
  - Top 3 is the three highest-scoring open to dos. A checked one leaves Top 3 and shows under To do as done today; its [X] reopens it.
- Priority (D4) is a fixed formula in code, an integer: due points (no due 0; overdue 100 + 5 per day late, up to 10 days; else 100 - 12 per day left, not below 0), plus importance (low 0, normal 15, high 30), plus days since last touched (2 a day, up to 20). Ties: earlier due, then older, then lower id. Hot (drawn in the accent): overdue, due today or tomorrow, or high importance. Reason: predictable, testable and free.
- The typed line reads trailing tokens only, at most one of each kind, so a title can hold words like "sat". A weekday is the next one, today included; M.D and M/D land within 60 days back to 305 ahead. An edit shows an overdue date as M.D, so saving keeps it. Reason: one field, no form, and the preview under it shows what was parsed before Enter.
- M6 live check (2026-12-05, real data, no keys typed): the first show after a reload landed on Today with the palette closed, in 8.3 ms. Top 3, deadlines, mail rows and the unread count matched `GET /api/today`. `GET /api/today` took 3.3 ms median (7.2 ms max) over 20 calls. Page switches took 1-2 ms. During the check the only runs were one Gmail and one Calendar sync, so zero model calls.
- M7 changes from the spec (plan: docs/superpowers/plans/2026-12-05-m7-model-router.md):
  - Ollama is a third, optional account (127.0.0.1:11434). It isn't installed here, so it shows Not running. The built-in job orders leave it out; the picker can add its models as a backup.
  - The API key is saved in the login Keychain through `/usr/bin/security` (service `waypoint`, account `anthropic-api`), never in a file or env; model-routing.md said Python `keyring`. `ant auth login` profiles aren't used: they are files.
  - The job picker (K10) and the cap's − 10K and + 10K (K2) are built. Each job's order and the cap are saved in settings over the built-in ones, and Reset brings a job's back. The cap is 10K to 1M in steps of 10K and counts from the next call. Left for later: one default model for every job, "use sonnet" in chat (J1), the 14-day history (K11) and the status panel (O6).
  - Runs never hold a prompt or a reply: a router row's result is `ok`, and an error is the provider's message, clipped.
  - The API spend cap (Z16) is here now: $0.25 a day by default (`WAYPOINT_API_DAILY_USD`). The 3-failures breaker waits for MF.
  - A 7th error kind, `output` (a refusal, a cut-off or bad reply, the per-call budget), sets no cooldown and moves to the next model; a call stops after 2. Busy (529) cools down only the model.
  - Sonnet API calls ask for server-side fallbacks (`fallbacks: "default"`); Haiku has none.
  - No feature calls the router yet, apart from Test. Test runs even during a cooldown, and a pass clears its account's cooldowns.
- `claude -p` gets 256 output tokens over a job's cap when it returns JSON, because it wraps the answer in a tool call: 52 and 131 output tokens for `{"ok": true}`. Its "exceeded the N output token maximum" error is an `output` failure, not an outage. Reason: the first live Test failed at the Test job's 50-token cap and put Claude Pro in a 2-minute cooldown.
- M7 live check (2026-12-05, real data, no keys typed): migration 6 ran; the database from before it is kept as `waypoint.pre-m7.db` in the data dir. The Claude Pro Test passed in 1.9 s: 2 tokens in, 52 out, 734 read from cache and 739 written, $0 extra. The API Test said no key; Ollama said not running. With a fake `claude` at its session limit and no key, a call raised NoModelAvailable naming both ("Claude Pro at its limit until 19:22; Anthropic API: no key"), and a new process still saw the cooldown. Triage's order was swapped, read back and reset; the cap went +10K and back; no setting was left behind. The only new runs were 4 Test rows and syncs.
- Orbital keeps amber as the main frame (text, rules, box headers, bars, logo with no gradient). Green, red and orange from the Orbital HUD portfolio are accents only: some stats (free time green, tokens orange, inbox red), Start green and Sleep red buttons, red section numbers, urgent rows, the orange route. The background is the portfolio's violet-black. The other themes are unchanged. Reason: the first pass made orange the frame and gradient-filled the logo; I want the yellow frame with color accents.
- Boxes have their own colors, like the project belts on timmyhsu07.github.io (Research red, Internships green, Prep orange, Classes cyan, Projects blue, then magenta). The color shows on the box header, border, hub line, board, the left column lists and the Workspaces list. It's stored as a slot (`--c1`…`--c6`) that each theme defines, and `◐` cycles it. Urgent rows switch from a red fill to `!`, a red left bar and red text, and boxes no longer turn red. Reason: red boxes read as alarms, and a color per box makes a box recognizable everywhere.
- Final themes: four, one color family each. Mono (white, gray, black, with no other color) is the default. Ice is blue and navy. Arasaka (renamed from Scarlet) is red, with navy and teal only in charts and numbers. Orbital is amber with color accents. Tokyo is dropped. Reason: one default that stays calm, and alternatives that look clearly different from each other. The intermediate passes (multicolor Arasaka, grayscale-navy Arasaka, Mono with neon red) were tried and replaced the same day.
- Arasaka accents: navy is the accent color, and the capacity and load bars (Boxes, Memory, RAM, done, jobs) are navy instead of red. Teal is reserved for graphs (the token chart) and urgent text (urgent marks, inbox replies). Red stays the main color.
- Arasaka is now one red (`#e34c52`), one navy (`#4f6dcc`, a step darker than `#5f7fd6`) and neutral grays and white. Teal, pinks and warm grays are gone. Each color has one job everywhere: red for the frame, selection and urgent stats; navy for charts, bars, events and the secondary button; grays for text, lines and the remaining boxes. Box strips can set their own text color (`--cN-fg`), so the navy and dark-gray boxes get white text. Reason: the multi-tint version looked inconsistent.
- Stat numbers use one color in every theme (`--bright`: white in Mono, Ice and Arasaka, bright amber in Orbital). The per-stat tokens (`--st-good`, `--st-warn`, `--st-hot`) are gone, including Orbital's green free time, orange tokens and red inbox. Reason: I want the numbers consistent; the label says what each one is.
- Orbital shows box colors only on the map and boards. The left column and the Workspaces list use amber for box marks. Reason: the colors belong to the map; the rest of the frame stays amber.
- Ice uses the same black background as Mono (`#0a0a0a`, sides `#050505`) instead of navy-black. Panels, lines and rules stay navy. Reason: Mono, Ice and Arasaka share one dark base.
- Arasaka is shades of red only again: main red `#e34c52`, light red `#ff8a8f`, mid and deep reds for bars, the chart, Sleep and Park, and five reds for the boxes. Navy is removed. The black background, neutral text and white stat numbers stay. Reason: I want Arasaka to read as one red theme.

## 2026-12-06
- M8 changes from the spec (plan: docs/superpowers/plans/2026-12-05-m8-finish.md):
  - The LaunchAgent is the Z10 template, filled and installed by `packaging/install-agent.sh` behind `make install-agent`, `make restart-agent` and `make uninstall-agent`. Install refuses a venv that can't import the app ("cd backend && uv sync") and refuses while another Waypoint holds 8787. `make run` and `make dev` refuse while the agent runs.
  - The Hammerspoon watchdog is built now (packaging stage 1 asks for it; Z10 files it under MF). It only reports: 2 failed checks in a row give one notification and the fallback page; a passing check reloads the UI, also after a page that failed to load at login. The rest of Z10's app behavior (port-taken back-off, the 1 GB exit) and log rotation (Z13) wait for MF.
  - Friction fixed: Done in the palette goes back to the root (D1); a Chrome tab beats its own Chrome window on a tie (P1, `GROUP_ORDER`); quick cap clicks step from the last cap asked for and save in order (K2); the Models footnote says how the order works (K8); `ruff format --check` is in `make lint`.
  - Map (N1) is read-only: boxes on a grid of 300 x 200 px cells around the Today hub, in rings, the hub in the middle column. Roads are horizontal and vertical and run in the gaps between boxes (up to three turns), so no road runs under a box; the plan's one-turn roads did. A box with open to dos, and its road, take the route color. The demo now has 16 made-up windows.
- O9 numbers (2026-12-06, this Mac, real backend under the LaunchAgent):
  - Search: median 0.36 ms, max 1.21 ms per keystroke over 27 keystrokes, at 5x this Mac's data (10 boxes, 200 windows, 300 tabs, 300 mail threads, 100 to dos). Budget 20 ms. The vitest test keeps it.
  - Hotkey to visible, 20 shows: `shell.show()` median 4.6 ms, max 8.7 ms; the page's paint median 50.5 ms, max 130 ms; show to painted median 55 ms, max 137 ms. Budget 100 ms: the median holds, the slowest show doesn't (left for MF or a follow-up: find which show it is).
  - Switch, TextEdit test windows: same Space median 20.3 ms, max 22.2 ms (10 jumps); another Space 19.7 ms until the window is frontmost (2 jumps; the Space animation runs after). Budget 300 ms. No jump missed.
- Recovery (2026-12-06): `kill -9` of the agent's backend: `/health` answered again after 8.5 s with a new pid. `make restart-agent`: one failed watchdog check, then fine, no notification. `launchctl bootout`: two failed checks, then down, one notification and the fallback page; after `make install-agent` the next check reloaded the UI. Under launchd the Claude Pro Test passed (54 tokens, 2.4 s), Google stayed connected and a sync succeeded.
- M9 changes from the spec (plan: docs/superpowers/plans/2026-12-06-m9-prep.md; H1, H2, H4):
  - No LeetCode sync for now: I have no LeetCode account. The submissions sync, its loop, the username setting and Sync now are left for later. A problem added by hand gets its title, difficulty and tags once from LeetCode's public `question(titleSlug)` query, signed out and with no cookie; a failed lookup keeps the problem as typed. The lookup runs after the attempt is saved, and only when the sync setting is on (off in tests and the demo).
  - The extension watcher (source 1) is left for later; its selector has to be checked against a live result page.
  - With no sync, dedup only stops a double submit: the same problem and verdict logged by hand within 60 s gets "Already logged".
  - A due problem solved with no confidence moves to the next step, like confidence 3. On the page, a review's Save needs a confidence; Not accepted logs Wrong Answer and Hint logs Accepted with a hint (both start the steps over).
  - `dynamic-programming` maps to DP 1D. A problem's patterns can be changed on the page as a comma list; a blank list goes back to the ones from its tags.
  - Weak pattern: fewer than 3 solved, an average confidence under 2.5 (every attempt with a confidence counts), or no practice in 21 days. A Wrong Answer counts as practice but not as solved.
  - No quant track (H3) on the page, since it isn't built.
  - `lc <slug or URL>` in the switcher opens Prep with the add field filled instead of logging from the switcher, so the verdict and confidence are still asked. A provider that answers a typed prefix (`lc`) now puts its group first; any other query keeps the usual order.
  - Today shows an "LC Review" section (the count, the oldest due problem, Prep ›) only when something is due. It uses the Prep block code LC instead of a number, so Today's numbered sections keep their numbers.
- M9 live check (2026-12-06): backup `waypoint.pre-m9.db`, then `make restart-agent`. Migration 7 ran (user_version 7). Prep: 0 problems, 0 attempts, 0 due, 16 patterns. To dos, mail, events, boxes and windows counted the same before and after.
- M9 decision (2026-12-06): Waypoint becomes a real app, and the hotkey becomes only the switcher popup. Built in M11 (docs/dev-plan.md), after M10 Workspaces, as the first part of K7 phase 2.
  - Now: Ctrl-Option-Space shows the whole UI (Map, Today, Inbox and the other pages) as a popup panel over every Space, and it hides after every jump.
  - Change: the popup is only the switcher. It keeps search, jump, Cmd-K actions and adding a to do, at about Raycast's size, on whatever Space I'm on, and still hides after a jump or Esc.
  - Waypoint itself is a normal Mac app window: Dock icon, in Cmd-Tab, can be resized, minimized and closed. It holds every page.
  - The popup opens the app. An "Open Waypoint" row is always at the root (Cmd-O from anywhere in the popup), and Enter on a row that is a page or lives on one (Today, a mail thread, an event, a box's board, Prep, Models) opens the app on that page. A closed window is reopened, a minimized one restored, then focused.
  - Closing the app window (or Cmd-Q) never stops the backend, the hotkey or the popup.
  - Pieces: a thin Tauri app (window only) that loads the backend at 127.0.0.1:8787. The LaunchAgent keeps running the backend, and Hammerspoon keeps the hotkey, the popup and window control. The Python sidecar, menu bar icon and autostart stay in the rest of K7 phase 2.
  - Reason: a popup that vanishes on every jump is the right shape for switching and the wrong one for pages I read and work in for a while.
- Spotify on the Map (O14, planned 2026-12-06; design board T · Terminal, panel 09):
  - A "Now playing" panel under Search in the right column: 09 Now playing, so Status becomes 10 and Log 11. It has a toggle in Control [+] with a note icon and is on by default.
  - Shows the track title, artist and album, then `01:45 [████████░░░░░░░░░░░░░░] 03:58`: elapsed time, a 22-cell bar of `█` and `░` in the theme's bar color, and the length. It ticks every second in the UI between reads. Below: |◀ (back to the start, or the previous track if under 3 s in), ❚❚ / ▶, ▶| and an Open Spotify › button. The header shows playing, paused or closed.
  - Spotify closed: "Spotify is closed" and Open Spotify only. Spotify not installed: the panel shows only "Spotify not found".
  - Data: Hammerspoon's `hs.spotify` talks to the Spotify desktop app over AppleScript (track, artist, album, position, duration, state, play/pause, next, previous). Open Spotify is `hs.application.launchOrFocus("Spotify")`. No Spotify account API, OAuth, client id or token; zero model calls.
  - Updates are event-driven: Hammerspoon listens for Spotify's `com.spotify.client.PlaybackStateChanged` notification (`hs.distributednotifications`) and pushes the new state to the backend, plus one read when Waypoint opens. No polling while Waypoint is hidden.
  - The backend keeps the state in memory only (`GET /api/spotify`); controls are `POST /api/spotify/{toggle,next,prev,open}`, which call the Hammerspoon helper on 127.0.0.1:8788. Track names are never logged or stored, like tab and window titles.
  - Needs me: allow "Hammerspoon wants to control Spotify" once (Automation permission).
- M10 Workspaces changes from the spec (plan: docs/superpowers/plans/2026-12-06-m10-workspaces.md; L1-L4, L10, N4):
  - A workspace is a box on the Map. It keeps pointers only: its saved tabs (web pages only, never chrome://, file://, javascript: or data:), its filed windows with their own pointers, its to dos and a one-line "where I left off" note (200 characters at most, newlines folded).
  - Files, folders and apps come from the box's filed windows: Open reopens its Closed ones through the shell's tested `reopen`, so nothing opens an arbitrary path. Stored windows stay stored. A terminal directory is left for later.
  - Open moves a page that is already open into the new window instead of opening it twice, unless it sits in another box's open Chrome window. If the box's own window is still open, Open focuses it instead.
  - Close saves the Chrome window first, then parks its tabs: Close (closed), Sleep (moved into a collapsed "Asleep · <box>" group in the most recently used other window, or a new minimized one, then discarded) or Keep live (one minimized window). Chrome windows are never closed through the shell; locked windows never close.
  - The Memory column, memory chart and Recent actions in the draft are left out (no data until L8). The right column shows the saved tab groups and when the workspace last opened and closed.
  - Nav: Map, Today, Workspaces, Inbox, Calendar, Prep, Models.
  - N4: a window row on the Map drags onto another box (or Unsorted when it is drawn); the parking-lot tray is the Unsorted box.
  - The demo has saved tabs in Research and Internships, one note, and a stand-in extension that answers open, park and focus.
- M10 live (2026-12-06): backup `waypoint.pre-m10.db`, then `make restart-agent`; migration 8 ran (user_version 8), 0 saved tabs, the same 5 boxes and 10 windows. After the extension reload (new `tabGroups` permission, no prompt for the unpacked extension) it reconnected and reported tab groups.
  - Review fix: Chrome numbers windows again after it restarts, so a box's Chrome window counts only within the Chrome session it was seen in. The extension sends a session id kept in `chrome.storage.session` (new `storage` permission); migration 9 stores it (user_version 9 on the real data). It also changes when the extension reloads: a box's window then counts as gone until Save tabs or Open, so Close only saves the note. The internships plan's migrations move to 10 and 11.
  - Live check (2026-12-06; one scripted run on test windows only, counts only): a test box with two TextEdit scratch files filed into it and a test Chrome window of 3 pages. Save tabs saved 3, skipped 0; the park modes were set to Close, Sleep and Keep live. Close with a note saved 3, closed 1 tab, slept 1 (in a collapsed group) and kept 1 live, and listed the 2 TextEdit windows to close (both test windows, nothing else); after the shell closed them both showed as Closed. Open all opened 1 tab, moved in the 2 still open, gave the note back and listed the 2 windows to reopen; the shell reopened both, and each test page was open exactly once. Deleting the box and closing the test tabs and windows left none behind. New windows open on the desktop Space, which the window list sees only while it's on screen, so the run switched there and back.
- M10 Internships changes from the spec (plan: docs/superpowers/plans/2026-12-06-m10-internships.md; G1, G3, G7, K12):
  - Stale means no stage change in 14 days while Applied, OA or Interview. Today's AP section lists Open applications due within 6 days, overdue ones included (the to-do deadline window), and the stale ones, at most 5 each.
  - The pipeline is a section of the Workspaces page for the box named Internships (any letter case), above Tabs; the sections after it move down one. Applications don't point at a box. With no such box, a new workspace named Internships shows it (no "create it" offer was built).
  - G2 waits: my tracker is a Google Sheet; how to read it (a CSV export, or the Sheets API with a read-only scope) is decided later.
  - The zero2sudo story is read in my own Chrome, not by ChatGPT's agent: ChatGPT's agent browses in OpenAI's cloud browser, and no program can start that through my account. The extension opens the story in a background tab, presses View story, steps with Next (at most 30 frames, 45 s) and always closes the tab. The backend downloads the frames from Instagram's image hosts only (https, `*.cdninstagram.com` and `*.fbcdn.net`, no redirects, 5 MB each) into a temporary folder removed after the one model call. It runs only when I click it.
  - What ChatGPT reads is data: each internship is cleaned (company, role, a known track, a real day, a web link) and, unless it is already an application or a suggestion, waits as a suggestion until I click Add (an Open, unverified application noted "zero2sudo story <date>") or Skip. A skipped one isn't suggested again. The same company with a role left out on either side counts as the same internship.
  - ChatGPT is K12, a fourth account on the Models page: `codex exec` on my ChatGPT login, read-only sandbox, no user config or rules, no session file, an empty folder, every agent tool off (shell, browser, computer use, plugins, apps, memories, web search), low reasoning, our system text in place of Codex's own. A Test ping fell from 16,866 to 5,797 input tokens with those. Only a ChatGPT login counts as connected; API keys are stripped so it never bills the API. Codex has no output token cap. Images go only to a model that reads them: the router skips the others without trying them, so Claude Pro isn't cooled down by an image job.
  - The plan called the ChatGPT backend K11, which is the token usage chart; it is K12. Commit e2f49e5 keeps the title "K11: ChatGPT through the Codex CLI".
  - The story check is plain code in `backend/waypoint/story.py` (its own router under `/api/applications`).
- M10 Internships live (2026-12-06): migrations 10 and 11 ran with the restart for the live checks (user_version 11); the backup `waypoint.pre-m10b.db` was taken after them (they only add tables; `waypoint.pre-m10.db` is from before M10). 0 applications (G2 waits), Today's AP 0 due and 0 stale. ChatGPT Test under the LaunchAgent passed: one run row, 5,842 tokens. First story check: 1 frame, 8,569 tokens, 0 internships found. Two counts-only diagnostic runs (no model call, removed after) showed the View story gate pressed, one story image, controls Pause, Menu, Like, Direct, Instagram and Close (no Next) and one progress segment: the story had one frame. Stepping across several frames is not yet seen live.
- M11 Waypoint.app and the switcher popup (plan: docs/superpowers/plans/2026-12-06-m11-waypoint-app.md; K7 phase 2, window part):
  - Swift, not Tauri (my choice, 2026-12-06): Rust wasn't installed and Swift 6.3 came with the command line tools. AppKit + WKWebView in about 250 lines; macOS itself keeps one copy, hands `waypoint://` links to it and remembers the window's frame, so nothing like Tauri's plugins is needed. SwiftPM can't link with the command line tools here, so the app's rules are checked by a runner built with swiftc (`make app-test`, part of `make test`).
  - The page picks its window from `?shell=`: `switcher` draws only the palette (the popup), `app` every page. A browser tab (dev, the demo) keeps the old behavior.
  - In the popup, every palette action that leads to a page already went through one UI event (`page`), so the switcher turns that event into `open_app` with the page and its id (a mail thread, a Prep slug, a box). Open Waypoint is a command at the root (also Cmd-O, shown in the footer); Esc at the root hides.
  - In the app, each activation reloads the pages' data and the day's first one lands on Today (A1 moved from the popup to the app); a deep link wins over that. Esc never hides the window.
  - The app's page sends window actions (jump, store, close, reopen, sweep) to Hammerspoon as the distributed notification `com.timhsu.waypoint.shell`, holding checked fields only. No port: the M2 decision stands. Any local process can post one, so Hammerspoon runs it only for a window `/api/windows` lists, never stores or closes a locked one, and reopens with the row's own app and pointer. Recorded as an accepted risk in hardening.md.
  - Waypoint.app's window stays out of the window list (the Open Waypoint row stands for it) and out of File front window here.
  - Ad-hoc signed: no certificate exists yet, and the app needs no Accessibility grant (Z11 when stage 2b needs one). It builds into `app/build.noindex`, which Spotlight skips, so only `/Applications/Waypoint.app` (from `make install-app`) answers `waypoint://` links.
- M11 live (2026-12-06, a hands-off window, one scripted run, test windows only: a TextEdit file filed in a test box): 23 of 25 checks passed.
  - Passed: the popup is 760 x 480 and draws only the palette, with Open Waypoint at the root; open_app launched the app in front on Inbox and hid the popup; Close hid the window and a link brought it back on Calendar; a link unminimized it onto Today; Cmd-Q quit and kept the window size while the hotkey and backend stayed up. O9: the popup's show took 61 ms (median of 20, max 98).
  - The two failures (focus and close through the notification) came from the script, not the app: its osascript (JXA) post never reached Hammerspoon, while the same post from a small Swift program, sent the way the app sends it, did. So the script's refusal and reopen passes proved nothing either.
  - Checked again without touching a window: Hammerspoon's focus and close swapped for stubs that only record calls, then messages posted from Swift. A listed focus and a listed close reached them; unknown window ids and a message that isn't JSON were refused. The locked and reopen rules were checked on made-up rows. A real focus, close and reopen through the app wasn't redone; they call the same window functions the switcher uses.

- M12 Inbox triage (plan: docs/superpowers/plans/2026-12-06-m12-inbox-triage.md; C1, O2, O3). Decided while I was away ("keep going"); each is easy to change:
  - Each inbox thread gets Needs reply, FYI or Ignore for its newest message, kept in SQLite only (nothing is written to Gmail). A new message in the thread triages it again; nothing else does, so each message is triaged once.
  - Rules first, zero tokens, in order: I replied last → FYI; my rule for the sender → its label; Gmail's Promotions or Social → Ignore; a no-reply sender (no-reply, noreply, do-not-reply, notifications) → FYI. They run after every sync.
  - Then one model call (job `triage`, Claude Pro Haiku first) for the 25 newest untriaged threads from the last 7 days, at most once every 30 minutes; Triage now in the Inbox runs it at once. It sees sender, subject and snippet, one line each with line breaks removed, and answers a label per line number. Older untriaged mail is never sent.
  - A thread that got a new message, or that I labeled, during the call keeps that. A thread the model leaves out is marked done with no label, so it isn't sent again; an answer that labels none of them counts as a failure, and the mail waits for the next round.
  - A correction (1, 2, 3 in the reader, or its buttons) labels the thread "by you" and saves a rule for the sender's exact address, which relabels that sender's other threads at once. Rules lists them with ✕; deleting one sends its threads back to triage. No rule for my own address.
  - Filters: Needs reply (the default), FYI, Unread, All, Rules. Untriaged mail from the last 7 days shows as New under Needs reply, so nothing waits unseen while the model is down; Ignore shows only under All. Today's email section is now "Email · needs reply" (the Map still counts unread).
  - Left for later: G5 (recruiting mail), domain rules, and the Log panel's triage line.
- M12 live (2026-12-06, real data, screen locked, no keys typed): backup `waypoint.pre-m12.db`, then `make restart-agent`; migration 12 ran and dropped the history ID, so the first sync refetched all 100 inbox threads. That sync and its triage took 22 s. Rules labeled 57 (32 no-reply FYI, 25 Gmail Ignore); one Claude Pro Haiku call labeled 25 (5 Needs reply, 12 FYI, 8 Ignore) in 2.9 s; one was left for the next round and Triage now labeled it in 1.4 s; 17 older than 7 days stay unlabeled. $0 extra.
  - Found live: the 25 labels took 423 output tokens (about 17 each), over the job's 400 cap. Claude Pro gives schema answers headroom, but the API backend doesn't, so a full batch would have failed there every time. The triage cap is now 700.

- M13 Control and Notes (plan: docs/superpowers/plans/2026-12-06-m13-control-and-notes.md; O12, O11, K11, O6, O14, O10, I1, I2). Decided while I was away ("fix everything and just dive in"); each is easy to change:
  - Control [+] on the Map turns its six right panels on and off (Stats, Tokens, Search, Now playing, Status, Log; All on/off) and sets the theme (Mono default, Ice, Arasaka, Orbital), the wordmark (ASCII or LED), the footer timer (shown or hidden), scanlines and glow, with Reset. Each is one settings row; a missing or broken value takes its default. With every panel off the map takes the whole width.
  - Tokens (K11) counts every run's tokens the way the daily cap does, so its total matches the cap line, over 14 one-character columns (two-character ones clipped today's). Stats reads today's tokens from the same `/api/models/usage`, not `/api/models`, which probes Ollama on every load.
  - Status (O6) is `GET /api/status`: Google, the window list, the extension and the model (Claude Pro when it can be called, else the first other account that can, else Pro's cooldown), from state already in memory (no probe). Windows shows down only before Hammerspoon's first push; after that it shows the push's age, because the list is pushed only on window events and a quiet desk isn't down.
  - Log is `GET /api/runs` (the last 6 runs, at most 20): time, a word for the job, its result or error. No titles or subjects.
  - Now playing (O14): Hammerspoon reads Spotify (AppleScript in an `osascript` task, one at a time, only while Spotify runs, since a read would launch it) on its playback event and when the app opens or quits, and pushes title, artist, album, position and state to `PUT /api/spotify`, kept in memory only. The panel polls every 3 s and moves the position on by itself. Play/pause, next, previous (back to the start when more than 3 s in) and Open Spotify go as the `spotify` message to Hammerspoon. Its push has no retry and logs only a status, so a track name never reaches a log. A browser tab, which can't reach Hammerspoon, says "No word from Hammerspoon yet".
  - Footer timer (O10): 25 minutes, Start/Pause and Reset, kept in the settings so it survives a reload. Start timer on a to do (S in its actions) starts it for that to do and closes the palette. Waypoint.app hands the end time to Hammerspoon (the `timer` message, at most 24 h ahead), which sends "Focus timer done" even when the window is hidden; the page posts no cancel when it sees the end itself, so the notification isn't swallowed. Lengths other than 25 and O7's focus sessions are left for later.
  - Notes (I1): markdown files in `~/Library/Application Support/Waypoint/notes/`, a local git repo committed every 5 minutes when something changed and at shutdown, as "Waypoint" with signing and hooks turned off (a global signing setup would make every commit fail). Paths are 1-3 plain segments ending in .md; no symlinks; 1 MB per page. A save names the version it started from; if the file changed outside Waypoint the page says so and offers Reload or Keep mine; a page deleted outside Waypoint while I had unsaved text is written back. Git runs only with the sync on, so tests and the demo don't.
  - This week: the page opens on `week/<ISO year>-w<week>.md`, made on first open from a template. The This week list beside it is the to dos due Monday to Sunday (check one; add one, due Sunday when no day is typed) with a 30-cell progress bar.
  - Backlinks and linked to dos (I2): `[[name]]` links a page by its name or path, case ignored; the right column lists pages that link here and to dos whose link is `note:<path>`. A `- [ ]` line not yet a to do gets "+ To do" (cut to 200 characters, the title limit); a line already made into one isn't offered again. The to do parser reads `note:` tokens as links, so editing such a to do in Today keeps the link.
  - Preview draws the markdown by code (headings, lists, to dos, quotes, code, rules, bold, italic, code spans, http(s) links, wiki links), never as HTML.
  - Fixed on the way: a selected chip's text vanished on hover on every page (the hover colour equalled its background).
  - Found live: `hs.spotify` runs AppleScript inside Hammerspoon and waits for the answer, so the first read, waiting on macOS's "Hammerspoon wants access to control Spotify" prompt, froze Hammerspoon (the hotkey and the switcher) until the Apple Event gave up 2 minutes later. Reads and buttons now run `/usr/bin/osascript` as a task, one at a time and stopped after 60 s; the prompt still names Hammerspoon, so allowing it once covers them.
  - Left for later: G2, O7 focus sessions, timer lengths, notes search in the switcher, renaming a page.
- M13 live (2026-12-06, real data, no window touched, no keys typed): `make build`, backup `waypoint.pre-m13.db`, `make restart-agent` (up in 3 s, no migration), `make install-app`, Hammerspoon reloaded.
  - Passed: `/api/status` gave its four parts (Google connected, Chrome connected, a model ready); `/api/models/usage?days=14` 14 days; `/api/runs` 6 rows; `/api/notes` made the repo, and its first commit (the .gitignore) came 5 minutes later as Waypoint, tree clean. A timer message set Hammerspoon's timer and a cancel cleared it, so no notification fired. A Spotify refresh posted the way the app posts it brought back the current track and its state once the Automation prompt was allowed (only the state word and whether a title came were printed).
  - Found: the first Spotify read froze Hammerspoon for 2 minutes behind that prompt; fixed the same night (reads in an osascript task, above). With the fix, `hs -c` answered while a read waited on the prompt.
  - Seen: right after a backend restart, Status shows Windows as not pushed until Hammerspoon's next window event (its reload pushed at once). Left as is: any focus change pushes.

## 2026-12-07
- Three M13 minors fixed (asked for):
  - A note typed less than a second before Cmd-Q was lost. Notes registers its save with `frontend/src/flush.ts`; the page runs it when its window hides or it unloads, and Waypoint.app runs `window.waypointFlush` on Cmd-Q and quits when the page answers or after 2 s.
  - The note save routes parsed any body before the 1 MB page check. They now read the body themselves and refuse it with 413 past 6 MB + 4 KB, the most a 1 MB page can take as JSON (6 bytes a byte for `\u0001`).
  - After a backend restart, Status showed Windows as not pushed until a window event. `/health` now says `"windows": false` until a list arrives, and Hammerspoon's watchdog pushes one on its next check (within a minute).
- Waypoint.app's icon is the W of the ASCII wordmark in Mono (my choice of the two drafts): white █ cells with their ░ drop shadow in the line gray (`#3d3d3d`), square cells, on `#0a0a0a` with a thin rim. The wordmark's own 0.6-wide cells made a tall, thin W; square cells read better and still read at 32 px.
- Gemini (K13), asked for as "let Waypoint use Google, Claude and ChatGPT for models". Claude and ChatGPT were already accounts; Google is new:
  - Through Google's Gemini CLI on my Google sign-in (`~/.gemini` already held one from January), the way Claude Pro and ChatGPT go through their CLIs: $0 extra, no API key to keep. Google API keys and Vertex settings are stripped and only a personal Google sign-in counts as connected.
  - Lean and read-only: an empty temporary folder whose settings turn every tool off, no extensions or MCP servers, our system text through `GEMINI_SYSTEM_MD`, the prompt on stdin. The CLI has no schema flag, so the system text asks for one JSON object and the router checks it. It reads no images (only ChatGPT does, for G7).
  - `gemini:default` is in every job's picker and the Test job, but no other job's default order changed: putting ChatGPT or Gemini behind Claude for triage would send email senders, subjects and snippets to OpenAI or Google, which is my call to make on the Models page, not a default.
  - Not run against the real CLI yet: installing it (`npm install -g @google/gemini-cli`) was refused by the session's permission check. Its flags follow the CLI's documented headless mode; the first live Test will show whether they hold.
- M14, from my two lists of 2026-12-07 (plan: docs/superpowers/plans/2026-12-07-m14-boards-and-cleanup.md):
  - Workspaces is a board: drag a box by its header, resize it by its corner, 25 px snap, a canvas bigger than the window, + New workspace. Places are saved per box (nodes x, y, w, h; migration 15). The Map stays arranged by itself.
  - Closed windows stay on the Map and reopen in one click; the Map's words are OPEN, HIDDEN and CLOSED, and the Store action is now Hide (H). A Closed window not filed in a box is still forgotten when its app forgets it.
  - Gmail syncs only the Primary inbox (inbox mail in Personal or no category). Mail outside it was dropped from SQLite by migration 13; nothing is deleted in Gmail, whose scope stays read-only.
  - Sender rules are gone (migration 14); 1, 2, 3 label only the open thread.
  - Free time is gone from the Calendar, Today and Stats; Stats' first cell is Events left, and Done reads done today out of today's ("1/3": done today over done today plus open to dos due today or earlier).
  - The Calendar opens by Week or Month (B7).
  - A to do reads "Pset 8 -> Due Fri 12.11", the due part in each theme's due color (Mono red, Ice pink, Arasaka yellow, Orbital flashing red). Where both don't fit, the due part drops under the title instead of being cut.
  - Each box's to dos are written into its Notes page, `boxes/<box>.md`, between two marker lines; I write anywhere else on the page. A deleted box's page stays.
  - Internships keeps only Check zero2sudo; the pipeline and Today's AP section are gone. Found roles will go to my Google Sheet once it is linked (G2); until then Add is off. The applications table stays.
  - Search moved to the bottom bar and is guided: pick a tab, then search inside it (P10). Waypoint.app only; the hotkey popup stays the plain switcher, so its Enter still jumps to the last window.
  - No military time anywhere on screen, the router's "until" text and the Log panel included.
  - The LED wordmark is gone; a click hides the wordmark down to its W.
  - Closing Waypoint minimizes it to the Dock; from full screen it leaves full screen first (hiding it there left a black Space) and goes back when restored.
  - While Waypoint.app is minimized the 3-minute sync pauses. The pause follows the minimize itself, not the page being hidden (covered or on another Space still syncs), and lasts 900 s unless the app renews it every 300 s, so a crash can't leave the sync off. Coming back syncs at once if the last sync is over a minute old.
  - Smaller calls: Notes' This week drops its weekday column; a box page name keeps 57 characters of the box name; plain job names in Tokens and Models; the Map's right panels are renumbered 06-10.
- M15, app windows, from my list of 2026-12-07 (plan: docs/superpowers/plans/2026-12-07-m15-app-windows.md). Each app's windows close one at a time and come back as far as the app allows:

  | App | Box closes | Box opens |
  |---|---|---|
  | ChatGPT, Claude | Quit the app, unless one of its windows is open outside the box or locked | Launch it |
  | Chrome | The box's window on its own: minimized, tabs asleep in place (history and scroll kept); when every tab is Close, the window closes and Chrome's own copy is noted | The window comes back as it was; a closed one from Chrome's copy, else from the saved tabs |
  | VS Code | Its folder is noted; that window closes | The folder reopens; VS Code brings back its open files |
  | Obsidian | Its vault and note are noted; it closes | That vault opens on that note |

  - A tab with no park mode saved now sleeps instead of closing; modes already saved stay.
  - Chrome's copy is tried once; if Chrome no longer has it (25 more closes, or history cleared), the saved tabs open instead.
  - Quit is allowed only for `com.anthropic.claudefordesktop`, `com.openai.chat` and `com.openai.codex` (this Mac's ChatGPT.app); the backend and Hammerspoon both check, and an app with a locked window never quits.
  - VS Code folders come from VS Code's own storage.json (the folders open now, then the last session's), then the projects folder. Unsaved files and terminals survive a window close only with `"files.hotExit": "onExitAndWindowClose"` and `"terminal.integrated.persistentSessionReviveProcess": "onExitAndWindowClose"` in my VS Code settings; Waypoint doesn't set them.
  - Left for later: Store (hide all) for a box, and raising a box's open windows on Open (it would flip Spaces).
- M14 and M15 checked live, on test windows in four hands-off runs. First the database was copied to `waypoint.pre-m14.db`; migrations 13 to 16 ran (schema 16); then `make restart-agent`, the extension reload and `make install-app`.
  - M14 passed: a closed window stays in its box and reopens as the same row; a box's Notes page gets a new to do and loses it when it's done; closing Waypoint.app minimizes it, and the sync pauses and comes back; boxes keep their board places; only the Primary inbox syncs.
  - M15 passed: a box's Chrome window sleeps its tabs in place, minimizes and comes back on Open all; with every tab on Close the window closes, Chrome's copy comes back with both tabs and is tried only once; a VS Code test folder is found in VS Code's list and reopens; an Obsidian window's pointer names its vault and note; quitting TextEdit is refused; ChatGPT quits on Close and launches on Open all.
  - Two bugs found and fixed. ChatGPT didn't quit when its window was on a Space not visited since Hammerspoon's reload (no window object there); quit now goes by the app's bundle ID (N6, 16be5d0). Closing Waypoint.app from full screen sometimes left it on the desktop, and a restore sometimes dropped full screen; the minimize is now retried (K7, e0706df), and three close and restore cycles then passed, 6 of 6.
  - The other failures were the check scripts' own (a test window on another Space, /tmp named /private/tmp, a mail check that took Updates for outside Primary, the wrong window object).
  - Not tried live: quitting Claude (it ran with no window listed). Left for later: Close does nothing for a window on a Space not visited since a Hammerspoon reload, since it needs the window object (N6).
- G2, my internship Google Sheet (my answers: append a row; the Main Companies tab, the one my link opens on). Add on a story suggestion writes the role into the Sheet; nothing goes into Waypoint's own applications table any more.
  - Waypoint writes through the Sheets API with the `spreadsheets` scope. Google has no scope for one Sheet, so the code allows only the linked Sheet and the tab its link's gid names: the tab titles, reading that tab and writing single cells of it. The other tabs are never read (one holds passwords).
  - The tab's header row is the first of its top 12 rows with a Company cell; Company, Position or Role, Link, Deadline, Track, Date added, Source and Notes (or Details) are matched by name, a header like "Details / Apply Link" by either half, one field per column (the link first, else the story note), and a field with no column is left out. A column whose header says password is never matched, read or written (Main Companies has one). Status is never written (its values are mine). The source goes in Source, else in Notes.
  - The row is the one below the last value of every column Add writes, so nothing is overwritten; columns it doesn't write (a checkbox filled down the sheet) don't push it down. A company and role already in the Sheet are refused, and the suggestion stays to Skip.
  - Cells are written as if typed, so dates and links stay dates and links; text that would start a formula (`=`, `+`, `-`, `@`) gets a leading `'`, since it comes from a model reading pictures.
  - The link (Sheet ID and gid) lives in `google_state`, never in the repo; the tab is looked up by gid on each Add, so renaming it changes nothing.
  - A sign-in from before G2 keeps syncing mail and Calendar (a refresh now asks for the scopes the token already has); Add says to press Connect Google again. I also turn on the Google Sheets API in the Cloud project.
  - The first live reconnect for G2 signed Waypoint out: after saving the new sign-in it revoked the old one, as hardening rule 4 said, and Google ended the app's whole grant, the new token's too. My call: a reconnect no longer revokes the token it replaces (rule 4, AGENTS.md and K1 changed); Disconnect still revokes, and so does a sign-in as another account, for its own token. A sign-in with Sheets unticked is refused without a revoke for the same reason.
- Build 0.7 (docs/build-0.7-prompt.md, DEC1-DEC10; my testing notes win over docs/design-brief.md where they differ). Calls made at the start of the batch:
  - Calendar events get a done flag kept only in Waypoint's SQLite (Google stays read-only), set from the event info; done and past events get the DEC7 overlay.
  - Map box positions are stored apart from the Workspaces card positions (same `/api/nodes/{id}/place` route, with a board field), so moving a box on the Map never moves its card on Workspaces.
  - Prep's weekly hours are the practice timer's sessions plus the minutes already logged on attempts; new attempts no longer carry minutes (P2).
  - DEC2's teal is the token `--due-teal` (#39d6c8): `--teal` already exists (#2ff3e0, the Models account states, K8) and keeps its color. `--done` holds each theme's DEC7 stripe color.
  - The version is 0.7 everywhere it shows: the header's Build, `/health` (0.7.0) and the app bundle.
  - Calls made during the batch:
    - Notes' right column holds 04 Links (N1) rather than staying empty (N6, DEC9): backlinks shrink to a count beside Edit and Preview. docs/brainstorm-0.7.md lists other options for that column.
    - Workspace page slugs are cut to 57 characters on both sides; two workspace names with the same slug share one page (left for later).
    - Obsidian write-back (P3b) is a setting that starts off and is turned on from Prep after a preview; a note with two status lines, no frontmatter, or a save since the sync read it is skipped. The vault folder was backed up to .agents/backup/ (not in git) before the first write.
    - A problem added by a NeetCode URL whose slug differs from LeetCode's is stored under the LeetCode slug once a synced note links both.

- 2026-12-12: the build is 0.9 everywhere it shows (the header's Build, `/health` 0.9.0, the app bundle), Tim's call after the 0.7 batch, the Gmail address fix, the security fixes and the menu bar app.

- 2026-12-12: the NeetCode notes moved: the vault is `~/Documents/Obsidian Vault` and the folder `30 Prep/NeetCode 150` (Tim). Set live through `PUT /api/prep/vault` and made the defaults.

- 2026-12-15: design gallery at `/gallery/`, a second Vite entry (`frontend/gallery/index.html`, code in `frontend/src/gallery/`). Five directions are working variants on one sample day (`sample.ts`; shared state in `demo.ts`, using the app's own to do parser), each with all eight pages, the switcher and one Customize panel with Reset, saved in localStorage: Topographic, Abstract black on white, Abstract white on black, Code editor (a faithful port of Style 1, Tim's call) and Block grid. Nothing in it calls the API; the app at `/` is unchanged. The backend answers `/gallery/` with `frame-ancestors 'self'` (its previews are same-origin iframes); every other response keeps `'none'` (Z8). Vite no longer inlines fonts as `data:` URLs, which the CSP refuses.

- 2026-12-20: build 0.9's side panels (docs/build-0.9-prompt.md), Tim's answers at Phase 0: the panels use the live look and its components, since Style 1 lives only in the gallery (they move with the pages when Style 1 is ported); a workspace's square on Today is colored by its state (no workspace color exists); one practice timer, `/api/practice` over prep/timer.py, which Prep's old routes share; a session closes at 4 h (was 6) with a Log row, closed by a 60 s check or the next start, while GETs only show it closed (no GET changes state); Notes' right side is six tabs that wrap when narrow. Codex refused its configured model on the ChatGPT plan, so the implementer subagent did F1-F3 (CLAUDE.md fallback).

- 2026-12-20: gallery round 2, Tim's picks: keep Code editor (Style 1's Map exactly as it was), Topographic and Abstract white on black (the working version), and build every screen of Code editor and Topographic out to build 0.7's depth. New direction Contour (Topographic drawn as contour lines inside the Abstract frame) with a second look, Orbital HUD (one folder, `index.tsx` and `orbital.tsx`). Retired: Block grid and Abstract black on white (code in `proposed-designs/retired/`). Round 2 was built in a cloud session while main got the UI requirements; the merge kept main's demo state (UR-0) as the model and mapped round 2's calls onto it (`closeWorkspace(note)` closes the selected workspace, `addProblem(text)` also takes a slug, `togglePrepTimer` starts or stops the one practice timer). T-046 now maps contour; T-049 is cancelled. Next: docs/build-0.10-prompt.md puts these styles in the live app, switched by a Style and a Theme button in each style's control panel.

- 2026-12-21: build 0.10, styles (docs/build-0.10-prompt.md). DEC1 one data layer: the gallery designs run on `useLive()`, the same type as `useDemo()` on the real API; first the designs' data moved from sample.ts constants into one `DemoData` bundle inside the state (`state.data`), because viewOf and the reducer read those constants directly. DEC2 designs read only through the hook (a test per design checks its imports). DEC3 added workspaces get a place by a rule per design. DEC4 settings rows `style`, `theme_<style>`, `look_<style>_<key>` (underscores, since setting keys must match `^[a-z][a-z0-9_]{0,39}$`); Terminal's theme stays `colorway`; the gallery keeps localStorage. DEC5 every page of Waypoint.app and the browser tab; the hotkey popup stays Terminal. DEC6 controls the app can't back (add a calendar event, the next mock, a suggestion's place) are hidden in the live app, mail drafting is removed everywhere. DEC7 one `useLive()` serves the four designs in StyleHost. Terminal keeps its existing pages. App navigation synchronizes the current page and an in-memory provider keeps Today's unfinished to do across styles. Passwords stay in their original input only. DEC8 the gallery gets the same Style and Theme buttons; Contour is one entry with two themes. Gap G1 (Tim: both): windows carry `mem_mb` (process tree RSS from one cached `ps`) and window and tab counts are the fallback. The work ran on branch build-0.10 in a worktree because run-ur.sh type-checked the main tree.

- 2026-12-21: build 0.10 live actions. Page tools reuses the existing pages for actions missing from the four design previews, including the note conflict flow and sandboxed Original. Back returns to the same design. This keeps one implementation of sensitive actions and avoids maintaining four extra editors. Only stable IDs and unfinished Today, Prep and workspace lines pass between views in memory. Passwords stay in their input. Warm the next style's local module without mounting the terrain or requesting account data.

## Open questions
- v1 is 30 features (added N9, N10, K7, O1, O4, P1, P2). Consider moving C1, G2 and G1-G3 or H1 to after v1, and whether C5-C8 and B4-B6 join v1.
- Space mapping (N7): worth private-API risk later, or never?
- Send email from the HUD (needs gmail.send) or keep sending in Gmail only?
- Design: default layout (map or console), fixed vs moving districts, one map vs per-district maps, default colorway.
- Design: should groups on a board be draggable too? Should box positions sync across devices or stay local?

## 2026-12-21 — ST-D, direct appearance choices

The live layouts are Code, Mono and Contour. Mono is the original Terminal frame with the existing colorway setting. Keep its internal ID so previous settings and page handoffs work. Red uses Arasaka and White uses the original Mono palette. Old Abstract and Topographic layout IDs fall back to the original frame. Contour's Abstract theme remains available.

The Control panel lists each layout and its themes together. A layout button restores the last choice and a theme button opens that combination directly. Only Code and Contour have standalone synthetic gallery designs.

## 2026-12-23: build 0.11, four new looks (docs/build-0.11-prompt.md)

- Code's eleven themes and three round 5 designs join the live app: Terminal (`wireframe`), Cyber (`cyber`) and Cyber code (`cyber_code`). Mono, Contour and the hotkey popup keep their look.
- The three new designs share one live hub (`gallery/kit/hubLive.ts`), so a fix to windows, notes or links reaches all three.
- What has no route behind it is hidden in the live app or opens Page tools: no dead button, no made-up "Saved".
- A note save names the file text it started from. If the file changed outside Waypoint the save is refused, and the page offers Reload or Keep mine.
- To dos finished today stay on the list in the designs (from `/api/today`), so a wrong tick can be undone.
- The week number in the designs' headings counts from Jan 1, as the Academic agendas do; the Notes week page keeps its ISO name, so the two can differ by one.

## 2026-12-23: build 0.12, the four designs finished (docs/build-0.12-prompt.md)

- The control panel offers Code terminal, Wireframe terminal, Cyber + Mono and Cyber + code. Mono and Contour leave the panel and stay reachable from Search. Their ids, and a saved Mono or Contour, are kept.
- A fresh install opens in Code terminal. Mono stays the way out when the settings can't be read or a design breaks.
- Missing data was added in the shared live layer (`frontend/src/live/`, `gallery/kit/`), not in one design at a time: any week's events, all-day events, places, the whole email, prep totals and confidence, tokens by job, the Sheet link.
- Themes cut from 33 to 17, Tim's pick: Code terminal keeps Orbital, Tokyo, Mono, Mono red, Mono blue and Daylight; Wireframe terminal Orbital, Night map, Mono blue and Ice; Cyber + Mono keeps Mono, Orbital and Arasaka; Cyber + code Orbital, Glow, Mono and Steel. A saved theme that was cut opens the design in its default. The hidden Mono and Contour keep theirs.
- Old data says so: "Updated 8 min ago" with Retry. "All caught up" and its like show only after a load that worked.
- The live week number is now the ISO week, the one the Notes week page uses. This replaces 0.11's count from Jan 1 in the headings. The Academic agendas still count from Jan 1.
- After a window action the page reads its data four times over about 8 s, and Hammerspoon scans again when a show ends: on the real Mac one early read left a hidden or shown window wrong for up to a minute.
- Search lists rows whose own name matches before rows that match only on details, in all four designs.
- Known gaps: Cyber + Mono's Notes History tab lists the first page's commits; Cyber + code's Search finds only this week's events and its Notes has no History tab; Code terminal's Map rows have no window buttons (they are in the workspace file and in Search).

## 2026-12-24: to dos live in Waypoint

- Tim's call: Waypoint's own to dos are the one list. Rejected: checkboxes in the Obsidian vault with Waypoint reading them.

## 2026-12-25: build 0.13, three usability fixes

- Tim picked items 3, 4 and 5 of docs/usability-review.md. Items 1 (Mono's recovery screen) and 6 (text size) wait.
- Messages stay in view: Code terminal gives the last message its own line below 1,700 px, since the full bar left it no room; Wireframe terminal and Cyber + Mono keep the footer at the window's bottom edge. The host of a design scrolls now: Wireframe needs 880 px of height and was cut off below that.
- Memory: "≈" on any number with a guess in it, from one helper (`gallery/kit/memory.ts`), "about" in tooltips and labels. An open-only total is marked only for guesses in open windows.
- Page tools sits in the header beside Control on all eight pages, in all four designs. Removed: the copies in the control panels, Wireframe's Inbox and Prep, and Code terminal's Edit notes. The one at the internships Sheet link stays, because linking happens there.

## 2026-12-26: build 0.14, small UI fixes

- Names over a day strip share one rule, `gallery/kit/strip.ts`: a name sits at its event, moves left when the strip's end or the next name is too close, and is cut with an ellipsis only when the day is full.
- A narrow to do column puts the title on its own line (container queries on the column, not the window), in Wireframe terminal and Cyber + Mono.
- Code terminal stacks its two panes when both can't hold their text at the chosen size. No text there is under 11 px.
- Cyber + code is one column under 1180 px; before, it kept 1190 px and ran off the side.
- The Now flag on Cyber + Mono's week goes above or below its line, whichever is free, and is only a mark when an event is on both sides.
- Workspaces boards stay canvases: at 100% a third card can lie past the edge, reached by dragging or Fit.

## 2026-12-26: build 0.15, page groups and the dock

- Tim's picks: page groups in the top bar, and a dock as the quick control panel. Rejected and deleted: a rail on the left (it squeezed Today at 1280 px), one menu (two clicks to every page), and the tabs and picture panels.
- Settings is one page over the current one, not a ninth page of the app: any page change, or opening Search, leaves it. Models stays a page and is opened from Settings.
- Page tools moved from the header into the dock and Settings, one click further away, to keep the bar at ten items. This replaces 0.13's place for it.
- Picking another design in the dock or in Settings keeps that panel open in the new design, so designs can be compared.
- Code terminal has no file tabs or pages section any more: the bar is the one list of pages, and a page can't be closed.
- Settings uses the calls and saved keys that were there.
- Google in Settings: Disconnect (asks first) while connected, Connect when not; "Sign in again" is gone. A failed sync still counts as connected.
- The Obsidian vault and folder are changed together, only through `PUT /api/prep/vault`; it now refuses a folder that is not there. Prep's defaults are written twice, in backend/waypoint/prep/vault_settings.py and frontend/src/live/hubMore.ts: change both.
- "Date new pages" is the key Mono's Auto-date chip already saved (`waypoint.notes.autoDate`, in the browser's storage like "Folders by date"), so there is one setting. A design's own switch starts from it and does not change it.
- `waypoint://open?page=settings` opens Settings over the last page; Mono and Contour have none and open the Map. A link to a page always leaves Settings.
- WebKit pays per drawing, not per idea: eighty SVG texts changed eight times a second took 25% of a core, one canvas at five a second about 6%; one mask on the city's far ground took most of every frame of a turn, a gradient on its line looks the same.
- Wireframe's Map has a finer city: neon signs, streets with light trails, lit panes, street lamps, a train, a skyline, haze and rain: a night city. What carries data: a sign names its window's app and is lit while the window is open, cars are saved tabs, lit lamps mean a window is open there, the train goes once around Today from 8 AM to 10 PM, and the sign on Today's roof is the time. Colors of signs mean nothing. "Neon city" turns it off, "Rain" only the rain. Rejected: the antennas of the first draft. The finest lines hide while the city turns, to keep the turn smooth.
- An app's real name now picks its building ("Google Chrome", "Code"); before, only the sample's names did, so on real data every building was a plain box.
- Cyber + code's sun is drawn in characters and moves: light runs down it, the lower slats sink, water ripples under it. The hours it shows are the same in every frame. "Moving sun" turns it off; it also stops in a hidden window and with reduced motion. Its water never uses "≈", which marks a guessed number.

## 2026-12-26: motion and neon on every page (build 0.16)

- Tim liked the Wireframe Map's neon signs and Cyber + code's moving sun, and asked for both throughout their designs, more motion in Cyber + Mono, and weaker CRT lines there.
- One rule for all three: a moving picture is one canvas drawn 5 to 9 times a second (`gallery/kit/Moving.tsx`), everything else is CSS in steps that waits for `data-motion` on the design's root. "Motion" in Control turns all of it off, and so does the system's reduced motion; a hidden window draws nothing. In Cyber + code it replaces "Moving sun" under the same saved key.
- Pictures stand only in spare room: they take what a column has left and are gone when it has none, so no text moves or shrinks for them.
- What they show is decoration, except: signs in Wireframe's city views name the apps with an open window, the train at the foot is how far 8 AM to 10 PM has gone (as on the Map), DONE stands on a finished pattern of three problems or more, and the tape in Cyber + Mono's Today is higher where an event was.
- "Neon city" and "Rain" now hold for every page, not only the Map, so Settings lists them under Look.
- Nothing may move inside `.pt-city`: its glow is a filter over the whole drawing. The Models wires glow by wide strokes instead, so light can run along them.
- Cyber + Mono: the dark lines on solid bars are about a third as strong and the ones over the screen too (7 to 9% black, from 20 to 26%).
- One clock, 10 ticks a second (`beat` in `gallery/kit/motion.ts`), moves every picture and every endless stepped CSS animation. WebKit wakes the page 60 times a second while one stepped animation runs, so those stand paused and the clock sets their time. New ones need nothing special: an endless animation with `steps()` is found by itself. Glides (opacity, transform) stay with the compositor.
- Cost on the Mac in WebKit, page and drawing together, share of one core: Cyber + Mono 11 to 19% (15 to 33% before the shared clock), Cyber + code 6 to 13% (12 to 27%), Wireframe terminal 5 to 10%. Nothing with Motion off or in a hidden window. 0.15's sun alone was about 6%.
- Wireframe's foot is one line with the train and the skyline on it. Rejected: the double line with head and tail lights running along it; Tim read them as stray strips.
- Wireframe's Models diagram draws one line per job, to its first model, with the jobs grouped by that model so no lines cross. Backups are dashed and only shown for the job pointed at, focused or picked; Models per job lists them all. Rejected: every backup drawn at once, each in its own lane.
- Wireframe's folders stand in pools of light on a layer behind the deck, far larger than the folder and gone before their own edge, so they fall on the skyline and into each other. They glide with opacity and transform only. Rejected: a gradient on the folder's button, which was cut off square at its edge.
- Cyber + code's top, on Tim's word that it looked too modern: Cyber + Mono's pixel wordmark in this design's ink (`gallery/kit/Word.tsx`, shared), cut plates for the timer, Search and Control, and slanted page cells in VT323 on a lit rail with stripes. No round corners up there; the frames below keep theirs. Rejected: the outlined wordmark over rounded pills.
- Cyber + code has no CRT lines: the layer over the page, the lines in selected keys and the Scanlines switch are gone. The other designs keep theirs.

## 2026-12-26: three new colorways (build 0.16)

- Sumi, Wangan and Ghostwire, from Tim's page "Waypoint new colorways", each in all four designs with the same id and name (`sumi`, `wangan`, `ghostwire`). They stand after a design's own colors, and no default changes.
- Sumi is black ink and one red on warm paper: a light theme. Wangan is a blue night with red for what is selected. Ghostwire is teal on black with pink for what is late.
- On Sumi nothing glows: light laid over paper only washes it out, so glows become soft ink shadows. New drawings must take their colors from the theme, never a fixed light or dark one.
- The dock's swatches for the three are one shared list (`SHARED` in `gallery/control/model.ts`).

## 2026-12-27: calmer pictures (build 0.17)

- Wireframe terminal, on Tim's word: no city view on Prep, Notes, Models and Settings. Today, Workspaces, Inbox and Calendar keep theirs. The skyline over the terminal bar is brighter (opacity 0.72, from 0.4; 0.56 on Notes and Calendar, from 0.24).
- Cyber + Mono: nothing crosses the next event, the open mail, the open page or the token columns any more, and Notes has no rain under its tabs. Rejected: the sweeps and bar code shades of 0.16.
- Its pictures have five inks a theme (`art` in themes.ts, drawn by `plotInks`): the sun, its low light, the distance, water and what is near, and stars. In Mono the amounts (meters, week load, token columns, Prep's columns) are in color too; words, frames and buttons stay black and white.
- Cyber + code: a car drives past a night city, seen from the side, on Workspaces, Notes and Settings, in place of the plain drawn in slashes. A narrow box gets a smaller car. No falling code under the pages in Notes.

## 2026-12-27: clearer buttons (build 0.17)

From Tim's choices on the "Waypoint build 0.17" page (33 buttons; HUD and original, the two Starts, Save tabs, Add last window, the Enter sign, ^, +1 and Fit stay as they were). Same rules in all four designs:

- Deleting asks first: the first click turns the button into "Delete?" (or "Remove?"), a second within 4 seconds does it, then the question goes away (`kit/ask.ts`).
- One sign, one meaning: a trash can or "delete" deletes for good, "remove" takes something off a list (saved tabs, a job's models), a cross only hides a panel, and a finished to do has a check mark.
- A job's model has a small arrow and opens the list of models (`kit/PickModel.tsx`, action `pickModel`), instead of stepping to the next one. "+ Add a model" and "Back to default".
- A box's name on the Map opens its workspace; a magnifier beside it searches the box. A building in the Wireframe city goes to its window; hiding is the panel's button.
- The Status panel's windows row is only a line; the refresh button beside it says that it flips through the Spaces.
- Words: a workspace is Live, Mixed, Hidden (was Asleep) or Empty; windows hide and show; saved tabs say "close tab", "sleep" and "keep open" under "When I close this workspace"; "Log review", "Finish problem", "Needed a hint", "Read from Obsidian", "Mark priority" and "Remove priority", "Websites" and "Linked notes".
- The logo opens Today; the wordmark's size is set in Control only. The Code terminal's contact line is gone.
- Not covered: D in the search still deletes a workspace of his own at once.

## 2026-12-27: the icon and the name (build 0.17)

- The icon is "Switch", number 2 of the sheet Tim brought from another designer: a W whose last stroke leaves a broken ring, lilac (#948BEE) and cream (#EFF4DC) on black. It is one shape everywhere: the Dock (`app/icon/icon.svg`), a heavier drawing up to 32 px, and the menu bar in one color. It replaces the ASCII W (`app/icon.swift` is gone).
- In a header the same shape takes the theme's colors. Wireframe terminal and Cyber + Mono draw it in smooth lines; Code terminal and Cyber + code draw it in pixels and characters.
- The name is only the word, in a face that fits each design: Bruno Ace as a neon tube (Wireframe terminal), Zen Dots (Cyber + Mono), characters (Cyber + code), pixel letters in the header and characters at the top of the terminal's transcript until it is cleared (Code terminal). The two faces are outlines in `kit/brandShapes.ts` (OFL), so no font loads.
- "Full wordmark" off leaves the icon alone, not a W.
- Gone: the pixel wordmark with its dithered depth and the shade that passed over it (`kit/Word.tsx`, `kit/wordmark.ts`). Cyber + Mono's name slips for a moment every 13 seconds instead, with Motion on.
- Rejected: four rounds of drafts (pins, cards, cyberpunk signs, labels, 航点) on the page "Waypoint icons and logos".

## 2026-12-27: zoom, one popup look, the settings popup, tips, a white icon (build 0.18)

Tim's choices of 04:02 on the build 0.18 page.

- Zoom: Cmd with +, − and 0 zooms the whole page everywhere, like a browser tab, 50% to 200%, one number for the whole app. Waypoint.app does it with the web view's own zoom, so layouts, canvases and drags need no arithmetic; the CSS zoom of 0.7 to 0.17 ("Size of everything", 70% to 130%, one per design) is gone, and the size of the design that is on carries over to the nearest step. The Map and Workspaces keep Ctrl with the same keys, pinch, and their − 100% + Fit. A box at the top right shows the percent for 2 s and keeps its own size; "Zoom 67%" stays in the bottom line until it is 100% again.
- The popup has one look in every design: Code terminal's, with the top left and bottom right corners cut, in the color that is on. This replaces the four looks made earlier the same night. Its zoom is its own; the window keeps its size, so zoomed out it shows more rows.
- Control opens the quick settings as a popup at the top right again, as before 0.15, instead of the dock along the bottom. The Settings tab stays a page of its own with every setting.
- Tips: one switch in both places takes away the short lines that explain a page (Code terminal's comments that say how something works, the Map's key in Wireframe terminal, two lines on Models, what the command lines suggest). Labels, empty states, warnings and names on hover stay. The Map's key also has its own Close.
- App icon: one color, white on black (ring #a9a9a9, W #ffffff). It does not follow the theme. The icon inside the app keeps the theme's colors.
- Wireframe terminal, on Tim's word: no small city views with app signs on Today, Workspaces, Inbox and Calendar, and the name at the top doesn't flicker. The Map's city and the far skylines stay.
- Found on the Mac: while a WKWebView is zoomed, WebKit measures px in `@container` rules without the zoom, and counts the zoom twice in a font size made of cq units. So container rules are in rem, and such a font size is divided by `--pz`, which `prefs.ts` sets (`zoomCss.test.ts` guards both).
- Zoomed in so far that the pages don't fit in one line, the top bar wraps, and the wordmark goes before a key does. Nothing changes at the usual sizes.

## 2026-12-27: the name in Wireframe terminal, and Control's lists (build 0.19, not installed)

- Wireframe terminal's name is in letters drawn for Waypoint, in place of Bruno Ace, and Orbital's name tag is teal with an amber ring in place of pink. Tim asked for Arasaka's font. Its lettering is the game's own artwork, so the letters only take its manner: wide, square, heavy.
- Control keeps 0.18's whole list. The short version planned the same morning is dropped on Tim's word. Design and Color open as lists and show a picture of what is pointed at. The pictures are files, not live drawings, so pointing costs nothing; `frontend/scripts/look-previews.py` makes them again when a Map changes.

## 2026-12-27: Workspaces as a city street, and an All tab (build 0.19, not installed)

- Wireframe terminal only, on Tim's word. The flat bars became towers, a shape per app, drawn from memory, state, to dos and saved tabs, so nothing in the picture is only decoration except the skyline behind it. His pictures set the mood; no building, sign or mark in them is copied.
- All compares workspaces on one scale. The skyline and the table share their columns, so a block and its numbers read as one.
- No label flickers in this design. What still moves carries no words.

## 2026-12-27, evening: buildings that rise, a living city, and trials (build 0.19, not installed)

- Workspaces has its old layout again, on Tim's word, with the new buildings on it. All is a switch on the street, not a page of its own, and the comparison table of two hours before is gone.
- A building is a kit of modules, not a picture stretched to a height, so growth shows as new modules. Designs are handed out so that no two windows look alike and none changes when others come and go.
- What moves in the city is one canvas over the drawing. Inside the drawing each change would redraw its glow. Rooms behind another building are left out by a check of what stands in front.
- The city past the workspaces is a canvas under the Map, made from each block's own number, kept as a picture between visits. In the test browser a change to the Map takes 44 to 62 ms, as before (37 to 50 ms).
- One flickering sign at a time is allowed again in Wireframe terminal; no more than two dips a second.
- Folders, the line under them, the Map's buildings and the name's letters are on trial, each with a switch in Control. Tim picks; the rest goes.
- The Arasaka logo's lettering is not copied. Open fonts stand beside our own letters instead.

## 2026-12-27, late: one Calendar picker, help everywhere (build 0.19, not installed)
- One picker turns the Calendar in every design (`kit/WeekPick.tsx`, U1); Previous, This week and Next are gone. Reason: my words, 21:58; a month away was many clicks.
- `help` is made from rows that name every part of a command (`kit/help.ts`), and a test fails when a part has no explanation. Reason: help must not fall behind the commands.
- "Stale 9d" is now "9 days late" on every page. The data keeps its short form (`Late 9d`). Reason: "stale" did not say what was wrong.
- The day strip draws the Map's own buildings on a canvas and keeps the still parts, so opening Today draws them once. Reason: speed (S); drawing them each time cost about 20 ms a page change.

## 2026-12-27, night: a hologram, and a Map without a ground (build 0.19, not installed)
- The icon turns without a 3D library: a flat copy seen from the side is one skew, so a stack of copies is a solid plate. Reason: a library would be larger than the whole design.
- Roads and heights come from each corner's own number, like the buildings, so nothing is stored and a corner always looks the same.
- A road's visibility is read once into a small sheet, and each car asks it. Cutting the cars out of a picture on every frame kept the test browser 75% busy at rest; now it is about 13 to 18% (3% before the living city). Not measured on the Mac: part of P0.
- Dragging the Map moves its picture, which is drawn 160 px past the board, and draws it again once the hand rests or it runs out. Reason: drawing the whole city for every step of a drag made it stutter.

## 2026-12-27, 23:28: calmer cars, roads with a color, flyers (build 0.19, not installed)
- Streaks of light became a few slow car models. Reason: my words, they pulled the eye away from the workspaces.
- A model is a list of blocks, drawn once for each heading and then only moved. A flyer is one small picture the browser moves itself, so it glides without being drawn again.
- The boxes' names are a drawing of their own over the cars and the sky, so nothing passes over a name.
- Squad and ambulance flyers are my own shapes. Reason: the game's vehicles, names and badges are not mine to copy into a public repo.

## 2026-12-27, 23:45: flat flyers on the roads, and no black light (build 0.19, not installed)
- A flyer is a flat line drawing in the theme's ink over a road, not a solid model with colors of its own. Reason: my words; everything around it is drawn in lines.
- Glow has its own color variables, and black ones are transparent. Reason: a black halo on paper looks like a smudge.

## 2026-12-28: no rain, and less lag (build 0.19, not installed)
- The rain is gone. It moved a masked layer over the whole Map 60 times a second and cost more than everything else there together (46 of 124% of one core in the test browser).
- An endless CSS animation that glides makes the browser build the page 60 times a second. In Wireframe terminal none is left: they step on the shared clock, ten times a second, or stand still. The folders' moving light was one (28%).
- Measure the CPU of all the browser's processes, not the main thread: scripts were 2% of the Map's cost.
- The far city is drawn 26 blocks or roads a frame and shown when it is done. Reason: drawn at once it stopped a drag for 350 ms.
- A drag on the Map painted the whole SVG city again on every frame (2.4 s of painting for 80 frames), because its box had a new transform and no layer of its own. `.pt-pan` moves, `.pt-world` inside it scales: a move paints nothing, and a zoom still paints sharp.
- The far city is six canvases, not one: a picture of 8 million pixels held a frame up for 150 ms when it was rendered in one go.
- Cars are off by default. Without them the Map at rest costs about half (30 to 15% of a core, test browser, before the larger far city; 21% with it).

## 2026-12-28: Code terminal is one editor, Cyber + code gets Cyber + Mono's colors (build 0.19, not installed)
- Code terminal has no tabs. Every page is a file in the explorer, so there is one place to look for a page.
- Cyber + code's Orbital takes every value from Cyber + Mono's: green for what is lit, selected or next, amber for text and the present. A theme can set a panel's title, what is next and the sun's light and water apart.
- A fixed version of the two Cyber designs waits for my choices from the comparison file.

## 2026-12-28: one Cyber design in place of two (build 0.19, not built yet)
- Cyber + Mono and Cyber + code become one design with Mono's layouts and Cyber + code's look. Reason: my picks from the comparison took layouts mostly from the first and letters, tabs, buttons and pictures from the second.
- Pictures of the sky are computed from real elements, not drawn by hand: they stay right on any date and need no network.
- The versions are a live page outside the app (`proposed-designs/cyber-fixed/`). The app changes once, after the picks.

## 2026-12-28: the Cyber design gets serious (build 0.19, not built yet)
- Pixel type, glow, buildings and most pictures go. Reason: they read as a cartoon, and I use this every day.
- What is drawn shows data: the sun is the day, the ridge is the week's hours. Reason: a picture that says nothing takes room from one that does.
- Deadlines leave Today. Reason: they were the to dos again.
- Prep gets a probability log beside the LeetCode log.

## 2026-12-28, evening: the serious Cyber is in the app (build 0.19, not installed)
- One design, `exchange`, called Cyber, takes the place of Cyber + Mono and Cyber + code. A saved `cyber` or `cyber_code` opens it in Amber. The old code is in git before ST-G98.
- Boxes on the Map and on Workspaces no longer move and there is no canvas to zoom in this design. Reason: I picked a grid that fills the window; every workspace is always on screen.
- A Google event names no workspace. It belongs to one when its calendar or its title has the workspace's name; the lines on the Map start from that, and other events fill what is left of five.
- The colors of the words in Notes are names of the theme's colors, not fixed ones. Reason: they stay readable in every color, also on paper.
- Reset look leaves the note colors and the template. Reason: they are mine, not a look.
- A probability question counts once, by its last try. Reason: doing one again should move its topic.
- At rest its Map takes 3% of a core in the test browser, all processes; Wireframe terminal's takes 23%.

## 2026-12-28, night: the first parts of the speed work (build 0.19, not installed)
- Refresh is one request, `GET /api/live`. It asks the app's own GET routes inside the process, 8 at once, 8 seconds each, and answers all of them together. Reason: coming back to the window sent 38 requests and redrew after many of them.
- A route that fails or is too slow is left out of the answer, and only that part reads "Updated 8 min ago". Reason: one slow part must not hold the page.
- Coming back within 10 seconds of a full read asks nothing. A reload of one part does not count as a full read.
- The first load asks for Models by itself. Reason: it takes about 0.3 s, because it looks for the accounts, and the other pages don't need it.
- A quiet reload redraws only when something changed.
- A story frame is never sent to a model twice: its fingerprint is kept in `story_frames`, never the picture.

## 2026-12-28, late: my answers for build 0.19 (built, not installed)
- From 2027-01-01 mail, calendar and the Prep notes sync once a day, at midnight, and nothing else syncs by itself. Asleep at midnight, it runs at wake, once. The Sync buttons still work at any time.
- Removing a repeating event asks: only this one, or every one. Google is never written; the removal is mine, in Waypoint.
- A date written in Notes flashes from 2 days before, once a second. A late one stands still in red. Reason: a sign that always flashes stops meaning anything.
- Due dates from Notes show on Today (a week late to two weeks ahead) and on the Calendar. Cyber's Today gets them in a panel of their own; the to dos' deadlines stay out of it, because they are the to dos again.
- They are read from the files, never copied into the database. Reason: a line has one home, and an edit outside Waypoint counts too.
- The daily token limit starts at 30,000. A story check costs about 9,000.
- The Map keeps its newest look. The other tries and their settings are gone.
- Waypoint is under the MIT license: anyone may use, change and share it.
- Later: the winter schedule's times and RealTorch's hours. No pick yet: the name's letters in Wireframe terminal, so that choice stays in Control.

## 2026-12-28, night: Notes, Settings and speed finished (build 0.19, not installed)
- Notes is one blank page, the file `notes.md`. The page with folders is "Old notes", behind Settings › Dev settings; its files don't move.
- Test looks at the sign-in and calls no model; "Make one model call" is a button of its own. Reason: a button that costs tokens says so.
- A change shows before it is saved. A failed save takes that one thing back and says so; Notes and settings keep it on screen with Retry instead. Reason: what I typed must not vanish.
- No page is kept hidden for speed. Going back to one already takes under 50 ms; what cost was the Mono layout, made unseen under every design. It is made the first time it is shown (47 requests a load, now 9).
- Pages come in over 120 ms, popups over 90 ms, by opacity and place only, from one file. Code terminal has a Motion switch too.
- Settings has Calendar (put a removed event back) and a frame counter under Dev settings.
- P0, 0.18 then 0.19, test browser on this Mac, sample data, 1440 x 900, ms. Going back to a page, median and worst: Code terminal 24 and 34, then 16 and 20; Wireframe 16 and 32, then 16 and 24; Cyber + Mono 19 and 31 and Cyber + code 17 and 32, then Cyber 16 and 21. Worst first visit: 35, 29, 41 and 37, then 24 to 35, 43 to 49 and 26 to 33. A drag on the Map: 17 a frame in both, no frame over 25 but one in Code terminal. A key in Notes: 7, 7 and 4, then 2 to 7, 5 and 5. Map at rest, share of a core: 7, 46, 22 and 16%, then 5 to 12, 29 and 6 to 14%.
- Those are not Waypoint.app's own numbers: in its engine only script and layout were timed (9 to 41 ms a page), as a window out of sight draws no frames.

## 2026-12-28, night: shorter names and more colors (build 0.20, not installed)
- Wireframe terminal is Night City, Cyber is Terminal, Code terminal is Code. Only the names: the ids stay, so nothing saved is lost.
- Each design got six colors to try that fit what it is (a city, a terminal, an editor), one of them light.
- Terminal's colors don't glow, the new one neither. Reason: I asked for that design to be serious and easy on the eyes.
- My picks, 20:23 (they replace the ones of 20:04): six of the 18 new colors stay (Sodium and Blackout in Night City, Cobalt and Ledger in Terminal, Solarized and Merge in Code) and five old ones go (Mono blue in Night City, Olive in Terminal, Mono, Mono blue and Daylight in Code). Night City and Code open in Orbital, Terminal in Amber, as before.

## 2026-12-30: the popup in boxes (build 0.21)
- The popup's look follows the design: List in Code, Boxes in Terminal, Columns in Night City. Settings can set one for all.
- Its color is the app's, read before a show is drawn, or one I pick that stays ("Match with theme" is the default). A small preview is in Control and in Settings.
- One box and Recent were tried and dropped (they are in ST-P1).
- Song keys are Cmd-[, Cmd-P and Cmd-]: the arrows are the selection's, and letters are the search's.

## 2027-01-01 · U1–U3 · Popup sorting

- File a whole window, including its Chrome tabs. A single tab would need a separate choice between saving and moving it.
- The nonactivating Hammerspoon panel accepts pointer events. Use the element under the pointer for drops at every zoom. Only the ghost position needs zoom compensation.
- The same move handles drag, shortcuts, Sort and Move to box. Queue saves per window and forget Undo when the panel hides.

## 2027-01-01 · U2 · Show all of Unsorted

Control-S and ⌘S open the same list of open, hidden and closed windows. Each row selects a window without activating it. Keep the numbered boxes beside the list as it scrolls, and keep skipped rows available until Sort ends. A Chrome window still moves as a unit.

## 2027-01-01 · U2 · Browse a box and return windows to Unsorted

Clicking a category name in Sort opens its windows without filing the current selection. Move is a separate button beside each destination. Unsorted stays at the top of the list and also has the 0 key. Sort can open with no Unsorted windows so the first one can come back from any box.

## 2027-01-01 · P11 · Reveal extra windows in Boxes

Clicking “2 more inside” expands only that box. The first newly revealed window becomes the keyboard selection. Long lists scroll inside the cell. Show less collapses it, and the next popup session starts compact.
