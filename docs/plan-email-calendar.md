# Plan: Gmail and Calendar in the HUD

Written 2026-12-02. Feature IDs match docs/features.md (C5-C8, B4-B6).

## Gmail: read and reply in the HUD, one click to the real Gmail

### Reader (C5)
- Open any email from the Inbox panel or a map block. It renders in the current colorway: Saira Condensed headers, JetBrains Mono metadata, body in the theme's text color.
- Body source: the text/plain part when it exists; otherwise the HTML part, sanitized (DOMPurify), with the sender's styles, fonts and colors stripped so the HUD theme applies. Links stay clickable.
- Remote images are off by default (they are tracking pixels as often as content). A "Load images" button turns them on for that email.
- Thread view: messages stacked oldest to newest, quoted text collapsed.
- Zero tokens. This is fetching and formatting only.

### Original toggle (C6)
- Button and hotkey: "Original". It switches to the Gmail tab you already have open and shows the same thread. If no Gmail tab is open, it opens one.
- How: the workspace browser extension (section L) finds the tab with `chrome.tabs.query({url: "https://mail.google.com/*"})`, focuses it with `chrome.tabs.update` and `chrome.windows.update`, and points it at the thread.
- Deep link: Gmail's search by message header, `#search/rfc822msgid:<Message-ID>`, which reliably lands on the message. Try a direct thread-ID link during the build and keep whichever works.
- "HUD" on the hotkey brings you back to the reader at the same email.

### Reply composer (C7)
- Reply, reply-all and forward open a composer in the HUD: themed text area, mono font option, To/Cc chips.
- Every few seconds of idle typing, the reply is saved as a real Gmail draft on that thread (`drafts.create`, then `drafts.update`). Nothing is kept only in the app, so nothing is lost if it closes.

### Composer to Original and back (C8)
- "Original" while composing saves the draft first, then focuses the Gmail tab on that thread, where the same draft is waiting in Chrome's normal Gmail look.
- Coming back to the HUD reloads the draft (`drafts.get`), so edits made in Gmail show up. If both sides changed, the newer one wins and the HUD shows "Draft updated in Gmail".
- Sending: decided by the open question below.

### Open question: send from the HUD?
- Option 1 (current rule, recommended for v1): the HUD never sends. You press Send in Gmail after one click on Original. Scopes stay read plus drafts.
- Option 2: a Send button in the HUD with a confirm step showing recipients. Adds the `gmail.send` scope and changes the "never sends" decision.

### What syncs (O1, 2026-12-07)
- Only the Primary inbox: inbox mail in Gmail's Personal category or in no category. Promotions, Social, Updates and Forums stay in Gmail and never reach Waypoint; mail synced before this was dropped from SQLite (migration 13), never deleted in Gmail.
- Every 3 minutes, on demand, and on show when the last sync is over a minute old; paused while Waypoint.app is minimized, and caught up when it comes back.
- Triage labels (C1) come from built-in rules (I replied last, no-reply senders), then one model call. There are no sender rules: 1, 2, 3 correct only the open thread.

### Gmail API scopes
- `gmail.readonly` for reading, `gmail.compose` for drafts. `gmail.modify` only if the HUD should mark messages read or archive.

## Calendar: the real Google Calendar, plus voice add

### Calendar page (B1, B7, 2026-12-07)
- Week (Mon-Sun, 8 AM to 10 PM) or Month (Google Calendar's grid: a few events a day, then "+N more"); W and M switch, ← and → move. Clicking a month day lists it at the right; its week opens the Week view.
- No free time anywhere (cut from the Calendar, Today and Stats). Every time reads 12-hour ("9:00–10:30 AM").

### Calendar tab (B4)
- Button and hotkey: "Calendar". It focuses the Google Calendar tab you already have open, or opens one. Same extension mechanism as the Gmail Original toggle.
- The full Google Calendar app can't be embedded inside another page (Google blocks framing), so the HUD keeps its own read-only agenda (B1) and hands off to the real tab for everything else.

### Voice add (B5)
1. Hold a hotkey and speak, for example "lab sync Thursday 3 to 4 in Hill 114".
2. Speech to text runs first, without any Claude model (Haiku can't take audio). Options:
   - whisper.cpp on the Mac: free, on-device, fast on Apple Silicon. Recommended.
   - The browser's Web Speech API: free and simple, but Chrome sends the audio to Google's servers.
3. The transcript is parsed into an event (title, start, end, location, calendar, repeat):
   - First a date parser in code (chrono-node or Python dateparser). Zero tokens. Handles most phrasings.
   - Haiku 5.5 only when the parser can't find a date or the phrase is ambiguous ("the Tuesday after finals"). Structured JSON output, about 300 tokens in and 80 out. On the Pro backend that's $0 extra; on an API key it's well under a hundredth of a cent.
4. A confirm card shows the parsed event. Enter adds it, Tab edits a field, Esc cancels. Nothing is created without the confirm.
5. Created with `events.insert` on the chosen calendar, logged to K2.

### Typed quick add (B6)
- The same parser behind a text box (Cmd+K, "add ..."), for when speaking isn't practical.

### Calendar API scopes
- `calendar.readonly` for the agenda, `calendar.events` to add events.

## Dependencies
- C6, C8 and B4 need the browser extension from section L (L2/L3 work).
- C5-C8 need K1 (Google sign-in).
- B5's Haiku fallback goes through K6 and is logged by K2.
