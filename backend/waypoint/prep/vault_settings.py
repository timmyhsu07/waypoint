"""DEC8: where the Obsidian vault and its Prep folder are. Read only: the generic PUT /api/settings/{key}
writes `obsidian_vault` and `obsidian_folder`. Never reads the environment."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from pathlib import Path

DEFAULT_VAULT = "~/Technicals"
DEFAULT_FOLDER = "NeetCode 150"


@dataclass(frozen=True)
class VaultSettings:
    vault: Path
    folder: str


def _setting(conn: sqlite3.Connection, key: str, default: str) -> str:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    if row is None:
        return default
    try:
        value = json.loads(row[0])
    except json.JSONDecodeError:
        return default
    return value if isinstance(value, str) and value.strip() else default


def vault_settings(conn: sqlite3.Connection) -> VaultSettings:
    return VaultSettings(
        vault=Path(_setting(conn, "obsidian_vault", DEFAULT_VAULT)).expanduser(),
        folder=_setting(conn, "obsidian_folder", DEFAULT_FOLDER),
    )
