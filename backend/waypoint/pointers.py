"""N5 pointers: what reopens a Closed window. Only file, http and https URLs are kept."""

from pathlib import Path
from urllib.parse import urlsplit

SCHEMES = {"file", "http", "https"}
VSCODE = "com.microsoft.VSCode"
SEPARATOR = " — "  # VS Code's title separator: "context.py — RealTorch"


def pointer_for(
    bundle_id: str | None, title: str, document: str | None, projects_dir: Path | None
) -> str | None:
    """A URL that reopens this window, or None.

    Chrome and native document apps expose one as AXDocument (Chrome: the front tab's URL). Electron
    apps expose an empty string, so a VS Code window points at the project folder its title names.
    """
    if document:
        try:
            scheme = urlsplit(document).scheme.lower()
        except ValueError:
            scheme = ""
        if scheme in SCHEMES:
            return document
    if bundle_id == VSCODE and projects_dir is not None:
        for part in reversed(title.split(SEPARATOR)[1:]):
            name = part.strip()
            if name and name not in {".", ".."} and "/" not in name and (projects_dir / name).is_dir():
                return (projects_dir / name).as_uri()
    return None
