# Waypoint features

Edit this file to add or cut features. Once an ID is assigned it stays fixed, so commits can reference it.

Legend: **v1** = weekend build. (planned) = in the original plan. A model name means the feature calls Claude through the LLM backend (K6); no model means plain code and zero tokens.

## v1 scope
A1, B1, C1, D1, D4, G1, G2, G3, G7, H1, K1, K2, K3, K4, K6, K8, K9, K12, L1, L2, L3, L4, L10, N1, N3, N4, N5, N9, N10, N11, K7, O1, O4, O12, P1, P2

## A. Today
- [ ] A1 Morning digest: schedule with free blocks, deadlines this week, emails needing a reply, top 3 tasks, one review problem (planned) · code template, no tokens (O4) · **v1** · 2026-12-07 (M14): no free blocks; the schedule shows events only
- [ ] A2 Evening shutdown: type what you did, it updates tasks (planned) · Haiku
- [ ] A3 Time-blocking: place top tasks into free blocks, one click adds them to the calendar
- [ ] A4 Sunday review: done vs slipped per area, next week's deadlines, token usage · Haiku

## B. Calendar
- [ ] B1 Read all calendars; compute free blocks (planned) · **v1** · 2026-12-07 (M14): free blocks cut everywhere (Calendar, Today, Stats); every time on screen reads 12-hour ("9:05 AM")
- [ ] B2 Create and move events from the app (needs calendar write scope)
- [ ] B3 Overload warning: days with too few free hours or conflicts
- [ ] B4 Calendar tab: one click focuses the existing Google Calendar tab (opens one if none)
- [ ] B5 Voice add: speak an event; on-device speech to text, date parser first, Haiku fallback · Haiku; confirm before creating
- [ ] B6 Typed quick add with the same parser
- [x] B7 Month view: the Calendar opens by Week or Month (W and M switch, ← and → move); a month cell lists a few events, then "+N more"; clicking a day lists it at the right, and its week opens the Week view · built 2026-12-07 (M14)

## C. Email
- [x] C1 Triage new mail into needs reply / FYI / ignore, each message once (planned) · Haiku · **v1** · built 2026-12-06 (M12): the Inbox filters, Today's needs-reply list, Triage now
- [ ] C2 Draft a reply into Gmail drafts, never sent (planned) · Sonnet
- [ ] C3 Turn an email into a task with a link back to the thread
- [ ] C4 Waiting-on list: sent emails with no reply after N days
- [ ] C5 HUD reader: read email and threads in the current colorway; sanitized HTML, images off by default
- [ ] C6 Original toggle: one click focuses the existing Gmail tab on the same thread (opens one if none)
- [ ] C7 HUD reply composer: type replies in the HUD; auto-saved as a Gmail draft on the thread
- [ ] C8 Composer to Original and back: switch to Gmail with the same draft open; switching back reloads it

## D. Tasks (core list everything feeds)
- [ ] D1 Tasks with area (Research, Classes, Internships, Prep, Projects, Clubs), due date, status, link (planned) · **v1** · 2026-12-07 (M14): a to do reads "Pset 8 -> Due Fri 12.11", the due part in the theme's due color (Mono red, Ice pink, Arasaka yellow, Orbital flashing red); in a narrow column the due part drops under the title instead of being cut
- [ ] D2 Quick capture: add field at the top of the To do list (pick the box), a hotkey, or a `wp add "..."` command
- [ ] D3 Recurring tasks (weekly lab meeting, problem sets)
- [ ] D4 Priority score from due date, importance and days since last touched · **v1**

## E. Academics
- [ ] E1 Course pages: paste a syllabus once, model extracts dates, you confirm · Haiku (once per course)
- [ ] E2 Grade calculator: weighted average and score needed on the final
- [ ] E3 Canvas sync for assignments, if Rutgers allows personal access tokens

## F. Research
- [ ] F1 Project pages (GLIMPSE, imaging pipeline): status, next action, links to repos and Drive
- [ ] F2 Experiment log: date, what ran, result, next step
- [ ] F3 Meeting notes to action items in Tasks · Haiku
- [ ] F4 Reading list with notes

