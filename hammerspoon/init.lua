-- Waypoint's Hammerspoon side. Loaded by ~/.hammerspoon/init.lua with dofile().
-- M1: the webview shell (K7 phase 1). Later milestones add the hotkey and the window helper (N10).

local src = debug.getinfo(1, "S").source
local dir = (src:sub(1, 1) == "@" and src:sub(2) or src):match("^(.*)/[^/]*$") or "."
package.path = dir .. "/?.lua;" .. package.path

waypoint = waypoint or {}
waypoint.shell = require("waypoint.shell")
waypoint.shell.start()
