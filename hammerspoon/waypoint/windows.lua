-- N10 window events and the Hammerspoon half of the N3 inventory.
-- Accessibility only sees the visible Space (spike S1), so: rescan the visible Space after window
-- events and Space changes, sweep every Space once per Hammerspoon process, and keep the hs.window
-- objects seen so Enter can focus a window on another Space.

local M = {}

local HS_BUNDLE = "org.hammerspoon.Hammerspoon"
local MAX_TITLE = 300
local EVENT_DELAY, SPACE_DELAY, MAX_WAIT = 0.15, 0.3, 1.0
local SWEEP_WAIT, FOCUS_WAIT = 0.6, 0.7
local EVENTS = {
  "windowCreated", "windowDestroyed", "windowFocused",
  "windowTitleChanged", "windowMinimized", "windowUnminimized",
}
local log = hs.logger.new("wp.windows", "info")

M.objects = {} -- wid -> hs.window, from the latest scan that saw it
M.pidOf = {} -- wid -> pid
M.spaceOf = {} -- wid -> Space id
M.focusedMs = {} -- wid -> when it last got focus (ms since epoch)
M.sweeping = false
M.lastScanMs = nil
M.lastQuit = nil
M.burstAt = nil -- when the current burst of events started (ms)
M.lastLatencyMs = nil -- first event of a burst to its push

local function nowMs()
  return math.floor(hs.timer.secondsSinceEpoch() * 1000)
end

local function clip(s, n)
  if type(s) ~= "string" then
    return ""
  end
  local ok, cut = pcall(utf8.offset, s, n + 1)
  return (ok and cut) and s:sub(1, cut - 1) or s
end

-- With the screen locked, Accessibility reports no windows: a scan then would erase the Space's rows.
local function isLocked()
  local p = hs.caffeinate.sessionProperties()
  return p ~= nil and p.CGSSessionScreenIsLocked == true
end

local function needsSweep()
  return hs.processInfo.processID ~= hs.settings.get("waypoint.sweptPid")
end

