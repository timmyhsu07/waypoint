# Friction log

Anything annoying while using Waypoint. One line each, newest at the bottom. This list decides next week's work.

| Date | What happened | Feature ID |
|---|---|---|
| 2026-12-03 | `hs -c 'hs.reload()'` hung the CLI for minutes (the reload drops its message port mid-call); `hs.timer.doAfter(0.2, hs.reload)` returns at once | K7 |
| 2026-12-03 | Opening the shell with `bringToFront(true)` raised it to screen-saver level and `hswindow():focus()` took 30-50 ms; `hs.focus()` after `show()` takes 3-9 ms | K7 |
| 2026-12-03 | The first `screencapture` from VS Code's terminal raised a macOS prompt to let VS Code capture the screen (allowed) | K7 |
| 2026-12-03 | vitest returns an empty string for `theme.css?raw` unless `test.css.include` lists the file | K7 |
| 2026-12-03 | A FastAPI dependency defined inside `create_app` with `from __future__ import annotations` silently became a query parameter (422 on every route) | scaffold |
| 2026-12-03 | `hs -c` often never got its reply although the command ran (10+ times); live checks now run Lua that writes its result to a file | K7 |
| 2026-12-03 | With the screen locked, Accessibility reports no windows (frontmost app: loginwindow), so a scan would erase the visible Space's rows; scans now pause while locked | N10 |
| 2026-12-03 | `hs.window.filter` logs "STILL not registered" for short-lived processes (the `hs` CLI shows up as Hammerspoon, System Settings while it starts); harmless so far | N10 |
| 2026-12-03 | Showing the HUD with `hs.focus()` pulled me from a full-screen Space to the Space where it was last shown; a non-activating panel fixed it | K7 |
| 2026-12-03 | Focusing a window from inside WebKit's message callback raised it without moving to its Space; a 0 s timer fixed it | K7 |
| 2026-12-03 | After a Hammerspoon reload, the first jump to a window on another Space goes to that Space, rescans, then focuses (about 0.7 s more) | N3 |
| 2026-12-03 | While an app hangs, each scan blocks Hammerspoon for about 0.5 s (Accessibility timeout), so the hotkey can lag that long | N10 |
| 2026-12-04 | Storing a full-screen window: the end of the exit animation un-minimized a window minimized during it; Store now waits 1.5 s after leaving full screen | N5 |
| 2026-12-04 | Hiding the HUD (which reactivates the previous app) and showing it again at once: the late activation hides the HUD again | K7 |
| 2026-12-04 | Accessibility can't find a window on another Space by its id, so a script can't refocus it there; activating its app works | N3 |
