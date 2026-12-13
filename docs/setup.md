# Setup checklist (before the spikes)

Tick each line. Commands run in Terminal on the Mac.

## Tools
- [ ] Homebrew: `brew --version`
- [ ] uv (Python runner): `brew install uv` then `uv --version`
- [ ] Node 22+: `brew install node` then `node --version`
- [ ] Hammerspoon: `brew install --cask hammerspoon`, open it, then System Settings > Privacy & Security > Accessibility > enable Hammerspoon
- [ ] Claude Code logged in with Pro: `claude --version`, then `claude` and `/login` if needed. `echo $ANTHROPIC_API_KEY` must print nothing.
- [ ] Google Chrome installed (the extension also works in Brave, Arc and Edge)
- [ ] Hotkey check: is Raycast installed and using Option-Space? Spikes use Ctrl-Option-Space to avoid it.

## Repo
- [ ] `cd ~/Programming/waypoint && git init && git add -A && git commit -m "docs: plan, design, spikes"`
- [ ] Optional: create a private GitHub repo and push.
- [ ] `make hooks`: commits need a title and a body (`.githooks/commit-msg`); `git commit` opens the `.gitmessage` template.

## Google Cloud (for S4 and K1), about 10 minutes
0. Since 2026-01-29 Google Cloud requires 2-Step Verification on the account (myaccount.google.com > Security > 2-Step Verification), and the first visit asks you to accept the Cloud Terms of Service. Account: my Gmail account (optionally its address in `google-account.txt` in the data dir).
1. console.cloud.google.com > New project "Waypoint".
2. APIs & Services > Library: enable "Gmail API" and "Google Calendar API".
3. OAuth consent screen: External, app name "Waypoint", your email as support and developer contact. Publishing status: In production, unverified (decided 2026-12-03: Testing signs you out every 7 days). The first sign-in shows "Google hasn't verified this app"; continue past it. If the app was ever in Testing, delete the stored token and sign in again after publishing: tokens issued in Testing keep their 7-day expiry. Don't link a billing account to this project (nothing can be charged; Gmail and Calendar are free within quota).
4. Credentials > Create credentials > OAuth client ID > Application type "Desktop app".
5. Download the JSON and save it as `~/Library/Application Support/Waypoint/google-client.json` (outside the repo; the S4 spike read `spikes/credentials.json`, which is git-ignored).
6. With the backend running, open Waypoint, press ⌘K and run Connect Google; click through the consent once. The refresh token goes to the login Keychain (item `Waypoint`, account `google`), and `curl -s http://127.0.0.1:8787/api/google/status` then says connected.
Scopes used by the prototype: calendar.readonly, gmail.readonly. Drafts (gmail.compose) and calendar writes (calendar.events) come later.

## macOS settings worth checking
- System Settings > Desktop & Dock > Mission Control: "When switching to an application, switch to a Space with open windows" on.
- Accessibility > Display > Reduce motion: makes Space switches near-instant (optional).
- Privacy & Security > FileVault: On (the data dir holds mail headers and the Google client). Encrypt the Time Machine disk too.
- Waypoint never needs Screen Recording; don't grant it to Hammerspoon. macOS 15 re-asks apps that hold it every month.

## Later (next week)
- Signing certificate for Waypoint.app (changed 2026-12-05; no Apple ID or Xcode needed):
  1. Keychain Access > Certificate Assistant > Create a Certificate. Name: Waypoint Local Signing. Identity Type: Self-Signed Root. Certificate Type: Code Signing.
  2. Tick "Let me override defaults" and set the validity to 3650 days.
  3. In the certificate's Trust settings, set Code Signing to Always Trust.
  4. Export a .p12 with a passphrase into your password manager.
  5. Check with `security find-identity -v -p codesigning`.

  Details: docs/hardening.md Z11.
- Waypoint.app (M11) is Swift: the Xcode command line tools (`xcode-select --install`) are enough; no Rust or Xcode.
- whisper.cpp for voice add: `brew install whisper-cpp` and a small English model.
