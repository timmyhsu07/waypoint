# UI requirements

What every Waypoint design must offer: each button, field, key and panel the live app has, by page. A new design (a gallery variant in `frontend/src/gallery/variants/`, a canvas in `proposed-designs/`, or a restyle of the app) maps every ID below to the place it covers that requirement. The look is free; the features are not.

How it is enforced: `frontend/src/gallery/requirements.ts` lists the same IDs, and each gallery variant has a `coverage.ts` that maps every ID to where it lives in that design. `src/gallery/requirements.test.ts` fails when an ID is in this doc and not in `requirements.ts` (or the other way round), or when a variant leaves an ID unmapped. Add a feature to the app, add its ID here and in `requirements.ts`, and every variant must map it.

Rules for all IDs:
- A requirement is met by something the user can see and use: a button, a field, a key, a row or a panel. A key alone is not enough where the table names a button.
- Wording may change; meaning may not. Plain words, no hint text, 12-hour times.
- Privacy holds in every design: titles of mail, tabs, windows and to dos are never logged.
- Source: the live UI in `frontend/src` (inventory 2026-12-20, build 0.9). Where a row names a route, the app calls it; a gallery variant acts on its sample state instead.

## Shell (every page)

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-SH-01 | Wordmark that switches between Full and W | click the wordmark |
| UR-SH-02 | Build number and signed-in user (or —) | labels |
| UR-SH-03 | Navigation to all nine pages, the current page marked, the last page remembered. The four designs: seven pages in four groups (Home, Work, Plan, Prep), then Sync and Settings, which leads to Models; Cmd 1 to 5 and Cmd , | one control per page; keys |
| UR-SH-04 | Clock and date | labels |
| UR-SH-05 | Search opens the guided palette | a Search control; Cmd-K |
| UR-SH-06 | Status line: the last action's result, the Google sync state, and backend down in the warning color | text |
| UR-SH-07 | Focus timer: 25:00 count down, the to do it runs for, Start / Pause / Resume and Reset; can be hidden | buttons |
| UR-SH-08 | Esc leaves a text field | Esc |

## Control panel (from the Map, applies everywhere)

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-CT-01 | Open and close the Control panel (in the four designs, a dock along the bottom) | Control; Esc, Close or a click outside closes |
| UR-CT-02 | Show or hide each right panel: Stats, Tokens, Now playing, Status, Log; show all / hide all | toggles |
| UR-CT-03 | Theme: Mono, Ice, Arasaka, Orbital | four choices |
| UR-CT-04 | Wordmark Full or W; footer timer shown or hidden; scanlines on or off; glow on or off | toggles |
| UR-CT-05 | Whole-app zoom 70% to 130% in steps of 10, with Reset | − and +, a percent readout, reset |

