-- O14 Now playing: what Spotify plays, pushed to the backend (PUT /api/spotify, kept in memory only) for the
-- Map's 09 Now playing panel, and that panel's buttons, which reach here from Waypoint.app's page through app.lua.
-- Spotify posts com.spotify.client.PlaybackStateChanged on each change, with the track in its userInfo; an app
-- watcher sees it launch and quit. Reads and buttons run AppleScript in an osascript task, never in
-- Hammerspoon itself: an AppleScript call waits for its answer, and while macOS asks for the Automation permission
-- (the first call) or Spotify hangs, that wait would freeze the hotkey and the switcher. Every script checks that
-- Spotify runs first, since telling it anything would launch it.
-- Track names are personal: nothing is logged but an action's name or an HTTP status.
--   waypoint.spotify.start() / stop() / refresh() / control(action) / fromInfo(info, installed, running)
--   / fromScript(out)

local M = {}

M.BUNDLE = "com.spotify.client"
M.NOTIFICATION = "com.spotify.client.PlaybackStateChanged"
local URL = "http://127.0.0.1:8787/api/spotify"
local MAX_CHARS = 300 -- the backend refuses longer fields
local MAX_S = 86400
local log = hs.logger.new("wp.spotify", "info")

-- A name cut to MAX_CHARS characters (not bytes), or nil.
local function text(s)
  if type(s) ~= "string" or s == "" then
    return nil
  end
  local ok, cut = pcall(utf8.offset, s, MAX_CHARS + 1)
  if ok and cut then
    return s:sub(1, cut - 1)
  end
  return s
end

local function seconds(x)
  x = tonumber(x)
  if not x or x ~= x or x < 0 then
    return nil
  end
  return math.min(x, MAX_S)
end

local function installed()
  local ok, path = pcall(hs.application.pathForBundleID, M.BUNDLE)
  return ok and path ~= nil
end

local function running()
  return hs.application.get(M.BUNDLE) ~= nil
end

-- No retry: a state that waited would arrive stale, and the next change or refresh sends a fresh one.
function M.push(state)
  local ok, data = pcall(hs.json.encode, state)
  if not ok or not data then
    log.e("cannot encode the state")
    return
  end
  hs.http.doAsyncRequest(URL, "PUT", data, { ["Content-Type"] = "application/json" }, function(status)
    if status < 200 or status >= 300 then
      log.w("push -> " .. tostring(status))
    end
  end)
end

-- The state from PlaybackStateChanged's userInfo (Duration is in ms, Playback Position in seconds), or nil
-- when it names no track (Stopped): then refresh() reads what Spotify shows.
function M.fromInfo(info, isInstalled, isRunning)
  if not isRunning then
    return { installed = isInstalled, state = "closed" }
  end
  local ps = type(info) == "table" and info["Player State"] or nil
  if ps ~= "Playing" and ps ~= "Paused" then
    return nil
  end
  local dur = tonumber(info["Duration"])
  return {
    installed = isInstalled,
    state = ps == "Playing" and "playing" or "paused",
    title = text(info["Name"]),
    artist = text(info["Artist"]),
    album = text(info["Album"]),
    position_s = seconds(info["Playback Position"]),
    duration_s = dur and seconds(dur / 1000) or nil,
  }
end

local SEP = string.char(31) -- the ASCII unit separator: no track name holds one
local TIMEOUT_S = 60 -- a script still running then is stopped (osascript gives up on Spotify after 2 min)

-- Each script answers "closed" when Spotify isn't running, so it never launches it. Whole seconds with div,
-- since a real number as text would use this Mac's decimal comma or point.
local READ = {
  'if application id "com.spotify.client" is not running then return "closed"',
  'tell application id "com.spotify.client"',
  "set pstate to (player state as text)",
  'if pstate is not "playing" and pstate is not "paused" then return pstate',
  "set t to current track",
  "set d to character id 31",
  "return pstate & d & (name of t) & d & (artist of t) & d & (album of t) & d & ((player position div 1) as text)"
    .. " & d & (((duration of t) div 1000) as text)",
  "end tell",
}

