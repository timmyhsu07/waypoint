-- S1b: visit every Space once so hs.window.filter learns its windows, then focus a
-- window that lives on another Space. Follow-up to S1, which showed the Accessibility
-- API only sees windows on Spaces visited since Hammerspoon started.
-- Run:   hs -c 'dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s1b_survey.lua"); s1b.run()'
-- Poll:  hs -c 's1b.report()'   (prints DONE at the end)
-- It flips through your Spaces for a few seconds and comes back where it started.

s1b = s1b or {}
local log = {}
local function now() return hs.timer.secondsSinceEpoch() end
local function add(fmt, ...) log[#log + 1] = string.format(fmt, ...) end

function s1b.report() print(table.concat(log, "\n")) end

function s1b.focusTest(start, startWin)
  local target
  for _, w in ipairs(s1b.filter:getWindows()) do
    local sp = hs.spaces.windowSpaces(w)
    if sp and #sp == 1 and sp[1] ~= start and w:isStandard() and not w:isMinimized() then
      target = w
      break
    end
  end
  if not target then add("no window on another Space to test focus"); add("DONE"); return end
  local tsp = hs.spaces.windowSpaces(target)[1]
  local ts = now()
  target:focus()
  local callMs = (now() - ts) * 1000
  hs.timer.doAfter(1.2, function()
    local fw = hs.window.focusedWindow()
    add("focus %q (%s) on Space %s: call %.0f ms; now on Space %s; focused window matches: %s",
      target:title(), target:application():name(), tsp, callMs, hs.spaces.focusedSpace(),
      tostring(fw ~= nil and fw:id() == target:id()))
    if startWin then startWin:focus() else hs.spaces.gotoSpace(start) end
    hs.timer.doAfter(1.2, function()
      add("returned to Space %s", hs.spaces.focusedSpace())
      add("DONE")
    end)
  end)
end

function s1b.run()
  log = {}
  s1b.filter = hs.window.filter.new():setCurrentSpace(nil)
  local start = hs.spaces.focusedSpace()
  local spaces = hs.spaces.spacesForScreen()
  local startWin = hs.window.focusedWindow()
  local t0 = now()
  add("start on Space %s; %d Spaces; filter knows %d windows", start, #spaces, #s1b.filter:getWindows())
  local i = 0
  local function step()
    i = i + 1
    if i > #spaces then
      hs.spaces.gotoSpace(start)
      hs.timer.doAfter(1.0, function()
        add("survey done in %.1f s; filter knows %d windows; back on Space %s",
          now() - t0, #s1b.filter:getWindows(), hs.spaces.focusedSpace())
        s1b.focusTest(start, startWin)
      end)
      return
    end
    local sid = spaces[i]
    local ts = now()
    local ok, err = hs.spaces.gotoSpace(sid)
    hs.timer.doAfter(0.9, function()
      add("goto %s ok=%s err=%s; now on %s after %.0f ms; filter knows %d",
        sid, tostring(ok), tostring(err), hs.spaces.focusedSpace(), (now() - ts) * 1000, #s1b.filter:getWindows())
      step()
    end)
  end
  step()
end
