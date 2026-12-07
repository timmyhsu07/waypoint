"""O14 Now playing: what Spotify plays, pushed by Hammerspoon (hammerspoon/waypoint/spotify.lua) and read
by the Map's 09 Now playing panel.

The state lives in memory only (app.state.spotify): never in SQLite, never logged. Track names are personal.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import time
from typing import Annotated, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api")

Text = Annotated[str, Field(max_length=300)]
Seconds = Annotated[float, Field(ge=0, le=86_400)]


class SpotifyPush(BaseModel):
    installed: bool
    state: Literal["playing", "paused", "closed"]
    title: Text | None = None
    artist: Text | None = None
    album: Text | None = None
    position_s: Seconds | None = None
    duration_s: Seconds | None = None


@router.get("/spotify")
def get_spotify(request: Request) -> dict:
    return request.app.state.spotify or {"state": "unknown"}


@router.put("/spotify")
def put_spotify(body: SpotifyPush, request: Request) -> dict:
    request.app.state.spotify = body.model_dump() | {"at_ms": int(time.time() * 1000)}
    return {"ok": True}