local CONTROLS = {
  toggle = { "playpause" },
  next = { "next track" },
  -- Back to the start of the track when over 3 s in, as Spotify's own button does; else the track before.
  prev = { "if player position > 3 then", "set player position to 0", "else", "previous track", "end if" },
}

local function tell(lines)
  local out = {
    'if application id "com.spotify.client" is not running then return "closed"',
    'tell application id "com.spotify.client"',
  }
  for _, l in ipairs(lines) do
    out[#out + 1] = l
  end
  out[#out + 1] = "end tell"
  return out
end

-- Runs a script in an osascript task and calls done(ok, out) on Hammerspoon's main thread. One task at a time:
-- while one waits (the permission prompt), the rest are dropped rather than piled up behind it.
function M.osascript(lines, done)
  if M.busy then
    log.w("spotify busy")
    return false
  end
  local args = {}
  for _, l in ipairs(lines) do
    args[#args + 1] = "-e"
    args[#args + 1] = l
  end
  local timer
  local task = hs.task.new("/usr/bin/osascript", function(code, out)
    if timer then
      timer:stop()
    end
    M.busy = nil
    if code ~= 0 then
      log.w("osascript -> " .. tostring(code))
    end
    done(code == 0, out or "")
  end, args)
  if not task or not task:start() then
    log.e("cannot start osascript")
    return false
  end
  M.busy = task
  timer = hs.timer.doAfter(TIMEOUT_S, function()
    if M.busy == task then
      task:terminate()
    end
  end)
  return true
end

-- The state from READ's answer, or nil when it can't be read (then nothing is pushed).
function M.fromScript(out, isInstalled)
  if type(out) ~= "string" then
    return nil
  end
  out = out:gsub("[\r\n]+$", "")
  if out == "closed" then
    return { installed = isInstalled, state = "closed" }
  end
  local f = {}
  for part in (out .. SEP):gmatch("(.-)" .. SEP) do
    f[#f + 1] = part
  end
  if f[1] ~= "playing" and f[1] ~= "paused" then
    -- Stopped: Spotify runs with no track.
    return f[1] == "stopped" and { installed = isInstalled, state = "paused" } or nil
  end
  if #f ~= 6 then
    return nil
  end
  return {
    installed = isInstalled,
    state = f[1],
    title = text(f[2]),
    artist = text(f[3]),
    album = text(f[4]),
    position_s = seconds(f[5]),
    duration_s = seconds(f[6]),
  }
end

function M.refresh()
  if not running() then
    M.push({ installed = installed(), state = "closed" })
    return
  end
  M.osascript(READ, function(ok, out)
    local st = ok and M.fromScript(out, true) or nil
    if st then
      M.push(st)
    end
  end)
end

function M.control(action)
  if action == "refresh" then
    M.refresh()
  elseif action == "open" then
    hs.application.launchOrFocusByBundleID(M.BUNDLE)
  elseif CONTROLS[action] then
    if running() then
      M.osascript(tell(CONTROLS[action]), function()
        hs.timer.doAfter(0.3, M.refresh)
      end)
    else
      M.refresh()
    end
  else
    log.w("refused spotify action")
    return
  end
  log.i("spotify " .. action)
end

local function onPlayback(_, _, info)
  local st = M.fromInfo(info, true, running())
  if st then
    M.push(st)
  else
    hs.timer.doAfter(0.5, M.refresh)
  end
end

local function onApp(name, event, app)
  local ok, bid = pcall(function()
    return app and app:bundleID()
  end)
  if name ~= "Spotify" and not (ok and bid == M.BUNDLE) then
    return
  end
  if event == hs.application.watcher.terminated then
    M.push({ installed = installed(), state = "closed" })
  elseif event == hs.application.watcher.launched then
    hs.timer.doAfter(2, M.refresh)
  end
end

function M.start()
  M.stop()
  M.watcher = hs.distributednotifications.new(onPlayback, M.NOTIFICATION)
  M.watcher:start()
  M.appWatcher = hs.application.watcher.new(onApp)
  M.appWatcher:start()
  return M
end

function M.stop()
  if M.watcher then
    M.watcher:stop()
    M.watcher = nil
  end
  if M.appWatcher then
    M.appWatcher:stop()
    M.appWatcher = nil
  end
end

return M
