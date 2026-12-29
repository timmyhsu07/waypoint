"""The local API: health, settings, and the built UI. Listens on 127.0.0.1 only."""

# No `from __future__ import annotations` here: FastAPI resolves dependency annotations at runtime.

import asyncio
import json
from contextlib import asynccontextmanager
from typing import Annotated, Any

from fastapi import FastAPI, HTTPException, Path, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.trustedhost import TrustedHostMiddleware

from waypoint import (
    __version__,
    applications,
    calendar,
    google_auth,
    links,
    live,
    mail,
    nodes,
    note_dues,
    notes,
    practice,
    sheets,
    spotify,
    status,
    story,
    sync,
    sync_page,
    tabs,
    tasks,
    today,
    todo_pages,
    triage,
    windows,
    workspaces,
)
from waypoint.config import Settings, ensure_dirs, load_settings
from waypoint.db import connect, migrate
from waypoint.deps import Conn
from waypoint.google_auth import GoogleAuth
from waypoint.llm import accounts
from waypoint.llm.backends.anthropic_api import AnthropicApi
from waypoint.llm.backends.base import Backend
from waypoint.llm.backends.claude_cli import ClaudeCli
from waypoint.llm.backends.codex_cli import CodexCli
from waypoint.llm.backends.gemini_cli import GeminiCli
from waypoint.llm.backends.ollama import Ollama
from waypoint.llm.keychain import ANTHROPIC_ACCOUNT, Keychain, MemoryKeychain
from waypoint.llm.router import Router
from waypoint.prep import routes as prep
from waypoint.prep.leetcode import LeetCode

ALLOWED_ORIGINS = {
    "http://127.0.0.1:8787",
    "http://localhost:8787",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
}
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
# C5: mail HTML is sanitized in the UI; this backs it up. No script but the app's own, no inline handlers,
# images over https only (Load images), nothing fetched or posted anywhere but this server, no framing.
CSP = (
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; "
    "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
)
# The design gallery (/gallery/, sample data only, no API calls) previews its variants in iframes of itself,
# so its pages may be framed by this origin and no other. Every other response keeps frame-ancestors 'none'.
GALLERY_CSP = CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'")


def csp_for(path: str) -> str:
    return GALLERY_CSP if path.startswith("/gallery/") else CSP


MAX_SETTING_BYTES = 10_000
RESERVED_SETTING_PREFIXES = ("obsidian_", "prep_")
SettingKey = Annotated[str, Path(pattern=r"^[a-z][a-z0-9_]{0,39}$")]

UI_MISSING = """<!doctype html><title>Waypoint</title>
<p>The Waypoint UI is not built yet. Run <code>make build</code> in the repo, then reload.</p>"""


class SettingValue(BaseModel):
    value: Any


