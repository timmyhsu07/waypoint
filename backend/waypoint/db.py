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
