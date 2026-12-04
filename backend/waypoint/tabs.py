"""L2: Chrome tabs, reported by the Waypoint extension (extension/) over one WebSocket.

The extension sends the whole tab list each time a tab changes; the backend keeps it in memory only
(never in SQLite, never in a log) and the extension resends it on every connect. Only the extension
may open the socket: its Origin must be chrome-extension://<Settings.extension_id>.
"""

import json
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, ValidationError, field_validator

MAX_TITLE = 500
MAX_URL = 2000
MAX_TABS = 5000
NOT_CONNECTED = "Chrome extension not connected"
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

    @field_validator("title", mode="before")
    @classmethod
    def _clip_title(cls, v: Any) -> Any:
        return v[:MAX_TITLE] if isinstance(v, str) else v

    @field_validator("url", mode="before")
    @classmethod
    def _clip_url(cls, v: Any) -> Any:
        return v[:MAX_URL] if isinstance(v, str) else v


class TabList(BaseModel):
    type: Literal["tabs"]
    tabs: list[TabIn] = Field(max_length=MAX_TABS)


def _order(t: TabIn) -> tuple:
    # Most recently used first; tabs Chrome hasn't stamped go last, in window and strip order.
    return (t.last_accessed is None, -(t.last_accessed or 0), t.window_id, t.index)


class TabHub:
    """The one extension connection and the tabs it last reported."""

    def __init__(self, timeout_s: float = 2.0) -> None:
        self.timeout_s = timeout_s
        self._ws: WebSocket | None = None
        self._tabs: list[TabIn] = []

    @property
    def connected(self) -> bool:
        return self._ws is not None

    def tabs(self) -> list[dict]:
        return [t.model_dump() for t in sorted(self._tabs, key=_order)]

    async def attach(self, ws: WebSocket) -> None:
        old, self._ws, self._tabs = self._ws, ws, []
        if old is not None:
            try:
                await old.close(code=REPLACED)
            except RuntimeError:
                pass  # already closing

    def detach(self, ws: WebSocket) -> None:
        if self._ws is ws:
            self._ws, self._tabs = None, []

    def store(self, tabs: list[TabIn]) -> None:
        self._tabs = tabs

    async def send(self, msg: dict) -> None:
        if self._ws is None:
            raise HTTPException(503, NOT_CONNECTED)
        await self._ws.send_json(msg)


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
                    tabs = TabList.model_validate(msg).tabs
                except ValidationError:
                    continue
                hub.store(tabs)
                await ws.send_json({"type": "ack", "tabs": len(tabs)})
    except WebSocketDisconnect:
        pass
    finally:
        hub.detach(ws)