## G. Internships
- [ ] G1 Application tracker: company, role, track (quant/SWE/ML), status, open date with verified flag and source link, deadline, referral · **v1** Built in M10 as the pipeline in the Internships workspace (stage counters, click a stage to move it on, inline edit). Cut 2026-12-07 (M14): the pipeline is gone from the Internships workspace; roles go to my Google Sheet (G2). The applications table stays.
- [x] G2 My internship Google Sheet is the tracker: Add on a G7 suggestion writes the role into the next empty row of the tab my link opens on · **v1** Built 2026-12-07: the Sheets API with the `spreadsheets` scope (my choice: append a row, on Main Companies); columns matched by header name; one Sheet and one tab only; the 31-program import is no longer needed, the Sheet already holds them. Earlier: Import the existing 31-program Excel tracker · **v1** Waits: the tracker is a Google Sheet; how to read it (a CSV export or the Sheets API, read-only) is decided later. · 2026-12-07 (M14): roles Check zero2sudo finds go to that sheet once it is linked; until then their Add button is off
- [ ] G3 Deadline and stale-application reminders in the digest · **v1** Built in M10: Today's AP section (Open ones due within 6 days, overdue included; Applied, OA or Interview with no stage change in 14 days). Cut 2026-12-07 (M14): Today's AP section went with the pipeline.
- [ ] G4 Contacts: name, company, last contact, next follow-up date
- [ ] G5 Recruiting email detection (OA invites, interview scheduling, rejections) suggests a status change to confirm · Haiku (runs inside C1)
- [ ] G6 Paste a job posting, extract role, deadline and requirements · Haiku
- [x] G7 Check zero2sudo's Instagram story for internships: one click; the extension reads the story in my Chrome, ChatGPT reads the frames (K12), new ones wait as suggestions to Add or Skip · ChatGPT · **v1** Built in M10. · 2026-12-07 (M14): the Internships workspace keeps only Check zero2sudo and its suggestions (Skip; Add waits for G2) · 2026-12-07 (G2): Add writes the role into my Sheet

## H. Prep
- [x] H1 LeetCode log with pattern tags and spaced-repetition review dates · **v1**. Plan: docs/plan-prep.md. Built in M9 with manual add and the public details lookup; the extension watcher and the daily sync are left for later (no LeetCode account):
  - attempts come from an extension watcher on leetcode.com/problems, a daily public GraphQL sync and manual add;
  - review steps at 1, 3, 7, 14 and 30 days;
  - read-only, and the LeetCode session cookie is never stored.
- [x] H2 Pattern coverage view showing weak patterns (M9)
- [ ] H3 Quant prep track: probability, brainteasers, mental math
- [x] H4 Weekly prep hours against the 12-15 hour target (M9)

## I. Notes
- [x] I1 Markdown pages with a plain editor and preview · built 2026-12-06 (M13): the Notes page. Pages are .md files in `<data dir>/notes`, a local git repo with a commit at most every 5 minutes and at shutdown; a page per ISO week (`week/2026-w49.md`) opens first; Edit saves 1 s after typing and on Cmd-S, never over a file changed outside (Reload or Keep mine); Preview draws the markdown by code. This week lists the to dos due Monday to Sunday
- [x] I2 Links between pages and tasks, with backlinks · built 2026-12-06 (M13): `[[name]]` opens or makes a page; 04 Backlinks; 05 Linked to dos (a to do's link `note:<page>`, and a page's `- [ ]` lines with + To do)
- [ ] I3 Search across pages, tasks and applications (SQLite FTS5)
- [x] I4 Box pages: each box's to dos are written into its Notes page `boxes/<box>.md` between two marker lines (open ones by due date, then those done in the last 7 days); the rest of the page is mine; to dos without a box go to `boxes/Unsorted.md` · built 2026-12-07 (M14)

## J. Ask
- [ ] J1 Chat over all of the above with tools (planned) · Sonnet. The Claude app already does this with my connectors; build last or skip.

