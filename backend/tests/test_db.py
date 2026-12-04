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
