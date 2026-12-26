# Build 0.15: simpler navigation and one Settings page

Status: drafted 2026-12-26, not started. Waits for build 0.14 and for Tim's two picks below.
Pictures: https://claude.ai/artifact/7iVnBf12j7gSsygEskwRdm (the bottom two rows of blocks).
Working drafts: branch `design-notes-control`, `frontend/src/gallery/nav/` and `control/`. They run on sample data in the gallery only; the live app still has today's navigation.

Goal: every page and every setting is easy to find in all four designs (Code terminal, Wireframe terminal, Cyber + Mono, Cyber + code). No new model calls and no wider Google scopes.

## Picks needed from Tim
1. Navigation: Groups, Rail or One menu. Recommended: Groups.
2. Quick control panel: Tabs, Picture or Dock. Recommended: Dock.

If a pick is missing, stop before that item and ask. Don't choose for him.

## What is hard to use now
- The top bar has 11 equal items: 8 pages, Search, Page tools and Control.
- Code terminal lists the pages twice, in the explorer and in the tabs.
- Settings sit in six places: Control, Models, Prep, Notes, Internships and Search's commands.
- Three things have a route but no button: Google disconnect, the Obsidian vault and the Prep folder.
- Models is a page of its own although most of it is settings.

## Navigation

The seven pages go into four groups. Models moves inside Settings; its page stays, opened from there.

| Group | Pages | Key |
|---|---|---|
| Home | Today, Map | Cmd 1 |
| Work | Workspaces, Notes | Cmd 2 |
| Plan | Inbox, Calendar | Cmd 3 |
| Prep | Prep | Cmd 4 |
| Settings | Settings, Models | Cmd , |

A group's key opens its first page. Pressing it again switches to its other page.

| Option | What it is | For | Against |
|---|---|---|---|
| 1. Groups | The top bar, with pages joined in pairs | One click to every page; no page loses room; fits on one row at 900 px | Still 8 buttons and Search |
| 2. Rail | A list on the left with group names, counts and keys | Easiest to scan; the keys are written out | Takes about 140 px; at 1280 px it squeezes Today's to do titles in Wireframe and both Cyber designs |
| 3. One menu | One button names the page and opens a panel of all pages | Cleanest screen | Two clicks to every page |

Rules for whichever is picked:
- The current page is always marked. On Models, Settings is marked.
- Counts: to dos left on Today, unread mail on Inbox, reviews due on Prep. Hide a zero.
- Page tools leaves the top bar and becomes a row in Settings. Search keeps Cmd-K.
- Code terminal lists the pages once.
- Old links still work: `waypoint://open?page=<any of the 8 pages>`. Add `page=settings`.
- The last page is still remembered, and the day's first show still lands on Today.
- Keys do nothing while typing in a field.

## Settings page

One page with a list of sections and a "Find a setting" box on the left, and every row on the right. Each row has a name, a short plain hint and one control. Same rows and order in every design; only the drawing differs: `[x]` in Code terminal, On and Off blocks in Wireframe, dotted switches in Cyber + Mono, pill switches in Cyber + code.

- The filter matches the name, the hint and the section. An empty result says so.
- Clicking a section scrolls to it.
- "Change the look on a page" opens the quick control panel over the last page, so a change can be seen where it matters.
- "Reset the look" resets Look and Map only. It never touches accounts, keys, notes or Prep.
- A failed save puts the control back and says why in the status line.

### Look
| Setting | Today | Saved with |
|---|---|---|
| Design: 4 | Control, Search | `PUT /api/settings/{key}` |
| Color: 6 Code terminal, 4 Wireframe, 3 Cyber + Mono, 4 Cyber + code | Control, Search | same, one key per design |
| Size of everything: 70 to 130%, steps of 10 | Control | same |
| Full wordmark | Control, or click the wordmark | same |
| Focus timer shown | Control | same |
| Scanlines | Control | same |
| Glow: on or off; Full, Soft or Off in Cyber + Mono | Control | same |
| Dot texture (Wireframe only) | Control | same |
| Split editor, Terminal, Text size 12, 13 or 14 (Code terminal only) | Control | same |

### Map
| Setting | Today | Saved with |
|---|---|---|
| Panels: Stats, Tokens, Now playing, Status, Log | Control | `PUT /api/settings/{key}` |
| To dos on map (Wireframe only) | Control | same |
| Moved boxes: Put back | part of Control's Reset | same |

