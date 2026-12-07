"""N5 pointers: what reopens a Closed window. Only file, http and https URLs are kept, and for Obsidian an
obsidian://open URL."""

import json
import re
from collections.abc import Sequence
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

SCHEMES = {"file", "http", "https"}
VSCODE = "com.microsoft.VSCode"
SEPARATOR = " — "  # VS Code's title separator: "context.py — RealTorch"
OBSIDIAN = "md.obsidian"
# Obsidian's title: "<note> - <vault> - Obsidian v1.7.7"; a note's name may hold " - " itself.
_OBSIDIAN_TITLE = re.compile(r"^(.*\S) - Obsidian v?\d[\d.]*$")

_folders_cache: dict[Path, tuple[int, list[str]]] = {}


def vscode_folders(path: Path | None) -> list[str]:
    """The file:// folders VS Code has open (backupWorkspaces, kept current while it runs), then those of its
    last session (windowsState, written when it quits), each once. Read again only when the file changes;
    [] when it is missing or not what VS Code writes."""
    if path is None:
        return []
    try:
        mtime = path.stat().st_mtime_ns
        cached = _folders_cache.get(path)
        if cached and cached[0] == mtime:
            return cached[1]
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return []
    found: list = []
    if isinstance(data, dict):
        backup = data.get("backupWorkspaces")
        if isinstance(backup, dict) and isinstance(backup.get("folders"), list):
            found += [f.get("folderUri") for f in backup["folders"] if isinstance(f, dict)]
        state = data.get("windowsState")
        if isinstance(state, dict):
            windows = [state.get("lastActiveWindow")]
            if isinstance(state.get("openedWindows"), list):
                windows += state["openedWindows"]
            found += [w.get("folder") for w in windows if isinstance(w, dict)]
    out = list(dict.fromkeys(u for u in found if isinstance(u, str) and u.startswith("file:///")))
    _folders_cache[path] = (mtime, out)
    return out


def _vscode_pointer(title: str, projects_dir: Path | None, folders: Sequence[str]) -> str | None:
    """The folder a VS Code title names: one VS Code has open first, then one in the projects folder."""
    parts = title.split(SEPARATOR)
    names = [p.strip() for p in reversed(parts[1:] or parts)]
    names = [n for n in names if n and n not in {".", ".."} and "/" not in n]
    for name in names:
        for uri in folders:
            path = Path(unquote(urlsplit(uri).path))
            if path.name == name and path.is_dir():
                return uri
    if projects_dir is not None:
        for name in names:
            if (projects_dir / name).is_dir():
                return (projects_dir / name).as_uri()
    return None


def _obsidian_pointer(title: str) -> str | None:
    """obsidian://open on the title's vault, and on its note when the title names one."""
    m = _OBSIDIAN_TITLE.match(title)
    if not m:
        return None
    note, _, vault = m.group(1).rpartition(" - ")
    if not vault.strip():
        return None
    url = "obsidian://open?vault=" + quote(vault, safe="")
    return url + "&file=" + quote(note, safe="") if note.strip() else url


def pointer_for(
    bundle_id: str | None,
    title: str,
    document: str | None,
    projects_dir: Path | None,
    folders: Sequence[str] = (),
) -> str | None:
    """A URL that reopens this window, or None.

    Chrome and native document apps expose one as AXDocument (Chrome: the front tab's URL). Electron apps
    expose an empty string, so a VS Code window points at the project folder its title names (`folders`:
    vscode_folders()), and an Obsidian window at the vault and note its title names.
    """
    if document:
        try:
            scheme = urlsplit(document).scheme.lower()
        except ValueError:
            scheme = ""
        if scheme in SCHEMES:
            return document
    if bundle_id == VSCODE:
        return _vscode_pointer(title, projects_dir, folders)
    if bundle_id == OBSIDIAN:
        return _obsidian_pointer(title)
    return None
