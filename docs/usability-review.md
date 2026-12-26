# Waypoint usability review · 21 December 2026

Status after build 0.13 (2026-12-25): items 2 to 5 are done in the four designs. Left: the original Mono frame has no recovery screen (1), and Code terminal's text shrinks to 10.5 px before side columns fold (6).

Source review of build 0.10 at `53a57cf`. The checks below are proposed tests using synthetic data. No personal data or live sessions were inspected. Paths start in `frontend/src/`. The installed picker now pairs each theme with its style. Code · Mono and Mono · White are distinct. Mono uses the original Terminal layout.

## First priority — keep people oriented when something goes wrong

1. **Keep a way out of a failed style.** Implemented for Code and Contour. The previous blank fallback now shows loading progress. A local error boundary offers Retry and the full picker if a design fails. Extend recovery to the original Mono frame and test failed imports offline.
   **Check** — Delay a design import, reject it, then separately throw from a page. Each failure should leave a keyboard-accessible escape route without relaunching.

2. **Distinguish empty, loading and stale data.** `live/useLive.ts` starts with empty collections and discards rejected results from `Promise.allSettled`. A failed first load can look like an empty inbox. A failed refresh can leave old tasks looking current. Track each group independently. Keep its last successful values, show “Updated 8 min ago · Retry” when stale, and reserve “All caught up” for a successful empty result.
   **Check** — Fail only mail on startup, then after one successful load. Other sections should stay usable. Retry should clear the warning without resetting the selected page.

3. **Make failures visible at every width.** `styles/useStyle.ts` silently catches failed settings writes. Code also hides its status line under 720 CSS pixels through `.narrow .sb.wide` in `gallery/variants/code-editor/code-editor.css`. Keep a compact status region visible. For a failed preference write, show “Applied for this session · Retry”. Keep the current choice until the user retries or chooses another.
   **Check** — Reject a theme save and a task update at 690 and 1280 CSS pixels. Each failure must be readable and announced once, without exposing raw service errors.

## Next — make common tasks easier to understand

4. **Explain memory numbers consistently.** Code now uses the shared budget and marks estimated totals. Contour identifies estimated readings in Workspaces. The retired Abstract design had multiplied the budget by five. Add the same estimate cue to individual Code workspace rows and the Contour ring legend. Use a shared label such as “Tracked windows ≈ 4.2 GB · Budget 16 GB” and explain estimates on focus or hover.
   **Check** — Compare the same workspace in each style with complete, partial and missing readings. Totals and units should agree. Only estimated totals should carry “≈”.

5. **Put actions beside the page they affect.** In `gallery/variants/code-editor/index.tsx` and `gallery/variants/contour/App.tsx`, Page tools sits inside appearance controls. Notes already offers a more discoverable Edit notes action. Give each header a consistent Tools button with a page-specific accessible name, such as “Inbox tools”. Keep the selected item and restore focus to the trigger on return.
   **Check** — From a selected thread, reach the full reader in one action and return to the same thread using only the keyboard in Code and Contour. Mono already opens the full reader.

6. **Let people trade density for readability.** Code’s `.body.fit` shrinks text to 10.5 px before scrolling. At smaller window sizes, offer a comfortable text setting that keeps the chosen font size and collapses secondary columns before shrinking labels. Preserve dense mode for people who prefer it.
   **Check** — At the Mac window minimum of 900 × 600 and 130% zoom, read a due date, identify the selected workspace and reach the primary action without reducing zoom. Repeat with long labels and keyboard focus.
