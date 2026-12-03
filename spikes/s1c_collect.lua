-- S1c: collect windows Space by Space (Accessibility only reports the current Space's
-- windows), keep the hs.window objects, then focus a Chrome window that lives on another
-- Space from the stored object. Follow-up to S1b.
-- Run:   hs -c 'dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s1c_collect.lua"); s1c.run()'
-- Poll:  hs -c 's1c.report()'   (prints DONE at the end)

s1c = s1c or {}
local log = {}
local function now() return hs.timer.secondsSinceEpoch() end
local function add(fmt, ...) log[#log + 1] = string.format(fmt, ...) end

function s1c.report() print(table.concat(log, "\n")) end

local function scan(into, sid)
  local ts, n = now(), 0
  for _, app in ipairs(hs.application.runningApplications()) do
    if app:kind() == 1 then
      for _, w in ipairs(app:allWindows()) do
        if w:isStandard() and w:id() and not into[w:id()] then
          into[w:id()] = { win = w, app = app:name(), title = w:title(), space = sid }
          n = n + 1
        end
      end
    end
  end
  return n, (now() - ts) * 1000
end

function s1c.run()
  log = {}
  s1c.wins = {}
  local start = hs.spaces.focusedSpace()
  local startWin = hs.window.focusedWindow()
  local spaces = hs.spaces.spacesForScreen()
  local t0 = now()
  local i = 0
  local function finish()
    local total, chrome = 0, 0
    for _, r in pairs(s1c.wins) do total = total + 1; if r.app == "Google Chrome" then chrome = chrome + 1 end end
    add("collected %d standard windows (%d Chrome) in %.1f s", total, chrome, now() - t0)
    local target
    for _, r in pairs(s1c.wins) do
      if r.app == "Google Chrome" and r.space ~= start then target = r; break end
    end
    if not target then add("no Chrome window on another Space"); add("DONE"); return end
    local ts = now()
    target.win:focus()
    local callMs = (now() - ts) * 1000
    hs.timer.doAfter(1.2, function()
      local fw = hs.window.focusedWindow()
      add("focus Chrome %q (Space %s) from Space %s: call %.0f ms; now on %s; focused matches: %s",
        target.title, target.space, start, callMs, hs.spaces.focusedSpace(), tostring(fw ~= nil and fw:id() == target.win:id()))
      if startWin then startWin:focus() else hs.spaces.gotoSpace(start) end
      hs.timer.doAfter(1.2, function() add("returned to Space %s", hs.spaces.focusedSpace()); add("DONE") end)
    end)
  end
  local function step()
    i = i + 1
    if i > #spaces then
      hs.spaces.gotoSpace(start)
      hs.timer.doAfter(0.8, finish)
      return
    end
    local sid = spaces[i]
    hs.spaces.gotoSpace(sid)
    hs.timer.doAfter(0.6, function()
      local n, ms = scan(s1c.wins, hs.spaces.focusedSpace())
      add("Space %s (wanted %s): +%d windows, scan %.0f ms", hs.spaces.focusedSpace(), sid, n, ms)
      step()
    end)
  end
  step()
end
