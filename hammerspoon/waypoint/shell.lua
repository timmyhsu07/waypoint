-- K7 phase 1 shell: the Waypoint UI in a borderless webview that joins every Space, full-screen
-- apps included (spike S2). The page talks back through the "waypoint" message handler:
-- {type = "hide"} (Esc) and {type = "ready"} (page loaded). Lua calls window.waypointShown() after
-- each show.
--   waypoint.shell.show() / hide() / toggle() / visible() / reload()
--   waypoint.shell.useDev(true)   -- load the Vite dev server (localhost:5173) instead of 8787

local M = {}

local W, H = 760, 560
local DEFAULT_URL = "http://127.0.0.1:8787/"
local DEV_URL = "http://localhost:5173/"
local log = hs.logger.new("waypoint", "info")

M.url = hs.settings.get("waypoint.url") or DEFAULT_URL
M.wv = nil
M.loadFailed = false

-- Shown when the UI cannot load (backend not running), instead of an invisible window.
local FALLBACK = [[<!doctype html><meta charset="utf-8">
<body style="margin:0;height:100vh;box-sizing:border-box;display:flex;align-items:center;justify-content:center;
background:#121516;color:#d6d3cd;border:1px solid #3a4043;font:15px/1.6 -apple-system,sans-serif;text-align:center">
<div><div style="font:12px ui-monospace,monospace;letter-spacing:.18em;color:#ff5370">BACKEND DOWN</div>
Waypoint could not load {url}<br>Start the backend (<code>make run</code>), then open Waypoint again.
<div style="color:#8a8884;font-size:13px">Esc hides this.</div></div>
<script>addEventListener('keydown', e => { if (e.key === 'Escape') webkit.messageHandlers.waypoint.postMessage({type: 'hide'}) })</script>
</body>]]

local function screenUnderMouse()
  return hs.mouse.getCurrentScreen() or hs.screen.mainScreen()
end

-- Centered horizontally, top edge at 18% of the screen's usable height.
local function frameOn(screen)
  local f = screen:frame()
  return { x = f.x + (f.w - W) / 2, y = f.y + f.h * 0.18, w = W, h = H }
end

local function onMessage(msg)
  local body = type(msg.body) == "table" and msg.body or {}
  if body.type == "hide" then
    M.hide()
  elseif body.type == "ready" then
    M.loadFailed = false
  end
end

local function onNavigation(action, _, _, err)
  if action == "didFailProvisionalNavigation" or action == "didFailNavigation" then
    M.loadFailed = true
    log.w("UI failed to load from " .. M.url .. ": " .. tostring(err and err.localizedDescription))
    local html = FALLBACK:gsub("{url}", M.url)
    hs.timer.doAfter(0, function()
      if M.wv then M.wv:html(html) end
    end)
  end
end

function M.start()
  if M.wv then
    M.wv:delete()
    M.wv = nil
  end
  local uc = hs.webview.usercontent.new("waypoint"):setCallback(onMessage)
  M.wv = hs.webview
    .new(frameOn(screenUnderMouse()), { developerExtrasEnabled = true }, uc)
    :windowStyle({ "borderless" })
    :allowTextEntry(true)
    :level(hs.drawing.windowLevels.modalPanel)
    :behavior(hs.drawing.windowBehaviors.canJoinAllSpaces + hs.drawing.windowBehaviors.fullScreenAuxiliary)
    :transparent(true)
    :navigationCallback(onNavigation)
  M.reload()
  return M
end

function M.reload()
  M.loadFailed = false
  M.wv:url(M.url)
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

-- Show on the Space and screen I'm on and take keyboard focus. Measured: 3-9 ms.
-- Focus comes from activating Hammerspoon (hs.focus) right after show, which makes the webview
-- the key window. Avoided: wv:hswindow() (an Accessibility lookup, 30-50 ms per call),
-- hs.window.focusedWindow() (Accessibility, up to 15 ms against Electron apps), and
-- bringToFront(true), which lifts the window to screen-saver level, above menus and
-- input-method candidate windows. Returns the elapsed milliseconds.
function M.show()
  local t0 = hs.timer.absoluteTime()
  if M.loadFailed then M.reload() end
  if not M.visible() then M.prevApp = hs.application.frontmostApplication() end
  M.wv:frame(frameOn(screenUnderMouse()))
  M.wv:show()
  hs.focus()
  M.wv:evaluateJavaScript("window.waypointShown && window.waypointShown()")
  return (hs.timer.absoluteTime() - t0) / 1e6
end

-- Hide and give focus back to the app that had it before show(); macOS restores its key window.
function M.hide()
  if not M.visible() then return end
  M.wv:hide()
  if M.prevApp and M.prevApp:name() ~= "Hammerspoon" then M.prevApp:activate() end
  M.prevApp = nil
end

function M.toggle()
  if M.visible() then
    M.hide()
  else
    M.show()
  end
end

return M
