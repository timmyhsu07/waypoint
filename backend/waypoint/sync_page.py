"""Y2 (0.19): the Sync page. `GET /api/sync` says for each thing Waypoint gets from elsewhere when it last
came, what came of it and whether it is coming now: Gmail, Google Calendar, the Prep notes, the internship
Sheet and story, windows and tabs; and what the daily sync does next. Counts and the run log's own words
only, no network, and nothing is changed: the buttons use each part's own route.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

from fastapi import APIRouter, Request

from waypoint.deps import Conn
from waypoint.google_api import get_state
from waypoint.sheets import sheet_state
from waypoint.sync import last_run

router = APIRouter(prefix="/api")
NEVER = {"at_ms": None, "text": None, "error": None}


@router.get("/sync")
def sync_summary(request: Request, conn: Conn) -> dict:
    state = request.app.state
    syncer, check = state.syncer, state.story

    def google(part: str) -> dict:
        busy = syncer.running and syncer.part in (None, part)
        return (last_run(conn, f"sync_{part}") or NEVER) | {"busy": busy}

    sheet = sheet_state(request, conn)
    # The check's counts are gone after a restart; its last model call is still in the log.
    if check.last_ms is None:
        story = (last_run(conn, "story_internships") or NEVER) | {"text": None}
    else:
        found = f"{check.found} found, {check.new} new"
        story = {
            "at_ms": check.last_ms,
            "text": None if check.last_error else found,
            "error": check.last_error,
        }
    count = conn.execute("SELECT COUNT(*) FROM windows WHERE wid IS NOT NULL").fetchone()[0]
    return {
        "google": {"connected": sheet["connected"], "error": get_state(conn, "last_error")},
        "gmail": google("gmail"),
        "calendar": google("calendar"),
        "prep": (last_run(conn, "sync_prep") or NEVER) | {"busy": False},
        "sheet": {k: sheet[k] for k in ("linked", "allowed")},
        "story": story | {"busy": check.running},
        "windows": {"at_ms": state.windows_pushed_ms, "count": count},
        "tabs": {"connected": state.tabs.connected, "count": len(state.tabs.tabs())},
        "daily": syncer.daily(),
    }
