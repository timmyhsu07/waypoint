"""S1 (0.19): one read for everything on screen, in place of 38.

`GET /api/live` answers each group of the pages with the same bodies its own routes give, keyed by path, and
a version (a hash of them). A group whose version the page already has (`have=todos:1a2b…`) comes back
without its bodies. It asks the app's own routes in-process, so there is one source for every answer and the
old routes stay. It changes nothing: only GET routes are asked. A route that fails is left out of `parts`,
so only its own group shows as failed.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Annotated, Any
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Query, Request

NOTES_READ = 12
AT_ONCE = 8
WAIT_S = 8  # a route that hangs costs only its own group

Parts = dict[str, Any]
Read = Callable[..., Awaitable[None]]


async def _ask(request: Request, path: str) -> Any:
    """The JSON body this app's own GET `path` answers with, or None when it doesn't answer 200."""
    route, _, query = path.partition("?")
    scope = {
        k: v for k, v in request.scope.items() if k not in ("path_params", "endpoint", "route", "router")
    }
    scope |= {"method": "GET", "path": route, "raw_path": route.encode(), "query_string": query.encode()}
    status, body = 500, bytearray()

    async def receive() -> dict:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: dict) -> None:
        nonlocal status
        if message["type"] == "http.response.start":
            status = message["status"]
        elif message["type"] == "http.response.body":
            body.extend(message.get("body", b""))

    try:
        await asyncio.wait_for(request.app.router(scope, receive, send), WAIT_S)
        return json.loads(bytes(body)) if status == 200 else None
    except Exception:  # one broken route must not take the others down; its text may hold a title or a URL
        return None


async def _workspaces(read: Read, parts: Parts, **_: Any) -> None:
    await read("/api/workspaces", "/api/nodes", "/api/windows")
    await read(
        *(f"/api/workspaces/{w['id']}/items" for w in parts.get("/api/workspaces", [])),
        *(f"/api/nodes/{n['id']}/links" for n in parts.get("/api/nodes", [])),
    )


async def _week(read: Read, start: date | None, **_: Any) -> None:
    await read(f"/api/calendar/week?{f'start={start}&' if start else ''}days=7", "/api/calendar/hidden")


def note_paths(index: dict, open_note: str | None) -> list[str]:
    """This week's page, the open one, then the ones saved last: as `notePreviewPages` picks them."""
    rank = {index["week"]: 0} if open_note == index["week"] else {index["week"]: 0, open_note: 1}
    pages = sorted(index["pages"], key=lambda p: (rank.get(p["path"], 2), -p["mtime_ms"]))
    return [p["path"] for p in pages[:NOTES_READ]]


def _enc(path: str) -> str:
    return quote(path, safe="!'()*")  # as encodeURIComponent


async def _notes(read: Read, parts: Parts, note: str | None, **_: Any) -> None:
    await read("/api/notes", "/api/nodes")
    if (index := parts.get("/api/notes")) is None:
        return
    pages = [f"/api/notes/page?path={_enc(p)}" for p in note_paths(index, note)]
    await read(*pages)
    if first := next((p for p in pages if p in parts), None):
        await read(first.replace("/page?", "/history?"))


def _just(*paths: str) -> Callable[..., Awaitable[None]]:
    async def group(read: Read, **_: Any) -> None:
        await read(*paths)

    return group


GROUPS: dict[str, Callable[..., Awaitable[None]]] = {
    "workspaces": _workspaces,
    "todos": _just("/api/tasks?status=open", "/api/today", "/api/notes/dues"),
    "mail": _just("/api/mail?filter=all"),
    "week": _week,
    "notes": _notes,
    "prep": _just("/api/prep", "/api/practice", "/api/prep/sync/preview"),
    "models": _just("/api/models", "/api/models/usage?days=30"),
    "status": _just("/api/status", "/api/sync"),
    "internships": _just("/api/applications/story-check", "/api/applications/suggestions"),
    "tracks": _just("/api/spotify"),
    "timer": _just("/api/settings"),
}

router = APIRouter(prefix="/api")


@router.get("/live")
async def live(
    request: Request,
    group: Annotated[list[str] | None, Query(max_length=len(GROUPS))] = None,
    have: Annotated[list[str] | None, Query(max_length=len(GROUPS))] = None,
    start: date | None = None,
    note: Annotated[str | None, Query(max_length=300)] = None,
) -> dict:
    """The `group`s (all by default). `start` is the Monday of this week, `note` the open page."""
    names = group or list(GROUPS)
    if unknown := [g for g in names if g not in GROUPS]:
        raise HTTPException(422, f"No such group: {unknown[0][:40]}")
    known = dict(h.split(":", 1) for h in have or [] if ":" in h)
    gate = asyncio.Semaphore(AT_ONCE)
    asked: dict[str, asyncio.Task] = {}  # two groups that want one path share its answer

    async def one(path: str) -> Any:
        async with gate:
            return await _ask(request, path)

    async def load(name: str) -> tuple[str, dict]:
        parts: Parts = {}

        async def read(*paths: str) -> None:
            for p in paths:
                asked.setdefault(p, asyncio.create_task(one(p)))
            for p in paths:
                if (body := await asked[p]) is not None:
                    parts[p] = body

        await GROUPS[name](read, parts=parts, start=start, note=note)
        packed = json.dumps(parts, sort_keys=True, separators=(",", ":"))
        version = hashlib.sha256(packed.encode()).hexdigest()[:16]
        return name, {"version": version} | ({} if known.get(name) == version else {"parts": parts})

    return {"groups": dict(await asyncio.gather(*(load(g) for g in names)))}
