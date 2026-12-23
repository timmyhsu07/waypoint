-- N10 window events and the Hammerspoon half of the N3 inventory.
-- Accessibility only sees the visible Space (spike S1), so: rescan the visible Space after window
-- events and Space changes, sweep every Space once per Hammerspoon process, and keep the hs.window
-- objects seen so Enter can focus a window on another Space.
-- N5 window modes: Store minimizes (a full-screen window leaves full screen first, and Focus puts it
-- back), Close presses the window's close button, Reopen opens a Closed window's pointer in its app,
-- Quit (N6) quits ChatGPT or Claude.

local M = {}

local HS_BUNDLE = "org.hammerspoon.Hammerspoon"
-- M11: Waypoint.app's own window stays out of the list; the switcher's Open Waypoint row stands for it.
local APP_BUNDLE, APP_NAME = "com.timhsu.waypoint.app", "Waypoint"
local MAX_TITLE = 300
local MAX_DOCUMENT = 2000
local EVENT_DELAY, SPACE_DELAY, MAX_WAIT = 0.15, 0.3, 1.0
local SWEEP_WAIT, FOCUS_WAIT = 0.6, 0.7
-- Store and Focus poll until macOS has done what they asked, asking again every STORE_RETRY s:
-- requests sent while a window animates (out of full screen, back from the Dock) are ignored.
local STORE_POLL, STORE_RETRY, STORE_MAX = 0.1, 0.5, 4.0
-- After leaving full screen, wait this long before minimizing: isFullScreen() turns false at once, and the
-- end of the exit animation undoes a minimize asked for during it (M3 live run, Dec 4).
local FULL_EXIT_WAIT = 1.5
local SLOW_LIST_NS = 2.5e8 -- an app slower than this to list its windows is not asked about each one
local RESTORE_KEY = "waypoint.restoreFullscreen" -- set of wid strings Focus makes full screen again
local OPENABLE = { file = true, http = true, https = true }
-- N5: an obsidian://open pointer (vault and note) opens only in Obsidian.
local OPENABLE_IN = { obsidian = "md.obsidian" }
-- N6: the apps a box's Close may quit (this Mac's ChatGPT.app is com.openai.codex).
M.QUIT_APPS = { ["com.anthropic.claudefordesktop"] = true, ["com.openai.chat"] = true, ["com.openai.codex"] = true }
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
M.storeTimers = {} -- wid -> the timer confirming a Store, or settling a Focus
M.storeTrace = {} -- the last 30 Store/Focus poll steps as "<ms> <wid> <what>", for debugging
-- wid -> true: minimized, or its app hidden. Its app's window list can leave such a window out (seen
-- while one animates into the Dock), so scans ask its object directly, whichever Space they cover.
M.stored = {}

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

-- AXDocument: a file:// URL in document apps, the front tab's URL in Chrome, "" in Electron apps.
local function documentOf(win)
  local ok, doc = pcall(function()
    local el = hs.axuielement.windowElement(win)
    return el and el:attributeValue("AXDocument")
  end)
  if ok and type(doc) == "string" and doc ~= "" then
    return clip(doc, MAX_DOCUMENT)
  end
  return nil
end

local function alive(win)
  local ok, role = pcall(win.role, win)
  return ok and role == "AXWindow"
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

-- Where a stored window whose Space is gone (it was full screen) is listed: the first desktop Space.
local function desktopSpace(ctx)
  if ctx.desktop == nil then
    ctx.desktop = false
    for _, list in pairs(hs.spaces.allSpaces() or {}) do
      for _, sp in ipairs(list) do
        if not ctx.desktop and hs.spaces.spaceType(sp) == "user" then
          ctx.desktop = sp
        end
      end
    end
  end
  return ctx.desktop or ctx.spaces[1]
end

-- The scan item for a known window its app didn't list, read from the window's object: minimized,
-- hidden, mid-animation, or moved to a Space that wasn't scanned. Nil when it's gone.
local function cachedItem(win, wid, ctx)
  if not alive(win) then
    return nil
  end
  local ok, item = pcall(function()
    local app = win:application()
    local minimized, hidden = win:isMinimized(), app ~= nil and app:isHidden()
    local sp = M.spaceOf[wid]
    if not (minimized or hidden) then
      sp = spaceFor(win, ctx)
    end
    if not ctx.index[sp] then
      sp = desktopSpace(ctx) -- its Space is gone: it was full screen
    end
    M.spaceOf[wid] = sp
    return {
      wid = wid,
      app = app and (app:name() or app:bundleID()) or "?",
      bundle_id = app and app:bundleID(),
      pid = app and app:pid(),
      title = clip(win:title(), MAX_TITLE),
      space = sp,
      space_index = ctx.index[sp],
      fullscreen = not (minimized or hidden) and isFullscreen(ctx, sp),
      minimized = minimized,
      hidden = hidden,
      document = documentOf(win),
      focused_ms = M.focusedMs[wid],
    }
  end)
  return ok and item or nil
end

