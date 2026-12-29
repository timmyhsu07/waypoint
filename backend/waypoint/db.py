"""SQLite connection and schema migrations. PRAGMA user_version counts applied migrations."""

from __future__ import annotations

import sqlite3
from pathlib import Path

MIGRATIONS: list[str] = [
    # 1: run log (K2) and key-value settings
    """
    CREATE TABLE runs (
      id INTEGER PRIMARY KEY,
      ts TEXT NOT NULL,
      job TEXT NOT NULL,
      feature_id TEXT NOT NULL,
      backend TEXT,
      model TEXT,
      tokens_in INTEGER NOT NULL DEFAULT 0,
      tokens_out INTEGER NOT NULL DEFAULT 0,
      cache_read INTEGER NOT NULL DEFAULT 0,
      cache_write INTEGER NOT NULL DEFAULT 0,
      est_cost_usd REAL NOT NULL DEFAULT 0,
      duration_ms INTEGER,
      result TEXT,
      error TEXT
    );
    CREATE INDEX runs_ts ON runs(ts);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    """,
    # 2: window inventory (N3), mirrored from Hammerspoon
    """
    CREATE TABLE windows (
      id INTEGER PRIMARY KEY,
      wid INTEGER NOT NULL UNIQUE,
      app TEXT NOT NULL,
      bundle_id TEXT,
      pid INTEGER,
      title TEXT NOT NULL DEFAULT '',
      space INTEGER NOT NULL,
      space_index INTEGER,
      fullscreen INTEGER NOT NULL DEFAULT 0,
      focused_ms INTEGER,
      seen_ms INTEGER NOT NULL
    );
    CREATE INDEX windows_space ON windows(space);
    CREATE INDEX windows_focus ON windows(focused_ms);
    """,
    # 3: categories (N1) and window modes (N5): a filed or locked window outlives its macOS window
    # as a Closed row (wid NULL) with a pointer to reopen it.
    """
    CREATE TABLE nodes (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, created_ms INTEGER NOT NULL);
    CREATE TABLE windows3 (
      id INTEGER PRIMARY KEY, wid INTEGER UNIQUE, app TEXT NOT NULL, bundle_id TEXT, pid INTEGER,
      title TEXT NOT NULL DEFAULT '', space INTEGER, space_index INTEGER,
      fullscreen INTEGER NOT NULL DEFAULT 0, minimized INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0, pointer TEXT,
      node_id INTEGER REFERENCES nodes(id) ON DELETE SET NULL, locked INTEGER NOT NULL DEFAULT 0,
      focused_ms INTEGER, seen_ms INTEGER NOT NULL, closed_ms INTEGER);
    INSERT INTO windows3
      (id, wid, app, bundle_id, pid, title, space, space_index, fullscreen, focused_ms, seen_ms)
      SELECT id, wid, app, bundle_id, pid, title, space, space_index, fullscreen, focused_ms, seen_ms
      FROM windows;
    DROP TABLE windows;
    ALTER TABLE windows3 RENAME TO windows;
    CREATE INDEX windows_space ON windows(space);
    CREATE INDEX windows_focus ON windows(focused_ms);
    CREATE INDEX windows_node ON windows(node_id);
    """,
    # 4: Gmail inbox and calendars (O1, B1), synced from Google. mail_threads holds the inbox threads only;
    # message bodies are fetched when a thread is first opened (C5). Times are ms since the epoch.
    """
    CREATE TABLE mail_threads (
      thread_id TEXT PRIMARY KEY, subject TEXT NOT NULL DEFAULT '',
      from_name TEXT NOT NULL DEFAULT '', from_addr TEXT NOT NULL DEFAULT '',
      date_ms INTEGER NOT NULL DEFAULT 0, snippet TEXT NOT NULL DEFAULT '',
      unread INTEGER NOT NULL DEFAULT 0, count INTEGER NOT NULL DEFAULT 0,
      message_id TEXT, history_id TEXT);
    CREATE INDEX mail_threads_date ON mail_threads(date_ms);
    CREATE TABLE mail_messages (
      id TEXT PRIMARY KEY, thread_id TEXT NOT NULL,
      from_name TEXT NOT NULL DEFAULT '', from_addr TEXT NOT NULL DEFAULT '',
      to_addrs TEXT NOT NULL DEFAULT '[]', date_ms INTEGER NOT NULL DEFAULT 0,
      labels TEXT NOT NULL DEFAULT '[]', message_id TEXT, text TEXT, html TEXT,
      attachments TEXT NOT NULL DEFAULT '[]', fetched INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX mail_messages_thread ON mail_messages(thread_id, date_ms);
    CREATE TABLE calendars (
      id TEXT PRIMARY KEY, summary TEXT NOT NULL DEFAULT '', color TEXT,
      is_primary INTEGER NOT NULL DEFAULT 0, selected INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE events (
      calendar_id TEXT NOT NULL, id TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '', start TEXT NOT NULL, end TEXT NOT NULL,
      start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, all_day INTEGER NOT NULL DEFAULT 0, status TEXT,
      transparent INTEGER NOT NULL DEFAULT 0, declined INTEGER NOT NULL DEFAULT 0, html_link TEXT,
      PRIMARY KEY (calendar_id, id));
    CREATE INDEX events_start ON events(start_ms);
    CREATE TABLE google_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    """,
    # 5: tasks (D1). A task's box is a node; deleting the box keeps the task with no box. due is YYYY-MM-DD;
    # importance 1 low, 2 normal, 3 high; touched_ms moves on every change (D4 counts days since).
    """
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY, title TEXT NOT NULL,
      node_id INTEGER REFERENCES nodes(id) ON DELETE SET NULL,
      due TEXT, minutes INTEGER, importance INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'open', link TEXT,
      created_ms INTEGER NOT NULL, touched_ms INTEGER NOT NULL, done_ms INTEGER);
    CREATE INDEX tasks_status_due ON tasks(status, due);
    CREATE INDEX tasks_node ON tasks(node_id);
    """,
    # 6: the model router (K6, K9). Each attempt's error kind, the cooldown it set and its call; cooldowns
    # keyed by provider (claude) or model spec (claude:sonnet), ends in epoch ms, kept across restarts.
    """
    ALTER TABLE runs ADD COLUMN error_kind TEXT;
    ALTER TABLE runs ADD COLUMN cooldown_until_ms INTEGER;
    ALTER TABLE runs ADD COLUMN call_id TEXT;
    CREATE TABLE cooldowns (
      key TEXT PRIMARY KEY, kind TEXT NOT NULL, until_ms INTEGER NOT NULL, reason TEXT NOT NULL);
    """,
    # 7: the LeetCode log (H1, docs/plan-prep.md). patterns NULL means "from the tags"; a review's step
    # indexes 1, 3, 7, 14, 30 days, and step 5 is the 60-day check.
    """
    CREATE TABLE problems (
      slug TEXT PRIMARY KEY, title TEXT NOT NULL, difficulty TEXT, lc_tags TEXT NOT NULL DEFAULT '[]',
      patterns TEXT, url TEXT NOT NULL, added_ms INTEGER NOT NULL);
    CREATE TABLE attempts (
      id INTEGER PRIMARY KEY, slug TEXT NOT NULL REFERENCES problems(slug), at_ms INTEGER NOT NULL,
      verdict TEXT NOT NULL, lang TEXT,
      source TEXT NOT NULL CHECK(source IN ('ext', 'sync', 'manual')),
      minutes INTEGER, confidence INTEGER CHECK(confidence BETWEEN 1 AND 4),
      hint INTEGER NOT NULL DEFAULT 0, note TEXT);
    CREATE INDEX attempts_slug_at ON attempts(slug, at_ms);
    CREATE TABLE reviews (
      slug TEXT PRIMARY KEY REFERENCES problems(slug), step INTEGER NOT NULL, due_date TEXT NOT NULL,
      last_result TEXT);
    """,
    # 8: workspaces (L1-L4, L10). A box's saved tabs (pointers only) and its "where I left off" note; both go
    # with the box. chrome_window_id is the Chrome window the box's tabs were last saved from or opened in.
    """
    CREATE TABLE workspace_state (
      node_id INTEGER PRIMARY KEY REFERENCES nodes(id) ON DELETE CASCADE,
      note TEXT, chrome_window_id INTEGER, last_opened_ms INTEGER, last_closed_ms INTEGER);
    CREATE TABLE workspace_items (
      id INTEGER PRIMARY KEY, node_id INTEGER NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'tab' CHECK(kind IN ('tab','folder','file','app','terminal')),
      url TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', tab_group TEXT, pinned INTEGER NOT NULL DEFAULT 0,
      park_mode TEXT NOT NULL DEFAULT 'close' CHECK(park_mode IN ('close','sleep','live')),
      position INTEGER NOT NULL, UNIQUE(node_id, url));
    """,
    # 9: Chrome numbers windows again after a restart, so a box's chrome_window_id counts only within the
    # Chrome session it was seen in (the extension's id for it, kept until Chrome quits or the extension
    # reloads).
    """
    ALTER TABLE workspace_state ADD COLUMN chrome_session TEXT;
    """,
    # 10: internship applications (G1). One row per company and role; stage_ms moves on every stage change
    # (G3's stale clock). Dates are YYYY-MM-DD.
    """
    CREATE TABLE applications (
      id INTEGER PRIMARY KEY, company TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
      track TEXT CHECK(track IN ('quant','swe','ml','other')),
      stage TEXT NOT NULL DEFAULT 'open'
        CHECK(stage IN ('open','applied','oa','interview','offer','rejected','withdrawn')),
      open_date TEXT, verified INTEGER NOT NULL DEFAULT 0, source_url TEXT, deadline TEXT, referral TEXT,
      note TEXT, created_ms INTEGER NOT NULL, stage_ms INTEGER NOT NULL);
    CREATE UNIQUE INDEX applications_company_role
      ON applications(company COLLATE NOCASE, role COLLATE NOCASE);
    """,
    # 11: internships read from zero2sudo's Instagram story (G7), waiting until I add or skip each one. A
    # skipped one stays, so the next check doesn't suggest it again.
    """
    CREATE TABLE story_suggestions (
      id INTEGER PRIMARY KEY, company TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', track TEXT, deadline TEXT,
      link TEXT, seen_ms INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','added','skipped')),
      UNIQUE(company COLLATE NOCASE, role COLLATE NOCASE));
    """,
    # 12: inbox triage (C1, O2). A thread's label is set for its newest message (triage_id = last_id), so each
    # message is triaged once; mail_rules are my corrections, one label per sender address. The history ID
    # goes, so the next sync refetches every thread and fills labels, last_id and mine_last.
    """
    ALTER TABLE mail_threads ADD COLUMN labels TEXT NOT NULL DEFAULT '[]';
    ALTER TABLE mail_threads ADD COLUMN last_id TEXT;
    ALTER TABLE mail_threads ADD COLUMN mine_last INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE mail_threads ADD COLUMN triage TEXT CHECK(triage IN ('reply','fyi','ignore'));
    ALTER TABLE mail_threads ADD COLUMN triage_by TEXT;
    ALTER TABLE mail_threads ADD COLUMN triage_id TEXT;
    CREATE TABLE mail_rules (
      id INTEGER PRIMARY KEY, sender TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL CHECK(label IN ('reply','fyi','ignore')), created_ms INTEGER NOT NULL);
    UPDATE mail_threads SET history_id = NULL;
    DELETE FROM google_state WHERE key = 'history_id';
    """,
    # 13: only the Primary inbox (O1). Without a history ID the next sync is a full one, which lists Primary
    # and drops every stored thread outside it; the threads it keeps aren't fetched again.
    """
    DELETE FROM google_state WHERE key = 'history_id';
    """,
    # 14: no sender rules (O2). A thread a rule labeled waits for triage again, for the built-in rules and the
    # model; my own corrections stay.
    """
    UPDATE mail_threads SET triage = NULL, triage_by = NULL, triage_id = NULL WHERE triage_by = 'rule';
    DROP TABLE mail_rules;
    """,
    # 15: each box's place on the Workspaces board (N1), in pixels; NULL until it is first dragged.
    """
    ALTER TABLE nodes ADD COLUMN x INTEGER;
    ALTER TABLE nodes ADD COLUMN y INTEGER;
    ALTER TABLE nodes ADD COLUMN w INTEGER;
    ALTER TABLE nodes ADD COLUMN h INTEGER;
    """,
    # 16: Chrome's own copy of a box's window that Close shut fully (L3, L11): the id Chrome's sessions API
    # restores it by, with its history and scroll. Tried once on Open all, then cleared.
    """
    ALTER TABLE workspace_state ADD COLUMN chrome_restore TEXT;
    """,
    # 17: fixed workspaces (DEC3), their own place on the Map, and links per workspace.
    """
    ALTER TABLE nodes ADD COLUMN fixed INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE nodes ADD COLUMN map_x INTEGER;
    ALTER TABLE nodes ADD COLUMN map_y INTEGER;
    UPDATE nodes SET name = 'Academic' WHERE name = 'Classes'
      AND NOT EXISTS (SELECT 1 FROM nodes WHERE name = 'Academic');
    INSERT INTO nodes (name, created_ms)
      SELECT v.n, CAST(strftime('%s', 'now') AS INTEGER) * 1000
      FROM (SELECT 'Academic' AS n UNION ALL SELECT 'Research' UNION ALL SELECT 'Internships'
            UNION ALL SELECT 'RealTorch' UNION ALL SELECT 'Prep') v
      WHERE NOT EXISTS (SELECT 1 FROM nodes WHERE name = v.n);
    UPDATE nodes SET name = 'Academic', fixed = 1 WHERE name = 'Academic';
    UPDATE nodes SET name = 'Research', fixed = 1 WHERE name = 'Research';
    UPDATE nodes SET name = 'Internships', fixed = 1 WHERE name = 'Internships';
    UPDATE nodes SET name = 'RealTorch', fixed = 1 WHERE name = 'RealTorch';
    UPDATE nodes SET name = 'Prep', fixed = 1 WHERE name = 'Prep';
    CREATE TABLE links (
        id INTEGER PRIMARY KEY,
        node_id INTEGER NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        created_ms INTEGER NOT NULL
    );
    CREATE INDEX links_node ON links(node_id);
    """,
    # 18: flags that outlive a sync (sync replaces mail_threads and events): an inbox priority flag (DEC5), a
    # calendar event's done mark, and Prep practice sessions timed outside an attempt.
    """
    CREATE TABLE mail_flags (thread_id TEXT PRIMARY KEY, priority_ms INTEGER NOT NULL);
    CREATE TABLE event_done (
      calendar_id TEXT NOT NULL, event_id TEXT NOT NULL, done_ms INTEGER NOT NULL,
      PRIMARY KEY (calendar_id, event_id));
    CREATE TABLE prep_sessions (
      id INTEGER PRIMARY KEY, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, minutes INTEGER NOT NULL);
    """,
    # 19: a to do's optional notes (V7-T1)
    "ALTER TABLE tasks ADD COLUMN notes TEXT;",
    # 20: the vault's problem notes, read only (V7-P3a); done_ms is when a problem was marked done
    """
    CREATE TABLE prep_notes (
      slug TEXT PRIMARY KEY, path TEXT NOT NULL, number INTEGER, category TEXT, title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL, neet_slug TEXT, mtime_ms INTEGER NOT NULL);
    ALTER TABLE problems ADD COLUMN done_ms INTEGER;
    """,
    # 21: the probability question log (0.19 F9), typed by hand on Prep.
    """
    CREATE TABLE prob_log (
      id INTEGER PRIMARY KEY, question TEXT NOT NULL, topic TEXT NOT NULL, at_ms INTEGER NOT NULL,
      minutes INTEGER, result TEXT NOT NULL, confidence INTEGER);
    CREATE INDEX prob_log_at ON prob_log(at_ms);
    """,
    # 22: fingerprints (SHA-256) of the story frames a model has read, so none is sent twice (0.19 T1).
    "CREATE TABLE story_frames (hash TEXT PRIMARY KEY, read_ms INTEGER NOT NULL);",
    # 23: events I removed from Waypoint (0.19 C2): one event (event_id), or every one of a repeating event
    # (series). Its own table, so a sync, which replaces events, keeps it. Google is never written.
    """
    ALTER TABLE events ADD COLUMN series TEXT;
    UPDATE events SET series = substr(id, 1, length(id) - 17)
      WHERE id GLOB '?*_[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z';
    UPDATE events SET series = substr(id, 1, length(id) - 9)
      WHERE id GLOB '?*_[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]';
    CREATE TABLE event_hidden (
      id INTEGER PRIMARY KEY, calendar_id TEXT NOT NULL, event_id TEXT, series TEXT,
      summary TEXT NOT NULL, start TEXT NOT NULL, hidden_ms INTEGER NOT NULL,
      CHECK ((event_id IS NULL) != (series IS NULL)));
    CREATE UNIQUE INDEX event_hidden_one ON event_hidden(calendar_id, event_id) WHERE event_id IS NOT NULL;
    CREATE UNIQUE INDEX event_hidden_all ON event_hidden(calendar_id, series) WHERE series IS NOT NULL;
    """,
    # 24: each sync job's last run, asked for with every read of Status (0.19 Y2).
    "CREATE INDEX runs_job ON runs(job, id);",
]


def connect(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def migrate(conn: sqlite3.Connection) -> int:
    """Apply pending migrations, each in its own transaction with its version bump."""
    version = conn.execute("PRAGMA user_version").fetchone()[0]
    for n, sql in enumerate(MIGRATIONS[version:], start=version + 1):
        try:
            conn.executescript(f"BEGIN;\n{sql}\nPRAGMA user_version = {n};\nCOMMIT;")
        except sqlite3.Error:
            conn.rollback()
            raise
    return conn.execute("PRAGMA user_version").fetchone()[0]
