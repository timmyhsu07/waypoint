"""S1 (0.19): GET /api/live answers what the pages' own routes answer, in one request, and changes nothing."""

from waypoint import live
from waypoint.calendar import monday_of


def groups(client, *query) -> dict:
    r = client.get("/api/live", params=list(query))
    assert r.status_code == 200, r.text
    return r.json()["groups"]


def seed(client):
    node = client.get("/api/nodes").json()[0]
    client.post(f"/api/nodes/{node['id']}/links", json={"title": "Docs", "url": "https://example.org/a"})
    client.post("/api/tasks", json={"title": "Write the plan"})
    for name in ("one", "trips/two"):
        r = client.post("/api/notes/page", json={"path": f"{name}.md", "text": f"# {name}\n"})
        assert r.status_code < 300, r.text
    return node


def test_every_part_is_what_its_own_route_answers(client, monkeypatch):
    # When a daily sync is due, its next time is now. Compare both reads at the same instant.
    syncer = client.app.state.syncer
    now = syncer._now()
    monkeypatch.setattr(syncer, "_now", lambda: now)
    node = seed(client)
    monday = "2026-12-28"
    got = groups(client, ("start", monday), ("note", "one.md"))
    assert set(got) == set(live.GROUPS)
    paths = [p for g in got.values() for p in g["parts"]]
    assert f"/api/nodes/{node['id']}/links" in paths and "/api/notes/page?path=one.md" in paths
    assert "/api/notes/page?path=trips%2Ftwo.md" in paths
    assert f"/api/calendar/week?start={monday}&days=7" in paths
    assert "/api/notes/history?path=one.md" in paths  # the open page is read first: no page of this week yet
    for g in got.values():
        for path, body in g["parts"].items():
            r = client.get(path)
            assert r.status_code == 200, path
            if path not in ("/api/today", "/api/models", "/api/status"):  # these hold the time of asking
                assert r.json() == body, path


def test_a_group_the_page_already_has_comes_back_without_its_bodies(client):
    seed(client)
    ask = [("group", "todos"), ("group", "notes"), ("group", "timer")]
    first = groups(client, *ask)
    have = [("have", f"{k}:{v['version']}") for k, v in first.items()]
    again = groups(client, *ask, *have)
    assert again["notes"] == {"version": first["notes"]["version"]} and "parts" not in again["timer"]
    client.put("/api/settings/style", json={"value": "terminal"})
    changed = groups(client, *ask, *have)
    assert "parts" not in changed["notes"]
    assert changed["timer"]["parts"]["/api/settings"]["style"] == "terminal"


def test_one_broken_route_leaves_the_rest(client, monkeypatch):
    real = live._ask

    async def ask(request, path):
        if path.startswith("/api/mail"):
            return None
        return await real(request, path)

    monkeypatch.setattr(live, "_ask", ask)
    got = groups(client)
    assert got["mail"]["parts"] == {} and "/api/tasks?status=open" in got["todos"]["parts"]


def test_a_route_that_raises_is_left_out(client):
    client.app.state.spotify = object()  # not JSON
    assert groups(client, ("group", "tracks"), ("group", "timer"))["tracks"]["parts"] == {}


def test_it_changes_nothing_and_checks_what_it_is_asked(client, conn):
    seed(client)
    before = list(conn.iterdump())
    groups(client)
    assert list(conn.iterdump()) == before
    assert client.get("/api/live", params={"group": "secrets"}).status_code == 422
    assert client.get("/api/live", params={"start": "x"}).status_code == 422
    # A path that isn't a page, or points outside the notes, answers nothing.
    got = groups(client, ("group", "notes"), ("note", "../../etc/passwd"))
    assert not any("passwd" in p for p in got["notes"]["parts"])


def test_note_paths():
    pages = [{"path": str(i), "mtime_ms": i} for i in range(20)]
    got = live.note_paths({"week": "1", "pages": pages}, "0")
    assert (len(got), got[:3]) == (12, ["1", "0", "19"])
    assert live.note_paths({"week": "1", "pages": pages}, None)[:2] == ["1", "19"]
    assert live.note_paths({"week": "1", "pages": pages}, "1")[:2] == ["1", "19"]


def test_week_starts_on_the_day_given(client):
    from datetime import date

    day = monday_of(date.today()).isoformat()
    got = groups(client, ("group", "week"), ("start", day))["week"]["parts"]
    assert [d["date"] for d in got[f"/api/calendar/week?start={day}&days=7"]["days"]][0] == day


def test_a_route_that_hangs_costs_only_its_group(client, monkeypatch):
    import asyncio

    monkeypatch.setattr(live, "WAIT_S", 0.05)

    @client.app.get("/api/slow")
    async def slow():
        await asyncio.sleep(5)

    monkeypatch.setitem(live.GROUPS, "tracks", live._just("/api/slow"))
    got = groups(client, ("group", "tracks"), ("group", "timer"))
    assert got["tracks"]["parts"] == {} and "/api/settings" in got["timer"]["parts"]
