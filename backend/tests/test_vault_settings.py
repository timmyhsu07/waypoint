import json
from pathlib import Path

from waypoint.prep.vault_settings import vault_settings


def put(conn, key, value):
    conn.execute("INSERT INTO settings (key, value) VALUES (?, ?)", (key, json.dumps(value)))
    conn.commit()


def test_defaults(conn):
    v = vault_settings(conn)
    assert v.vault == Path("~/Technicals").expanduser() and v.folder == "NeetCode 150"


def test_overrides(conn, monkeypatch):
    monkeypatch.setenv("HOME", "/nowhere")
    put(conn, "obsidian_vault", "~/Notes")
    put(conn, "obsidian_folder", "Prep")
    v = vault_settings(conn)
    assert v.vault == Path("~/Notes").expanduser() and v.folder == "Prep"
