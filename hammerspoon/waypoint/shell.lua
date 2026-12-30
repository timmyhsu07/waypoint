-- K7 shell: the switcher popup, a borderless webview that joins every Space, full-screen apps included
-- (spike S2). Since M11 it loads the UI with ?shell=switcher, which draws only the palette, at 760 x 480 or 920 x 580;
-- every page lives in Waypoint.app (app.lua). The page talks back through the "waypoint" message handler:
-- {type = "hide"} (Esc), {type = "ready"} (page loaded), {type = "focus", wid, space} (Enter on a
-- window), {type = "store", wid} and {type = "close", wid} (the HUD stays up), {type = "reopen",
-- bundle_id, pointer} (a Closed window), {type = "sweep"}, {type = "activate", bundle_id} (after the
-- extension focused a Chrome tab: hide and activate Chrome, which moves to that window's Space) and
-- {type = "copy", text} (Copy link; the HUD stays up) and {type = "open_url", url} (a link in mail: http,
-- https or mailto only, opened in the default browser) and {type = "open_app", page, id} (hide, then open
-- Waypoint.app on that page). Lua calls window.waypointShown() after each show, and window.waypointChanged()
-- when the window list changed while the popup is up.
-- The popup is centered on the screen under the mouse. It never navigates off the app's own origin.
-- Clicking anywhere outside it hides it.
--   waypoint.shell.show() / hide() / toggle() / visible() / reload() / backendDown()
--   waypoint.shell.useDev(true)   -- load the Vite dev server (localhost:5173) instead of 8787

local M = {}

-- The window's size for each of the page's looks (0.21, frontend/src/popup/looks.ts), kept for the next start.
local LIST, BOXES = { w = 760, h = 480 }, { w = 920, h = 580 }
local SIZES = { list = LIST, boxes = BOXES, columns = BOXES, single = BOXES, recent = BOXES }
local function size() return SIZES[hs.settings.get("waypoint.look") or ""] or BOXES end
local DEFAULT_URL = "http://127.0.0.1:8787/"
local DEV_URL = "http://localhost:5173/"
local log = hs.logger.new("waypoint", "info")

M.url = hs.settings.get("waypoint.url") or DEFAULT_URL
M.wv = nil
M.loadFailed = false
M.trace = {} -- the last 20 show/hide/focusChange events as "<ms> <what>", for debugging

local function note(what)
  table.insert(M.trace, string.format("%d %s", math.floor(hs.timer.absoluteTime() / 1e6) % 100000, what))
  if #M.trace > 20 then table.remove(M.trace, 1) end
end

-- Shown when the UI cannot load (backend not running), instead of an invisible window.
local FALLBACK = [[<!doctype html><meta charset="utf-8">
<body style="margin:0;height:100vh;box-sizing:border-box;display:flex;align-items:center;justify-content:center;
background:#121516;color:#d6d3cd;border:1px solid #3a4043;font:15px/1.6 -apple-system,sans-serif;text-align:center">
<div><div style="font:12px ui-monospace,monospace;letter-spacing:.18em;color:#ff5370">BACKEND DOWN</div>
The Waypoint backend isn't running, so {url} didn't load.<br>
To see why: <code>launchctl print gui/$(id -u)/com.timhsu.waypoint</code><br>
To start it: <code>make install-agent</code> in the repo. Waypoint reloads by itself once it answers.
<div style="color:#8a8884;font-size:13px">Esc hides this.</div></div>
<script>addEventListener('keydown', e => { if (e.key === 'Escape') webkit.messageHandlers.waypoint.postMessage({type: 'hide'}) })</script>
</body>]]

local function screenUnderMouse()
  return hs.mouse.getCurrentScreen() or hs.screen.mainScreen()
end

-- The look's size (smaller on a smaller screen), centered in the screen's usable frame (no menu bar or Dock).
local function frameOn(screen)
  local f = screen:frame()
  local s = size()
  local w, h = math.min(s.w, f.w), math.min(s.h, f.h)
  return { x = f.x + (f.w - w) / 2, y = f.y + (f.h - h) / 2, w = w, h = h }
end

local function originOf(url)
  return type(url) == "string" and url:match("^(https?://[^/?#]+)") or nil
end

-- Only the app's own pages load in the webview; about:blank is the fallback page (wv:html).
function M.allowNavigation(url)
  if url == "about:blank" then return true end
  local origin = originOf(url)
  return origin ~= nil and origin == originOf(M.url)
end

-- A URL from a navigation table: request.URL is a string or a table with the URL in it.
local function urlOf(nav)
  local req = type(nav) == "table" and nav.request or nil
  local u = type(req) == "table" and req.URL or nil
  if type(u) == "table" then u = u.url or u.absoluteString end
  return u
end

local function onPolicy(action, _, nav)
  if action == "navigationAction" then
    local u = urlOf(nav)
    local ok = M.allowNavigation(u)
    if not ok then note("refused navigation") end
    return ok
  elseif action == "newWindow" then
    note("refused new window")
    return false
  end
  return true
end

local function onMessage(msg)
  local body = type(msg.body) == "table" and msg.body or {}
  if body.type == "hide" then
    M.hide()
  elseif body.type == "look" then
    if type(body.look) ~= "string" or not SIZES[body.look] or body.look == hs.settings.get("waypoint.look") then return end
    hs.settings.set("waypoint.look", body.look)
    hs.timer.doAfter(0, function()
      if M.wv then M.wv:frame(frameOn(screenUnderMouse())) end
    end)
  elseif body.type == "spotify" then
    -- 0.21: the song's buttons; spotify.lua runs only its five actions. Opening Spotify gives it the focus.
    local action = body.action
    if type(action) ~= "string" or not waypoint.spotify then return end
    if action == "open" then M.hide({ restore = false }) end
    hs.timer.doAfter(0, function()
      waypoint.spotify.control(action)
    end)
  elseif body.type == "ready" then
    M.loadFailed = false
  elseif body.type == "focus" then
    local wid, space = math.tointeger(body.wid), math.tointeger(body.space)
    if not wid then return end
    M.hide({ restore = false }) -- the target window takes focus instead
    -- Not inside WebKit's message callback: focusing from there raised the window without
    -- moving to its Space.
    hs.timer.doAfter(0, function()
      waypoint.windows.focus(wid, space)
    end)
  elseif body.type == "store" or body.type == "close" then
    local wid = math.tointeger(body.wid)
    if not wid then return end
    local act = waypoint.windows[body.type]
    -- The HUD stays up; its list updates when the scan that follows reaches the backend.
    hs.timer.doAfter(0, function()
      act(wid)
    end)
  elseif body.type == "reopen" then
    local bundle, pointer = body.bundle_id, body.pointer
    M.hide({ restore = false }) -- the reopened window takes focus
    hs.timer.doAfter(0, function()
      waypoint.windows.reopen(bundle, pointer)
    end)
  elseif body.type == "activate" then
    local bundle = body.bundle_id
    if type(bundle) ~= "string" then return end
    M.hide({ restore = false }) -- the app takes focus instead
    -- Activating the app (not focusing a window) is what reaches a window on another Space (M3 friction).
    hs.timer.doAfter(0, function()
      local app = hs.application.get(bundle)
      if app then app:activate() end
    end)
  elseif body.type == "copy" then
    if type(body.text) == "string" then hs.pasteboard.setContents(body.text) end
  elseif body.type == "open_url" then
    local url = body.url
    if type(url) ~= "string" or not (url:match("^https?://") or url:match("^mailto:")) then return end
    hs.timer.doAfter(0, function()
      hs.urlevent.openURL(url)
    end)
  elseif body.type == "open_app" then
    M.hide({ restore = false }) -- Waypoint.app takes focus
    local page, id = body.page, body.id
    hs.timer.doAfter(0, function()
      waypoint.app.open(page, id)
    end)
  elseif body.type == "sweep" then
    M.hide() -- back to the window I came from, so the sweep returns there too
    hs.timer.doAfter(0.3, function()
      waypoint.windows.sweep()
    end)
  end
end

-- Losing key status while shown means I clicked elsewhere: hide and leave focus there.
local function onWindowEvent(action, _, state)
  if action == "focusChange" then
    note("focusChange " .. tostring(state) .. " visible=" .. tostring(M.visible()))
    if state == false and M.visible() then
      M.hide({ restore = false })
    end
  end
end

local function onNavigation(action, _, _, err)
  if action == "didFailProvisionalNavigation" or action == "didFailNavigation" then
    log.w("UI failed to load from " .. M.url .. ": " .. tostring(err and err.localizedDescription))
    M.backendDown()
  end
end

-- The fallback page instead of the UI; the next show() or a watchdog check that passes reloads.
function M.backendDown()
  M.loadFailed = true
  local html = FALLBACK:gsub("{url}", M.url)
  hs.timer.doAfter(0, function()
    if M.wv then M.wv:html(html) end
  end)
end

function M.start()
  if M.wv then
    M.wv:windowCallback(nil) -- its last focusChange must not hide the new one
    M.wv:delete()
    M.wv = nil
  end
  local uc = hs.webview.usercontent.new("waypoint"):setCallback(onMessage)
  M.wv = hs.webview
    .new(frameOn(screenUnderMouse()), { developerExtrasEnabled = true }, uc)
    :windowStyle({ "borderless", "nonactivating" })
    :allowTextEntry(true)
    :level(hs.drawing.windowLevels.modalPanel)
    :behavior(hs.drawing.windowBehaviors.canJoinAllSpaces + hs.drawing.windowBehaviors.fullScreenAuxiliary)
    :transparent(true)
    :navigationCallback(onNavigation)
    :policyCallback(onPolicy)
    :windowCallback(onWindowEvent)
  M.reload()
  return M
end

-- The switcher alone: the page draws only the palette (frontend/src/SwitcherApp.tsx).
function M.pageUrl()
  return M.url .. "?shell=switcher"
end

function M.reload()
  M.loadFailed = false
  M.wv:url(M.pageUrl())
end

function M.useDev(on)
  if on then
    hs.settings.set("waypoint.url", DEV_URL)
  else
    hs.settings.clear("waypoint.url")
  end
  M.url = hs.settings.get("waypoint.url") or DEFAULT_URL
  M.reload()
  return M.url
end

function M.visible()
  return M.wv ~= nil and M.wv:isVisible()
end

-- After weeks in one Hammerspoon process macOS once called the popup's window covered while it was up: WebKit then
-- draws nothing, and the hotkey seemed dead (2026-12-28). A drawn page says "visible" within 40 ms of a show. One
-- that still says "hidden" after 0.25 s gets a new window, once per show.
local CHECK_AFTER_S = 0.25
local function checkDrawn()
  local wv = M.wv
  M.check = hs.timer.doAfter(CHECK_AFTER_S, function()
    if M.wv ~= wv or not M.visible() then return end
    wv:evaluateJavaScript("document.visibilityState", function(state)
      if state ~= "hidden" or M.wv ~= wv or not M.visible() then return end
      note("not drawn, new window")
      log.w("the popup was up but not drawn: made its window again")
      local prev = M.prevApp
      M.start()
      M.show({ again = true })
      M.prevApp = prev
    end)
  end)
end

-- Show on the Space and screen I'm on and take keyboard focus. Measured: 6-13 ms.
-- The webview is a non-activating panel (like Spotlight): it becomes the key window without
-- activating Hammerspoon, so macOS never switches Spaces to "go to" Hammerspoon. Activating
-- Hammerspoon (hs.focus) pulled me off a full-screen Space to the Space where the HUD was last shown.
-- Also avoided: wv:hswindow() (an Accessibility lookup, 30-50 ms per call),
-- hs.window.focusedWindow() (Accessibility, up to 15 ms against Electron apps), and
-- bringToFront(true), which lifts the window to screen-saver level, above menus and
-- input-method candidate windows. Returns the elapsed milliseconds.
function M.show(opts)
  local t0 = hs.timer.absoluteTime()
  if M.loadFailed then M.reload() end
  if not M.visible() then M.prevApp = hs.application.frontmostApplication() end
  M.wv:frame(frameOn(screenUnderMouse()))
  note("show")
  M.wv:show()
  M.wv:evaluateJavaScript("window.waypointShown && window.waypointShown()")
  if not (opts and opts.again) then checkDrawn() end
  return (hs.timer.absoluteTime() - t0) / 1e6
end

-- Hide and give focus back to the app that had it before show(); macOS restores its key window.
-- hide({restore = false}) leaves focus alone (a jump to another window, or a click elsewhere).
function M.hide(opts)
  if not M.visible() then return end
  local restore = not (opts and opts.restore == false)
  note("hide restore=" .. tostring(restore))
  M.wv:hide()
  -- 0.21: the page goes blank, so the next show never starts with the last color or the last song.
  M.wv:evaluateJavaScript("window.waypointHidden && window.waypointHidden()")
  if restore and M.prevApp and M.prevApp:name() ~= "Hammerspoon" then M.prevApp:activate() end
  M.prevApp = nil
end

-- The window list changed (a scan reached the backend): a shown page refreshes in place.
function M.changed()
  if M.visible() then
    M.wv:evaluateJavaScript("window.waypointChanged && window.waypointChanged()")
  end
end

function M.toggle()
  if M.visible() then
    M.hide()
  else
    M.show()
  end
end

return M
