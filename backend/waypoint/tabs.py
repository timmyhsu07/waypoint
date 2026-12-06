"""L2, L3: Chrome tabs, reported by the Waypoint extension (extension/) over one WebSocket.

The extension sends the whole tab list each time a tab changes; the backend keeps it in memory only
(never in SQLite, never in a log) and the extension resends it on every connect. Only the extension
may open the socket: its Origin must be chrome-extension://<Settings.extension_id>. The switcher's focus
and close requests, and the pages' show requests (Gmail for Original, C6; Google Calendar, B4), are relayed
over the same socket, and each waits for the extension's answer.
"""

import asyncio
import itertools
import json
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, ValidationError, field_validator

MAX_TITLE = 500
MAX_URL = 2000
MAX_TABS = 5000
NOT_CONNECTED = "Chrome extension not connected"
NO_ANSWER = "Chrome did not answer"
POLICY_VIOLATION = 1008
REPLACED = 4000


class TabIn(BaseModel):
    id: int
    window_id: int
    index: int = 0
    title: str = ""
    url: str = ""
    active: bool = False
    pinned: bool = False
    audible: bool = False
    last_accessed: float | None = None  # ms since the epoch (Chrome's tab.lastAccessed)
    group_id: int = -1  # Chrome's tab group, -1 for none (an extension from before groups sends none)

    @field_validator("title", mode="before")
    @classmethod
    def _clip_title(cls, v: Any) -> Any:
        return v[:MAX_TITLE] if isinstance(v, str) else v

    @field_validator("url", mode="before")
    @classmethod
    def _clip_url(cls, v: Any) -> Any:
        return v[:MAX_URL] if isinstance(v, str) else v


class GroupIn(BaseModel):
    id: int
    title: str = ""
    color: str = ""
    collapsed: bool = False

    @field_validator("title", mode="before")
    @classmethod
    def _clip_title(cls, v: Any) -> Any:
        return v[:MAX_TITLE] if isinstance(v, str) else v


class TabList(BaseModel):
    type: Literal["tabs"]
    tabs: list[TabIn] = Field(max_length=MAX_TABS)
    groups: list[GroupIn] = Field(default=[], max_length=MAX_TABS)
    session: str | None = Field(default=None, max_length=100)  # this Chrome session's id, from the extension


def _order(t: TabIn) -> tuple:
    # Most recently used first; tabs Chrome hasn't stamped go last, in window and strip order.
    return (t.last_accessed is None, -(t.last_accessed or 0), t.window_id, t.index)


class TabHub:
    """The one extension connection and the tabs it last reported."""

    def __init__(self, timeout_s: float = 2.0) -> None:
        self.timeout_s = timeout_s
        self._ws: WebSocket | None = None
        self._tabs: list[TabIn] = []
        self._groups: list[GroupIn] = []
        self._session: str | None = None
        self._ids = itertools.count(1)
        self._waiting: dict[int, asyncio.Future] = {}

    @property
    def connected(self) -> bool:
        return self._ws is not None

    def tabs(self) -> list[dict]:
        return [t.model_dump() for t in sorted(self._tabs, key=_order)]

    @property
    def session(self) -> str | None:
        """The Chrome session the tab list came from; window ids mean something only within it."""
        return self._session

    def groups(self) -> list[dict]:
        return [g.model_dump() for g in self._groups]

    def window_ids(self) -> set[int]:
        """The Chrome windows that have tabs, as last reported."""
        return {t.window_id for t in self._tabs}

    async def attach(self, ws: WebSocket) -> None:
        old, self._ws, self._tabs, self._groups, self._session = self._ws, ws, [], [], None
        if old is not None:
            try:
                await old.close(code=REPLACED)
            except RuntimeError:
                pass  # already closing

    def detach(self, ws: WebSocket) -> None:
        if self._ws is ws:
            self._ws, self._tabs, self._groups, self._session = None, [], [], None
            for fut in self._waiting.values():
                if not fut.done():
                    fut.set_exception(HTTPException(503, NOT_CONNECTED))
            self._waiting.clear()

    def store(
        self, tabs: list[TabIn], groups: list[GroupIn] | None = None, session: str | None = None
    ) -> None:
        self._tabs, self._groups, self._session = tabs, groups or [], session

    async def send(self, msg: dict) -> None:
        if self._ws is None:
            raise HTTPException(503, NOT_CONNECTED)
        await self._ws.send_json(msg)

    async def request(self, kind: str, timeout_s: float | None = None, **payload: Any) -> dict:
        """Asks the extension to focus or close a tab, show a Google page, or open or park a workspace's tabs;
        returns its answer. Waits timeout_s (default self.timeout_s). Raises HTTPException 503 (not
        connected), 504 (no answer) or 404 (its reason)."""
        n = next(self._ids)
        fut: asyncio.Future = asyncio.get_running_loop().create_future()
        self._waiting[n] = fut
        try:
            await self.send({"type": kind, "id": n, **payload})
            try:
                answer = await asyncio.wait_for(fut, timeout_s or self.timeout_s)
            except TimeoutError:
                raise HTTPException(504, NO_ANSWER) from None
        finally:
            self._waiting.pop(n, None)
        if not answer.get("ok"):
            raise HTTPException(404, str(answer.get("error") or "Tab is gone"))
        if kind == "close":
            self._tabs = [t for t in self._tabs if t.id != payload.get("tab_id")]
        return answer

    def answer(self, msg: dict) -> None:
        n = msg.get("id")
        fut = self._waiting.get(n) if isinstance(n, int) else None
        if fut is not None and not fut.done():
            fut.set_result(msg)


router = APIRouter(prefix="/api/tabs")


def _hub(app: Any) -> TabHub:
    return app.state.tabs


@router.get("")
def get_tabs(request: Request) -> dict:
    hub = _hub(request.app)
    return {"connected": hub.connected, "tabs": hub.tabs()}


@router.post("/extension/reload", status_code=202)
async def reload_extension(request: Request) -> dict:
    """Makes the extension reload itself from disk, after editing extension/."""
    await _hub(request.app).send({"type": "reload"})
    return {"sent": True}


@router.post("/{tab_id}/focus")
async def focus_tab(tab_id: int, request: Request) -> dict:
    """Makes the tab active and its window key in Chrome; the page then has Hammerspoon activate Chrome."""
    await _hub(request.app).request("focus", tab_id=tab_id)
    return {"ok": True}


@router.post("/{tab_id}/close")
async def close_tab(tab_id: int, request: Request) -> dict:
    await _hub(request.app).request("close", tab_id=tab_id)
    return {"ok": True}


@router.websocket("/ws")
async def extension_socket(ws: WebSocket) -> None:
    expected = f"chrome-extension://{ws.app.state.settings.extension_id}"
    if ws.headers.get("origin") != expected:
        await ws.close(code=POLICY_VIOLATION)
        return
    await ws.accept()
    hub = _hub(ws.app)
    await hub.attach(ws)
    try:
        while True:
            try:
                msg = json.loads(await ws.receive_text())
            except json.JSONDecodeError:
                continue
            if not isinstance(msg, dict):
                continue
            if msg.get("type") == "tabs":
                try:
                    tab_list = TabList.model_validate(msg)
                except ValidationError:
                    continue
                tabs = tab_list.tabs
                hub.store(tabs, tab_list.groups, tab_list.session)
                await ws.send_json({"type": "ack", "tabs": len(tabs)})
            elif msg.get("type") == "result":
                hub.answer(msg)
    except WebSocketDisconnect:
        pass
    finally:
        hub.detach(ws)
