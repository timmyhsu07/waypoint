# Waypoint features

Edit this file to add or cut features. Once an ID is assigned it stays fixed, so commits can reference it.

Legend: **v1** = weekend build. (planned) = in the original plan. A model name means the feature calls Claude through the LLM backend (K6); no model means plain code and zero tokens.

## v1 scope
A1, B1, C1, D1, D4, G1, G2, G3, H1, K1, K2, K3, K4, K6, L1, L2, L3, L4, L10, N1, N3, N4, N5, N9, N10, K7, O1, O4, P1, P2

## A. Today
- [ ] A1 Morning digest: schedule with free blocks, deadlines this week, emails needing a reply, top 3 tasks, one review problem (planned) · code template, no tokens (O4) · **v1**
- [ ] A2 Evening shutdown: type what you did, it updates tasks (planned) · Haiku
- [ ] A3 Time-blocking: place top tasks into free blocks, one click adds them to the calendar
- [ ] A4 Sunday review: done vs slipped per area, next week's deadlines, token usage · Haiku

## B. Calendar
- [ ] B1 Read all calendars; compute free blocks (planned) · **v1**
- [ ] B2 Create and move events from the app (needs calendar write scope)
- [ ] B3 Overload warning: days with too few free hours or conflicts
- [ ] B4 Calendar tab: one click focuses the existing Google Calendar tab (opens one if none)
- [ ] B5 Voice add: speak an event; on-device speech to text, date parser first, Haiku fallback · Haiku; confirm before creating
- [ ] B6 Typed quick add with the same parser

## C. Email
- [ ] C1 Triage new mail into needs reply / FYI / ignore, each message once (planned) · Haiku · **v1**
- [ ] C2 Draft a reply into Gmail drafts, never sent (planned) · Sonnet
- [ ] C3 Turn an email into a task with a link back to the thread
- [ ] C4 Waiting-on list: sent emails with no reply after N days
- [ ] C5 HUD reader: read email and threads in the current colorway; sanitized HTML, images off by default
- [ ] C6 Original toggle: one click focuses the existing Gmail tab on the same thread (opens one if none)
- [ ] C7 HUD reply composer: type replies in the HUD; auto-saved as a Gmail draft on the thread
- [ ] C8 Composer to Original and back: switch to Gmail with the same draft open; switching back reloads it

## D. Tasks (core list everything feeds)
- [ ] D1 Tasks with area (Research, Classes, Internships, Prep, Projects, Clubs), due date, status, link (planned) · **v1**
- [ ] D2 Quick capture from a hotkey or a `wp add "..."` command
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
- [ ] G1 Application tracker: company, role, track (quant/SWE/ML), status, open date with verified flag and source link, deadline, referral · **v1**
- [ ] G2 Import the existing 31-program Excel tracker · **v1**
- [ ] G3 Deadline and stale-application reminders in the digest · **v1**
- [ ] G4 Contacts: name, company, last contact, next follow-up date
- [ ] G5 Recruiting email detection (OA invites, interview scheduling, rejections) suggests a status change to confirm · Haiku (runs inside C1)
- [ ] G6 Paste a job posting, extract role, deadline and requirements · Haiku

## H. Prep
- [ ] H1 LeetCode log with pattern tags and spaced-repetition review dates (planned) · **v1**
- [ ] H2 Pattern coverage view showing weak patterns
- [ ] H3 Quant prep track: probability, brainteasers, mental math
- [ ] H4 Weekly prep hours against the 12-15 hour target

## I. Notes
- [ ] I1 Markdown pages with a plain editor and preview
- [ ] I2 Links between pages and tasks, with backlinks
- [ ] I3 Search across pages, tasks and applications (SQLite FTS5)

## J. Ask
- [ ] J1 Chat over all of the above with tools (planned) · Sonnet. The Claude app already does this with my connectors; build last or skip.

## K. Platform
- [ ] K1 Google sign-in, single user, runs on my Mac · **v1**
- [ ] K2 Run and usage log: every model call and scheduled job writes a row (time, job, feature ID, backend, model, tokens in/out, estimated cost, result or error); daily token cap (planned) · **v1**
- [ ] K3 Scheduled morning job on the Mac · **v1**
- [ ] K4 Digest emailed to myself; push notifications later · **v1**
- [ ] K5 Phone access or hosting
- [ ] K7 App shell: phase 1 Chrome app window + launchd backend + Hammerspoon hotkey, all starting at login; phase 2 Tauri Waypoint.app in /Applications with menu bar icon, autostart and Python sidecar, signed with the free Apple Development certificate (docs/packaging.md) · **v1** (phase 1)
- [ ] K6 LLM backend module: one function every feature calls, with two backends: `claude -p` on my Pro login (default) and an API key (fallback), chosen per call · **v1**

