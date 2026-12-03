-- S2b: does the Waypoint window come to the Space you're on, or pull you to its own?
-- A: a Chrome --app window (the K7 phase 1 plan), hidden by minimize, summoned from another Space.
-- B: a Hammerspoon webview that joins every Space, summoned from another Space; typing must reach it.
-- Needs the S2 page served: cd spikes/s2 && python3 -m http.server 5173
-- Run:   hs -c 'dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s2b_spaces.lua"); s2b.run()'
-- Poll:  hs -c 's2b.report()'   (prints DONE at the end). Flips Spaces for ~20 s.

s2b = s2b or {}
local URL = "http://localhost:5173"
local log = {}
local function now() return hs.timer.secondsSinceEpoch() end
local function add(fmt, ...) log[#log + 1] = string.format(fmt, ...) end
function s2b.report() print(table.concat(log, "\n")) end

-- run steps in order, each after a delay
local function chain(steps)
  local i = 0
  local function nextStep()
    i = i + 1
    if steps[i] then
      local ok, err = pcall(steps[i][2])
      if not ok then add("step %d error: %s", i, tostring(err)) end
      hs.timer.doAfter(steps[i][1], nextStep)
    end
  end
  nextStep()
end

function s2b.run()
  log = {}
  local home = hs.spaces.focusedSpace()
  local homeWin = hs.window.focusedWindow()
  local other
  for _, sid in ipairs(hs.spaces.spacesForScreen()) do
    if sid ~= home and hs.spaces.spaceType(sid) == "user" then other = sid; break end
  end
  add("home Space %s, other Space %s", home, tostring(other))
  local A, B = {}, {}
  local ts
  chain({
    -- A: Chrome app window
    { 3.0, function() hs.execute('open -na "Google Chrome" --args --app=' .. URL) end },
    { 0.3, function()
        for _, w in ipairs(hs.application.get("Google Chrome"):allWindows()) do
          if (w:title() or ""):find("waypoint spike", 1, true) then A.win = w end
        end
        add("A: app window found: %s, on Space %s", tostring(A.win ~= nil), A.win and tostring((hs.spaces.windowSpaces(A.win) or {})[1]) or "-")
      end },
    { 0.8, function() if A.win then A.win:minimize() end end },
    { 1.2, function() hs.spaces.gotoSpace(other) end },
    { 1.2, function()
        if not A.win then return end
        ts = now(); A.win:unminimize(); A.win:focus()
        add("A: summon (unminimize + focus) from Space %s: call %.0f ms", other, (now() - ts) * 1000)
      end },
    { 0.3, function()
        if not A.win then return end
        local fw = hs.window.focusedWindow()
        add("A: after summon you are on Space %s (stayed=%s); window on %s; focused=%s",
          hs.spaces.focusedSpace(), tostring(hs.spaces.focusedSpace() == other),
          tostring((hs.spaces.windowSpaces(A.win) or {})[1]), tostring(fw ~= nil and fw:id() == A.win:id()))
        A.win:close()
      end },
    -- B: Hammerspoon webview on all Spaces
    { 1.2, function() hs.spaces.gotoSpace(home) end },
    { 2.0, function()
        local f = hs.screen.mainScreen():frame()
        B.wv = hs.webview.new({ x = f.x + (f.w - 760) / 2, y = f.y + 140, w = 760, h = 460 }, { developerExtrasEnabled = true })
          :windowStyle({ "borderless" })
          :allowTextEntry(true)
          :level(hs.drawing.windowLevels.modalPanel)
          :behavior(hs.drawing.windowBehaviors.canJoinAllSpaces + hs.drawing.windowBehaviors.fullScreenAuxiliary)
          :url(URL)
        add("B: webview created and loading on Space %s", hs.spaces.focusedSpace())
      end },
    { 1.2, function() hs.spaces.gotoSpace(other) end },
    { 0.4, function()
        ts = now()
        B.wv:show()
        B.wv:hswindow():focus()
        B.wv:evaluateJavaScript("document.querySelector('input').focus()")
        add("B: summon (show + focus) from Space %s: call %.0f ms", other, (now() - ts) * 1000)
      end },
    { 0.4, function()
        local fw = hs.window.focusedWindow()
        B.focused = fw ~= nil and B.wv:hswindow() ~= nil and fw:id() == B.wv:hswindow():id()
        add("B: after summon you are on Space %s (stayed=%s); webview focused=%s",
          hs.spaces.focusedSpace(), tostring(hs.spaces.focusedSpace() == other), tostring(B.focused))
        if B.focused then hs.eventtap.keyStrokes("abc") else add("B: not focused, skipped typing") end
      end },
    { 0.5, function()
        B.wv:evaluateJavaScript("document.querySelector('input').value", function(result)
          add("B: input value after typing: %q (want \"abc\")", tostring(result))
        end)
      end },
    { 0.5, function()
        ts = now(); B.wv:hide(); add("B: hide call %.0f ms", (now() - ts) * 1000)
        hs.spaces.gotoSpace(home)
      end },
    { 1.2, function()
        if homeWin then homeWin:focus() end
        B.wv:delete()
        add("back on Space %s", hs.spaces.focusedSpace())
        add("DONE")
      end },
  })
end
