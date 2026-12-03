-- S1: list every window (all Spaces) and focus one on another Space.
-- Run: Hammerspoon menu > Console, then paste:
--   dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s1_windows.lua")
--   s1list()          -- prints windows visible to the Accessibility API, then per-Space ids
--   s1focus("tide")   -- focuses the first window whose app or title contains "tide"
-- Record in docs/spikes.md: does s1list see windows on OTHER Spaces? does s1focus switch Spaces?

local function line(w)
  local app = w:application() and w:application():name() or "?"
  return string.format("%8d  %-18s  %s", w:id() or -1, app, w:title() or "")
end

function s1list()
  local t0 = hs.timer.secondsSinceEpoch()
  print("== hs.window.allWindows() (Accessibility API)")
  local all = hs.window.allWindows()
  for _, w in ipairs(all) do print(line(w)) end
  print(string.format("   %d windows in %.1f ms", #all, (hs.timer.secondsSinceEpoch() - t0) * 1000))

  print("== hs.spaces (private API): window ids per Space")
  local ok, spaces = pcall(hs.spaces.allSpaces)
  if not ok then print("   hs.spaces.allSpaces failed: " .. tostring(spaces)); return end
  for screen, ids in pairs(spaces) do
    for i, sid in ipairs(ids) do
      local wids = hs.spaces.windowsForSpace(sid) or {}
      local named = 0
      for _, wid in ipairs(wids) do if hs.window.get(wid) then named = named + 1 end end
      print(string.format("   screen %s space #%d (id %s): %d window ids, %d resolvable to hs.window", string.sub(screen, 1, 8), i, sid, #wids, named))
    end
  end
end

function s1focus(sub)
  sub = string.lower(sub)
  local f = hs.window.filter.new():setCurrentSpace(nil)
  for _, w in ipairs(f:getWindows()) do
    local app = w:application() and w:application():name() or ""
    if string.find(string.lower(app .. " " .. (w:title() or "")), sub, 1, true) then
      local t0 = hs.timer.secondsSinceEpoch()
      w:focus()
      print(string.format("focused %s in %.1f ms (plus the Space animation)", line(w), (hs.timer.secondsSinceEpoch() - t0) * 1000))
      return
    end
  end
  print("no window matched '" .. sub .. "' (windows on Spaces never visited since Hammerspoon started may be invisible)")
end
