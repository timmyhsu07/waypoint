"""Settings: where Waypoint keeps its data, which port it serves, the daily token cap."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    db_path: Path
    ui_dist: Path
    host: str = "127.0.0.1"
    port: int = 8787
    daily_token_cap: int = 300_000
    # Z16: estimated Anthropic API dollars a day before the router stops using the API.
    api_daily_usd_cap: float = 0.25
    claude_bin: str = "claude"
    # K12: the Codex CLI, for ChatGPT; found on PATH or where npm and Homebrew put it.
    codex_bin: str = "codex"
    # K13: the Gemini CLI, for Gemini on my Google login; found the same way.
    gemini_bin: str = "gemini"
    # Where my projects live (N11); a VS Code window whose title names a folder here reopens it (N5).
    projects_dir: Path = Path.home() / "Programming"
    # N5: VS Code's own state file; the folders it has open point its windows. None reads nothing (tests).
    vscode_storage: Path | None = None
    # The Chrome extension's ID, pinned by the "key" in extension/manifest.json; only it may open the tab
    # socket (L2).
    extension_id: str = "mllefkbpcjkionhanmkmmhkijcglmhkj"
    # The Google sync loop (O1); WAYPOINT_SYNC=0 turns it off (tests, the demo server).
    sync: bool = True

    @property
    def notes_dir(self) -> Path:
        """I1: the Notes pages, a local git repo."""
        return self.data_dir / "notes"


# N5: VS Code's state file, under the home folder.
VSCODE_STATE = Path("Library/Application Support/Code/User/globalStorage/storage.json")


def load_settings(env: Mapping[str, str] = os.environ) -> Settings:
    home = Path(env.get("HOME") or Path.home())
    projects = env.get("WAYPOINT_PROJECTS_DIR")
    if env.get("WAYPOINT_DATA_DIR"):
        data_dir = Path(env["WAYPOINT_DATA_DIR"])
    else:
        data_dir = home / "Library" / "Application Support" / "Waypoint"
    return Settings(
        data_dir=data_dir,
        db_path=data_dir / "waypoint.db",
        ui_dist=REPO_ROOT / "frontend" / "dist",
        port=int(env.get("WAYPOINT_PORT", 8787)),
        daily_token_cap=int(env.get("WAYPOINT_DAILY_TOKEN_CAP", 300_000)),
        api_daily_usd_cap=float(env.get("WAYPOINT_API_DAILY_USD", 0.25)),
        claude_bin=env.get("WAYPOINT_CLAUDE_BIN") or "claude",
        codex_bin=env.get("WAYPOINT_CODEX_BIN") or "codex",
        gemini_bin=env.get("WAYPOINT_GEMINI_BIN") or "gemini",
        projects_dir=Path(projects) if projects else home / "Programming",
        vscode_storage=home / VSCODE_STATE,
        sync=env.get("WAYPOINT_SYNC", "1") != "0",
    )


def ensure_dirs(s: Settings) -> None:
    s.data_dir.mkdir(parents=True, exist_ok=True)
