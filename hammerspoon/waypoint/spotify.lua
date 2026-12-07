-- O14 Now playing: what Spotify plays, pushed to the backend (PUT /api/spotify, kept in memory only) for the
-- Map's 09 Now playing panel, and that panel's buttons, which reach here from Waypoint.app's page through app.lua.
-- Spotify posts com.spotify.client.PlaybackStateChanged on each change, with the track in its userInfo; an app
-- watcher sees it launch and quit. hs.spotify talks AppleScript, which would launch Spotify, so every read and
-- control checks that it runs first (the first one may ask for the Automation permission).
-- Track names are personal: nothing is logged but an action's name or an HTTP status.
--   waypoint.spotify.start() / stop() / refresh() / control(action) / fromInfo(info, installed, running)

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

-- Reads Spotify through AppleScript, only while it runs.
function M.refresh()
  if not running() then
    M.push({ installed = installed(), state = "closed" })
    return
  end
  local sp = hs.spotify
  local st = sp.getPlaybackState()
  if st ~= sp.state_playing and st ~= sp.state_paused then
    M.push({ installed = true, state = "paused" })
    return
  end
  M.push({
    installed = true,
    state = st == sp.state_playing and "playing" or "paused",
    title = text(sp.getCurrentTrack()),
    artist = text(sp.getCurrentArtist()),
    album = text(sp.getCurrentAlbum()),
    position_s = seconds(sp.getPosition()),
    duration_s = seconds(sp.getDuration()),
  })
end

local CONTROLS = {
  toggle = function()
    hs.spotify.playpause()
  end,
  next = function()
    hs.spotify.next()
  end,
  -- Back to the start of the track when over 3 s in, as Spotify's own button does; else the track before.
  prev = function()
    local pos = tonumber(hs.spotify.getPosition())
    if pos and pos > 3 then
      hs.spotify.setPosition(0)
    else
      hs.spotify.previous()
    end
  end,
}

function M.control(action)
  if action == "refresh" then
    M.refresh()
  elseif action == "open" then
    hs.application.launchOrFocusByBundleID(M.BUNDLE)
  elseif CONTROLS[action] then
    if running() then
      CONTROLS[action]()
    end
    hs.timer.doAfter(0.3, M.refresh)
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
