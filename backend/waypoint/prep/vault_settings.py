"""DEC8: where the Obsidian vault and its Prep folder are. PUT /api/prep/vault writes `obsidian_vault` and
`obsidian_folder` after `valid_vault` (the generic settings route refuses them). No environment read."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from pathlib import Path

DEFAULT_VAULT = "~/Documents/Obsidian Vault"
DEFAULT_FOLDER = "30 Prep/NeetCode 150"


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


def valid_vault(path: Path, data_dir: Path | None = None) -> bool:
    """A real Obsidian vault: resolves (symlinks followed) under the user's home, is not inside the Waypoint
    data dir, and has an `.obsidian` folder."""
    try:
        real = Path(path).expanduser().resolve()
        home = Path.home().resolve()
        if real == home or not real.is_relative_to(home):
            return False
        if data_dir is not None:
            data = Path(data_dir).resolve()
            if real == data or real.is_relative_to(data) or data.is_relative_to(real):
                return False
        return (real / ".obsidian").is_dir()
    except (OSError, RuntimeError):
        return False


def folder_in_vault(vault: Path, folder: str) -> bool:
    """The folder resolves to a folder strictly inside the vault."""
    try:
        top = Path(vault).resolve()
        root = (top / folder).resolve()
    except (OSError, RuntimeError):
        return False
    return root != top and root.is_relative_to(top)