### Accounts
| Setting | Today | Route |
|---|---|---|
| Google: Connect | Search only | `POST /api/google/connect` |
| Google: Sync now | Inbox, Search | `POST /api/google/sync` |
| Google: Disconnect | no button | `POST /api/google/disconnect` |
| Internships sheet: link, change or unlink | Internships | `PUT` and `DELETE /api/sheet` |
| Claude Pro, Anthropic API, Ollama, ChatGPT, Gemini: Test | Models | `POST /api/models/{provider}/test` |
| Anthropic API key: paste or remove | Models | `PUT` and `DELETE /api/models/anthropic/key` |

### Models
| Setting | Today | Route |
|---|---|---|
| Daily token cap, 10K steps | Models | `PUT /api/models/cap` |
| Each job's models in order: change, + Backup, Up, Remove, Reset | Models | `PUT` and `DELETE /api/models/jobs/{job}` |
| Runs and cooldowns: Open Models | Models | read only |

### Notes and Prep
| Setting | Today | Saved with |
|---|---|---|
| Folders by date or by workspace | Notes (branch `design-notes-control`) | browser storage, `waypoint.notes.tree` |
| Date new pages | Notes, + New page | per new page today; make it a saved default |
| Obsidian vault and Prep folder | no control | `PUT /api/prep/vault` |
| Mark done in Obsidian, off by default | Prep | `PUT /api/prep/sync/write` |
| Prep notes: Sync now | Prep | `POST /api/prep/sync` |

### Keys (read only)
Ctrl Option Space opens the switcher, Cmd K search, Cmd 1 to 4 the groups, Cmd , Settings, A the page's add field.

### Stays where it is
These belong to one item, not to the app: a tab's Close, Sleep or Keep live; a window's Lock; a thread's priority; Load images; a box's place and size. Search keeps its commands (Sweep all Spaces, Reload extension). The login item stays in macOS System Settings.

## Work items
One commit each, in this order.

- N1 Merge `design-notes-control` onto 0.14: Notes folders by year, month and week, Cyber + code's new buttons, the drafts. Expect conflicts with 0.14's fixes to Notes and Today; keep 0.14's.
- N2 Build the picked navigation in the four live designs, with keys and counts. Delete the two that weren't picked.
- N3 Settings page, Look and Map sections, on the live settings. Add `page=settings`.
- N4 Accounts. Disconnect asks first and says that mail and calendar stop syncing. The key field is a password field, cleared after saving; the key is never shown, logged or kept in state.
- N5 Models section. Reuse the Models page's job editor, not a second one.
- N6 Notes and Prep. Changing the vault shows the server's refusal ("Not an Obsidian vault at the set path") beside the field. Mark done in Obsidian keeps its confirm step.
- N7 Build the picked quick panel. It holds Look and Map only and links to Settings. Delete the other two.
- N8 Fix Notes in Cyber + code at 900 px: the page list runs off the right edge.
- N9 Update `docs/ui-requirements.md` (UR-SH-03, UR-CT, UR-MOD), each design's `coverage.ts` and AGENTS.md; add the picks to `docs/decisions.md`.

## Don't
- No send, no Gmail writes, no new Google scopes.
- Keys only in the macOS Keychain: never in files, logs, URLs or the clipboard.
- Never log subjects, tab titles, URLs, window titles or note names.
- No second copy of a setting: Settings, the quick panel and Search read and write the same key.

## Accept
- All four designs, all 8 pages and Settings, at 1280 x 830 and 900 x 600: nothing overlaps, nothing off the edge, no text under 11 px, the navigation stays on one row or in its column.
- From any page, every other page is at most one click away (two for One menu), and every setting at most Settings plus a search.
- Everything works from the keyboard, with a visible focus ring and the current page announced (`aria-current`).
- Tests: every page is in a group or in Settings; keys and second press; the filter; each row calls its route once and rolls back on failure; Reset leaves accounts, notes and Prep alone; the API key never reaches the page's text or a log.
- `make test`, `make lint` and `make build` pass. Look at the real app before saying it works.
- Install, merge and push to main only after Tim says yes. No AI attribution in commits.

## Known gaps in the drafts
- Google, Sheet, vault, Notes and API key rows are drawn on sample data, not wired. A job's Change button only steps through models; the full editor is N5.
- Page tools has no row in Settings yet.
- One menu's smallest text is 10.4 px in Code terminal and Cyber + code; raise it to 11 if it is picked.
- Checked in a browser, not in Waypoint.app.
