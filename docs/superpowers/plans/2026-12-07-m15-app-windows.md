# M15: each app's windows close and come back where they were

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a box's Close and Open all handle each of my apps one window at a time, and bring back as much of where I was as each app allows.

**Architecture:** the backend decides what each window gets (Close keeps it as it does now; ChatGPT and Claude quit; Chrome's window sleeps in place or is closed with Chrome's own copy noted); the page sends the actions to the shell (Hammerspoon through Waypoint.app) and to Chrome (the extension). Pointers for VS Code and Obsidian get better so a reopen lands on the same folder or note.

**Tech stack:** FastAPI + SQLite, the MV3 extension (`chrome.sessions` added), Hammerspoon Lua, Swift (Waypoint.app relays the new `quit` action), React.

**Spec:** the table the user approved on 2026-12-07 (in decisions.md under M15 once built):

| App | Box closes | Box opens |
|---|---|---|
| ChatGPT, Claude | Quit the app, unless another open box also uses it | Launch it |
| Chrome | Each window on its own. Default: sleeps in place (minimized, tabs unloaded, history and scroll kept). Close fully: Waypoint also notes Chrome's own copy | The window comes back as it was; a fully closed one from Chrome's copy, else from the saved tabs |
| VS Code | Note the window's project folder; close that window only | Reopen that folder; VS Code brings back its open files |
| Obsidian | Note the vault and the open note; close it | Open that vault on that note |