def create_app(
    settings: Settings | None = None,
    google: GoogleAuth | None = None,
    llm_backends: dict[str, Backend] | None = None,
    keychain: Keychain | MemoryKeychain | None = None,
) -> FastAPI:
    s = settings or load_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        ensure_dirs(s)
        conn = connect(s.db_path)
        try:
            migrate(conn)
            if s.sync:  # I4: box pages catch up with to dos changed while Waypoint was off
                await asyncio.to_thread(todo_pages.migrate_boxes, app.state.notes, app.state.notes_git)
                todo_pages.sync_all(conn, app.state.notes)
        finally:
            conn.close()
        task = asyncio.create_task(sync.loop(app.state.syncer)) if s.sync else None
        # I1: the notes folder's git repo, a commit every 5 minutes, and one at shutdown (off with the sync).
        notes_task = None
        if s.sync:
            await asyncio.to_thread(app.state.notes_git.ensure_repo)
            notes_task = asyncio.create_task(notes.loop(app.state.notes_git))
        practice_task = asyncio.create_task(practice.loop(s.db_path))
        yield
        practice_task.cancel()
        if task is not None:
            task.cancel()
        if notes_task is not None:
            notes_task.cancel()
            await asyncio.to_thread(app.state.notes_git.commit_if_dirty)

    app = FastAPI(title="Waypoint", version=__version__, lifespan=lifespan)
    app.state.settings = s
    app.state.tabs = tabs.TabHub()
    app.state.windows_pushed_ms = None  # O6: set by each PUT /api/windows
    app.state.spotify = None  # O14: the last push from Hammerspoon, memory only
    app.state.notes = notes.Notes(s.notes_dir)  # I1
    app.state.notes_git = notes.NotesGit(s.notes_dir)
    # G7: the zero2sudo story check's last counts, and how it downloads a frame (tests pass a fake).
    app.state.story = story.StoryCheck()
    app.state.story_fetch = story.fetch_frame
    app.state.google = google or google_auth.default_auth(s.data_dir)
    app.state.api_factory = google_auth.session_api
    app.state.sheets_factory = sheets.session_sheets  # G2: tests pass a fake Sheet
    # Both looked up per sync, so a test (or the demo) can swap them after the app is built.
    # C1 triage is off since 0.7 (Tim, 2026-12-12): a sync labels nothing and calls no model.
    app.state.triage = triage.Triager(lambda: app.state.llm)

    def daily_prep(conn) -> str:  # Y1: counts only, a note's name stays out of the run log
        return prep.sync_said(prep.sync_notes(conn, s.data_dir))

    app.state.syncer = sync.Syncer(
        s.db_path,
        lambda: app.state.google,
        lambda creds: app.state.api_factory(creds),
        daily=daily_prep,
    )
    # H1: a new problem's details come from LeetCode's public API; off with the sync (tests, the demo).
    app.state.leetcode = LeetCode() if s.sync else None
    # K8: the API key lives only in the Keychain, read for each call; tests and the demo pass a dict instead.
    app.state.keychain = keychain if keychain is not None else Keychain()
    backends = llm_backends or {
        "claude": ClaudeCli(s.claude_bin),
        "anthropic": AnthropicApi(lambda: app.state.keychain.read(ANTHROPIC_ACCOUNT)),
        "ollama": Ollama(),
        "chatgpt": CodexCli(s.codex_bin),
        "gemini": GeminiCli(s.gemini_bin),
    }
    app.state.llm = Router(
        lambda: connect(s.db_path),
        backends,
        daily_token_cap=s.daily_token_cap,
        api_daily_usd_cap=s.api_daily_usd_cap,
    )
    allowed_origins = ALLOWED_ORIGINS | {f"http://127.0.0.1:{s.port}", f"http://localhost:{s.port}"}

    @app.middleware("http")
    async def refuse_foreign_writes(request: Request, call_next):
        # Browsers send Origin on cross-site writes; Hammerspoon and curl send none.
        origin = request.headers.get("origin")
        if request.method not in SAFE_METHODS and origin is not None and origin not in allowed_origins:
            return JSONResponse({"error": "origin not allowed"}, status_code=403)
        return await call_next(request)

    @app.middleware("http")
    async def content_security_policy(request: Request, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = csp_for(request.url.path)
        # A page names its scripts by build: an old copy shows the old UI, or misses files a build removed.
        if response.headers.get("content-type", "").startswith("text/html"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    # Added last so it runs first: anything not addressed to this machine by name is refused.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.get("/health")
    def health(conn: Conn) -> dict:
        conn.execute("SELECT 1").fetchone()
        # O6: whether Hammerspoon pushed a window list since this start; its watchdog pushes one when not.
        windows = app.state.windows_pushed_ms is not None
        return {"ok": True, "version": __version__, "db": "ok", "windows": windows}

    @app.get("/api/settings")
    def get_settings(conn: Conn) -> dict:
        return {
            row["key"]: json.loads(row["value"]) for row in conn.execute("SELECT key, value FROM settings")
        }

    @app.put("/api/settings/{key}")
    def put_setting(key: SettingKey, body: SettingValue, conn: Conn) -> dict:
        if key.startswith(RESERVED_SETTING_PREFIXES):  # the vault path and write-back have their own routes
            raise HTTPException(status_code=403, detail="set through its own route")
        encoded = json.dumps(body.value)
        if len(encoded.encode()) > MAX_SETTING_BYTES:
            raise HTTPException(status_code=413, detail=f"value over {MAX_SETTING_BYTES} bytes")
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, encoded),
        )
        conn.commit()
        return {"key": key, "value": body.value}

    app.include_router(windows.router)
    app.include_router(nodes.router)
    app.include_router(links.router)
    app.include_router(tabs.router)
    app.include_router(google_auth.router)
    app.include_router(sync.router)
    app.include_router(mail.router)
    app.include_router(triage.router)
    app.include_router(calendar.router)
    app.include_router(tasks.router)
    app.include_router(today.router)
    app.include_router(accounts.router)
    app.include_router(prep.router)
    app.include_router(practice.router)
    app.include_router(workspaces.router)
    app.include_router(applications.router)
    app.include_router(story.router)
    app.include_router(sheets.router)
    app.include_router(status.router)
    app.include_router(sync_page.router)
    app.include_router(spotify.router)
    app.include_router(notes.router)
    app.include_router(note_dues.router)
    app.include_router(live.router)

    if (s.ui_dist / "index.html").is_file():
        app.mount("/", StaticFiles(directory=s.ui_dist, html=True), name="ui")
    else:

        @app.get("/", response_class=HTMLResponse)
        def ui_missing() -> str:
            return UI_MISSING

    return app
