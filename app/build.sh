#!/bin/bash
# M11: build, test and install Waypoint.app with the command line tools' swiftc (SwiftPM can't link here).
#   app/build.sh test      the link and message rules (Tests/LinkTests.swift)
#   app/build.sh app       app/build.noindex/Waypoint.app, ad-hoc signed
#   app/build.sh install   build, then replace /Applications/Waypoint.app, register its waypoint:// links and, when
#                          the icon is a new one, make macOS show it
# The build folder ends in .noindex so Spotlight doesn't register a second copy for waypoint:// links.
set -euo pipefail
cd "$(dirname "$0")"

OUT=build.noindex
APP=$OUT/Waypoint.app
TARGET="$(uname -m)-apple-macos14.0"
INSTALLED=/Applications/Waypoint.app
LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

run_tests() {
  mkdir -p "$OUT"
  swiftc -Onone -target "$TARGET" -parse-as-library Sources/Link.swift Tests/LinkTests.swift -o "$OUT/link-tests"
  "$OUT/link-tests"
}

# The icon: icon/icon.png (1024 px), scaled into an iconset; up to 32 px it is icon/icon-small.png, the same shape
# drawn heavier. The .svg files beside them are the sources. MenuBar.png is the menu bar's, one color, 18 pt.
scale_icon() {
  local from=icon/icon.png
  [ "$1" -le 32 ] && from=icon/icon-small.png
  sips -z "$1" "$1" "$from" --out "$2" >/dev/null
}

make_icon() {
  local set=$OUT/Waypoint.iconset
  rm -rf "$set"
  mkdir -p "$set"
  for s in 16 32 128 256 512; do
    scale_icon "$s" "$set/icon_${s}x${s}.png"
    scale_icon $((s * 2)) "$set/icon_${s}x${s}@2x.png"
  done
  iconutil -c icns "$set" -o "$APP/Contents/Resources/Waypoint.icns"
  cp icon/MenuBar.png icon/MenuBar@2x.png "$APP/Contents/Resources/"
}

build() {
  rm -rf "$APP"
  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
  swiftc -O -target "$TARGET" Sources/Link.swift Sources/main.swift -o "$APP/Contents/MacOS/Waypoint"
  cp Info.plist "$APP/Contents/Info.plist"
  make_icon
  # Ad-hoc: Waypoint.app needs no Accessibility grant (Hammerspoon keeps it), so its signature may change per build.
  codesign --force --sign - --identifier com.timhsu.waypoint.app "$APP"
  codesign --verify "$APP"
  echo "built $APP"
}

install_app() {
  # Quit the running copy (its window frame is already saved), replace it, and register only that copy.
  pkill -f "$INSTALLED/Contents/MacOS/Waypoint" 2>/dev/null || true
  local icon=Contents/Resources/Waypoint.icns new_icon=
  cmp -s "$APP/$icon" "$INSTALLED/$icon" || new_icon=1
  rm -rf "$INSTALLED"
  cp -R "$APP" "$INSTALLED"
  "$LSREGISTER" -f "$INSTALLED"
  "$LSREGISTER" -u "$PWD/$APP" 2>/dev/null || true
  # The Dock keeps a copy of an app's old icon until it starts again; it comes back by itself in a second.
  if [ -n "$new_icon" ]; then
    touch "$INSTALLED"
    killall Dock 2>/dev/null || true
    echo "new icon: the Dock was restarted to show it"
  fi
  echo "installed $INSTALLED"
}

case "${1:-app}" in
  test) run_tests ;;
  app) build ;;
  install) build && install_app ;;
  *)
    echo "usage: app/build.sh test|app|install" >&2
    exit 2
    ;;
esac