Also folded in from the dev plan's "next week and after" list: L11 (scroll restore, through Chrome's copy and in-place sleep) and N6 (a box's Open and Close cover every app, not only Chrome tabs).

## Global constraints
- AGENTS.md rules hold: no state-changing GET; nothing logs tab titles, URLs, window titles, note or vault names.
- Quit is allowed only for `com.anthropic.claudefordesktop`, `com.openai.chat` and `com.openai.codex` (this Mac's ChatGPT.app reports `com.openai.codex`).
- A reopen pointer is a file, http or https URL, or for `md.obsidian` only an `obsidian://open?vault=…[&file=…]` URL. Hammerspoon and the backend both check.
- I never change the user's VS Code settings; the docs say which two settings keep unsaved files and terminals across a window close.
- One commit per feature ID, title `<ID>: <what>`, a body with a Tested line, no AI attribution.

## Review focus
1. A box whose Chrome window was closed by hand (not by Waypoint): Open all must still open the saved tabs.
2. Chrome's copy gone (more than 25 closes since, or history cleared): restore fails and the saved tabs open instead.
3. Two boxes with ChatGPT windows: closing one box must not quit ChatGPT.
4. An Obsidian title with " - " in the note name, and a title that isn't a note (the vault picker).
5. VS Code's storage.json missing or unreadable: pointers fall back to the projects folder rule, never an error.

---

### Task 1: L11 — Chrome windows sleep in place, or close with Chrome's copy noted (extension)

**Files:** `extension/tabs.js`, `extension/tabs.test.js`, `extension/manifest.json` (add `"sessions"`).

**Produces:**
- `park` answers `{ ok, closed, slept, live, kept: boolean, restore_id?: string }`. Sleep tabs are discarded where they are; live tabs stay loaded; close tabs are removed. If any tab stays, the window is minimized (`kept: true`). If every tab is a close, the whole window is removed with `windows.remove`, and `restore_id` is `sessions.getRecentlyClosed({maxResults: 1})[0].window.sessionId` when that entry is a window.
- `show_window {window_id}` → `windows.update(id, {state: 'normal', focused: true})`; `{ok: false}` if it's gone.
- `restore {session_id}` → `sessions.restore(id)` → `{ok: true, window_id}`; `{ok: false}` when Chrome no longer has it.

- [ ] Tests first in `tabs.test.js` with a fake api: sleep discards in place (no move, no group); a mixed park minimizes and keeps; an all-close park removes the window and returns its restore id; `show_window` and `restore` happy and gone paths.
- [ ] Implement; `cd extension && npm test` (or the repo's extension test command).
- [ ] Commit `L11: Chrome windows sleep in place or close with Chrome's copy noted`.

### Task 2: L3, L4 — the backend opens and closes a box's Chrome window that way

**Files:** `backend/waypoint/db.py` (migration 16: `workspace_state.chrome_restore TEXT`), `backend/waypoint/workspaces.py`, `backend/tests/test_workspaces.py`.

**Consumes:** Task 1's commands. **Produces:** `close_workspace` saves `restore_id` (and clears the window id when nothing was kept); `open_workspace`, in order: the box's window still exists → `show_window`; else a saved `chrome_restore` → `restore` (cleared after the try); restore failed or none → `open_tabs` as today. A tab with no saved park mode now sleeps (was close); saved modes stay.

- [ ] Tests first: kept window is shown, not reopened; a closed window is restored from its id; a failed restore falls back to the saved tabs; a window closed by hand with no restore id opens the saved tabs (Review focus 1, 2); the default mode is sleep.
- [ ] Implement; `cd backend && uv run pytest -q tests/test_workspaces.py`.
- [ ] Commit `L3: Open all brings back a box's Chrome window as it was`.

### Task 3: N6 — Close quits ChatGPT and Claude; Open all launches them

**Files:** `backend/waypoint/workspaces.py` (`to_close` → `{close_wids, quit_wids}`), `frontend/src/api.ts`, `frontend/src/workspaces/labels.ts` (`afterClose` adds `{type: 'quit', wid}`), `frontend/src/shell.ts`, `app/Sources/Link.swift` + `app/Tests/LinkTests.swift` (relay `quit` with a whole `wid`), `hammerspoon/waypoint/app.lua` (`quit` allowed only for an open, unlocked row of a quit app) and `hammerspoon/waypoint/windows.lua` (`M.quit(wid)`: the window's app `:kill()`, the polite quit).

- [ ] Tests first: pytest (a ChatGPT window in the box quits; one also open in another box is only closed — Review focus 3; locked never), vitest (`afterClose`), LinkTests (`quit` relays whole wids only).
- [ ] Lua checked with `dofile` inside Hammerspoon on `allowedRow` cases, results written to a file (no window touched).
- [ ] Commit `N6: closing a box quits ChatGPT and Claude, Open all launches them`.

### Task 4: N5 — VS Code and Obsidian pointers

**Files:** `backend/waypoint/pointers.py`, `backend/waypoint/windows.py`, `backend/waypoint/config.py` (`vscode_storage: Path | None`, default `~/Library/Application Support/Code/User/globalStorage/storage.json`, None in tests), `backend/tests/test_pointers.py` (or the file the pointer tests live in), `hammerspoon/waypoint/windows.lua` (`OPENABLE` gains `obsidian` for `md.obsidian` only).

**Produces:**
- `vscode_folders(path) -> list[str]`: the `file://` folder URIs of VS Code's `windowsState` (lastActiveWindow, openedWindows), read again only when the file's mtime changes; `[]` on any error (Review focus 5).
- `pointer_for(..., vscode_folders=())`: a VS Code title's project part matches a folder's last path part first, the projects-folder rule after.
- Obsidian: a title `<note> - <vault> - Obsidian <version>` gives `obsidian://open?vault=<vault>&file=<note>` (both percent-encoded; a note may contain " - "); any other title gives `obsidian://open?vault=<vault>` if a vault is readable, else None (Review focus 4).

- [ ] Tests first, then implement; `uv run pytest -q tests/test_pointers.py tests/test_windows.py`.
- [ ] Commit `N5: VS Code and Obsidian windows reopen on their folder or note`.

### Task 5: the Workspaces panel says what each app gets

**Files:** `frontend/src/pages/WorkspacePanel.tsx`, `frontend/src/workspaces/labels.ts`. The footer line "Saves pointers, not app state" becomes what M15 keeps; Sleep's tab mode reads "unloaded, stays in its window"; the Close result names quits and the minimized window. Vitest for any label function; a demo screenshot.

- [ ] Commit `L10: the Workspaces panel says where each app's windows go`.

### Task 6: docs and the dev plan

features.md (L11 built; N6 built for Close and Open; N5, L3, L4, L10 notes; K10 checked: built in M7), dev-plan.md (rows M10, M14, M15), decisions.md (M15 and the VS Code settings note), AGENTS.md (Workspaces line). Commit `docs: M15 app windows`.