## K. Platform
- [ ] K1 Google sign-in, single user, runs on my Mac · **v1**
- [ ] K2 Run and usage log: every model call and scheduled job writes a row (time, job, feature ID, backend, model, tokens in/out, estimated cost, result or error); daily token cap (planned) · **v1**
- [ ] K3 Scheduled morning job on the Mac · **v1**
- [ ] K4 Digest emailed to myself; push notifications later · **v1**
- [ ] K5 Phone access or hosting
- [ ] K7 App shell: phase 1 Hammerspoon webview + launchd backend + Hammerspoon hotkey, all starting at login; phase 2 Waypoint.app (Swift since M11) in /Applications with menu bar icon, autostart and Python sidecar, signed with a self-signed local certificate (docs/packaging.md, docs/hardening.md Z11) · **v1** (phase 1) · decided 2026-12-06: the hotkey shows only the switcher popup, and Waypoint is a normal app window the popup can reopen (M11, phase 2 window part; built 2026-12-06 as a Swift app, the user's choice over Tauri) · 2026-12-07 (M14): the close button minimizes Waypoint to the Dock (leaving full screen first, and going back to it when restored); the nav reads Map, Today, Workspaces, Notes, Inbox, Calendar, Prep, Models
- [ ] K6 LLM router: one `call(job, input, schema)` every feature uses; picks the model for the job, falls back, logs every attempt (docs/model-routing.md) · **v1**
- [ ] K8 Connected accounts: Claude Pro via Claude Code (default), Anthropic API key, Ollama (optional local); keys in the macOS Keychain; Models page with connected state, test button and usage · **v1** (Claude + Anthropic only) · 2026-12-07 (M14): account states in neon teal; a job missing from the short name list shows its plain name
- [ ] K9 Fallbacks and cooldowns: classify model errors (limit, credit, busy, auth, missing, down), read reset times, move to the next model, return when free; status shown in O6 · **v1**
- [x] K11 Token usage chart: tokens per day over 7, 14 or 30 days from the K2 log, click a day for its split by job and Pro or API cost, per-job totals, daily cap and API spend · built 2026-12-06 (M13): the Map's 07 Tokens panel (GET /api/models/usage) · 2026-12-07 (M14): plain job names (Mail triage, Story check), labeled parts, more room between rows
- [x] K10 Model picker: a default plus one `provider:model` per job (triage, parse_event, shutdown, draft_reply, chat), backups per job, "use sonnet" in chat · built in M7: the Models page lists each job's models in order (click one to change it, + Backup, Reset). "use sonnet" in chat waits for a chat feature
- [x] K12 ChatGPT as a connected account: `codex exec` on my ChatGPT login (the Codex CLI), read-only, every agent tool off; the one model that reads images (G7) · **v1** Built in M10.
- [x] K13 Gemini as a connected account: Google's Gemini CLI (`gemini`, headless) on my Google sign-in, every tool off, no API key · built 2026-12-07: `gemini:default` in every job's picker and the Test job; not in any other job's default order. Live check waits for the CLI to be installed

## L. Workspaces (central hub for windows and tabs)
- [x] L1 Workspace definitions: named groups (e.g. GLIMPSE, Imaging lab, Recruiting, a class) holding browser tabs and tab groups, folders and files to open in apps, a terminal directory, and linked tasks and notes · **v1** Built in M10: each box is a workspace (its filed windows, saved tabs, to dos and a note); the terminal directory and linked notes are left for later. · 2026-12-07 (M14): "Add last window" adds the window used just before Waypoint (was "File front window here")
- [x] L2 Save snapshot: capture the current browser window's tabs (URL, title, group, pinned) and open app documents into a workspace · **v1** Built in M10 for tabs; open app documents come from the box's filed windows and their pointers.
- [x] L3 Open workspace: one click reopens its tabs in their own window and opens its apps on the right files and folders · **v1** Built in M10: tabs through the extension, Closed windows through the shell's reopen. · 2026-12-07 (M14): Open all also reopens a box's app windows that have no saved pointer · 2026-12-07 (M15): the box's Chrome window comes back as it was: shown again when it is still there asleep, else restored from Chrome's own copy (history and scroll kept), else its saved tabs open
- [x] L4 Close workspace: saves first, asks for a one-line "where I left off" note, then closes its tabs and apps to free memory. The note shows the next time it opens · **v1** Built in M10; Chrome windows close through their tabs, locked windows stay. · 2026-12-07 (M15): the Chrome window is minimized with its tabs asleep, or, when every tab closes, closed with Chrome's copy of it noted; ChatGPT and Claude quit (N6)
- [ ] L5 Window layout: save and restore window positions and sizes per workspace (needs macOS Accessibility permission)
- [ ] L6 Switcher: global hotkey with fuzzy search; switching saves and closes the current workspace and opens the next
- [ ] L7 Snapshot history: every save is versioned, so a tab closed last week can be restored
- [ ] L8 Memory view: RAM per category on the overview (live vs asleep, RAM bar, Sleep idle / Wake all) and per window on each category board (LIVE / SLEEP / CLOSED, Park all)
- [ ] L9 Auto-save: snapshot on a timer and before sleep so a crash or restart loses nothing
- [x] L10 Per-tab park mode: Close (frees memory, reloads, still signed in), Sleep (discarded in a collapsed tab group), Keep live (parked minimized window, no reload) · **v1** Built in M10. · 2026-12-07 (M15): Sleep and Keep live stay in the box's own window, which is minimized; a tab with no mode saved sleeps; each chip says what its mode does, and the panel's footer what each app gets
- [x] L11 Scroll restore: save scroll position before closing a tab and restore it after reopening · built 2026-12-07 (M15) through Chrome itself: a sleeping tab keeps its place, and a fully closed window comes back from Chrome's own copy (`chrome.sessions`) with history and scroll. A copy is gone after 25 more closes or when history is cleared; then the saved tabs open without it

Implementation notes:
- Browser (decided): one Chrome-family Manifest V3 extension using the tabs, windows, tabGroups and discard APIs, posting snapshots to the local Waypoint server on localhost. Works in Chrome, Brave, Arc and Edge. No Safari version.
- Apps: `open -a "<App>" <path>` to open; AppleScript/JXA for window bounds (Automation and Accessibility permissions).
- VS Code: one .code-workspace file per workspace; VS Code restores its own editors and unsaved changes (hot exit).
- M15 (2026-12-07): no .code-workspace files. A VS Code window points at its folder (N5) and reopening the folder brings back its editors. Unsaved files and terminals survive a window close only with two VS Code settings I set myself: `"files.hotExit": "onExitAndWindowClose"` and `"terminal.integrated.persistentSessionReviveProcess": "onExitAndWindowClose"`. Waypoint never changes them.

## N. Nodes and windows (organize, don't replace, macOS windows and Spaces)
- [x] N1 Edit boxes on the map: add, rename, delete, drag to move (25 px snap) and resize; lines to each box redraw live; Research always exists; positions and sizes saved (nodes table x, y, w, h). Removing a box moves its windows to Unsorted · **v1** · built 2026-12-07 (M14) as the Workspaces board: drag a header to move a box, its corner to resize it, 25 px snap, a canvas bigger than the window, + New workspace; the Map stays arranged by itself
- [ ] N2 Sub-nodes: nest a node inside another (e.g. RealTorch under Projects) or promote it to its own district
- [ ] N3 Window inventory: every open window on the Mac (app, title, Space) plus Chrome windows and tabs · **v1**
- [x] N4 Parking lot: unassigned and newly opened windows land in a tray at the city edge; drag a window onto a node to file it there · **v1** Built in M10 as drag on the Map; the tray is the Unsorted box.
- [x] N5 Per-window mode: On bar (left alone in its macOS Space), Stored (minimized or app hidden; stays live, no reload), Closed (quit or closed, pointer saved, memory freed), plus Lock (never hidden or closed by bulk actions) · **v1** · 2026-12-07 (M15): a VS Code window points at the folder VS Code itself has open (its storage.json), then the projects folder; an Obsidian window at its vault and note (`obsidian://open?vault=&file=`, opened only in Obsidian) · built 2026-12-07 (M14): the Map's words are OPEN, HIDDEN and CLOSED; Closed windows stay on the Map and reopen in one click
- [x] N6 Node actions: Open (bring its windows forward), Store (hide all), Close (save pointers and close all except On bar and locked). Extends L3/L4 from tabs to all windows · built 2026-12-07 (M15) for Open and Close: Close closes the box's windows (not locked, Chrome through its tabs) and quits ChatGPT and Claude unless one of their windows is open outside the box or locked; Open all reopens Closed windows and launches those apps. Store (hide all) is left for later; Open doesn't raise open windows, which would flip Spaces
- [ ] N7 Space mapping: pin a node to a macOS Space. Needs private macOS APIs (Hammerspoon hs.spaces or yabai) or Raycast's Move to Space; may break on macOS updates; later and optional
- [ ] N8 Import my Spaces: first-run step that proposes one node per current Space from its windows, for me to confirm or merge
- [ ] N9 Switcher: global hotkey shows Waypoint, fuzzy search over nodes, windows, tabs, tasks and emails; Enter focuses the target (macOS moves to its Space); Waypoint hides after · **v1**
- [ ] N11 New project in VS Code: name → `~/Programming/<name>` with README, AGENTS.md template and `git init`, opened with `code`, new category, VS Code window filed into it · **v1**
- [ ] N12 Category board: each category opens its own mind map (groups and items, 90-degree connectors) and to-do list, with that category's windows and memory on the right; Internships uses the pipeline (Open, Applied, OA, Interview, Offer) as its map and applications that need action as its to-do list
- [ ] N10 Event-driven window tracking: Hammerspoon window events push changes to the backend; no polling · **v1**

Implementation notes:
- macOS has no public API for Spaces, so N1-N6 never move windows between Spaces. "On bar" means Waypoint leaves the window where it is; everything else is minimize, hide, raise or close, which the Accessibility API supports.
- Window helper: Hammerspoon (hs.window, hs.application, hs.window.filter) exposing a small localhost API to the backend. Needs the Accessibility permission. pyobjc in the backend is the fallback.
- Chrome tabs inside a node still go through the L extension; a Chrome window is also a window in N3.

## P. Switcher behavior (borrowed from Raycast, see docs/raycast-notes.md)
- [ ] P1 Provider interface: every module implements `search(query)` and `actions(item)`; the switcher merges results; each provider has a timeout so a slow one never blocks · **v1**
- [ ] P2 Action panel: Cmd-K on any result lists its actions (Open, Store, Close, Move to node, Copy link) with single-key shortcuts · **v1**
- [ ] P3 Push and pop navigation: Enter drills in, Esc goes back, Esc at the root hides the app
- [ ] P4 Frecency ranking of results, stored locally
- [ ] P5 Fallback commands when nothing matches: add task, add event, search Gmail, search the web
- [ ] P6 `commands/` folder: scripts with a metadata header become switcher commands
- [ ] P7 Aliases and optional hotkeys per node or command
- [ ] P8 Menu bar readout: next event countdown and tasks left today
- [ ] P9 Auto-store idle windows after N minutes (never locked or On bar windows)
- [x] U1–U3 (0.22) Drag a window to a box or Unsorted. Control-S or ⌘S lists all Unsorted windows. Click a category name to browse it. Select a window and click Move beside its destination. ↑↓ select, 0 returns to Unsorted, 1–9 file, → skips and Esc ends. Outside Sort use ⌘1–9. ⌘Z undoes the last move until the popup closes.
- [x] P11 The popup's looks (0.21): List in Code, Boxes in Terminal, Columns in Night City, in the app's color or one that stays, with a preview in Control and Settings, and Spotify's previous, pause and next
- [x] P10 Guided search in the bottom bar: pick a tab (Workspaces, Windows, Chrome tabs, To dos, Inbox, Calendar, Notes, Prep, Commands), then search only inside it; Tab picks, Esc or Backspace leaves it; typing first searches everything · built 2026-12-07 (M14), in Waypoint.app only (the hotkey popup stays the plain switcher)

## O. Speed, accuracy, low tokens
- [ ] O1 Local-first: UI reads only from SQLite; background incremental sync (Gmail history ID, Calendar sync token) every few minutes and on demand; optimistic updates · **v1** · 2026-12-07 (M14): Gmail syncs only the Primary inbox (other mail is dropped from SQLite, never touched in Gmail); the 3-minute sync pauses while Waypoint.app is minimized
- [x] O2 Rules before model: email triage checks sender and label rules first; every correction I make becomes a rule, so the model sees fewer emails over time · zero tokens · built 2026-12-06 (M12): replied last, sender rules, Gmail Promotions and Social, no-reply senders · 2026-12-07 (M14): sender rules cut; a correction (1, 2, 3) labels only its own thread
- [x] O3 Batch model calls: all untriaged emails in one Haiku call instead of one call each · built 2026-12-06 (M12): the 25 newest from the last 7 days, at most every 30 minutes
- [ ] O4 Deterministic digest: the morning digest is a template filled by code (schedule, deadlines, priority score) with zero tokens; an optional one-line AI summary is off by default · **v1**
- [ ] O5 Eval sets: about 50 real email subjects and 50 spoken event phrases with correct answers; a script reports accuracy before any prompt or parser change ships
- [x] O6 Status panel: sync freshness, helper and extension connected, tokens today, last errors from K2 · built 2026-12-06 (M13): the Map's 10 Status (Gmail, Calendar, windows, Chrome, the model a job would use); tokens today are in 06 Stats and errors in 11 Log
- [ ] O7 Focus session: pick a node, Store everything else not locked or On bar, timer, restore when done
- [ ] O8 Nightly backup of the SQLite file; notes already in git
- [x] O10 Timer in the status bar (bottom right): 25-minute default, Start/Pause/Reset, notification when done, optional link to a To do item · built 2026-12-06 (M13): saved with its end time; Start timer (S) on a to do in the palette; Hammerspoon notifies "Focus timer done"
- [x] O11 Wordmark: ASCII art logo (default) or LED text; older drafts also offer Marker, Scrawl, Brush, Serif, Pixel, Wide; click the logo to switch; saved in settings · built 2026-12-06 (M13): ASCII and LED only · 2026-12-07 (M14): LED dropped; click the wordmark to hide it down to its W and back
- [x] O12 Control [+] menu at the top right: toggles for the right panels (Stats, Tokens, Search, Now playing, Status, Log) and settings (theme Orbital, Ice, Scarlet, Tokyo; wordmark; timer; scanlines; glow) · **v1** · built 2026-12-06 (M13) with the final themes Mono (default), Ice, Arasaka (was Scarlet) and Orbital; Tokyo was dropped; each setting saved on this Mac, reset puts them back · 2026-12-07 (M14): the Search panel moved to the bottom bar (P10); Stats' Done reads done today out of today's ("1/3")
- [x] O14 Now playing: a Spotify panel on the Map, under Search (09). Track, artist and album, an ASCII progress line (`01:45 [████████░░░░░░] 03:58`) that ticks every second, previous, play/pause and next, and Open Spotify. When Spotify is closed it says so and shows only Open Spotify. Read from the Spotify desktop app through Hammerspoon (`hs.spotify`, AppleScript): no Spotify account, OAuth or Web API, zero model calls. Planned 2026-12-06; spec in docs/decisions.md · built 2026-12-06 (M13): Hammerspoon pushes Spotify's state (memory only) and runs the buttons
- [ ] O9 Performance budgets, checked in tests: hotkey to visible under 100 ms, search under 20 ms, switch under 300 ms plus the macOS Space animation

## Z. Hardening and 24/7 readiness (final milestone MF; spec, reasons and checks in docs/hardening.md)
- [ ] Z1 No re-verification: Google in production with a one-click Reconnect on `invalid_grant`; no Apple profiles; no Screen Recording; no Keychain prompts
- [ ] Z2 Local API token on every `/api` route and the UI socket; the UI gets it from Hammerspoon through a URL fragment
- [ ] Z3 Hammerspoon helper 8788 on localhost only, token required, fixed actions; hs.ipc decision
- [ ] Z4 Extension pairing approved in the UI; manifest permissions pinned by a test
- [ ] Z5 Google refresh token and API key in the login Keychain through `/usr/bin/security`; no token files
- [ ] Z6 umask 077, folders 0700, refuse cloud-synced data dirs, FileVault on
- [ ] Z7 Google least privilege: incremental scopes, Gmail client allowlist with no send, loopback sign-in with PKCE, no billing account
- [ ] Z8 Untrusted content: sanitized sandboxed email frame, remote images blocked, UI CSP, model output as text, actions need a click
- [ ] Z9 Body, message and content-type limits on every write
- [ ] Z10 LaunchAgent template (`SuccessfulExit`, `ThrottleInterval`, `Umask`), memory ceiling, Hammerspoon watchdog
- [ ] Z11 Self-signed local signing certificate for Waypoint.app (stage 2)
- [ ] Z12 SQLite `synchronous=NORMAL`, WAL size limit, retention and rollup, weekly maintenance, nightly backups and a restore drill
- [ ] Z13 Rotating logs capped at 30 MB, stderr trimming, redaction filter with a canary test
- [ ] Z14 gitleaks history scan and pre-commit hook, lockfiles, `make audit`, ruff S rules
- [ ] Z15 Resource budget: memory, CPU, disk writes, sleep, battery-aware polling, sync on wake
- [ ] Z16 Cost guards: daily token cap, per-job caps, circuit breaker, API spend cap, Console limit with auto-reload off
- [ ] Z17 8-day soak and sign-off, then tag v1.0

## ST. Styles (builds 0.10 to 0.12, docs/build-0.10-prompt.md, docs/build-0.11-prompt.md, docs/build-0.12-prompt.md)
Since 0.19 the control panel offers three designs: Code, Night City and Terminal (until 0.20: Code terminal, Wireframe terminal and Cyber). Mono and Contour stay reachable from Search.
The designs share the full page actions through Page tools, in the header beside Control on every page (0.13). See .agents/PROGRESS.md for the checks and the features available through Page tools.
- [x] ST-1 Mono (id `terminal`): the original frame, themes White, Red, Orbital, Ice
- [x] ST-2 Code (Code terminal from 0.12 to 0.19; gallery variants/code-editor), themes Orbital, Tokyo, Mono red, Sumi, Wangan, Ghostwire, Solarized, Merge
- [x] ST-6 Night City (Terminal until 0.12, Wireframe terminal until 0.20; id `wireframe`, variants/phosphor-terminal), themes Orbital, Night map, Ice, Sumi, Wangan, Ghostwire, Sodium, Blackout
- [x] ST-9 Terminal (0.19, Cyber until 0.20; id `exchange`, variants/exchange), themes Amber, Crimson, Midnight, Steel, Paper, Bone, White, Cobalt, Ledger
- Replaced by ST-9 in 0.19: ST-7 Cyber + Mono (Cyber until 0.12; id `cyber`, variants/cyber-mono), themes Mono, Orbital, Arasaka, Sumi, Wangan, Ghostwire
- Replaced by ST-9 in 0.19: ST-8 Cyber + code (Cyber code until 0.12; id `cyber_code`, variants/cyber-code), themes Orbital, Glow, Mono, Steel, Sumi, Wangan, Ghostwire
- [x] ST-5 Contour (variants/contour), themes Abstract, Orbital HUD
- [x] CP-1 The four designs' names in every control panel; one brings back that layout with its last theme
- [x] CP-2 Every theme of the four designs in the same panel; one click switches to it directly
- [x] CP-3 The switcher's Commands tab has a "Style: <name>" row per style

## Cut / parking lot
Move features here instead of deleting them.
- [ ] ST-3 Topographic and ST-4 Abstract, white on black (cut 2026-12-21, Tim keeps Code, Mono and Contour); the code is in git at 53a57cf, `frontend/src/gallery/variants/`
- [ ] O13 (cut 2026-12-03 with design G) Command line: a terminal in the hub (help, ls, open, park, todo, done, start, pause, reset, theme, new, map, today, mail, clear); unknown text from Search runs here

## Decisions
- Notes are markdown files, not a block editor. Every coding agent can read them and git keeps the history.
- Email access is drafts only. The app never sends.
- Workspaces save pointers (URLs, file paths, folders, terminal directory, your note), not in-app state. Unsaved work inside other apps relies on that app's own restore.
- Workspace features are plain code and use zero tokens.
- Categories (called nodes or districts in older docs) are user-editable (N1), not a fixed list. The interface uses plain words; see the vocabulary table in docs/design.md. Windows are organized into nodes; macOS Spaces and the window bar stay as they are.
- Full decision log with dates: docs/decisions.md. Stack and data model: docs/stack.md. Gmail and Calendar details: docs/plan-email-calendar.md.
