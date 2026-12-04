-- Waypoint's Hammerspoon side. Loaded by ~/.hammerspoon/init.lua with dofile().
-- K7 phase 1: the webview shell. N10: window events pushed to the backend.

local src = debug.getinfo(1, "S").source
local dir = (src:sub(1, 1) == "@" and src:sub(2) or src):match("^(.*)/[^/]*$") or "."
package.path = dir .. "/?.lua;" .. package.path

waypoint = waypoint or {}
waypoint.backend = require("waypoint.backend")
waypoint.windows = require("waypoint.windows")
waypoint.shell = require("waypoint.shell")

-- The shell starts first: a window-tracking error at load must not take the HUD down with it.
waypoint.shell.start()
local ok, err = pcall(waypoint.windows.start)
if not ok then
  hs.logger.new("waypoint", "info").e("window tracking did not start: " .. tostring(err))
end