-- Returns the visible Space ids and one item per standard window on them, plus the stored windows.
function M.scan()
  local ctx = spaceContext()
  local list, seen, slow = {}, {}, {}
  for _, app in ipairs(hs.application.runningApplications()) do
    local bundle = app:bundleID()
    if app:kind() == 1 and bundle ~= HS_BUNDLE and bundle ~= APP_BUNDLE then
      local t0 = hs.timer.absoluteTime()
      local ok, wins = pcall(app.allWindows, app)
      slow[app:pid()] = hs.timer.absoluteTime() - t0 > SLOW_LIST_NS or nil
      local hidden = app:isHidden()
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
            minimized = win:isMinimized(),
            hidden = hidden,
            document = documentOf(win),
            focused_ms = M.focusedMs[wid],
          }
          seen[wid] = true
          M.objects[wid], M.pidOf[wid], M.spaceOf[wid] = win, app:pid(), sp
          M.stored[wid] = (list[#list].minimized or hidden) or nil
        end
      end
    end
  end
  -- Known windows the scan didn't list: missing from a scanned Space (closed, minimized, moving), or
  -- stored anywhere. Their objects say whether they still exist; a hung app's are not asked.
  for wid, win in pairs(M.objects) do
    if not seen[wid] and (M.stored[wid] or ctx.visible[M.spaceOf[wid]]) then
      local item = not slow[M.pidOf[wid]] and cachedItem(win, wid, ctx) or nil
      if item then
        list[#list + 1], seen[wid] = item, true
        M.stored[wid] = (item.minimized or item.hidden) or nil
      elseif ctx.visible[M.spaceOf[wid]] then
        M.objects[wid], M.pidOf[wid], M.spaceOf[wid], M.stored[wid] = nil, nil, nil, nil
      end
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
    table.concat(key, " "),
    function()
      if waypoint.shell then
        waypoint.shell.changed()
      end
    end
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
  if M.sweeping or appName == "Hammerspoon" or appName == APP_NAME then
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
  if event == hs.application.watcher.hidden or event == hs.application.watcher.unhidden then
    schedule(EVENT_DELAY) -- its windows turn Stored or come back On bar
    return
  end
  if event ~= hs.application.watcher.terminated then
    return
  end
  local pid = app and app:pid()
  if not pid or pid <= 0 then
    return
  end
  for wid, p in pairs(M.pidOf) do
    if p == pid then
      M.objects[wid], M.pidOf[wid], M.spaceOf[wid], M.stored[wid] = nil, nil, nil, nil
    end
  end
  M.lastQuit = { app = name, pid = pid }
  waypoint.backend.send("POST", "/api/windows/quit", { pid = pid }, "quit " .. pid)
end

local function restoreSet()
  local set = hs.settings.get(RESTORE_KEY)
  return type(set) == "table" and set or {}
end

-- Kept in hs.settings so a Hammerspoon reload between Store and Focus still restores full screen.
local function markRestore(wid, on)
  local set = restoreSet()
  set[tostring(wid)] = on or nil
  hs.settings.set(RESTORE_KEY, set)
end

local function trace(wid, what)
  table.insert(M.storeTrace, string.format("%d %s %s", nowMs() % 100000, tostring(wid), what))
  if #M.storeTrace > 30 then
    table.remove(M.storeTrace, 1)
  end
end

-- Minimize by setting the attribute, and on every other try by pressing the minimize button instead.
local function askMinimize(win, wid, try)
  if try % 2 == 1 then
    trace(wid, "minimize " .. tostring(select(2, pcall(win.minimize, win)) ~= nil))
    return
  end
  local ok, pressed = pcall(function()
    local button = hs.axuielement.windowElement(win):attributeValue("AXMinimizeButton")
    local result = button and button:performAction("AXPress")
    return result ~= nil and result ~= false
  end)
  trace(wid, "press " .. tostring(ok and pressed))
end

-- After Focus brings a window back from the Dock: focus it again once it has arrived (a focus sent
-- mid-animation doesn't stick), and make it full screen again if it was stored from full screen.
local function settle(win, wid, refull)
  if M.storeTimers[wid] then
    M.storeTimers[wid]:stop()
  end
  local waited, focused, asked = 0, false, nil
  M.storeTimers[wid] = hs.timer.doEvery(STORE_POLL, function()
    waited = waited + STORE_POLL
    local ok, minimized = pcall(win.isMinimized, win)
    local _, full = pcall(win.isFullScreen, win)
    local busy = ok and waited < STORE_MAX
    if busy and minimized then
      return -- still on its way back
    end
    if busy and not focused then
      focused = true
      pcall(win.focus, win)
      trace(wid, "focus")
    end
    if busy and refull and not full then
      if asked == nil or waited - asked >= STORE_RETRY then
        asked = waited
        pcall(win.setFullScreen, win, true)
        trace(wid, "fullscreen")
      end
      return
    end
    trace(wid, string.format("settled after %.1f s full=%s", waited, tostring(full)))
    M.storeTimers[wid]:stop()
    M.storeTimers[wid] = nil
    schedule(EVENT_DELAY) -- macOS may send no event for a window back from the Dock, so scan again
  end)
end

-- Focus a window; macOS moves to its Space. Without a live object, go to its Space, rescan, then focus.
function M.focus(wid, space)
  local t0 = hs.timer.absoluteTime()
  local win = M.objects[wid]
  local direct = false
  if win and alive(win) then
    direct = pcall(function()
      local minimized = win:isMinimized()
      if minimized then
        win:unminimize()
      end
      local app = win:application()
      if app and app:isHidden() then
        app:unhide()
      end
      win:focus()
      local refull = restoreSet()[tostring(wid)] == true
      if refull then
        markRestore(wid, false)
      end
      if minimized or refull then
        settle(win, wid, refull)
      end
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

-- Store: minimize, and keep asking until it took. macOS can't minimize a full-screen window, so that
-- one leaves full screen first and Focus puts it back. Returns false when the window is gone.
function M.store(wid)
  local win = M.objects[wid]
  if not (win and alive(win)) then
    return false
  end
  if M.storeTimers[wid] then
    M.storeTimers[wid]:stop()
  end
  local full = win:isFullScreen()
  markRestore(wid, full) -- a window stored from a normal state comes back normal
  local waited, asked, tries, since = 0, nil, 0, nil
  local wait = full and FULL_EXIT_WAIT or 0
  if full then
    win:setFullScreen(false)
    trace(wid, "leave full screen")
  else
    tries, asked = 1, 0
    askMinimize(win, wid, tries)
  end
  M.storeTimers[wid] = hs.timer.doEvery(STORE_POLL, function()
    waited = waited + STORE_POLL
    local ok, minimized = pcall(win.isMinimized, win)
    since = (ok and minimized) and (since or waited) or nil
    -- Stored once it has stayed minimized for STORE_RETRY; anything that undoes it gets asked again.
    local settled = since ~= nil and waited - since >= STORE_RETRY
    if ok and not settled and waited < wait + STORE_MAX then
      if not minimized and waited >= wait and (asked == nil or waited - asked >= STORE_RETRY) then
        asked, tries = waited, tries + 1
        askMinimize(win, wid, tries)
      end
      return
    end
    M.storeTimers[wid]:stop()
    M.storeTimers[wid] = nil
    trace(wid, string.format("stored=%s after %.1f s", tostring(settled), waited))
    if settled then
      M.stored[wid] = true -- scans now ask its object, whichever Space they cover
    else
      log.w(string.format("store %d: not minimized after %.1f s", wid, waited))
    end
    schedule(EVENT_DELAY)
  end)
  return true
end

-- Close: the window's close button, so the app can still ask to save. Returns false when it's gone.
function M.close(wid)
  local win = M.objects[wid]
  if not (win and alive(win)) then
    return false
  end
  local ok, closed = pcall(win.close, win)
  schedule(EVENT_DELAY)
  return ok and closed == true
end

-- N6: quit the window's app, politely (as Cmd-Q would), and only ChatGPT or Claude. The app comes from the
-- window when this process has seen it, else from the backend row's bundle id: after a reload, windows on
-- Spaces not visited since have no object yet.
function M.quit(wid, bundleId)
  local win = M.objects[wid]
  local app
  if win and alive(win) then
    app = win:application()
  elseif type(bundleId) == "string" and M.QUIT_APPS[bundleId] then
    app = hs.application.get(bundleId)
  end
  if not (app and M.QUIT_APPS[app:bundleID()]) then
    log.w("quit: refused")
    return false
  end
  app:kill()
  schedule(EVENT_DELAY)
  return true
end

-- Whether this app may open this pointer: a file or web URL in any app, obsidian://open in Obsidian only.
function M.openable(bundleId, pointer)
  local scheme = type(pointer) == "string" and pointer:match("^(%a[%w+.-]*):")
  if not scheme then
    return false
  end
  scheme = scheme:lower()
  if OPENABLE[scheme] then
    return true
  end
  return OPENABLE_IN[scheme] == bundleId and (scheme ~= "obsidian" or pointer:match("^obsidian://open%?") ~= nil)
end

-- Reopen a Closed window: an openable pointer opens in its app; without one the app is launched or brought
-- forward. Any other pointer is refused (logged without the pointer: it may name a page or a note).
function M.reopen(bundleId, pointer)
  if type(bundleId) ~= "string" or bundleId == "" then
    log.w("reopen: no bundle id")
    return false
  end
  if type(pointer) == "string" and pointer ~= "" then
    if not M.openable(bundleId, pointer) then
      log.w("reopen: refused pointer")
      return false
    end
    return hs.urlevent.openURLWithBundle(pointer, bundleId)
  end
  return hs.application.launchOrFocusByBundleID(bundleId)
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
    -- Window ids are reused after a restart: forget full-screen restores for windows that are gone.
    local set = restoreSet()
    for k in pairs(set) do
      if not seen[math.tointeger(tonumber(k))] then
        set[k] = nil
      end
    end
    hs.settings.set(RESTORE_KEY, set)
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