local function liveSpaces()
  local all = {}
  for _, list in pairs(hs.spaces.allSpaces() or {}) do
    for _, sp in ipairs(list) do
      all[#all + 1] = sp
    end
  end
  return all
end

-- What one scan needs to know about Spaces, computed once per scan.
local function spaceContext()
  local active = hs.spaces.activeSpaces() or {} -- screen UUID -> its visible Space
  local ctx = { active = active, visible = {}, spaces = {}, index = {}, full = {} }
  for _, sp in pairs(active) do
    ctx.visible[sp] = true
    ctx.spaces[#ctx.spaces + 1] = sp
  end
  for _, list in pairs(hs.spaces.allSpaces() or {}) do
    for i, sp in ipairs(list) do
      ctx.index[sp] = i
    end
  end
  return ctx
end

local function isFullscreen(ctx, sp)
  if ctx.full[sp] == nil then
    ctx.full[sp] = hs.spaces.spaceType(sp) == "fullscreen"
  end
  return ctx.full[sp]
end

-- A visible Space the window is on; else the first Space it is on; else its screen's visible Space.
local function spaceFor(win, ctx)
  local list = hs.spaces.windowSpaces(win) or {}
  for _, sp in ipairs(list) do
    if ctx.visible[sp] then
      return sp
    end
  end
  if list[1] then
    return list[1]
  end
  local scr = win:screen()
  return (scr and ctx.active[scr:getUUID()]) or hs.spaces.focusedSpace()
end

-- Returns the visible Space ids and one item per standard window on them.
function M.scan()
  local ctx = spaceContext()
  local list, seen = {}, {}
  for _, app in ipairs(hs.application.runningApplications()) do
    if app:kind() == 1 and app:bundleID() ~= HS_BUNDLE then
      local ok, wins = pcall(app.allWindows, app)
      for _, win in ipairs((ok and wins) or {}) do
        local wid = win:id()
        if wid and win:isStandard() then
          local sp = spaceFor(win, ctx)
          list[#list + 1] = {
            wid = wid,
            app = app:name() or app:bundleID() or "?",
            bundle_id = app:bundleID(),
            pid = app:pid(),
            title = clip(win:title(), MAX_TITLE),
            space = sp,
            space_index = ctx.index[sp],
            fullscreen = isFullscreen(ctx, sp),
            focused_ms = M.focusedMs[wid],
          }
          seen[wid] = true
          M.objects[wid], M.pidOf[wid], M.spaceOf[wid] = win, app:pid(), sp
        end
      end
    end
  end
  -- Forget windows that were on a scanned Space and are gone now.
  for wid in pairs(M.objects) do
    if not seen[wid] and ctx.visible[M.spaceOf[wid]] then
      M.objects[wid], M.pidOf[wid], M.spaceOf[wid] = nil, nil, nil
    end
  end
  return ctx.spaces, list
end

function M.push()
  if isLocked() then
    return 0
  end
  local t0 = hs.timer.absoluteTime()
  local spaces, list = M.scan()
  M.lastScanMs = (hs.timer.absoluteTime() - t0) / 1e6
  if M.burstAt then
    M.lastLatencyMs = nowMs() - M.burstAt
    M.burstAt = nil
  end
  local key = { "scan" }
  for _, sp in ipairs(spaces) do
    key[#key + 1] = tostring(sp)
  end
  table.sort(key)
  waypoint.backend.send(
    "PUT", "/api/windows",
    { windows = list, spaces = spaces, live_spaces = liveSpaces() },
    table.concat(key, " ")
  )
  return #list
end

-- Debounce: push `delay` after the last event, but never more than MAX_WAIT after the first one
-- of a burst, so a title that keeps changing (a terminal spinner) cannot hold pushes back.
local burstStart = 0
local function schedule(delay)
  if M.sweeping or not M.pushTimer then
    return
  end
  local now = hs.timer.secondsSinceEpoch()
  if not M.pushTimer:running() then
    burstStart = now
    M.burstAt = nowMs()
    M.pushTimer:start(delay)
  elseif now - burstStart < MAX_WAIT then
    M.pushTimer:start(math.max(delay, M.pushTimer:nextTrigger() or 0))
  end
end

local function onWindowEvent(win, appName, event)
  if M.sweeping or appName == "Hammerspoon" then
    return
  end
  if event == "windowFocused" and win then
    local wid = win:id()
    if wid then
      M.focusedMs[wid] = nowMs()
    end
  end
  schedule(EVENT_DELAY)
end

local function onAppEvent(name, event, app)
  if event ~= hs.application.watcher.terminated then
    return
  end
  local pid = app and app:pid()
  if not pid or pid <= 0 then
    return
  end
  for wid, p in pairs(M.pidOf) do
    if p == pid then
      M.objects[wid], M.pidOf[wid], M.spaceOf[wid] = nil, nil, nil
    end
  end
  M.lastQuit = { app = name, pid = pid }
  waypoint.backend.send("POST", "/api/windows/quit", { pid = pid }, "quit " .. pid)
end

local function alive(win)
  local ok, role = pcall(win.role, win)
  return ok and role == "AXWindow"
end

-- Focus a window; macOS moves to its Space. Without a live object, go to its Space, rescan, then focus.
function M.focus(wid, space)
  local t0 = hs.timer.absoluteTime()
  local win = M.objects[wid]
  local direct = false
  if win and alive(win) then
    direct = pcall(function()
      if win:isMinimized() then
        win:unminimize()
      end
      local app = win:application()
      if app and app:isHidden() then
        app:unhide()
      end
      win:focus()
    end)
  end
  if not direct then
    M.objects[wid] = nil
    if space and space ~= hs.spaces.focusedSpace() then
      pcall(hs.spaces.gotoSpace, space)
    end
    hs.timer.doAfter(FOCUS_WAIT, function()
      M.push()
      local again = M.objects[wid]
      if again then
        pcall(again.focus, again)
      end
    end)
  end
  local ms = (hs.timer.absoluteTime() - t0) / 1e6
  log.f("focus %s: %.1f ms%s", tostring(wid), ms, direct and "" or " (via its Space)")
  return ms
end

-- Visit every Space (Mission Control flips through them), scan each, then send the lot.
-- Only Spaces actually reached are replaced, so a failed Space switch never deletes that Space's rows.
function M.sweep(done)
  if M.sweeping or isLocked() then
    return false
  end
  M.sweeping = true
  local startSpace = hs.spaces.focusedSpace()
  local startWin = hs.window.focusedWindow()
  local order = {}
  for _, sp in ipairs(liveSpaces()) do
    if sp ~= startSpace then
      order[#order + 1] = sp
    end
  end
  order[#order + 1] = startSpace -- last, so the sweep ends where it began
  local all, seen, reached = {}, {}, {}
  local i = 0
  local t0 = hs.timer.secondsSinceEpoch()

  local function finish()
    if startWin then
      pcall(startWin.focus, startWin)
    end
    waypoint.backend.send(
      "PUT", "/api/windows",
      { windows = all, spaces = reached, live_spaces = liveSpaces() },
      "sweep"
    )
    hs.settings.set("waypoint.sweptPid", hs.processInfo.processID)
    M.sweeping = false
    log.f("sweep: %d windows on %d of %d Spaces in %.1f s", #all, #reached, #order,
      hs.timer.secondsSinceEpoch() - t0)
    if done then
      done(#all, #reached, #order)
    end
  end

  local function step()
    i = i + 1
    if i > #order then
      return finish()
    end
    local target = order[i]
    if hs.spaces.focusedSpace() ~= target then
      pcall(hs.spaces.gotoSpace, target)
    end
    hs.timer.doAfter(SWEEP_WAIT, function()
      if isLocked() then
        M.sweeping = false -- the unlock handler runs it again
        log.w("sweep stopped: screen locked")
        return
      end
      if hs.spaces.focusedSpace() == target then
        reached[#reached + 1] = target
        local _, list = M.scan()
        for _, item in ipairs(list) do
          if not seen[item.wid] then
            seen[item.wid] = true
            all[#all + 1] = item
          end
        end
      else
        log.w("sweep: did not reach Space " .. tostring(target))
      end
      step()
    end)
  end

  step()
  return true
end

function M.stop()
  if M.filter then
    M.filter:unsubscribeAll()
    M.filter = nil
  end
  for _, k in ipairs({ "spaceWatcher", "appWatcher", "lockWatcher", "pushTimer" }) do
    if M[k] then
      M[k]:stop()
      M[k] = nil
    end
  end
end

function M.start()
  M.stop()
  if hs.window.timeout then
    hs.window.timeout(0.5) -- a hung app costs half a second, not six
  end
  M.pushTimer = hs.timer.delayed.new(EVENT_DELAY, function()
    M.push()
  end)
  M.filter = hs.window.filter.new()
  M.filter:subscribe(EVENTS, onWindowEvent)
  M.spaceWatcher = hs.spaces.watcher.new(function()
    schedule(SPACE_DELAY)
  end):start()
  M.appWatcher = hs.application.watcher.new(onAppEvent):start()
  M.lockWatcher = hs.caffeinate.watcher.new(function(ev)
    if ev == hs.caffeinate.watcher.screensDidUnlock or ev == hs.caffeinate.watcher.sessionDidBecomeActive then
      schedule(SPACE_DELAY)
      if needsSweep() then
        hs.timer.doAfter(1, function()
          M.sweep()
        end)
      end
    end
  end):start()
  M.push()
  if needsSweep() then
    hs.timer.doAfter(1, function()
      M.sweep()
    end)
  end
end

return M
