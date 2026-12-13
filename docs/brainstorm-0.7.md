# Brainstorm 0.7: right sides of Today, Calendar and Notes (DEC9)

Options only: nothing here is built. Every option uses data Waypoint already keeps in SQLite or the notes folder and costs zero model tokens. Pick one or two per page; the rest can wait.

## Today, right side (now: 04 Next event, 05 Event)

1. **Free time left.** The gaps between today's remaining events until midnight, beside the minutes of to dos due today: `2h 10m free · 3h of to dos due`. Data: events, tasks.minutes and due.
2. **Week load.** The next 7 days as ASCII bars: event hours plus to do minutes due each day, so a heavy Thursday shows early. Data: events, tasks.
3. **Practice.** The Prep timer's START / STOP and this week's hours against 12 h, so practice starts from the first page. Data: prep_sessions, the timer setting (P1).
4. **Priority mail.** Threads flagged Priority (DEC5), oldest first; a row opens the thread (triage is off, so no Needs reply count). Data: mail_flags, mail_threads.
5. **Workspaces at a glance.** Each fixed workspace with its LIVE / ASLEEP state and open to do count; a row opens it. Data: nodes, windows, tasks.
6. **Done yesterday.** To dos finished and events marked done yesterday, as a short log. Data: tasks.done_ms, event_done.

## Calendar, right bar (now: Next event, the day's list, Event)

1. **Week totals.** Hours in events this week per calendar, and free hours left between 08:00 and 24:00. Data: events.
2. **Deadlines this week.** To dos due Monday to Sunday by day, beside the grid, in the teal due color. Data: tasks.
3. **Done count.** Events marked done against past events this week (the DEC7 overlay as a number). Data: event_done, events.
4. **Mini month.** A small month grid with a dot on busy days; a click jumps the week view there. Data: events.
5. **Clashes.** Overlapping events in the next 14 days, each pair on one line. Data: events.
6. **Practice blocks.** This week's practice timer sessions as a list (or faint blocks on the grid). Data: prep_sessions.

## Notes, right side (now: 04 Links, from N1)

1. **Links (built in N1).** The open page's workspace links: keep as the default.
2. **Outline.** The open page's headings; a click scrolls the editor or preview there. Data: the page text.
3. **Links both ways.** Pages that link here (backlinks, as before N1) and the pages this one links to. Data: the notes index.
4. **Recent pages.** The 8 pages saved last, newest first. Data: file times in the notes folder.
5. **Page history.** When git last committed this page, and how many commits touched it (times only). Data: the notes git repo.
6. **Page stats.** Words, open `- [ ]` lines and last saved time. Data: the page text and file time.
