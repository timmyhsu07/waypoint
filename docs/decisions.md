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
- Google account: timmyhsu07@gmail.com (my productive professional account). Its Gmail and Calendar tabs live in Chrome's "Timothy" profile (Default), where it is Google account index 1; the extension goes in that profile.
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
- K1 sign-in uses Waypoint's own loopback receiver on 127.0.0.1 (a random port), which waits up to 10 minutes and ignores stray connections. Another account is refused and its new token revoked; a reconnect revokes the token it replaces. Reason: the library's receiver served a single connection and failed with "localhost refused to connect".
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

## Open questions
- v1 is 30 features (added N9, N10, K7, O1, O4, P1, P2). Consider moving C1, G2 and G1-G3 or H1 to after v1, and whether C5-C8 and B4-B6 join v1.
- Space mapping (N7): worth private-API risk later, or never?
- Send email from the HUD (needs gmail.send) or keep sending in Gmail only?
- Design: default layout (map or console), fixed vs moving districts, one map vs per-district maps, default colorway.
- Design: should groups on a board be draggable too? Should box positions sync across devices or stay local?