## Switcher and palette (Cmd-K in the app; Ctrl-Option-Space popup)

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-SW-01 | One search field; typing before picking a tab searches everything | input |
| UR-SW-02 | Guided tabs: Workspaces, Windows, Chrome tabs, To dos, Inbox, Calendar, Notes, Prep (`lc`), Commands | ↑ ↓ and Tab pick; Esc or Backspace leaves the tab |
| UR-SW-03 | Result rows with a selection; Enter runs the row's first action | ↑ ↓, Enter |
| UR-SW-04 | Actions panel for the selected row, each action with its letter; disabled actions say why | Cmd-K, then a letter |
| UR-SW-05 | Window actions: Focus, Hide, Close, Lock / Unlock, Move to box; closed windows: Reopen, Forget | H, C, L, M, F |
| UR-SW-06 | Box actions: Open (the box's windows inside the palette), Rename, Delete, New box | Enter, R, D |
| UR-SW-07 | Chrome tab actions: Focus, Close, Copy link | Enter, C, U |
| UR-SW-08 | To do actions: Done, Today, Start timer; Add to do from the typed line | Enter, T, S |
| UR-SW-09 | Mail, event, note and Prep rows: Read, Original; Show in Calendar; Open in Notes; Log an attempt, Open | Enter, O, L |
| UR-SW-10 | Commands: each page, each theme, Sync mail and calendar (opens Sync), Connect Google, Google Calendar, Sweep all Spaces, Open Waypoint (popup) | rows |
| UR-SW-11 | Breadcrumb of where you are (box, Move, Rename) and a footer of keys; Esc steps back one level at a time | Esc |
| UR-SW-12 | Footer count and time per search, or BACKEND DOWN | text |

## Map

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-MAP-01 | A canvas: drag empty space to pan, zoom 25% to 200%, fit | [−] [+] [FIT], percent; no key, wheel or pinch zooms it (0.19) |
| UR-MAP-02 | Today hub: to dos left, events left, unread count; opens Today | click |
| UR-MAP-03 | One box per workspace: name, window count, closed count, to do count; opens the palette inside the box | click the header |
| UR-MAP-04 | Boxes and the hub move by their header and keep their place | drag |
| UR-MAP-05 | Window rows: app and title, OPEN / HIDDEN / CLOSED, Space number; a row jumps to the window, a CLOSED one reopens; at most 5 rows, then +N more | click |
| UR-MAP-06 | File a window into a box by dragging its row onto the box | drag and drop |
| UR-MAP-07 | Right panel Stats (today's numbers) | panel, hideable |
| UR-MAP-08 | Right panel Tokens: tokens per day, 7D / 14D / 30D, pick a day, by job | panel, hideable |
| UR-MAP-09 | Right panel Now playing: track, progress, previous, play / pause, next, Open Spotify, and its empty states | panel, hideable |
| UR-MAP-10 | Right panel Status: Gmail, Calendar, Windows (sweep), Chrome, Model, each with its state; rows open their page | panel, hideable |
| UR-MAP-11 | Right panel Log: the last 6 runs | panel, hideable |
| UR-MAP-12 | Each right panel can be closed from its own head (✕) | button |

## Today

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-TOD-01 | Deadlines: to dos with a due day, late ones in the warning color | list |
| UR-TOD-02 | Review: the first LeetCode review due, Open ↗, and a way to Prep | button, link |
| UR-TOD-03 | Add a to do by typing one line (title, `#box`, a day, a length, `!` or `~`), with a live preview of what will be saved | field; A focuses, Enter adds, Esc clears |
| UR-TOD-04 | To do rows: mark done or reopen, edit the line in place, delete; box and length shown | buttons; Enter saves, Esc cancels |
| UR-TOD-05 | Done today: the to dos finished today | list |
| UR-TOD-06 | Day progress bar | bar |
| UR-TOD-07 | Today's schedule: all-day events and timed blocks on an hour grid; past and done events marked; a click picks an event | grid |
| UR-TOD-08 | Next event: start time, title and calendar, time until, place | panel |
| UR-TOD-09 | Event details for the picked event | panel |
| UR-TOD-10 | Free time left today and minutes of to dos due today (`~` when guessed) | text |
| UR-TOD-11 | Week load: 7 day rows, a 12-cell bar that never fills, hours, over 16 h in the warning color | rows |
| UR-TOD-12 | Practice: START / STOP of the one practice timer, elapsed time, this week's hours against 12 h | button |
| UR-TOD-13 | Workspaces at a glance: square by state, name, LIVE / MIXED / ASLEEP / EMPTY, open to do count; a row opens the workspace | rows |

## Workspaces

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-WS-01 | A board of workspace cards on the shared canvas (pan, zoom, fit) | canvas controls |
| UR-WS-02 | + New workspace by name | button, field; Enter makes it, Esc cancels |
| UR-WS-03 | Cards move by their header and resize by a corner, and keep their place | drag |
| UR-WS-04 | A card shows its state (LIVE, MIXED, ASLEEP, EMPTY), windows, to dos and saved tabs counts; a click selects it | card |
| UR-WS-05 | A card's window rows show or reopen the window | click |
| UR-WS-06 | A card's to dos: mark done, add one (A focuses the selected card's field) | button, field |
| UR-WS-07 | Open all: brings back the workspace's Chrome window, closed windows, ChatGPT and Claude | button |
| UR-WS-08 | Close… with a one-line "where you left off" note | button, field; Enter closes, Esc cancels |
| UR-WS-09 | Save tabs and Add last window | buttons |
| UR-WS-10 | The left-off note and when it was written | text |
| UR-WS-11 | Rename and Delete… with a confirm (fixed workspaces cannot be renamed or deleted) | buttons, field |
| UR-WS-12 | Saved tabs: open one, cycle its park mode (Close, Sleep, Live), forget it | rows |
| UR-WS-13 | The selected workspace's to dos and notes; + New note by title | lists, field |
| UR-WS-14 | Last opened, last closed, Chrome window open or not | text |
| UR-WS-15 | Internships: when the zero2sudo story was last checked with a link to Sync, suggested internships with Add (to the Sheet) and Skip, and the Sheet link field | text, link, buttons, field |

## Inbox

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-INB-01 | Two tabs, ALL and NEEDS REPLY / PRIORITY, each with its count | tabs |
| UR-INB-02 | Thread list: unread mark, subject, sender, message count, priority flag, time; one selected | rows; ↑ ↓ |
| UR-INB-03 | When mail last synced, with a link to the Sync page | text, link |
| UR-INB-04 | Reader: subject, each message's sender, time and text, attachments named | panel |
| UR-INB-05 | HUD or ORIGINAL view; Load images only on request | toggle, button |
| UR-INB-06 | OPEN IN GMAIL | button; O |
| UR-INB-07 | PRIORITY flag on the open thread (Waypoint only, never a Gmail label) | toggle; P |
| UR-INB-08 | Links in mail open in the browser | click |
| UR-INB-09 | Empty and error states: no mail, nothing flagged, couldn't load | text |

No design may offer sending, replying or drafting mail: Waypoint never sends email.

## Calendar

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-CAL-01 | Week and Month views | W, M |
| UR-CAL-02 | Previous, this week or month, next; read only; Google Calendar opens Chrome | buttons; ← → |
| UR-CAL-03 | Week grid: all-day row, day heads with today marked, hour lines 8 AM to 10 PM, event blocks with time and title, past and done events striped | grid |
| UR-CAL-04 | Month grid: dates open their week, event chips, +N more | grid |
| UR-CAL-05 | Next event, and the picked day's events | panels |
| UR-CAL-06 | Event details with [DONE] / [NOT DONE] (Waypoint only) | panel, toggle |
| UR-CAL-07 | Mini month: Monday first, today inverted, a dot on busy days and ▪ on days over 8 h, previous and next month; a day moves the week view there | grid, buttons |
| UR-CAL-08 | Practice: sessions in their own lane under the events (a running one grows), and a list with the week's total against 12 h | lane, list |
| UR-CAL-09 | Remove an event from Waypoint only: a repeating one asks for only this one or every one; Undo, and a list to put events back | corner button, question, list |

## Prep

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-PRP-01 | Review queue: problems due with difficulty, Open ↗, Review, [NOTE] and Mark done | rows, buttons |
| UR-PRP-02 | Review form: Accepted, Not accepted or Hint; confidence 1 to 4; Save | chips |
| UR-PRP-03 | Add a problem by LeetCode or NeetCode URL, with verdict, confidence, Add and a preview | field; A focuses, Enter adds |
| UR-PRP-04 | This week: hours against 12 to 15 h, the practice timer START / STOP and its running clock | button |
| UR-PRP-05 | Obsidian: when its notes were last read with a link to Sync, and Write done to Obsidian ON / OFF with a confirm | buttons |
| UR-PRP-06 | LeetCode log: when, problem, level, result, confidence, patterns; [NOTE], Mark done; click patterns to change them | rows, field |
| UR-PRP-07 | Note view: a problem's note read only, with [CLOSE] | panel; Esc |
| UR-PRP-08 | Pattern coverage, weakest first, with solved, confidence and last practiced | rows |

## Notes

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-NOT-01 | This week: to dos due Monday to Sunday, mark done, add one (no day means Sunday), progress | list, field; A focuses |
| UR-NOT-02 | Pages tree: nested folders that fold, each page with its size; the open page marked | tree |
| UR-NOT-03 | New page (top level, and + New page with Auto-date in workspace folders; + Add week in Academic) | fields, toggle |
| UR-NOT-04 | Delete the open page with a second click to confirm | button |
| UR-NOT-05 | Edit or Preview; saves 1 s after typing (Cmd-S at once); the save state shown | toggle; Cmd-S |
| UR-NOT-06 | Changed outside Waypoint: Reload or Keep mine | buttons |
| UR-NOT-07 | `[[name]]` links open or create a page; a count of pages that link here | links, text |
| UR-NOT-08 | Last commit time of the notes repo | text |
| UR-NOT-09 | Right side tabs LINKS, OUTLINE, BOTH WAYS, RECENT, HISTORY, STATS; the last one remembered | tabs; 1 to 6 |
| UR-NOT-10 | LINKS: the workspace's links; open, edit, delete, + Link with title and address | rows, fields |
| UR-NOT-11 | OUTLINE: the page's headings, indented; a click goes to the heading | rows |
| UR-NOT-12 | BOTH WAYS: LINKS HERE and LINKS OUT, with + create for a missing page | rows |
| UR-NOT-13 | RECENT: the 8 pages saved last, with how long ago | rows |
| UR-NOT-14 | HISTORY: last commit, number of commits, the last 5 commit times | text |
| UR-NOT-15 | STATS: words, open and done checklist lines, last saved | text |
| UR-NOT-16 | A line with a date (`Class -> work -> December 15`) has a due sign with the days left, flashing from 2 days before; the date shows on Today and on the Calendar, and a click opens its page | sign, rows |
| UR-NOT-17 | Notes opens on one blank page, the file `notes.md`: plain text in color, line numbers, saves 1 s after typing (Cmd-S at once), the save state and an item count shown; changed outside: Reload or Keep mine | field; Cmd-S |
| UR-NOT-18 | Add template puts `[Class/Topic] -> [specific name of assignment] -> [Month Date]` on its own line; Tab and Shift-Tab go between its parts | button; Tab |
| UR-NOT-19 | The notes of 0.18 are kept as Old notes: their own place, on or off in Settings under Dev settings; a link to one of their pages opens it either way | toggle |

## Sync

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-SYN-01 | Sync page: for Gmail, Google Calendar, Prep notes, the internships Sheet and story, and windows and tabs, when each last came and what of it, when it comes next, whether it calls a model, and one button each; Sync everything (Gmail, Calendar and Prep notes) | rows, buttons; Cmd 5 |
| UR-SYN-02 | The daily sync on or off and its hour, when it starts, and today's tokens against the daily limit | toggle, list, buttons |

## Models

| ID | Requirement | Controls and keys |
|---|---|---|
| UR-MOD-01 | Accounts (Claude Pro, Anthropic API, Ollama, ChatGPT, Gemini): state, calls, tokens, spend, and Test: the sign-in, without tokens, then Make one model call, which says that it uses some | rows, button |
| UR-MOD-02 | Anthropic API key: paste, Save, Remove (the key is never shown) | field, buttons |
| UR-MOD-03 | Each job's models in order: change one, + Backup, Up, Remove, Reset | buttons; Esc closes |
| UR-MOD-04 | Daily token cap: used against cap, − 10K and + 10K, over-cap warning, API spend today | buttons |
| UR-MOD-05 | Cooldowns | list |
| UR-MOD-06 | Account and job details that open and close | buttons |
| UR-MOD-07 | Run log: time, job, model, result; failures in the warning color | rows |
