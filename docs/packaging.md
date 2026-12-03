# Running Waypoint 24/7 as a private Mac app

Written 2026-12-03. Decided: free route only (free Apple Development certificate, no paid developer program, no App Store). Goal: an app in /Applications that starts at login, lives in the menu bar, restarts itself if it crashes, and is never published.

## Stage 1 (this weekend): three pieces that start at login
| Piece | How it stays running |
|---|---|
| Backend (FastAPI) | launchd LaunchAgent in `~/Library/LaunchAgents/com.timhsu.waypoint.plist` with `RunAtLoad` and `KeepAlive`, logs to `~/Library/Logs/Waypoint/`. launchd restarts it if it crashes. |
| Window helper | Hammerspoon set to "Launch at login" in its preferences; it loads `hammerspoon/init.lua` from the repo. |
| UI | A Hammerspoon webview that joins every Space, full-screen apps included, loading the backend at http://127.0.0.1:8787 (decided 2026-12-03 after spike S2; replaces the Chrome "Install page as app" window, which could only live on the desktop Space). Starts with Hammerspoon. |
Commands (added by the scaffold): `launchctl load -w ~/Library/LaunchAgents/com.timhsu.waypoint.plist`, `launchctl unload ...` to stop.

## Stage 2 (after the prototype): one real Waypoint.app with Tauri
- `npm run tauri build` produces `Waypoint.app` (and a .dmg) under `src-tauri/target/release/bundle/macos/`. Drag it to /Applications.
- Menu bar app: a tray icon, no Dock icon (accessory activation policy, or `LSUIElement` in Info.plist), the window shown and hidden by a global shortcut.
- Starts at login: Tauri's autostart plugin, or System Settings > General > Login Items.
- The Python backend ships inside the app as a sidecar binary (built with PyInstaller); Tauri starts it and stops it with the app. Later option: move the backend into Rust and drop the sidecar.
- The launchd agent and the Chrome app window are retired once this works.

## Signing (private use, no App Store)
- Nothing needs to be published or reviewed. A build you make yourself runs on your own Mac.
- Unsigned or ad-hoc signed builds work, but macOS ties the Accessibility permission to the app's signature, so every rebuild can ask for permission again.
- Fix: sign every build with the same free "Apple Development" certificate from a free Apple ID in Xcode (Settings > Accounts > Manage Certificates), and set it as Tauri's signing identity. The identity stays the same across builds, so permissions stick.
- The paid Apple Developer Program ($99/year) is only needed to notarize or share the app with other people. Not needed here.

## 24/7 behavior
- Runs whenever the Mac is logged in and awake. While the Mac sleeps nothing runs; sync catches up on wake (O1 incremental sync).
- Scheduled jobs (morning digest) use launchd calendar intervals; a job missed during sleep runs once on wake.
- Idle cost should be near zero: event-driven window tracking (N10), no polling loops, sync every few minutes.
- Health: the status panel (O6) shows whether the backend, Hammerspoon and the extension are connected.

## Updating
- `git pull` (or edit), then `make install`: rebuild, copy Waypoint.app to /Applications, restart it. The scaffold adds the Makefile target.
