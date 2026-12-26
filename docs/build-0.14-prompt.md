# Build 0.14: small UI fixes

Status: F1 to F6 built 2026-12-26 on Tim's go, on branch build-0.14 in `~/Programming/waypoint-014`, from 0.13. Not installed, merged or pushed: that waits for Tim's yes. Checks and what is left: .agents/PROGRESS.md.

Goal: the four designs read cleanly in the window Tim uses (1280 x 858, about 1280 x 830 of page). No new features, routes or model calls.
Found by opening all 8 pages of all 4 designs on demo data at 1280 x 830. Not checked against real data yet.

## F1 Text on top of other text
- Code, Prep: in the log pane, time runs into the problem name; in coverage, long pattern names run into the next column.
- Wireframe, Models: the model names on the right of the wiring overlap when two sit close together.
- Cyber + Mono: Today's NOW flag covers an event's time; Calendar's covers its name; in Notes, a selected page's size overlaps its row.
- Cyber + code, Today: Week load hours and the practice total run past the panel's edge.

## F2 Things cut off
- Code, Calendar: Sunday is off the right edge. Code, Workspaces: the board pane is cut on the right.
- Wireframe, Today and Map: an evening event's name runs past the edge of the day strip. Same in Cyber + code's Today.
- Wireframe: the folders and command line need 880 px of height; since 0.13 they can be scrolled to, but they should fit.

## F3 To do titles squeezed
- Wireframe and Cyber + Mono, Today: titles wrap to three lines while there is room beside them. Give the title the space first.

## F4 Small text in Code terminal (item 6 of docs/usability-review.md)
- Side panes shrink to 10.5 px and Calendar's links to 9.7 px, whatever size is chosen. Keep the chosen size; fold or stack the side pane first.

## F5 Wrong or made-up words in Code terminal
- The status bar always says "prototype" and "UTF-8", which mean nothing in the app. Remove both.
- Today's day bar reads 105% after 10 pm. Stop at 100%.
- Models: "paste paste the key" says paste twice.

## F6 Recovery screen for the old Mono layout (item 1 of the review)
- If Mono itself fails, show Retry and the four designs instead of a blank window.

## Accept
- A test or a browser measurement for each item, at 1280 x 830 and 900 x 600: no overlap, nothing off the edge, no text under 11 px.
- pytest, vitest, app tests, lint and build pass. One commit per item, `ST-F<n>: ...`.
- Install, merge and push only after Tim says yes.
