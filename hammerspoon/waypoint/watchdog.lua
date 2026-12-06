-- Z10 watchdog: is the backend answering? Checks GET /health every 60 s. It only reports: launchd
-- restarts the backend (KeepAlive), and nothing here starts or stops anything.
-- Two failures in a row mean it's down: the HUD shows the fallback page, and one notification goes out
-- per outage. A kickstart (about 2 s) or one slow check after wake fails at most once, so it stays quiet.
-- When /health answers again, the HUD reloads; it also reloads after a page that failed to load (the
-- login race: Hammerspoon can load the page before the backend listens).
--   waypoint.watchdog.start() / check() / state()

local M = {}

local HEALTH = "http://127.0.0.1:8787/health"
local EVERY_S = 60
local REPORT_AFTER = 2

local fails, down, notified = 0, false, false
M.timer = nil

local function notify()
  hs.notify
    .new({
      title = "Waypoint backend not running",
      informativeText = "launchctl print gui/$(id -u)/com.timhsu.waypoint",
      withdrawAfter = 0,
    })
    :send()
end

local function onResult(status)
  if status == 200 then
    fails = 0
    local wasDown = down
    down, notified = false, false
    if wasDown or waypoint.shell.loadFailed then waypoint.shell.reload() end
    return
  end
  fails = fails + 1
  if fails >= REPORT_AFTER and not down then
    down = true
    waypoint.shell.backendDown()
  end
  if down and not notified then
    notified = true
    notify()
  end
end

function M.check()
  hs.http.asyncGet(HEALTH, nil, function(status) onResult(status) end)
end

function M.state()
  return { fails = fails, down = down, notified = notified }
end

function M.start()
  if M.timer then M.timer:stop() end
  M.timer = hs.timer.doEvery(EVERY_S, M.check)
  M.check()
  return M
end

return M
