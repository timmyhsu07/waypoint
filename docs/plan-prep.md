# Prep plan: LeetCode log (H1), with hooks for H2 and H4

Written 2026-12-05. Plain code, zero tokens. Read-only toward LeetCode: Waypoint never logs in, never stores my session and never writes anything to LeetCode. Scheduled after the prototype (dev-plan "Next week and after").

## Where attempts come from
| Source | What it records | When | Limits |
|---|---|---|---|
| 1. Extension watcher (primary) | Problem slug (from the URL), verdict (Accepted, Wrong Answer, Time Limit Exceeded, ...), language, time | Every submission I make in Chrome | Only on this Mac's Chrome; breaks if LeetCode changes its page |
| 2. Public daily sync (backfill) | Accepted submissions: slug, title, time | Once a day, and when the Prep page opens (at most every 30 min) | The public query returns only accepted ones, only the last 20; unofficial endpoint |
| 3. Manual add | Slug or URL, verdict, minutes, confidence 1-4, note | Switcher command `lc <slug or URL>` or the Add row on the Prep page | None; works offline and without the extension |

**1. Extension watcher.**
- A content script matched only to `https://leetcode.com/problems/*` watches the submission result with a MutationObserver. The selector lives in one constant; check it against the live page when building.
- When a verdict appears, it sends `{type: "lc_submission", slug, verdict, lang, at}` to the extension's background worker, which forwards it over the paired socket (docs/hardening.md Z4).
- It also notes when the problem page was first opened in this browser session, so the attempt can carry measured minutes (capped at 120).
- It reads nothing else: no code, no cookies, no account data.
- If no result has been seen for 14 days while problems were opened, Status shows "LeetCode watcher: no results seen", a sign that the page changed.

**2. Public sync.**
- The backend posts the public `recentAcSubmissionList(username, limit: 20)` GraphQL query to `https://leetcode.com/graphql`, with no cookie.
- The username is a setting (`leetcode_username`); it's public profile data.
- This catches problems solved on another device.
- Failures show on Status and nothing else depends on the sync.

**Problem details.** Title, difficulty and topic tags come from the public `question(titleSlug)` query, once per new slug, and are cached forever.

## Never
- Never read or store `LEETCODE_SESSION` or `csrftoken`. The extension gets no `cookies` permission, and the backend makes no authenticated calls.
- Never copy problem statements or my submitted code.
- A test asserts that sync requests carry no `Cookie` header.

## Data (SQLite)
- `problems(slug PRIMARY KEY, title, difficulty, lc_tags JSON, patterns JSON, url, added_ms)`
- `attempts(id, slug REFERENCES problems, at_ms, verdict, lang, source CHECK(source IN ('ext','sync','manual')), minutes NULL, confidence NULL CHECK(confidence BETWEEN 1 AND 4), note)`
- `reviews(slug PRIMARY KEY, step, due_date, last_result)`

**Dedup.** An extension record and a sync record for the same slug within 10 minutes of each other are one attempt. The extension's record wins, and sync only fills in missing fields. A test covers clock skew of plus or minus 10 minutes.

**Patterns.**
- A static map turns LeetCode topic tags into my pattern list:
  - two pointers, sliding window, binary search;
  - BFS/DFS, graphs, union find, trie;
  - heap, monotonic stack, intervals, prefix sums;
  - backtracking, greedy, DP 1D, DP 2D, bit manipulation.
- I can override the patterns per problem on the Prep page.

## Review schedule (spaced repetition)
- The review steps are 1, 3, 7, 14 and 30 days. A problem's first Accepted sets step 1, due tomorrow.
- A review is an attempt on a problem that is due:
  - Accepted with confidence 3 or 4: move to the next step.
  - Accepted with confidence 1 or 2: repeat the same step.
  - Not accepted, or marked "needed a hint": back to step 1.
- After the 30-day step passes, the problem is kept, with a light check every 60 days.
- The daily due list shows at most 5 problems, oldest first; any extra is shown as a count. This keeps reviews sustainable during finals.

Where it shows:
- the Prep page: due today, recent attempts, patterns;
- the Today panel: the number due;
- the switcher: `lc` lists what is due.

## H2 and H4 hooks
- **H2, pattern coverage.** For each pattern: problems solved, average confidence, and when I last practiced it. A pattern is weak when it has fewer than 3 solved, an average confidence under 2.5, or no practice in 21 days.
- **H4, weekly hours.** Minutes from attempts (measured or entered) summed per ISO week, against the 12-15 hour target.

## Checks
- pytest:
  - dedup, including clock skew;
  - the review step changes;
  - tag-to-pattern mapping;
  - weekly sums;
  - sync parsing from a recorded GraphQL response;
  - no `Cookie` header on sync requests.
- Extension: a saved copy of the result panel's HTML fires exactly one message per verdict. The manifest test from Z4 pins the new content-script match.

## Build order
1. Tables, manual add and the review schedule: useful on their own.
2. Public sync.
3. Extension watcher.
4. Prep page views (H2, H4).
