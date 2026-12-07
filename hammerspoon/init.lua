-- Waypoint's Hammerspoon side. Loaded by ~/.hammerspoon/init.lua with dofile().
-- K7 phase 1: the webview shell and its hotkey. N10: window events pushed to the backend.

local src = debug.getinfo(1, "S").source
local dir = (src:sub(1, 1) == "@" and src:sub(2) or src):match("^(.*)/[^/]*$") or "."
package.path = dir .. "/?.lua;" .. package.path

waypoint = waypoint or {}
waypoint.backend = require("waypoint.backend")
waypoint.windows = require("waypoint.windows")
waypoint.shell = require("waypoint.shell")
waypoint.app = require("waypoint.app") -- M11: opens Waypoint.app; runs its window actions
waypoint.spotify = require("waypoint.spotify") -- O14: Now playing

waypoint.watchdog = require("waypoint.watchdog")
waypoint.perf = require("waypoint.perf") -- O9 timings, run by hand in a hands-off window

-- The shell starts first: a window-tracking error at load must not take the HUD down with it.
waypoint.shell.start()
-- Z10: checks /health every minute and says so when the backend is gone (it never restarts it).
waypoint.watchdog.start()
-- M11: window actions from Waypoint.app's page, checked against the backend's rows.
waypoint.app.start()
-- O14: pushes what Spotify plays to the backend for the Map's Now playing panel.
waypoint.spotify.start()

-- K7: Ctrl-Option-Space shows or hides the switcher on whatever Space I'm on, full-screen apps included.
-- It replaces macOS's "Select next source in Input menu" while Hammerspoon runs; Ctrl-Space and the
-- Globe key still switch input sources.
waypoint.hotkey = hs.hotkey.bind({ "ctrl", "alt" }, "space", function()
  local t0 = hs.timer.absoluteTime()
  waypoint.shell.lastHotkeyAt = t0
  waypoint.shell.toggle()
  waypoint.shell.lastToggleMs = (hs.timer.absoluteTime() - t0) / 1e6
end)
local ok, err = pcall(waypoint.windows.start)
if not ok then
  hs.logger.new("waypoint", "info").e("window tracking did not start: " .. tostring(err))
end
