# Running Waypoint 24/7 as a private Mac app

Written 2026-12-03. Decided: free route only (no paid developer program, no App Store). Signing uses a self-signed local code-signing certificate (changed 2026-12-05 from the free Apple Development certificate; see Signing). Hardening for running 24/7 is the final milestone: docs/hardening.md. Goal: an app in /Applications that starts at login, lives in the menu bar, restarts itself if it crashes, and is never published.

## Stage 1 (this weekend): three pieces that start at login
| Piece | How it stays running |
|---|---|
| Backend (FastAPI) | launchd LaunchAgent in `~/Library/LaunchAgents/com.timhsu.waypoint.plist` from the template in docs/hardening.md Z10: the venv's Python directly (not `uv run`), `RunAtLoad`, `KeepAlive` with `SuccessfulExit` false (restart after a crash, not after a clean exit), `ThrottleInterval` 30, `Umask` 077. Logs go to `~/Library/Logs/Waypoint/` with rotation (Z13). Hammerspoon checks `/health` every minute and says so if the backend is gone. |
| Window helper | Hammerspoon set to "Launch at login" in its preferences; it loads `hammerspoon/init.lua` from the repo. |
| UI | A Hammerspoon webview that joins every Space, full-screen apps included, loading the backend at http://127.0.0.1:8787 (decided 2026-12-03 after spike S2; replaces the Chrome "Install page as app" window, which could only live on the desktop Space). Starts with Hammerspoon. |
Commands (`make install-agent` fills the template and starts it; `load -w` and `unload` are the old forms):
- start: `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.timhsu.waypoint.plist`
- stop: `launchctl bootout gui/$(id -u)/com.timhsu.waypoint`
- restart: `launchctl kickstart -k gui/$(id -u)/com.timhsu.waypoint`
- state and last exit code: `launchctl print gui/$(id -u)/com.timhsu.waypoint`

macOS lists the agent under System Settings > General > Login Items & Extensions > Allow in the Background, shown as the Python executable. Leave it on.

## Stage 2a (M11, decided 2026-12-06, built in Swift): Waypoint.app as the main window, the hotkey as the switcher
- A thin Swift app (AppKit + WKWebView, `app/`; Tauri was the plan, but Rust isn't installed and Swift is, so the user chose Swift on 2026-12-06) whose one window loads the backend at http://127.0.0.1:8787/?shell=app: the same React UI, every page. The LaunchAgent still runs the backend, and Hammerspoon still owns the hotkey, the switcher popup and window control.
- A normal window: title bar, Dock icon, Cmd-Tab, resize and minimize. It remembers its size and position.
- Close (red button or Cmd-W) hides the window; Cmd-Q quits the app. Neither stops the backend, the hotkey or the popup.
- The popup opens it with `waypoint://open?page=today` (`CFBundleURLTypes` in Info.plist). macOS hands a second open to the running app, which shows a hidden window, unminimizes it, focuses it and goes to the page. If the app isn't running, the link launches it.
- The deep link carries only a page name from a fixed list and an optional id; anything else opens the app on Map. The window loads only the app's own pages on 127.0.0.1:8787, the same rule as the webview.
- Spaces: the window lives on one Space like any app, and macOS switches there when it opens. Following me to the current Space is an option for later.
- The Hammerspoon webview shrinks to the switcher only (palette at about 760 x 480, design board T-Switcher). It stays non-activating and on every Space.
- No Accessibility permission for Waypoint.app: Hammerspoon keeps that grant. The app's page sends window actions to Hammerspoon as the distributed notification `com.timhsu.waypoint.shell`; Hammerspoon runs them only for windows the backend lists.
- Build and install: `make app` (`app/build.noindex/`, a folder Spotlight skips so no second copy registers the links), `make install-app` (replaces `/Applications/Waypoint.app`, registers it). Ad-hoc signed until the Z11 certificate exists.
- Icon: the pictures are in `app/icon/`, each .png rendered from the .svg with its name: `icon.png` (1024 px, the Dock and Finder), `icon-small.png` (256 px, for 32 px and less) and `MenuBar.png` with `MenuBar@2x.png` (18 pt, black on clear; macOS colors it). To change the icon, edit the .svg, render the .png again at the same size, then `make install-app`: it builds `Waypoint.icns` from them and, when the icon is a new one, restarts the Dock, because macOS keeps showing the old one otherwise. If an old icon still shows somewhere, log out and in.

## Stage 2b (after M11): the rest of Waypoint.app
- Written for Tauri; since M11 the app is Swift, so each item has its AppKit form.
- Menu bar app: a tray icon (`NSStatusItem`), no Dock icon (accessory activation policy, or `LSUIElement` in Info.plist), the window shown and hidden by a global shortcut.
- Starts at login: `SMAppService.mainApp`, or System Settings > General > Login Items.
- The Python backend ships inside the app as a sidecar binary (built with PyInstaller); the app starts it (`Process`) and stops it with the app.
- The launchd agent is retired once this works.

## Signing (private use, no App Store)
- Nothing needs to be published or reviewed. A build you make yourself runs on your own Mac.
- Unsigned or ad-hoc signed builds work, but macOS ties the Accessibility permission to the app's signature. Ad-hoc signing changes it on every build, so every rebuild asks for permission again.
- Decided 2026-12-05: sign every build with a self-signed code-signing certificate, "Waypoint Local Signing", made in Keychain Access, valid 10 years; `app/build.sh` passes it to `codesign --sign` in place of the ad-hoc `-`. The designated requirement names the certificate, so the Accessibility grant survives rebuilds. Steps and checks are in docs/hardening.md Z11.
- Why not the free Apple Development certificate (the earlier plan): it needs an Apple ID and Xcode, expires after about a year, and the free Personal Team's provisioning profiles expire every 7 days. Waypoint needs no provisioning profile, entitlements or notarization, because a build made on this Mac isn't quarantined.
- If stage 2 keeps Hammerspoon for window control, Waypoint.app needs no Accessibility grant at all; Hammerspoon keeps the one it has.
- The paid Apple Developer Program ($99/year) is only needed to notarize or share the app with other people. Not needed here.

## 24/7 behavior
- Runs whenever the Mac is logged in and awake. While the Mac sleeps nothing runs; sync catches up on wake (O1 incremental sync).
- Scheduled jobs (morning digest) use launchd calendar intervals; a job missed during sleep runs once on wake.
- Idle cost should be near zero: event-driven window tracking (N10), no polling loops, sync every few minutes.
- Health: the status panel (O6) shows whether the backend, Hammerspoon and the extension are connected.
- On wake, Hammerspoon tells the backend to sync at once; the backend's timers stop counting during sleep.
- Pollers run every 5 minutes on power and every 15 on battery, and back off to 30 minutes on errors.
- Nothing grows without a limit. Logs are capped at 30 MB in total. The database has retention rules and weekly maintenance. Nightly `VACUUM INTO` backups keep 7 daily and 4 weekly copies (docs/hardening.md Z12, Z13).
- Resource targets (backend under 150 MB and under 0.5% CPU idle, under 200 MB of disk writes a day, never blocks sleep) are checked in the MF soak (Z15, Z17).

## Updating
- `git pull` (or edit), then `make install-app`: rebuild Waypoint.app, quit the running copy and replace /Applications/Waypoint.app. Backend changes need `make restart-agent`, Hammerspoon changes a reload.
