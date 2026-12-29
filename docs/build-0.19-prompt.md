# Build 0.19: faster, a morning sync, a winter calendar, blank notes, one Sync page

Branch `build-0.19`, on top of `build-0.18` (a751175). M (one map for every screen), K1 (Control), K4 (Settings' colors), L (the name in Wireframe terminal), W (its city), U (the picker, help, boards and folders) and V (the turning logo, and a Map without a ground) are built; the rest waits. Plan with questions: https://claude.ai/artifact/3rGNQeXyet8FbDw5DpgamV. Clickable demo in the four designs: https://claude.ai/artifact/7C7kXbhyonrrojk6qPGXRZ. My words are from 2026-12-27, 10:15. Fill in my answers where it says **Choice**, then build.

Facts from the code at a751175:
- Google syncs every 180 s (`backend/waypoint/sync.py` `SYNC_EVERY_S`), paused while Waypoint.app is minimized.
- `useLive.ts` reloads all 11 groups every 60 s and at each window focus: 38 requests on the demo data, one dispatch per group.
- Page changes on the demo, test browser, to the next frame: median 29 to 38 ms, worst 94 ms (Wireframe terminal, Map). Main thread at rest: 3% or less. Paint and the Mac's screen are not measured.
- Only `story_internships` (on a click) and the Test buttons call a model. `triage` is off. `parse_event`, `shutdown`, `draft_reply` and `chat` are in `llm/jobs.py` without a caller. The daily cap's default is 300,000.
- Google Calendar has no timed event from 2026-12-27 to 2027-01-18. The spring ones start on 2027-01-19.

## P0. Measure first
On the Mac, lid open, four designs: page change, a drag on the Map, typing in Notes, 10 s at rest. Frame times from the page (`requestAnimationFrame`) and the web process's CPU. Write the numbers to docs/decisions.md. The same runs again at the end.

## S. Speed
- S1 One read: `GET /api/live?have=<versions>` answers only the groups whose version changed; the page applies them in one dispatch. A focus within 10 s of the last read reads nothing. The old routes stay.
- S2 The last three pages stay mounted and hidden (`content-visibility`, `inert`), their timers and pictures stopped. Goal: every page change under 50 ms. **Measured (Dec 28, night), so built another way (ST-G114):** going back to a page already takes 6 to 38 ms (Chromium, painted) and 12 to 46 ms (WebKit, script and layout) in the three designs, so no page is kept hidden. What did cost was the Mono layout, made unseen under every design: it is now made the first time it is shown, and a load asks 9 times instead of 47.
- S3 (built) Changes show at once and are taken back with a message if the save fails: event removal, notes, settings. Also to dos, priority, event done, the daily sync, the token cap and the Obsidian switch (`atOnce` in `live/actions.ts`). Notes and settings keep the change on screen instead and say "Not saved" with Retry, so nothing typed is lost.
- S4 (built) Motion: pages 120 ms, popups 90 ms, opacity and place only, in one place (`usePageIn`, `usePopupIn` in `kit/motion.ts`). Code terminal has the Motion switch too. Pictures pause while typing, scrolling or dragging. `look_<design>_motion` still turns it all off.

## Y. Sync
- Y1 From 2027-01-01 a daily job syncs Gmail, Google Calendar and the Prep notes. **Picked (Dec 28, night):** at midnight, starting when January 1 begins; nothing else syncs by itself. Built (ST-G105). Until that date the 3-minute sync stays. Missed while asleep: it runs at wake, once. The last run's day is saved, so a restart doesn't run it twice. No model call.
- Y2 The Sync page (`sync`, its own place in the bar before Settings): Gmail, Google Calendar, Prep notes, internships sheet, internship story, windows and tabs. Each row: last, next, what it uses, one button. Sync everything leaves out the story (it calls a model) and the sheet. Morning switch and time, tokens and the daily limit.
- Y3 The Sync buttons leave Inbox, Prep, Settings and the Internships workspace, in all four designs, the older layouts and Search's commands ("Sync mail and calendar" opens the page and syncs). Those pages say when the last sync was, with a link.

## C. Calendar
- C1 Winter schedule, 2027-01-01 to 2027-01-18: rows in a new table `plan_blocks` (title, workspace, days, start, end, from, to). Shown on the Calendar, Today, Next, Free time and Week load, solid, while Google's events are dashed. Edited beside the week. Never sent to Google. **Picked:** the times, RealTorch's too, are added later. The draft, from the vault's break plan: NeetCode daily 10 to 11; Order Book Jan 2 to 5 and Realtime Chatbot Jan 6 to 18, 12 to 4:30; Applications Mon, Wed, Fri 5 to 6; Kara Lab Tue, Thu, Sat 5 to 7 from Jan 6; RealTorch not set.
- C2 Remove from Waypoint: a corner button on each event (a full 28 px target), Undo, and a list to put events back. New table `event_hidden (calendar_id, event_id, series, hidden_ms)`, beside `event_done`; a sync keeps it. Hidden events leave every page. Google scopes stay read-only; nothing is written to Google. Store `recurringEventId` with each event for "every one". **Picked:** a repeating event asks: only this one, or every one. Built (ST-G108).

## N. Notes
- N1 (built) One blank page, a plain text file `notes.md` in the notes folder (same git repo, same 1 s save, same refusal when it changed outside). No title, folders or side panels.
- N2 (built) Add template puts `[Class/Topic] -> [specific name of assignment] -> [Month Date]` on its own line, first part selected; Tab and Shift-Tab go between the bracketed parts.
- N3 (built) Each part after an arrow has its own color, three roles per theme, all at 4.5:1. A date that reads as a month and a day gets a warning sign and "in 2 days", "today" or "late": `/!\` in Code terminal and Cyber + code, a triangle in the other two. It flashes about once a second, never faster, and stands still with Motion off, with reduced motion, and always in Wireframe terminal (W4). **Picked:** it flashes from 2 days before, through the day; a late one stands still in red. Built (ST-G109). The colors are drawn on a layer under a real textarea, so typing, undo and copy stay plain.
- N4 **Picked:** yes. Built (ST-G109, `/api/notes/dues`). Due dates also show in Today's deadlines and on the Calendar, read from the file at each save. Never log a line of it.
- N5 (built) The page of 0.18 is kept as "Old notes", its own tab, turned on in Dev settings (`dev_old_notes`, off). No file moves.

## K. Control, Settings, keys
- K1 Control (popup, top right; my words of 18:54, built in ST-G59): the list of 0.18 stays, with Zoom, the Map panels, what is on every page, All settings, Page tools and Reset look. Design and Color are lists (`control/Picker.tsx`); the line pointed at, or reached with the arrows, shows a picture of the Map in it beside the popup (`control/previews/`, 29 pictures of sample data, made again by `frontend/scripts/look-previews.py`). Only a click or Enter picks.
- K2 (built) Settings stays the page it is, each row with a full sentence. New sections Calendar and Dev settings (old notes, frame counter).
- K4 Settings in three colors besides its text, in every design (my words, 21:23; built in ST-G63, `nav/tones.ts`): a section's name, what is on or picked, and a value or a button. Each color has its own three, at 4.5:1.
- K3 Cmd + − 0 is the only zoom key. The Map and the Workspaces board zoom only by their − + Fit buttons: take out Ctrl + − 0, pinch and the wheel (`kit` boards, `contour/canvas.tsx`, `canvas/useCanvas.ts`, code-editor's `onKey`). The popup keeps its own Cmd + −. Change the Keys section and AGENTS.md.

## L. The name in Wireframe terminal (my words, 2026-12-27, 18:54; built in ST-G58)
- In Orbital the name tag is teal (#39d6c8) with an amber ring, not pink. The other colors keep their own light. The city keeps its pink.
- The word is in letters drawn for Waypoint (`corp` in `brandShapes.ts`), wide, square and heavy with cut corners, after the look of Arasaka's lettering. That lettering is the game's own artwork and not a font to ship, so nothing of it is copied.

## M. One map for every screen (my words, 2026-12-27, 10:31; built in ST-G57)
- M1 A small screen (720 px and under; 65rem in Cyber + Mono) shows the same map as the Mac in every design: the same boxes, lines, words and panels. Only the spacing differs. Code terminal draws its boxes in one column with a trunk to Today (`mapStack`); Wireframe terminal puts the city's boxes over and under it (`plates.ts`); Cyber + Mono and Cyber + code keep their wires between boxes that stand under each other. There a finger scrolls the page and boxes don't move.
- M2 The same rule for the other pages, when they are touched for 0.19: nothing is left out or changed on a small screen, only placed.
- M3 Opening Waypoint on a phone is not part of this. It is K5, it isn't built, and the server answers only this Mac.

## W. The city of Wireframe terminal (my words, 2026-12-27, 19:16 to 19:18 and 21:18 to 21:28; built in ST-G60 to ST-G65)
- W1 Buildings (`designs.ts`): twenty designs (thirty since V16), each a kit of modules. More memory adds modules under the crown, and the ones it has stay; a building rises from the street when it is first shown, when another workspace is picked and when its window opens again. A window gets a design of its own and keeps it, the same on the Map and on Workspaces; past twenty windows a body comes back with another crown. Height is memory, lights mean open. A click goes to the window.
- W2 Workspaces keeps its layout from before 0.19: the tilted street, the board, the side bar. A small switch in the street's corner shows the picked workspace or All: every workspace on one street and one scale, each with its name, memory and to dos. A click on a name picks it; the board and the side bar stay. The table of ST-G61 is gone.
- W3 The Map, on trial (Control's "New buildings", `towers`; off brings back the blocks): the same buildings, and a city that goes on for as far as the Map is moved or zoomed out (`Sprawl.tsx`), dimmer the farther it is, so the workspaces are the brightest.
- W4 The city lives (`Life.tsx`): now and then a room's light goes on or off, bands of light run up the buildings and change color, lamps on the masts blink, and one sign at a time, picked anew by chance, flickers for two seconds, never more than twice a second. This takes back W3 of 19:18 for that one sign; every other label is steady (`steady.test.ts`). One canvas, five times a second, and none of it with Motion off or reduced motion.
- W5 The date reads "Jan 4 Mon, 10:20 AM" and the colon blinks once a second, also in the Map's big clock.
- W6 The Map's folders, on trial (Control, "Map folders"): Files as now; Sheets, a sheet per window that goes to it; Towers, the workspace's buildings seen through its folder; Shards, a cartridge whose Out hides and In shows its windows; Drawer, the picked folder pulled out with its windows, its next to do and Start. "Line under them": State opens the workspace, Next starts the timer on its first to do, Memory hides or shows its windows, Left off opens it. **Picked:** the newest look; the others and their settings are gone (ST-G106).
- W7 Name letters, on trial: my own (ST-G58) or four open fonts (Audiowide, Orbitron, Goldman, Black Ops One). The lettering in my picture of 21:28 is the game's own logo, so it is not traced or copied. **Choice:** which one stays.

## U. Picker, help, boards (my words, 2026-12-27, 21:58 to 21:59; built in ST-G66 to ST-G69)
- U1 Calendar, every design: Previous, This week and Next are gone. One button says what is open (14 to 20 December) and opens a small month: a row is a week, the month's name opens the twelve months, the foot has This week and Open <month>. Left and Right still turn it. The commands take a month too: `cal 2027-01`.
- U2 `help`, in every command line: each command, what it does, each part of it and what it can be, with an example; `help add` shows one. In Wireframe terminal it is a list over the command line with a find field, and a click puts a command on the line. `hide` and `show` work beside `sleep` and `wake`. Cyber + Mono has no command line.
- U3 Inbox of Wireframe terminal: the stack stands under the list, out of the message's way, and each thread is a circuit board (chip, pins, traces, gold contacts); a priority thread has a filled corner.
- U4 The day strip on Today and Map: the Map's twenty buildings seen flat from the front. An event is its own row of buildings, lit while it is ahead or on, dark once it is over.
- U5 Folders: filled from the bottom with a teal circuit instead of bars, the memory written inside.
- U6 Words: "Priority" instead of "Urgent" with its number; "9 days late" instead of "Stale 9d". Deadlines line up on the right again (my slip in ST-G65).
- U7 The titles of Settings and Sync have the same light as every other page's.

## V. A logo that turns, and a Map without a ground (my words, 2026-12-27, 23:02, 23:04, 23:28 and 23:45, and 2026-12-28, 00:04 to 01:21; built in ST-G70 to ST-G84)
- V1 The icon in Wireframe terminal's corner is a thick plate in the hard pixels of an old game that turns by itself, slow while the W faces me. A drag spins it and a throw runs out; a click still opens Today. No projector, no beam and no large copy (they were there for half an hour). With Motion off it stands a little turned, and a drag still works (`hologram.ts`, `Holo.tsx`).
- V2 The name is in my own wide letters again (ST-G58). The retro pixel letters are a choice under "Name letters", with the four open fonts.
- V3 The Map has no ground (`roads.ts`): each block stands at a height of its own on walls that go down into the dark, the workspaces' plots are terraces on the highest rock, and the blocks around them are the lowest.
- V4 Roads on many levels: deep streets, streets through the rock and between the plots, expressways over them (one crosses the workspaces beside Today) and spirals that join levels. Two streets that cross never share a height, except where the ring around the workspaces closes.
- V5 Cars (`vehicles.ts`, `traffic.ts`, `Cars.tsx`): a few slow small models (family car, wedge, van, truck, taxi), hidden behind what stands before their road. Scenery: saved tabs are the parked cars. Still with Motion off. "New buildings" off brings back the old Map, without any of this.
- V6 The roads have a color no building has, one for each theme (`--tar`, `--lane`): teal in Orbital and Night map, light red in Sumi, red in Wangan, rose in Ghostwire, steel in Ice, blue in Mono blue.
- V7 Flyers (`Sky.tsx`): after a few seconds, then every 28 to 48, one flies along a road, just over it, up and down with it and behind what stands before it: a squad, an ambulance, a long car or freight. It is flat and drawn in lines, in the theme's colors, like the towers (my words, 23:45; the solid models with colors of their own are gone). Mostly the expressway over the workspaces; another road only when most of it can be seen. Their shapes are my own, with no badge or name of the game's.
- V8 Black gives no light (my words, 23:45): on Sumi only red glows, in all four designs. In code, light uses `--glow-0` to `--glow-2` and `--ws-glow`, never `--neon-*` or `--ws` directly.
- V9 No rain, and lighter pictures (my words, 2026-12-28, 00:04; built in ST-G76): the rain and its switch are gone, the light behind the folders stands still, the far city is drawn a few blocks a frame in coarser pixels, and pictures wait while something is dragged. Test browser, all its processes at rest: Map 124% of one core before, 40% now; Today 42%, now 9%. Longest frame of a drag on the Map: 350 ms, now 50 ms.
- V10 Less lag again, and the Map ahead of the hand (my words, 2026-12-28, 00:36 and 00:52; built in ST-G77 and ST-G80): the drawn city moves as one layer, where a drag painted all of it on every frame; cars and lights share a canvas; pictures wait 0.3 s after a click, a key or a scroll. The far city is drawn 560 px past the board on every side, the next picture starts once 220 px of that are used, and the one the Map opens with is kept, so Fit and coming back show it at once. Test browser: a pull of 765 px in under a second has no empty edge and no frame over 33 ms.
- V11 One click on a workspace's name on the Map picks it (the name lights up, its card shows beside the Map), a double click opens it (my words, 00:52; ST-G78). Enter on a picked one and a finger's second tap open it too. Today opens with one click.
- V12 Cars and flyers have a switch in Control, off by default (my words, 00:52; ST-G79). Parked cars stay: they are saved tabs.
- V13 The city around the workspaces is lit (my words, 2026-12-28, 01:20; ST-G84): neon walls, rooms and ledges, only a little dimmer than the workspaces' own (`dim`, 0.7 near to 0.5 far). The roads and the rock stay back, and names on the Map lie on a shade.
- V14 Around 50% zoom the Map is always there (my words, 01:20; ST-G84): whole buildings down to a third of the size, and a small picture of the city, drawn while nothing else happens, that stands in while the sharp one is drawn and under its edges in a long pull. Names shrink less than the city.
- V15 The city at the foot of every page is made of the same buildings (my words, 01:21; ST-G82): far megabuildings, a row before them, a high road, and the street with its signs (`footCity`). In Inbox it has the foot of the page to itself: the boards and the open thread end above it (my words, 02:00; ST-G85).
- V16 Ten more buildings, thirty in all (my words, 01:21; ST-G81): Overhang, Monolith, Helix, Triad, Reactor, Hive, Horns, Lantern, Cascade, Stilts. Windows get them too.

### Code terminal is one editor (my words, 2026-12-28, 02:39 and 02:40)
- E1 No tabs at the top: every page is a file in the explorer at the left (`today.md`, `map.wp`, `workspaces/`, `notes/`, `inbox.mbox`, `week.ics`, `prep.test.py`, `sync.yml`, `settings.json`). The arrow of `workspaces/` opens the folder there, its name opens the page. On small screens the explorer is behind a button. Built in ST-G87 and ST-G89, without Sync.
- E2 Headings on Today close and open with the arrow before them, and stay the way I left them. A opens "to do" first. Built in ST-G86.
- E3 Settings is `settings.json`: numbered lines, parts that close, an outline at the right. Built in ST-G88.
- E4 Sync is `sync.yml`, with the same three parts as on the Sync page: `sources:`, `every_morning:`, `tokens:`. In the demo; build it with the Sync page.
- E5 (built) Notes is `notes.md`, the blank page as an editor: line numbers, the line you are on lit, colors for `#` headings, `//` comments, checklists and #workspaces beside the `->` template's own, a small map of the page at the right, line and column at the top. In the demo; build it with the blank Notes page.

### The two Cyber designs (my words, 2026-12-28, 02:44)
- E6 Cyber + code has the Orbital colors of Cyber + Mono, value by value; a test keeps them the same. Built in ST-G90 and ST-G91.
- E7 One fixed Cyber design replaces both (my choices, 2026-12-28, 15:10). On every page: the logo is drawn in characters and turns into Cyber + Mono's logo; slanted tabs without gaps; panels with a small upright name tag and no strip that fills; the day as a plain bar with Wireframe terminal's buildings as markers and no blocks; a to do is its title with the workspace under it, the due day in a red box when it is late or high, and small signs for timer, edit and delete; Cyber + code's buttons and pictures, a different picture in each place (a sun, a solar system, Earth with Moon and Sun as in real life); the command line over Mono's bar with the clock; no tag at the right edge. All six faults of the comparison get fixed.
- E8 By page: Map as in Cyber + code, workspaces apart from stats, status, log and now playing; Today with Mono's day over code's panels; Workspaces, Inbox and Calendar in Mono's layout with code's look; Notes as in Cyber + code; Prep with code's table over Mono's three panels.
- E9 My picks from `cyber-versions.html` (2026-12-28, 15:40) and a change of course: a darker, more serious, retrofuturist look in place of pixel letters, glow and pictures. F says what holds now; E7 and E8 hold where F says nothing.

### The serious Cyber design (my words, 2026-12-28, 15:40; draft in `waypoint-serious.html`, source `proposed-designs/cyber-serious/`)
- F1 Look: near black, hairlines, no glow, no extruded titles. B612 for text, Michroma for titles and big numbers. Data is drawn in dots. **Choice** (more of them after my words of 15:51): the look, one of Headquarters (solid bar, cut corners), Exchange (one seamless grid), Tower (pages at the left, large names), Dossier (thick rules), Lines or Plates; the color, one of Crimson, Midnight, Steel, Olive, Paper, Bone, Amber or White.
- F2 Wordmark: eight letters of one height, set as one block, after the way Arasaka's name is built; the letters are drawn for Waypoint, nothing is copied. **Choice:** Cut, Vault, Blade, Wedge, Quarter circles, Slit or One bar. Characters are typed inside the exact outline, then a line of light leaves it solid.
- F3 Map: the left side is the day only (sun over water, schedule, stats under it). Workspaces with their lines. Tokens, status and log are one bar at the bottom that opens and closes. Now playing is where the picture was.
- F4 Today: one thin progress line, no buildings. No deadlines panel (it repeats the to dos). Week load has its place. Next is the next event of the calendar.
- F5 Workspaces: the list and one large, no picture.
- F6 Notes: the page, what is due, and the week load instead of a picture.
- F7 Inbox: two panels, no sun, only stars that twinkle in the empty end.
- F8 Calendar: columns and a side bar, with Earth, Moon and Sun in dots.
- F9 Prep: the table with probability topics beside the patterns; under it the problem log (it keeps when to do a problem again), a probability question log, and one Add for both. The probability log needs a table of its own (question, topic, day, minutes, result, sure 1 to 4).
- F10 Of the pictures only Earth with Moon and Sun stays, and the Moon tonight as a maybe.
- F11 My answers (2026-12-28, 18:43): look **Exchange**, color **Amber**, wordmark **One bar**, every page good, with these changes: now playing under the schedule and stats as one row of three; workspace names bold and larger everywhere (Saira Semi Condensed, which replaces Michroma for titles too); the time in seven segments; text in Notes 13 px, and a way to pick the colors of its words (a color for each part of the template, for headings and for words of my own, and the template itself can change); the open mail in smaller text. **Built** in ST-G97 (probability log) and ST-G98 (the design, id `exchange`, in the place of both Cyber designs). The other seven colors stay as choices.
- F12 Until the blank Notes page (N1) is built, Notes in Cyber shows the open page; Pages beside it has the tree, the links and the rest. N2 (the template, Tab from part to part) and reading a date in a line are built there already (`inks.ts`).

## T. Tokens
- T1 (built) The story check keeps a fingerprint of each frame it has read, sends only new ones, at most 1024 px on the long side; none new, no call.
- T2 (built) The cap's default becomes 30,000 (**Picked**, ST-G104); a cap I set myself stays.
- T3 (built, ST-G113) A button that calls a model says so. Test checks the sign-in first; the call is a second click.
- T4 (built) Jobs without a caller leave the Models page and the job list. Their code goes too.

## Checks
`make test`, `make lint`, `make build`, `make app` under `caffeinate -i`. New tests: the daily job (date, time, sleep, restart, clock change), hidden events after a sync and for a series, plan blocks in Free time, the template and date reading (every month, short names, Feb 29, "late"), no zoom from keys, pinch or wheel on the canvases, `/api/live` versions, and the same words and actions on the map at 390 and 1440 px. Then look at every page in the four designs at 67, 100 and 150%, in Orbital, Sumi and Wangan. One reviewer, one fix round. Stop, show me P0's numbers before and after, and ask before Ship.

## Ship, only after I say yes
As in docs/build-0.18-prompt.md, with 0.19 for 0.18: database copy `waypoint.pre-0.19.db`, branch `installed-0.19`. The new tables only add. Ask again before merging to main and pushing. Undo: the installed version before it; the new tables and `notes.md` are ignored there.

## Rules
- Never send email, write to Gmail or Google Calendar, or change Google scopes. The API key stays in the Keychain and is never shown, logged or written down.
- No AI attribution in commits. The hook rejects it.
- If something needs my decision, ask one short question and keep going with the rest.
