-- S2c: redo of S2b's test A (the Chrome app window landed on the Space it was later summoned
-- from, so S2b never crossed Spaces), plus a timing breakdown of the webview summon.
-- Run:   hs -c 'dofile(os.getenv("HOME") .. "/Programming/waypoint/spikes/s2c_redo.lua"); s2c.run()'
-- Poll:  hs -c 's2c.report()'   (prints DONE at the end)

s2c = s2c or {}
local URL = "http://localhost:5173"
local log = {}
local function now() return hs.timer.secondsSinceEpoch() end
local function add(fmt, ...) log[#log + 1] = string.format(fmt, ...) end
function s2c.report() print(table.concat(log, "\n")) end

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

local function spaceOf(w) return (hs.spaces.windowSpaces(w) or {})[1] end

function s2c.run()
  log = {}
  local home = hs.spaces.focusedSpace()
  local homeWin = hs.window.focusedWindow()
  local desktops = {}
  for _, sid in ipairs(hs.spaces.spacesForScreen()) do
    if hs.spaces.spaceType(sid) == "user" then desktops[#desktops + 1] = sid end
  end
  add("home %s; desktops %s", home, table.concat(desktops, ","))
  local A, B, ts = {}, {}, nil
  chain({
    { 3.0, function() hs.execute('open -na "Google Chrome" --args --app=' .. URL) end },
    { 0.3, function()
        for _, w in ipairs(hs.application.get("Google Chrome"):allWindows()) do
          if (w:title() or ""):find("waypoint spike", 1, true) then A.win = w end
        end
        if not A.win then add("A: app window not found"); return end
        A.space = spaceOf(A.win)
        for _, sid in ipairs(desktops) do if sid ~= A.space then A.away = sid; break end end
        add("A: app window opened on Space %s; will summon from Space %s", tostring(A.space), tostring(A.away))
      end },
    -- case 1: minimized, summoned from another desktop
    { 0.8, function() if A.win then A.win:minimize() end end },
    { 1.2, function() if A.away then hs.spaces.gotoSpace(A.away) end end },
    { 1.2, function()
        if not A.away then return end
        ts = now(); A.win:unminimize(); A.win:focus()
        add("A1 minimized: call %.0f ms", (now() - ts) * 1000)
      end },
    { 0.6, function()
        if not A.away then return end
        add("A1 minimized: you are on %s (stayed=%s); window on %s",
          hs.spaces.focusedSpace(), tostring(hs.spaces.focusedSpace() == A.away), tostring(spaceOf(A.win)))
      end },
    -- case 2: visible on its own Space, summoned from another desktop
    { 1.2, function()
        if not A.away then return end
        A.space2 = spaceOf(A.win)
        A.away2 = nil
        for _, sid in ipairs(desktops) do if sid ~= A.space2 then A.away2 = sid; break end end
        hs.spaces.gotoSpace(A.away2)
      end },
    { 1.2, function()
        if not A.away2 then return end
        ts = now(); A.win:focus()
        add("A2 visible on %s, summoned from %s: call %.0f ms", tostring(A.space2), tostring(A.away2), (now() - ts) * 1000)
      end },
    { 0.6, function()
        if not A.away2 then return end
        add("A2 visible: you are on %s (stayed=%s)", hs.spaces.focusedSpace(), tostring(hs.spaces.focusedSpace() == A.away2))
        A.win:close()
      end },
    -- B: webview timing breakdown
    { 1.0, function()
        hs.spaces.gotoSpace(home)
        local f = hs.screen.mainScreen():frame()
        B.wv = hs.webview.new({ x = f.x + (f.w - 760) / 2, y = f.y + 140, w = 760, h = 460 })
          :windowStyle({ "borderless" }):allowTextEntry(true)
          :level(hs.drawing.windowLevels.modalPanel)
          :behavior(hs.drawing.windowBehaviors.canJoinAllSpaces + hs.drawing.windowBehaviors.fullScreenAuxiliary)
          :url(URL)
      end },
    { 2.0, function()
        -- first show from the home Space, then hide (warms it up)
        B.wv:show(); B.wv:hswindow():focus()
      end },
    { 0.6, function() B.wv:hide() end },
    { 0.6, function()
        local t1 = now(); B.wv:show(); local t2 = now()
        B.wv:hswindow():focus(); local t3 = now()
        add("B: show %.1f ms, focus %.1f ms", (t2 - t1) * 1000, (t3 - t2) * 1000)
      end },
    { 0.6, function()
        local fw = hs.window.focusedWindow()
        add("B: focused=%s", tostring(fw ~= nil and fw:id() == B.wv:hswindow():id()))
        B.wv:hide()
      end },
    { 0.5, function()
        local t1 = now(); B.wv:show(); B.wv:bringToFront(true); local t2 = now()
        add("B: show + bringToFront %.1f ms", (t2 - t1) * 1000)
      end },
    { 0.6, function()
        local fw = hs.window.focusedWindow()
        add("B: focused after bringToFront only=%s", tostring(fw ~= nil and fw:id() == B.wv:hswindow():id()))
        B.wv:delete()
        if homeWin then homeWin:focus() end
      end },
    { 1.0, function() add("back on Space %s", hs.spaces.focusedSpace()); add("DONE") end },
  })
end
