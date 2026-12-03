# Friction log

Anything annoying while using Waypoint. One line each, newest at the bottom. This list decides next week's work.

| Date | What happened | Feature ID |
|---|---|---|
| 2026-12-03 | `hs -c 'hs.reload()'` hung the CLI for minutes (the reload drops its message port mid-call); `hs.timer.doAfter(0.2, hs.reload)` returns at once | K7 |
| 2026-12-03 | Opening the shell with `bringToFront(true)` raised it to screen-saver level and `hswindow():focus()` took 30-50 ms; `hs.focus()` after `show()` takes 3-9 ms | K7 |
| 2026-12-03 | The first `screencapture` from VS Code's terminal raised a macOS prompt to let VS Code capture the screen (allowed) | K7 |
| 2026-12-03 | vitest returns an empty string for `theme.css?raw` unless `test.css.include` lists the file | K7 |
| 2026-12-03 | A FastAPI dependency defined inside `create_app` with `from __future__ import annotations` silently became a query parameter (422 on every route) | scaffold |
