-- S2: a global hotkey shows and hides a Chrome app window.
-- 1) In Terminal:  cd ~/Programming/waypoint/spikes/s2 && python3 -m http.server 5173
-- 2) Hammerspoon Console:
--      dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s2_hotkey.lua")
-- 3) Press Ctrl-Option-Space (chosen to avoid Raycast's Option-Space). Press again to hide.
-- Record: time from keypress to visible (printed), and whether the input has focus.

local TITLE = "waypoint spike"
local URL = "http://localhost:5173"

local function find()
  for _, w in ipairs(hs.window.filter.new("Google Chrome"):setCurrentSpace(nil):getWindows()) do
    if (w:title() or ""):find(TITLE, 1, true) then return w end
  end
end

local function toggle()
  local t0 = hs.timer.secondsSinceEpoch()
  local w = find()
  if not w then
    hs.execute('open -na "Google Chrome" --args --app=' .. URL)
    print("launched app window (first open is slow; later toggles reuse it)")
    return
  end
  if hs.window.focusedWindow() == w then
    w:minimize()
    print(string.format("hidden in %.1f ms", (hs.timer.secondsSinceEpoch() - t0) * 1000))
  else
    if w:isMinimized() then w:unminimize() end
    w:moveToScreen(hs.mouse.getCurrentScreen())
    w:focus()
    print(string.format("shown in %.1f ms", (hs.timer.secondsSinceEpoch() - t0) * 1000))
  end
end

if s2key then s2key:delete() end
s2key = hs.hotkey.bind({ "ctrl", "alt" }, "space", toggle)
print("S2 ready: Ctrl-Option-Space")
