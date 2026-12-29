"""The Map's right panels: the run log's last rows for Log (O12, 11), and Status (O6, 10): how fresh the
Google sync is, when Hammerspoon last pushed the windows, whether the Chrome extension is connected, and
whether a model can be called.

Each row is the run log's own text (a result such as "3 threads changed", or a classified error), which is
already safe to log; nothing here reads mail, tabs or windows.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

from typing import Annotated

from fastapi import APIRouter, Query, Request

from waypoint.deps import Conn
from waypoint.google_api import get_state
from waypoint.sync import stale_ms

router = APIRouter(prefix="/api")


@router.get("/runs")
def recent_runs(conn: Conn, limit: Annotated[int, Query(ge=1, le=20)] = 6) -> dict:
    rows = conn.execute(
        """SELECT ts, job, feature_id, model, tokens_in + tokens_out + cache_read + cache_write AS tokens,
                  result, error
           FROM runs ORDER BY id DESC LIMIT ?""",
        (limit,),
    ).fetchall()
    return {"runs": [dict(r) | {"ok": r["error"] is None} for r in rows]}


def _model(providers: list[dict]) -> dict:
    """Claude Pro when it can be called; else its cooldown, or the first other account that can be."""
    pro = next((p for p in providers if p["id"] == "claude"), None)
    if pro and pro["connected"] and not pro["cooldown"]:
        return {"ok": True, "text": pro["name"]}
    other = next((p for p in providers if p["id"] != "claude" and p["connected"] and not p["cooldown"]), None)
    if other:
        return {"ok": True, "text": other["name"]}
    if pro and pro["cooldown"]:
        return {"ok": False, "text": pro["cooldown"]["text"]}
    return {"ok": False, "text": "No model"}


@router.get("/status")
def status(request: Request, conn: Conn) -> dict:
    state = request.app.state
    last = get_state(conn, "last_sync")
    count = conn.execute("SELECT COUNT(*) FROM windows WHERE wid IS NOT NULL").fetchone()[0]
    return {
        "google": {
            "connected": state.syncer.auth.status()["connected"],
            "last_sync": int(last) if last else None,
            "last_error": get_state(conn, "last_error"),
            "syncing": state.syncer.running,
            "stale_ms": stale_ms(state.syncer.daily()),
        },
        "windows": {"count": count, "pushed_ms": state.windows_pushed_ms},
        "extension": {"connected": state.tabs.connected},
        "model": _model(state.llm.status()["providers"]),
    }
