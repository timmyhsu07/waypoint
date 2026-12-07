#!/bin/bash
# M8, Z10: after a restart and login, checks that Waypoint came up by itself: the LaunchAgent, /health,
# Hammerspoon with its hotkey, a pushed window list, the Chrome extension and the Google sync.
# Prints pass and fail lines only (no titles, mail or tokens). Waits up to 2 minutes for the slow parts.
set -u
uid=$(id -u)
pass=0
fail=0
api=http://127.0.0.1:8787
out=$(mktemp -t waypoint-login)
trap 'rm -f "$out"' EXIT

check() { # check <label> <command...>
  local label=$1
  shift
  if "$@"; then
    echo "PASS $label"
    pass=$((pass + 1))
  else
    echo "FAIL $label"
    fail=$((fail + 1))
  fi
}

within() { # within <seconds> <command...>: true once the command is, polling every 2 s
  local end=$((SECONDS + $1))
  shift
  until "$@"; do
    [ $SECONDS -ge $end ] && return 1
    sleep 2
  done
}

agent_running() { launchctl print "gui/$uid/com.timhsu.waypoint" 2>/dev/null | grep -q 'state = running'; }
health_ok() { curl -s --max-time 2 "$api/health" | grep -q '"ok":true'; }
windows_pushed() { curl -s --max-time 2 "$api/health" | grep -q '"windows":true'; }
hs_running() { pgrep -xq Hammerspoon; }
extension_connected() {
  curl -s --max-time 2 "$api/api/tabs" | python3 -c 'import json,sys; sys.exit(0 if json.load(sys.stdin)["connected"] else 1)' 2>/dev/null
}
google_synced() {
  curl -s --max-time 2 "$api/api/google/status" |
    python3 -c 'import json,sys; b=json.load(sys.stdin); sys.exit(0 if b["connected"] and not b.get("last_error") and b.get("last_sync") else 1)' 2>/dev/null
}

# `hs -c` often never returns although the command ran (AGENTS.md), so the Lua writes its answer to a file.
hotkey_bound() {
  : >"$out"
  hs -c "local on = false
for _, h in ipairs(hs.hotkey.getHotkeys()) do if h == waypoint.hotkey then on = true end end
local f = io.open('$out', 'w'); f:write(on and 'yes' or 'no'); f:close()" >/dev/null 2>&1 &
  local pid=$!
  within 10 grep -q . "$out"
  kill "$pid" 2>/dev/null
  grep -q yes "$out"
}

check "the LaunchAgent is running" within 30 agent_running
check "/health answers" within 30 health_ok
check "Hammerspoon is running" within 60 hs_running
check "the Ctrl-Option-Space hotkey is bound" within 30 hotkey_bound
check "Hammerspoon pushed a window list" within 120 windows_pushed
check "the Chrome extension is connected" within 120 extension_connected
check "Google is signed in and synced without an error" within 120 google_synced
echo "$pass of $((pass + fail)) passed"
[ $fail -eq 0 ]
