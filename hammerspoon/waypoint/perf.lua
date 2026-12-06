-- O9: measure what only the real screen shows. Run in a hands-off window; it shows and hides the HUD and
-- switches windows. Results are numbers only (never a window title), written as JSON to path.
--   waypoint.perf.show(n, path[, done])
--     n show and hide cycles, 0.5 s apart: {show_ms, paint_ms, total_ms}, each {median, max, n}.
--     show_ms: waypoint.shell.show() in Lua. paint_ms: the page's waypointShown call to its second
--     animation frame. total_ms: from the start of show() to that frame (wall clock), the whole wait.
--   waypoint.perf.switch(n, path, same, other[, done])
--     same = {wid, wid}: two test windows on the current Space, jumped between n times.
--     other = {wid = , space = }: a test window on another Space, jumped to twice (nil skips it).
--     {same_space_ms, cross_space_ms, missed}: a jump counts from windows.focus(wid, space) until
--     hs.window.frontmostWindow() is that window, polled every 10 ms, 2 s at most (missed if not).

local M = {}

local GAP_S = 0.5
local POLL_S = 0.01
local LIMIT_MS = 2000

local function stats(xs)
  local s = {}
  for i, x in ipairs(xs) do s[i] = x end
  table.sort(s)
  if #s == 0 then return { median = nil, max = nil, n = 0 } end
  local mid = #s % 2 == 1 and s[(#s + 1) / 2] or (s[#s / 2] + s[#s / 2 + 1]) / 2
  local function r(x) return math.floor(x * 100 + 0.5) / 100 end
  return { median = r(mid), max = r(s[#s]), n = #s }
end

local function write(path, tbl)
  local f = assert(io.open(path, "w"))
  f:write(hs.json.encode(tbl))
  f:close()
end

function M.show(n, path, done)
  local shell = waypoint.shell
  local showMs, paintMs, totalMs = {}, {}, {}
  local i = 0
  local cycle
  cycle = function()
    if i >= n then
      write(path, { show_ms = stats(showMs), paint_ms = stats(paintMs), total_ms = stats(totalMs) })
      if done then done() end
      return
    end
    i = i + 1
    shell.wv:evaluateJavaScript("window.waypointPaintMs = undefined; window.waypointPaintedAt = undefined")
    hs.timer.doAfter(0.1, function()
      local startedAt = hs.timer.secondsSinceEpoch() * 1000
      showMs[#showMs + 1] = shell.show()
      hs.timer.doAfter(0.3, function()
        shell.wv:evaluateJavaScript("JSON.stringify([window.waypointPaintMs, window.waypointPaintedAt])", function(result)
          local ok, v = pcall(hs.json.decode, type(result) == "string" and result or "null")
          if ok and type(v) == "table" and type(v[1]) == "number" and type(v[2]) == "number" then
            paintMs[#paintMs + 1] = v[1]
            totalMs[#totalMs + 1] = v[2] - startedAt
          end
          shell.hide()
          hs.timer.doAfter(GAP_S, cycle)
        end)
      end)
    end)
  end
  cycle()
end

-- One jump: calls cb(ms) when the window is frontmost, or cb(nil) after 2 s.
local function timeJump(wid, space, cb)
  local t0 = hs.timer.absoluteTime()
  waypoint.windows.focus(wid, space)
  local poll
  poll = hs.timer.doEvery(POLL_S, function()
    local ms = (hs.timer.absoluteTime() - t0) / 1e6
    local front = hs.window.frontmostWindow()
    local there = front ~= nil and front:id() == wid
    if there or ms > LIMIT_MS then
      poll:stop()
      cb(there and ms or nil)
    end
  end)
end

function M.switch(n, path, same, other, done)
  local home = hs.spaces.focusedSpace()
  local jumps = {}
  for i = 1, n do jumps[#jumps + 1] = { wid = same[i % 2 + 1], space = home, kind = "same" } end
  if other then
    for _ = 1, 2 do
      jumps[#jumps + 1] = { wid = other.wid, space = other.space, kind = "cross" }
      jumps[#jumps + 1] = { wid = same[1], space = home, kind = "back" } -- back home, not counted
    end
  end
  local sameMs, crossMs, missed = {}, {}, 0
  local i = 0
  local step
  step = function()
    i = i + 1
    local j = jumps[i]
    if not j then
      write(path, { same_space_ms = stats(sameMs), cross_space_ms = stats(crossMs), missed = missed })
      if done then done() end
      return
    end
    timeJump(j.wid, j.space, function(ms)
      if ms == nil then
        missed = missed + 1
      elseif j.kind == "same" then
        sameMs[#sameMs + 1] = ms
      elseif j.kind == "cross" then
        crossMs[#crossMs + 1] = ms
      end
      hs.timer.doAfter(GAP_S, step)
    end)
  end
  step()
end

return M
