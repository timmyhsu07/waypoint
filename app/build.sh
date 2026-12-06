#!/bin/bash
# M11: build, test and install Waypoint.app with the command line tools' swiftc (SwiftPM can't link here).
#   app/build.sh test      the link and message rules (Tests/LinkTests.swift)
#   app/build.sh app       app/build.noindex/Waypoint.app, ad-hoc signed
#   app/build.sh install   build, then replace /Applications/Waypoint.app and register its waypoint:// links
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

# The icon: drawn once by icon.swift at 1024 px, then scaled into an iconset; redrawn when icon.swift changes.
make_icon() {
  local png=$OUT/icon-1024.png set=$OUT/Waypoint.iconset
  if [ ! -f "$png" ] || [ icon.swift -nt "$png" ]; then
    swiftc -O -target "$TARGET" icon.swift -o "$OUT/icon-tool"
    "$OUT/icon-tool" "$png"
  fi
  rm -rf "$set"
  mkdir -p "$set"
  for s in 16 32 128 256 512; do
    sips -z "$s" "$s" "$png" --out "$set/icon_${s}x${s}.png" >/dev/null
    sips -z $((s * 2)) $((s * 2)) "$png" --out "$set/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$set" -o "$APP/Contents/Resources/Waypoint.icns"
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
  rm -rf "$INSTALLED"
  cp -R "$APP" "$INSTALLED"
  "$LSREGISTER" -f "$INSTALLED"
  "$LSREGISTER" -u "$PWD/$APP" 2>/dev/null || true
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
