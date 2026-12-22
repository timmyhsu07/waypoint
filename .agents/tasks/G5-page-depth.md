# Waypoint design gallery, round 2 (2026-12-20)

Read `/home/claude/briefs/COMMON.md` first: its ownership rules, design rules, fonts, sizes, accessibility,
check commands and screenshot tool all still hold. This file changes what round 2 asks for.

## Where things stand
The user reviewed five directions and kept three: **Code editor** (the terminal look, their favorite),
**Topographic**, and **Abstract, white on black** (the "working version"; nobody edits it this round).
Block grid and Abstract black on white are retired (moved out to `proposed-designs/retired/`, do not use).
A new direction, **Contour**, combines Topographic and Abstract white on black, with a second
**Orbital HUD** look. The gallery order is now: code-editor, topographic, abstract-dark, contour,
contour-orbital.

## The ask for this round: every screen as deep as the real app
"Build on each screen": each of the 8 screens plus the switcher should carry what the real app (build 0.7,
described in `/home/claude/waypoint/AGENTS.md`, Commands section) actually does on that page, drawn in your
direction's language. Not more decoration: more of the real product, clearly ordered. Use the kit for all of
it (it is the same for every direction so they compare directly). If something below doesn't fit your
direction's idiom, find the idiom that does (a CodeLens, a terminal command, a place on the landscape)
rather than dropping it.

### The depth checklist (on top of COMMON.md's contract)
- **Map**: the workspaces with their window rows marked open or asleep (click a row to flip it); the Today
  hub numbers; to dos; Now playing; Search. Plus the Map's right-hand panels from the app's Control menu:
  Stats, Tokens (14 days, `TOKENS_14D`, against `d.state.capK`), Now playing, Status (`STATUS`, no probes),
  Log (`d.state.log`). Panels may be shown or toggled (a toggle can live in your customization popover).
- **Today**: the day 8 AM to 10 PM with events, free blocks, now at 5:20 PM; the add field with the parser
  grammar shown as a hint (`Title #research fri 90m !`, `~` for low); the A key focuses it when no field has
  focus; each to do shows title, workspace, due day, length, urgent; toggle done; **Start timer** on a to do
  (`d.startTodo(id)`, the focus timer then names it: `d.view.focus.what`); next event; deadlines this week.
- **Workspaces**: all five with a state word, Live / Mixed / Asleep (`view.workspace.state`); the selected
  one's windows (flip), memory against the 2 GB budget, its to dos, its links (`WS_LINKS`), and its **saved
  tabs** (`d.view.tabs`) each with a mode the user can change: Close, Sleep, Keep live (`d.setTabMode(ws,
  i, 'close' | 'sleep' | 'live')`). Actions: Open all, **Close** with a one-line note (`d.closeWorkspace(note)`;
  show the last note from `d.state.closeNotes[ws]`), **Save tabs** (`d.saveTabs()`), **Add last window**
  (`d.addLastWindow()`), File front window here. **Internships** also shows Check zero2sudo
  (`d.checkStory()`, `STORY_CHECK`) and Suggested internships (`d.view.suggestions`) with Add (to the Sheet)
  and Skip (`d.addSuggestion(i)`, `d.skipSuggestion(i)`; state `added` / `skipped` / null).
- **Notes**: the tree by folder, folding; the open note's file path (`NOTE_PATHS`); Edit and Preview (keep
  the edit text in your own component state, seeded from the note's blocks as markdown, with a quiet
  "Saved" after typing; nothing is written anywhere); `[[name]]` links and the backlinks count + list
  (`BACKLINKS`); beside the week page, This week's to dos; the Links column for the note's workspace
  (`WS_LINKS`); linked to dos.
- **Inbox**: two tabs, **All** and **Needs reply / Priority** (`d.setMailFilter('all' | 'priority')`, counts
  in `d.view.mailCounts`); a **priority** flag per thread in the list and the reader (`d.togglePriority(id)`;
  `mail.priority`; it is a Waypoint-only flag, never a Gmail label); **Sync now** (`d.syncMail()`); the reader
  with **Original** (`d.toggleOriginal()`, `mail.original`: show the header as sent from `mail.sent` {to, date}
  plus the body as sent, versus the cleaned view); **Open in Gmail** (`d.openInGmail()`); the reply draft and
  Save draft (never Send).
- **Calendar**: unchanged from COMMON.md, plus today's column and the now line visible.
- **Prep**: reviews due with their step (intervals 1, 3, 7, 14, 30, then every 60 days) and Review; the
  **practice timer** Start / Stop counting up (`d.togglePrepTimer()`, `d.view.prep.run`, `.running`) and
  this week's hours against the **12 to 15 h** goal (`d.view.prep.hours`, `.target` 12, `.targetHigh` 15);
  **add a problem** by LeetCode or NeetCode link or slug (`d.addProblem(text)`; A focuses that field on
  Prep); the log (`d.view.attempts`); pattern coverage, weakest first; **Sync** with Obsidian
  (`d.prepSync()`, `PREP_SYNC`: vault, folder, what it would mark done).
- **Models**: all five accounts (Claude Pro, Anthropic API, Ollama, ChatGPT, Gemini) with connected state
  and a **Test** button each (`d.testAccount(name)`); each job's models in the order tried (`job.models`,
  click the first to change it) and its fallback; the run log (`RUNS`); the daily token cap with -10K / +10K
  and today's tokens against it; **cooldowns** (`COOLDOWNS`).
- **Switcher, focus timer, status line**: as in COMMON.md.

## New in the shared kit (lead-owned; read `src/gallery/demo.ts` and the end of `sample.ts`)
- Data: `SAVED_TABS`, `WS_LINKS`, `SUGGESTED`, `STORY_CHECK`, `COOLDOWNS`, `STATUS`, `MAIL_SENT`,
  `PREP_SYNC`, `NOTE_PATHS`; `PREP_HOURS` now {done 6.5, target 12, targetHigh 15}; `ACCOUNTS` now has 5.
- View: `d.view.mailCounts`, `.tabs`, `.attempts` (use this, not `ATTEMPTS`, so added problems show),
  `.prep`, `.suggestions`; `mails`/`mail` carry `priority`; `mail` carries `original` and `sent`;
  `focus.what`. `demo.viewOf(state)` builds the whole view (for tests).
- Actions: togglePriority, toggleOriginal, syncMail, openInGmail, setTabMode, closeWorkspace, saveTabs,
  addLastWindow, togglePrepTimer, addProblem, prepSync, testAccount, startTodo, addSuggestion,
  skipSuggestion, checkStory. Each writes the status line and the log like the others.
- Mail filter `'priority'` is the app's second tab. `'reply'` and `'fyi'` still exist for Abstract; new work
  uses `'all'` and `'priority'`.

## Your final message
As in COMMON.md (under ~60 lines), plus a per-screen line: what you added on that screen this round.
