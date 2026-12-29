import sqlite3
from pathlib import Path

import pytest

from waypoint.config import ensure_dirs, load_settings
from waypoint.db import MIGRATIONS, connect, migrate


def test_migrate_creates_tables_and_sets_version(tmp_path):
    conn = connect(tmp_path / "w.db")
    assert migrate(conn) == len(MIGRATIONS)
    assert conn.execute("PRAGMA user_version").fetchone()[0] == len(MIGRATIONS)
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {"runs", "settings"} <= names


def test_connect_uses_wal(tmp_path):
    assert connect(tmp_path / "w.db").execute("PRAGMA journal_mode").fetchone()[0] == "wal"


def test_migrate_is_idempotent(tmp_path):
    conn = connect(tmp_path / "w.db")
    migrate(conn)
    assert migrate(conn) == len(MIGRATIONS)


def test_load_settings_reads_env_and_creates_data_dir(tmp_path):
    s = load_settings({"WAYPOINT_DATA_DIR": str(tmp_path / "a" / "b"), "WAYPOINT_PORT": "9999"})
    ensure_dirs(s)
    assert s.data_dir.is_dir()
    assert s.db_path == tmp_path / "a" / "b" / "waypoint.db"
    assert s.port == 9999


def test_default_data_dir_is_application_support():
    s = load_settings({"HOME": "/Users/x"})
    assert s.data_dir == Path("/Users/x/Library/Application Support/Waypoint")
    assert s.ui_dist.parts[-2:] == ("frontend", "dist")
    code = Path("/Users/x/Library/Application Support/Code/User/globalStorage/storage.json")
    assert s.vscode_storage == code  # N5; tests' own Settings leave it None


def test_failed_migration_leaves_schema_and_version_unchanged(tmp_path, monkeypatch):
    conn = connect(tmp_path / "w.db")
    migrate(conn)
    broken = "CREATE TABLE extra (x INTEGER); SELECT * FROM missing_table;"
    monkeypatch.setattr("waypoint.db.MIGRATIONS", [*MIGRATIONS, broken])
    with pytest.raises(sqlite3.OperationalError):
        migrate(conn)
    assert conn.execute("PRAGMA user_version").fetchone()[0] == len(MIGRATIONS)
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert "extra" not in names


def test_migration_3_keeps_window_rows(tmp_path):
    conn = connect(tmp_path / "w.db")
    conn.executescript("BEGIN;" + MIGRATIONS[0] + MIGRATIONS[1] + "PRAGMA user_version = 2; COMMIT;")
    conn.execute("INSERT INTO windows (wid, app, title, space, seen_ms) VALUES (7, 'Code', 't', 4, 1)")
    conn.commit()
    assert migrate(conn) == len(MIGRATIONS)
    row = conn.execute("SELECT wid, app, node_id, locked FROM windows").fetchone()
    assert tuple(row) == (7, "Code", None, 0)


def test_migration_12_forces_a_full_resync(tmp_path):
    conn = connect(tmp_path / "w.db")
    conn.executescript("BEGIN;" + "".join(MIGRATIONS[:11]) + "PRAGMA user_version = 11; COMMIT;")
    conn.execute("INSERT INTO mail_threads (thread_id, history_id) VALUES ('t1', '42')")
    conn.execute("INSERT INTO google_state (key, value) VALUES ('history_id', '900'), ('last_sync', '1')")
    conn.commit()
    assert migrate(conn) == len(MIGRATIONS)
    cols = "history_id, labels, last_id, mine_last, triage, triage_by, triage_id"
    row = conn.execute(f"SELECT {cols} FROM mail_threads").fetchone()
    assert tuple(row) == (None, "[]", None, 0, None, None, None)
    # No history ID: the next sync is a full one, which refetches every thread (all history IDs are gone).
    assert [r[0] for r in conn.execute("SELECT key FROM google_state")] == ["last_sync"]


def test_migration_13_forces_a_full_sync_for_primary_only(tmp_path):
    conn = connect(tmp_path / "w.db")
    conn.executescript("BEGIN;" + "".join(MIGRATIONS[:12]) + "PRAGMA user_version = 12; COMMIT;")
    conn.execute("INSERT INTO mail_threads (thread_id, history_id) VALUES ('t1', '42')")
    conn.execute("INSERT INTO google_state (key, value) VALUES ('history_id', '900'), ('last_sync', '1')")
    conn.commit()
    migrate(conn)
    # The next sync is a full one (it drops threads outside Primary); stored threads keep their history IDs.
    assert [r[0] for r in conn.execute("SELECT key FROM google_state")] == ["last_sync"]
    assert conn.execute("SELECT history_id FROM mail_threads").fetchone()[0] == "42"


def test_migration_14_drops_sender_rules(tmp_path):
    conn = connect(tmp_path / "w.db")
    conn.executescript("BEGIN;" + "".join(MIGRATIONS[:13]) + "PRAGMA user_version = 13; COMMIT;")
    conn.execute("INSERT INTO mail_rules (sender, label, created_ms) VALUES ('a@x.com', 'fyi', 1)")
    conn.execute(
        "INSERT INTO mail_threads (thread_id, last_id, triage, triage_by, triage_id) VALUES"
        " ('t1', 'm1', 'fyi', 'rule', 'm1'), ('t2', 'm2', 'reply', 'me', 'm2')"
    )
    conn.commit()
    migrate(conn)
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert "mail_rules" not in names
    # A thread a rule labeled waits for triage again; my own label stays.
    rows = conn.execute("SELECT thread_id, triage, triage_by, triage_id FROM mail_threads ORDER BY 1")
    assert [tuple(r) for r in rows] == [("t1", None, None, None), ("t2", "reply", "me", "m2")]


def test_events_stored_before_23_learn_their_series(tmp_path):
    c = connect(tmp_path / "old.db")
    for n, sql in enumerate(MIGRATIONS[:22], start=1):
        c.executescript(f"BEGIN;\n{sql}\nPRAGMA user_version = {n};\nCOMMIT;")
    ids = ["abc_20270119T140000Z", "abc_20270119", "plain", "under_score", "x_2027011"]
    c.executemany(
        "INSERT INTO events (calendar_id, id, summary, location, start, end, start_ms, end_ms, all_day,"
        " status, transparent, declined) VALUES ('c', ?, '', '', '', '', 0, 0, 0, 'confirmed', 0, 0)",
        [(i,) for i in ids],
    )
    c.commit()
    migrate(c)
    got = dict(c.execute("SELECT id, series FROM events").fetchall())
    assert got == {ids[0]: "abc", ids[1]: "abc", "plain": None, "under_score": None, "x_2027011": None}
    c.close()