## L. Workspaces (central hub for windows and tabs)
- [ ] L1 Workspace definitions: named groups (e.g. GLIMPSE, Imaging lab, Recruiting, a class) holding browser tabs and tab groups, folders and files to open in apps, a terminal directory, and linked tasks and notes · **v1**
- [ ] L2 Save snapshot: capture the current browser window's tabs (URL, title, group, pinned) and open app documents into a workspace · **v1**
- [ ] L3 Open workspace: one click reopens its tabs in their own window and opens its apps on the right files and folders · **v1**
- [ ] L4 Close workspace: saves first, asks for a one-line "where I left off" note, then closes its tabs and apps to free memory. The note shows the next time it opens · **v1**
- [ ] L5 Window layout: save and restore window positions and sizes per workspace (needs macOS Accessibility permission)
- [ ] L6 Switcher: global hotkey with fuzzy search; switching saves and closes the current workspace and opens the next
- [ ] L7 Snapshot history: every save is versioned, so a tab closed last week can be restored
- [ ] L8 Memory view: RAM used per open app and workspace, with suggestions for what to close
- [ ] L9 Auto-save: snapshot on a timer and before sleep so a crash or restart loses nothing
- [ ] L10 Per-tab park mode: Close (frees memory, reloads, still signed in), Sleep (discarded in a collapsed tab group), Keep live (parked minimized window, no reload) · **v1**
- [ ] L11 Scroll restore: save scroll position before closing a tab and restore it after reopening

Implementation notes:
- Browser (decided): one Chrome-family Manifest V3 extension using the tabs, windows, tabGroups and discard APIs, posting snapshots to the local Waypoint server on localhost. Works in Chrome, Brave, Arc and Edge. No Safari version.
- Apps: `open -a "<App>" <path>` to open; AppleScript/JXA for window bounds (Automation and Accessibility permissions).
- VS Code: one .code-workspace file per workspace; VS Code restores its own editors and unsaved changes (hot exit).

## N. Nodes and windows (organize, don't replace, macOS windows and Spaces)
- [ ] N1 Edit nodes: add, rename, remove and move districts (e.g. add RealTorch; Research and Internships stay separate). Positions snap to the grid and stay fixed. Removing a node moves its items to the Parking lot · **v1**
- [ ] N2 Sub-nodes: nest a node inside another (e.g. RealTorch under Projects) or promote it to its own district
- [ ] N3 Window inventory: every open window on the Mac (app, title, Space) plus Chrome windows and tabs · **v1**
- [ ] N4 Parking lot: unassigned and newly opened windows land in a tray at the city edge; drag a window onto a node to file it there · **v1**
- [ ] N5 Per-window mode: On bar (left alone in its macOS Space), Stored (minimized or app hidden; stays live, no reload), Closed (quit or closed, pointer saved, memory freed), plus Lock (never hidden or closed by bulk actions) · **v1**
- [ ] N6 Node actions: Open (bring its windows forward), Store (hide all), Close (save pointers and close all except On bar and locked). Extends L3/L4 from tabs to all windows
- [ ] N7 Space mapping: pin a node to a macOS Space. Needs private macOS APIs (Hammerspoon hs.spaces or yabai) or Raycast's Move to Space; may break on macOS updates; later and optional
- [ ] N8 Import my Spaces: first-run step that proposes one node per current Space from its windows, for me to confirm or merge
- [ ] N9 Switcher: global hotkey shows Waypoint, fuzzy search over nodes, windows, tabs, tasks and emails; Enter focuses the target (macOS moves to its Space); Waypoint hides after · **v1**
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

## O. Speed, accuracy, low tokens
- [ ] O1 Local-first: UI reads only from SQLite; background incremental sync (Gmail history ID, Calendar sync token) every few minutes and on demand; optimistic updates · **v1**
- [ ] O2 Rules before model: email triage checks sender and label rules first; every correction I make becomes a rule, so the model sees fewer emails over time · zero tokens
- [ ] O3 Batch model calls: all untriaged emails in one Haiku call instead of one call each
- [ ] O4 Deterministic digest: the morning digest is a template filled by code (schedule, deadlines, priority score) with zero tokens; an optional one-line AI summary is off by default · **v1**
- [ ] O5 Eval sets: about 50 real email subjects and 50 spoken event phrases with correct answers; a script reports accuracy before any prompt or parser change ships
- [ ] O6 Status panel: sync freshness, helper and extension connected, tokens today, last errors from K2
- [ ] O7 Focus session: pick a node, Store everything else not locked or On bar, timer, restore when done
- [ ] O8 Nightly backup of the SQLite file; notes already in git
- [ ] O9 Performance budgets, checked in tests: hotkey to visible under 100 ms, search under 20 ms, switch under 300 ms plus the macOS Space animation

## Cut / parking lot
Move features here instead of deleting them.

## Decisions
- Notes are markdown files, not a block editor. Every coding agent can read them and git keeps the history.
- Email access is drafts only. The app never sends.
- Workspaces save pointers (URLs, file paths, folders, terminal directory, your note), not in-app state. Unsaved work inside other apps relies on that app's own restore.
- Workspace features are plain code and use zero tokens.
- Districts are user-editable nodes (N1), not a fixed list. Windows are organized into nodes; macOS Spaces and the window bar stay as they are.
- Full decision log with dates: docs/decisions.md. Stack and data model: docs/stack.md. Gmail and Calendar details: docs/plan-email-calendar.md.
