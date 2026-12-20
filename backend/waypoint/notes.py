"""I1 Notes: markdown pages as plain files in <data dir>/notes, a local git repo that gets a commit at most
every 5 minutes (and at shutdown), and a page per ISO week (week/2026-w49.md).

Every path is checked twice: its shape (1-3 names of letters, digits, space, _ . -, the last ending .md) and
where it resolves (inside the folder, so no symlink leads out). Writes are atomic (a temp file, then
os.replace) and a save names the version it started from, so a page changed outside Waypoint is never
overwritten. Page names and text are personal: nothing here logs them.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import asyncio
import hashlib
import logging
import os
import re
import subprocess
import tempfile
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError

log = logging.getLogger(__name__)

MAX_BYTES = 1_000_000
# A save's whole request: a 1 MB page as JSON takes at most 6 bytes a byte (\u0001), plus its path and base.
MAX_BODY = 6 * MAX_BYTES + 4096
COMMIT_EVERY_S = 300
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 _.-]{0,59}$")
GITIGNORE = ".*.tmp\n.DS_Store\n"


class BadPath(ValueError):
    pass


class Exists(Exception):
    pass


class Stale(Exception):
    def __init__(self, version: str):
        super().__init__("changed")
        self.version = version


def valid_path(p: str) -> bool:
    parts = p.split("/")
    if not 1 <= len(parts) <= 4 or not parts[-1].endswith(".md") or parts[-1] == ".md":
        return False
    return all(NAME.match(part) and part != ".." for part in parts)


def week_path(d: date) -> str:
    year, week, _ = d.isocalendar()
    return f"week/{year}-w{week:02d}.md"


def _md(d: date) -> str:
    return f"{d:%b} {d.day}"


def week_template(d: date) -> str:
    monday = d - timedelta(days=d.weekday())
    return f"# Week {d.isocalendar()[1]} · {_md(monday)} – {_md(monday + timedelta(days=6))}\n\n"


def _version(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class Notes:
    def __init__(self, root: Path):
        self.root = root

    def _file(self, path: str) -> Path:
        if not valid_path(path):
            raise BadPath(path)
        full = self.root / path
        root = self.root.resolve()
        resolved = full.resolve()
        if resolved != root and root not in resolved.parents:
            raise BadPath(path)
        # A symlink inside the folder that points back in is still refused: one place per page.
        parents = [self.root / p for p in Path(path).parents if p != Path(".")]
        if full.is_symlink() or any(p.is_symlink() for p in parents):
            raise BadPath(path)
        return full

    def list(self) -> list[dict]:
        if not self.root.is_dir():
            return []
        pages = []
        for f in self.root.rglob("*.md"):
            rel = f.relative_to(self.root).as_posix()
            if rel.startswith(".git/") or not valid_path(rel):
                continue
            try:
                self._file(rel)
                st = f.stat()
            except (BadPath, OSError):
                continue
            pages.append({"path": rel, "bytes": st.st_size, "mtime_ms": int(st.st_mtime * 1000)})
        return sorted(pages, key=lambda p: p["path"])

    def read(self, path: str) -> dict:
        data = self._file(path).read_bytes()
        return {"path": path, "text": data.decode("utf-8", errors="replace"), "version": _version(data)}

    def _put(self, full: Path, data: bytes) -> str:
        if len(data) > MAX_BYTES:
            raise ValueError(f"over {MAX_BYTES} bytes")
        full.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=full.parent, prefix=".", suffix=".tmp")
        try:
            with os.fdopen(fd, "wb") as fh:
                fh.write(data)
            os.replace(tmp, full)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise
        return _version(data)

    def write(self, path: str, text: str, base: str) -> str:
        """Saves over the version `base`; a page deleted outside Waypoint comes back with this text."""
        full = self._file(path)
        data = text.encode()
        if len(data) > MAX_BYTES:
            raise ValueError(f"over {MAX_BYTES} bytes")
        if full.exists():
            now = _version(full.read_bytes())
            if now != base:
                raise Stale(now)
        return self._put(full, data)

    def create(self, path: str, text: str = "") -> str:
        full = self._file(path)
        if full.exists():
            raise Exists(path)
        return self._put(full, text.encode())

    def delete(self, path: str) -> None:
        self._file(path).unlink()

    def ensure_week(self, d: date) -> tuple[str, bool]:
        path = week_path(d)
        try:
            self.create(path, week_template(d))
        except Exists:
            return path, False
        return path, True


WIKI = re.compile(r"\[\[([^\]\n]{1,120})\]\]")


def backlinks(notes: Notes, path: str) -> list[str]:
    """I2: the other pages holding [[<name>]] or [[<path without .md>]] for this page, any case."""
    stem = path.rsplit("/", 1)[-1][:-3].lower()
    names = {stem, path[:-3].lower()}
    found = []
    for page in notes.list():
        if page["path"] == path or page["bytes"] > MAX_BYTES:
            continue
        try:
            text = notes.read(page["path"])["text"]
        except (BadPath, OSError):
            continue
        if any(m.strip().lower() in names for m in WIKI.findall(text)):
            found.append(page["path"])
    return found


class NotesGit:
    """The notes folder as a git repo. Without a working git, `ok` is False and pages still save."""

    def __init__(self, root: Path, git: str = "git"):
        self.root = root
        self.git = git
        self.ok = False
        self.last_commit_ms: int | None = None

    def _run(self, *args: str) -> subprocess.CompletedProcess | None:
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env["GIT_TERMINAL_PROMPT"] = "0"
        try:
            r = subprocess.run(
                [self.git, "-C", str(self.root), *args],
                capture_output=True,
                text=True,
                timeout=30,
                env=env,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired):
            return None
        return r if r.returncode == 0 else None

    def ensure_repo(self) -> bool:
        try:
            self.root.mkdir(parents=True, exist_ok=True)
        except OSError:
            self.ok = False
            return False
        if (self.root / ".git").is_dir():
            self.ok = self._run("rev-parse", "--git-dir") is not None
        else:
            self.ok = self._run("init", "-q") is not None
            if self.ok and not (self.root / ".gitignore").exists():
                (self.root / ".gitignore").write_text(GITIGNORE)
        if self.ok and self.last_commit_ms is None:
            r = self._run("log", "-1", "--format=%ct")
            if r is not None and r.stdout.strip().isdigit():
                self.last_commit_ms = int(r.stdout.strip()) * 1000
        return self.ok

    def history(self, path: str, limit: int = 5) -> dict:
        """Commit times (seconds to ms) of one page, newest first. Read only: never inits a repo."""
        none = {"ok": False, "count": 0, "last_ms": None, "recent": []}
        if not (self.root / ".git").is_dir():
            return none
        r = self._run("log", "--follow", "--format=%ct", "--", path)
        if r is None:
            return none
        times = [int(t) * 1000 for t in r.stdout.split() if t.isdigit()]
        return {
            "ok": True,
            "count": len(times),
            "last_ms": times[0] if times else None,
            "recent": times[:limit],
        }

    def mv(self, src: str, dst: str) -> bool:
        """git mv of a tracked page; False (nothing moved) when not a repo or not tracked."""
        if not self.ensure_repo():
            return False
        return self._run("mv", "--", src, dst) is not None

    def commit_if_dirty(self) -> bool:
        if not self.ensure_repo():
            return False
        status = self._run("status", "--porcelain")
        if status is None or not status.stdout.strip():
            return False
        if self._run("add", "-A") is None:
            return False
        message = f"Notes {datetime.now():%Y-%m-%d %H:%M}"
        done = self._run(
            "-c",
            "user.name=Waypoint",
            "-c",
            "user.email=waypoint@localhost",
            "-c",
            "commit.gpgsign=false",
            "-c",
            "core.hooksPath=/dev/null",
            "commit",
            "-q",
            "-m",
            message,
        )
        if done is None:
            log.warning("notes commit failed")
            return False
        self.last_commit_ms = int(time.time() * 1000)
        return True


async def loop(git: NotesGit, every_s: float = COMMIT_EVERY_S) -> None:
    while True:
        await asyncio.sleep(every_s)
        try:
            await asyncio.to_thread(git.commit_if_dirty)
        except Exception:
            log.exception("notes commit loop")


router = APIRouter(prefix="/api/notes")

PathQuery = Annotated[str, Query(max_length=200)]


def _today() -> date:
    return datetime.now().astimezone().date()


def _notes(request: Request) -> Notes:
    return request.app.state.notes


def _call(fn, *args):
    try:
        return fn(*args)
    except BadPath:
        raise HTTPException(status_code=422, detail="bad page path") from None
    except (FileNotFoundError, IsADirectoryError, NotADirectoryError):
        raise HTTPException(status_code=404, detail="no such page") from None
    except Exists:
        raise HTTPException(status_code=409, detail="exists") from None
    except ValueError:
        raise HTTPException(status_code=413, detail=f"page over {MAX_BYTES} bytes") from None


async def _capped_body(request: Request) -> bytes:
    """The request body, refused with 413 once it passes MAX_BODY, before any of it is parsed."""
    too_big = HTTPException(status_code=413, detail=f"page over {MAX_BYTES} bytes")
    length = request.headers.get("content-length", "")
    if length.isdigit() and int(length) > MAX_BODY:
        raise too_big
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_BODY:
            raise too_big
        chunks.append(chunk)
    return b"".join(chunks)


CappedBody = Annotated[bytes, Depends(_capped_body)]


def _parse[M: BaseModel](model: type[M], raw: bytes) -> M:
    try:
        return model.model_validate_json(raw)
    except ValidationError:
        raise HTTPException(status_code=422, detail="bad page body") from None


class PageSave(BaseModel):
    path: str = Field(max_length=200)
    text: str
    base: str = Field(max_length=64)


class PageNew(BaseModel):
    path: str = Field(max_length=200)
    text: str = ""


@router.get("")
def list_notes(request: Request) -> dict:
    git: NotesGit = request.app.state.notes_git
    return {
        "pages": _notes(request).list(),
        "week": week_path(_today()),
        "git": {"ok": git.ok, "last_commit_ms": git.last_commit_ms},
    }


@router.post("/week")
def ensure_week(request: Request) -> dict:
    path, created = _call(_notes(request).ensure_week, _today())
    return {"path": path, "created": created}


@router.get("/page")
def read_page(request: Request, path: PathQuery) -> dict:
    page = _call(_notes(request).read, path)
    return page | {"backlinks": backlinks(_notes(request), path)}


@router.get("/history")
def page_history(request: Request, path: PathQuery) -> dict:
    _call(_notes(request)._file, path)
    return request.app.state.notes_git.history(path)


@router.get("/recent")
def recent_pages(request: Request) -> dict:
    pages = sorted(_notes(request).list(), key=lambda p: p["mtime_ms"], reverse=True)[:8]
    return {"pages": [{"path": p["path"], "mtime_ms": p["mtime_ms"]} for p in pages]}


@router.put("/page")
def save_page(request: Request, raw: CappedBody):
    body = _parse(PageSave, raw)
    try:
        version = _call(_notes(request).write, body.path, body.text, body.base)
    except Stale as e:
        return JSONResponse({"detail": "changed", "version": e.version}, status_code=409)
    return {"version": version}


@router.post("/page", status_code=201)
def new_page(request: Request, raw: CappedBody) -> dict:
    body = _parse(PageNew, raw)
    return {"path": body.path, "version": _call(_notes(request).create, body.path, body.text)}


@router.delete("/page", status_code=204)
def delete_page(request: Request, path: PathQuery) -> Response:
    _call(_notes(request).delete, path)
    return Response(status_code=204)
