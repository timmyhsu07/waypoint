"""Y2 (0.19): GET /api/sync, what the Sync page shows."""

from test_prep_obsidian import VAULT, home_is_tmp, set_vault  # noqa: F401

from waypoint.runlog import log_run
from waypoint.story import StoryCheck


def test_nothing_synced_yet(client):
    s = client.get("/api/sync").json()
    never = {"at_ms": None, "text": None, "error": None, "busy": False}
    assert [s[k] for k in ("gmail", "calendar", "prep", "story")] == [never] * 4
    assert s["google"] == {"connected": False, "error": None}
    assert s["sheet"] == {"linked": False, "allowed": False}
    assert s["windows"] == {"at_ms": None, "count": 0} and s["tabs"] == {"connected": False, "count": 0}
    assert s["daily"]["at"] == "00:00" and s["daily"]["on"] is True


def test_each_part_tells_its_last_run(client, conn):
    log_run(conn, job="sync_gmail", feature_id="O1", result="3 threads changed")
    log_run(conn, job="sync_gmail", feature_id="O1", error="GoogleError: Google is busy")
    log_run(conn, job="sync_calendar", feature_id="O1", result="2 calendars, 9 events")
    log_run(conn, job="story_internships", feature_id="G7", result="something the model said")
    s = client.get("/api/sync").json()
    assert s["gmail"]["error"] == "Google is busy" and s["gmail"]["text"] is None
    assert s["calendar"]["text"] == "2 calendars, 9 events" and s["calendar"]["at_ms"] > 1.7e12
    assert s["story"]["at_ms"] and s["story"]["text"] is None  # a model's words stay in the log
    client.app.state.story = StoryCheck(running=True, last_ms=5, found=3, new=2)
    assert client.get("/api/sync").json()["story"] == {
        "at_ms": 5, "text": "3 found, 2 new", "error": None, "busy": True,
    }  # fmt: skip


def test_a_clicked_prep_sync_is_in_the_log(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    set_vault(client, VAULT)
    assert client.post("/api/prep/sync").status_code == 200
    s = client.get("/api/sync").json()
    assert s["prep"]["text"] == "5 notes read, 3 marked done" and s["prep"]["at_ms"]
    assert s["windows"]["count"] == 1 and s["windows"]["at_ms"]


def test_a_refused_prep_sync_says_why_in_its_own_words(client, conn, tmp_path):
    set_vault(client, tmp_path / "gone")
    assert client.post("/api/prep/sync").status_code == 409
    assert client.get("/api/sync").json()["prep"]["error"] == "Not an Obsidian vault at the set path"


def test_a_sync_takes_only_a_service_it_knows(client):
    assert client.post("/api/google/sync?only=drive").status_code == 422
