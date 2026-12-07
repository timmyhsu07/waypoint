-- M11 (K7 phase 2): Waypoint.app, the normal window that holds every page (app/Sources/main.swift).
-- The switcher popup opens it with waypoint://open?page=&id= (the same page list and id pattern as the app's
-- app/Sources/Link.swift). The app's page asks for window actions through the distributed notification
-- com.timhsu.waypoint.shell; its object is a JSON string, {type = focus | store | close | quit | reopen | sweep,
-- ...}, holding only fields the app checked. Any local process could post one, so each action runs only for a
-- window the backend lists: focus an open window, store or close one that isn't locked, quit the app of one
-- (N6: ChatGPT or Claude only, and only when none of that app's open windows is locked), reopen a Closed one
-- with that app and pointer (from the backend's row, never from the message). Refusals log the action's name
-- only.
-- O14: {type = spotify, action} skips the window check; spotify.lua runs only its five actions.
-- O10: {type = timer, ends_ms} keeps one hs.timer that notifies "Focus timer done" then; no ends_ms cancels it.
--   waypoint.app.link(page, id) / open(page, id) / start() / stop() / allowedRow(msg, rows)

local M = {}

M.BUNDLE = "com.timhsu.waypoint.app"
M.NOTIFICATION = "com.timhsu.waypoint.shell"
local WINDOWS_URL = "http://127.0.0.1:8787/api/windows"
local MAX_MESSAGE = 10000
local PAGES = { map = true, today = true, workspaces = true, inbox = true, calendar = true, prep = true, notes = true, models = true }
local ACTIONS =
  { focus = true, store = true, close = true, quit = true, reopen = true, sweep = true, spotify = true, timer = true }
local TIMER_MAX_MS = 86400000
local log = hs.logger.new("wp.app", "info")

local function validId(id)
  return type(id) == "string" and #id <= 100 and id:match("^[%w%._%-]+$") ~= nil
end

-- The deep link: a page from the fixed list and an id of 1-100 of A-Z a-z 0-9 . _ -, else just the app.
function M.link(page, id)
  if type(page) ~= "string" or not PAGES[page] then
    return "waypoint://open"
  end
  local url = "waypoint://open?page=" .. page
  if validId(id) then
    url = url .. "&id=" .. id
  end
  return url
end

-- Opens Waypoint.app (launching it if needed); macOS hands the link to the running copy. macOS 14 and later
-- turn down the app's own request to come forward when it was opened in the background, so Hammerspoon
-- activates it, as it does Chrome after a hand-off, which also moves to the Space its window is on. A cold
-- launch is retried every 0.1 s for up to 3 s until the app is running.
function M.open(page, id)
  local ok = hs.urlevent.openURLWithBundle(M.link(page, id), M.BUNDLE)
  if not ok then
    hs.alert.show("Waypoint.app isn't installed: make install-app")
    return false
  end
  local tries = 0
  local function activate()
    local app = hs.application.get(M.BUNDLE)
    if app then
      app:activate()
    elseif tries < 30 then
      tries = tries + 1
      hs.timer.doAfter(0.1, activate)
    end
  end
  hs.timer.doAfter(0.05, activate)
  return true
end

local function isOpen(row)
  return math.type(row.wid) == "integer"
end

-- N6: an app with an open window that is locked never quits.
local function lockedOpen(rows, bundleId)
  for _, row in ipairs(rows) do
    if type(row) == "table" and isOpen(row) and row.bundle_id == bundleId and row.locked then
      return true
    end
  end
  return false
end

-- The backend's window row this message may act on, or nil.
function M.allowedRow(msg, rows)
  for _, row in ipairs(rows) do
    if type(row) == "table" then
      if msg.type == "focus" and isOpen(row) and row.wid == msg.wid then
        return row
      elseif (msg.type == "store" or msg.type == "close") and isOpen(row) and row.wid == msg.wid and not row.locked then
        return row
      elseif
        msg.type == "quit"
        and isOpen(row)
        and row.wid == msg.wid
        and not row.locked
        and waypoint.windows.QUIT_APPS[row.bundle_id]
        and not lockedOpen(rows, row.bundle_id)
      then
        return row
      elseif
        msg.type == "reopen"
        and not isOpen(row)
        and type(row.bundle_id) == "string"
        and row.bundle_id == msg.bundle_id
        and row.pointer == msg.pointer
      then
        return row
      end
    end
  end
  return nil
end

local function run(msg, row)
  local w = waypoint.windows
  if msg.type == "focus" then
    w.focus(row.wid, math.tointeger(msg.space))
  elseif msg.type == "store" or msg.type == "close" then
    w[msg.type](row.wid)
  elseif msg.type == "quit" then
    w.quit(row.wid, row.bundle_id)
  elseif msg.type == "reopen" then
    w.reopen(row.bundle_id, row.pointer)
  end
end

-- O10: the footer timer's end. A newer end, or a cancel, replaces the one waiting.
function M.setTimer(endsMs)
  if M.focusTimer then
    M.focusTimer:stop()
    M.focusTimer = nil
  end
  local wait = type(endsMs) == "number" and (endsMs - hs.timer.secondsSinceEpoch() * 1000) or nil
  if not wait or wait <= 0 or wait > TIMER_MAX_MS then
    return
  end
  M.focusTimer = hs.timer.doAfter(wait / 1000, function()
    M.focusTimer = nil
    hs.notify.new({ title = "Waypoint", informativeText = "Focus timer done", withdrawAfter = 0 }):send()
  end)
end

function M.handle(msg)
  if type(msg) ~= "table" or not ACTIONS[msg.type] then
    return
  end
  if msg.type == "timer" then
    M.setTimer(msg.ends_ms)
    return
  end
  if msg.type == "sweep" then
    hs.timer.doAfter(0, function()
      waypoint.windows.sweep()
    end)
    return
  end
  if msg.type == "spotify" then
    if type(msg.action) == "string" and waypoint.spotify then
      hs.timer.doAfter(0, function()
        waypoint.spotify.control(msg.action)
      end)
    end
    return
  end
  hs.http.asyncGet(WINDOWS_URL, nil, function(status, body)
    local ok, rows = pcall(hs.json.decode, body or "")
    local row = (status == 200 and ok and type(rows) == "table") and M.allowedRow(msg, rows) or nil
    if not row then
      log.w("refused " .. msg.type)
      return
    end
    -- Not inside the HTTP callback (as the shell avoids WebKit's): focus must move to the window's Space.
    hs.timer.doAfter(0, function()
      run(msg, row)
    end)
  end)
end

local function onNotification(_, object)
  if type(object) ~= "string" or #object > MAX_MESSAGE then
    return
  end
  local ok, msg = pcall(hs.json.decode, object)
  if ok then
    M.handle(msg)
  end
end

function M.start()
  M.stop()
  M.watcher = hs.distributednotifications.new(onNotification, M.NOTIFICATION)
  M.watcher:start()
  return M
end

function M.stop()
  if M.watcher then
    M.watcher:stop()
    M.watcher = nil
  end
end

return M
