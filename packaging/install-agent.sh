#!/bin/bash
# Z10: the backend's LaunchAgent (docs/hardening.md Z10, docs/packaging.md stage 1).
# Commands: render OUT | check-venv | check-free | install | uninstall | restart
# WAYPOINT_AGENT_HOME and WAYPOINT_VENV_PY override the home folder and the venv's Python (tests only).
set -u

REPO=$(cd "$(dirname "$0")/.." && pwd)
TEMPLATE="$REPO/packaging/com.timhsu.waypoint.plist"
HOME_DIR=${WAYPOINT_AGENT_HOME:-$HOME}
VENV_PY=${WAYPOINT_VENV_PY:-$REPO/backend/.venv/bin/python}
LABEL=com.timhsu.waypoint
DOMAIN="gui/$(id -u)"
PLIST="$HOME_DIR/Library/LaunchAgents/$LABEL.plist"
LOGS="$HOME_DIR/Library/Logs/Waypoint"
HEALTH=http://127.0.0.1:8787/health

loaded() { launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; }
answers() { curl -s -o /dev/null -m 2 "$HEALTH"; }

render() {
  # launchd doesn't expand ~ or $HOME, so the template's HOME/ becomes the home path.
  case "$HOME_DIR" in
    *'&'* | *'<'* | *'>'*) echo "The home path has &, < or >, which would break the plist: $HOME_DIR" >&2; exit 1 ;;
  esac
  local text
  text=$(cat "$TEMPLATE") || exit 1
  printf '%s\n' "${text//HOME\//$HOME_DIR/}" >"$1"
}

check_venv() {
  # The agent runs the venv's Python directly from backend/, so it must import the app from there.
  if ! (cd "$REPO/backend" && "$VENV_PY" -c 'import waypoint.app') >/dev/null 2>&1; then
    echo "The backend's venv can't start Waypoint ($VENV_PY). Run: cd backend && uv sync" >&2
    exit 1
  fi
}

check_free() {
  if loaded; then
    echo "The LaunchAgent serves 8787. Stop it with: launchctl bootout $DOMAIN/$LABEL (make install-agent starts it again)" >&2
    exit 1
  fi
}

install() {
  check_venv
  if [ "$REPO" != "$HOME_DIR/Programming/waypoint" ]; then
    echo "The template runs the repo at $HOME_DIR/Programming/waypoint, but this repo is $REPO." >&2
    exit 1
  fi
  if ! loaded && answers; then
    echo "Port 8787 is in use by another Waypoint (make run?). Stop it, then run make install-agent again." >&2
    exit 1
  fi
  mkdir -p "$LOGS" && chmod 700 "$LOGS" || exit 1
  mkdir -p "$(dirname "$PLIST")" || exit 1
  render "$PLIST.tmp" && plutil -lint "$PLIST.tmp" >/dev/null && mv "$PLIST.tmp" "$PLIST" || {
    rm -f "$PLIST.tmp"
    echo "The plist didn't render or lint." >&2
    exit 1
  }
  if loaded; then
    launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null
    for _ in $(seq 1 20); do answers || break; sleep 0.5; done
  fi
  launchctl bootstrap "$DOMAIN" "$PLIST" || exit 1
  for _ in $(seq 1 30); do
    if answers; then
      echo "OK: the backend answers on 8787. Errors before logging starts go to $LOGS/stderr.log"
      launchctl print "$DOMAIN/$LABEL" | grep -m1 'state ='
      return 0
    fi
    sleep 0.5
  done
  echo "The agent is loaded but /health didn't answer in 15 s. See: launchctl print $DOMAIN/$LABEL and $LOGS/stderr.log" >&2
  exit 1
}

uninstall() {
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "The agent is stopped and its plist removed."
}

case "${1:-}" in
  render) render "${2:?render needs an output path}" ;;
  check-venv) check_venv ;;
  check-free) check_free ;;
  install) install ;;
  uninstall) uninstall ;;
  restart) launchctl kickstart -k "$DOMAIN/$LABEL" ;;
  *) echo "usage: $0 render OUT | check-venv | check-free | install | uninstall | restart" >&2; exit 2 ;;
esac
