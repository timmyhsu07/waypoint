from datetime import date, datetime
from pathlib import Path

from fastapi.testclient import TestClient

from waypoint.db import connect, migrate
from waypoint.demo import demo_app, main, seed


def test_seed_fills_the_inbox_and_this_week(tmp_path):
    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    seed(conn, date(2026, 12, 5))
    seed(conn, date(2026, 12, 5))  # idempotent
    assert conn.execute("SELECT COUNT(*) FROM mail_threads").fetchone()[0] >= 8
    assert conn.execute("SELECT COUNT(*) FROM mail_threads WHERE unread = 1").fetchone()[0] >= 2
    assert conn.execute("SELECT COUNT(*) FROM events").fetchone()[0] >= 10
    uncached = conn.execute(
        "SELECT COUNT(*) FROM mail_threads t WHERE t.count !="
        " (SELECT COUNT(*) FROM mail_messages m WHERE m.thread_id = t.thread_id AND m.fetched = 1)"
    ).fetchone()[0]
    assert uncached == 0  # every thread opens without Google
    conn.close()


def test_the_demo_has_a_day_of_tasks(tmp_path):
    from waypoint.today import digest

    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    seed(conn, date(2026, 12, 5), datetime(2026, 12, 5, 10, 0))
    seed(conn, date(2026, 12, 5), datetime(2026, 12, 5, 10, 0))  # idempotent
    d = digest(conn, datetime(2026, 12, 5, 10, 0).astimezone())
    assert len(d["tasks"]) >= 3
    assert len(d["deadlines"]) >= 1
    assert any(t["due"] and t["due"] < "2026-12-05" for t in d["deadlines"])  # one overdue
    assert d["unread"] > 0
    assert len(d["done_today"]) == 1
    assert {t["box"] for t in d["tasks"]} >= {"Research", "Internships", "Prep"}
    conn.close()


def test_the_demo_has_windows_in_its_boxes(tmp_path):
    from waypoint.windows import list_windows

    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    seed(conn, date(2026, 12, 5), datetime(2026, 12, 5, 10, 0))
    seed(conn, date(2026, 12, 5), datetime(2026, 12, 5, 10, 0))  # idempotent
    rows = list_windows(conn)
    names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM nodes")}
    per_box = {}
    for w in rows:
        per_box[names.get(w["node_id"], "Unsorted")] = per_box.get(names.get(w["node_id"], "Unsorted"), 0) + 1
    assert set(per_box) == {"Research", "Internships", "Prep", "Academic", "Unsorted"}
    assert per_box["Research"] > 5  # more than a box shows
    assert {w["mode"] for w in rows} == {"bar", "stored"}
    assert len({w["wid"] for w in rows}) == len(rows)
    conn.close()


def test_the_demo_has_practice_problems_and_due_reviews(tmp_path):
    from waypoint.prep import store

    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    seed(conn, date(2026, 12, 6), datetime(2026, 12, 6, 10, 0))
    seed(conn, date(2026, 12, 6), datetime(2026, 12, 6, 10, 0))  # idempotent
    due = store.due(conn, date(2026, 12, 6))
    assert len(due["items"]) + due["more"] == 6
    assert len(store.recent(conn, 100)) >= 10
    assert all(p["difficulty"] for p in store.all_problems(conn))


def test_the_demo_logs_no_attempt_after_now(tmp_path):
    from waypoint.prep import store

    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    seed(conn, date(2026, 12, 6), datetime(2026, 12, 6, 2, 30))
    assert all(a["at_ms"] < datetime(2026, 12, 6, 2, 30).timestamp() * 1000 for a in store.recent(conn, 100))
    conn.close()


def test_the_demo_server_is_connected_and_never_syncs(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        status = c.get("/api/google/status").json()
        assert status["connected"] is True
        assert c.post("/api/google/sync").json() == {"started": False}
        first = c.get("/api/mail").json()["threads"][0]
        assert c.get(f"/api/mail/threads/{first['thread_id']}").status_code == 200
        assert c.post("/api/google/connect").status_code == 409


def test_the_demo_never_reaches_the_real_obsidian_vault(tmp_path, monkeypatch):
    home = tmp_path / "home"
    real = home / "Documents" / "Obsidian Vault"
    (real / ".obsidian").mkdir(parents=True)
    note = real / "30 Prep" / "NeetCode 150" / "Two Sum.md"
    note.parent.mkdir(parents=True)
    note.write_text("---\nstatus: todo\n---\n")
    monkeypatch.setenv("HOME", str(home))
    with TestClient(demo_app(tmp_path / "demo"), base_url="http://127.0.0.1:8797") as client:
        assert client.get("/api/settings").json()["obsidian_vault"] == str(tmp_path / "demo" / "vault")
        client.put("/api/prep/sync/write", json={"on": True})
        client.post("/api/prep/sync")
    assert note.read_text() == "---\nstatus: todo\n---\n"


def test_it_refuses_the_real_data_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    real = tmp_path / "Library" / "Application Support" / "Waypoint"
    assert main([str(real), "--seed-only"]) == 2
    assert not real.exists()


def test_it_refuses_a_database_that_is_not_a_demo(tmp_path):
    conn = connect(tmp_path / "waypoint.db")
    migrate(conn)
    conn.close()
    assert main([str(tmp_path), "--seed-only"]) == 2
    assert main([str(Path(tmp_path) / "fresh"), "--seed-only"]) == 0


def test_the_demo_uses_its_own_account(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        assert c.get("/api/google/status").json()["email"] == "me@example.com"
        assert c.get("/api/google/status").json()["connected"] is True


def test_the_demo_has_runs_and_a_cooldown(tmp_path):
    from waypoint.llm.keychain import MemoryKeychain

    app = demo_app(tmp_path)
    assert isinstance(app.state.keychain, MemoryKeychain)
    assert {type(b).__name__ for b in app.state.llm.backends.values()} == {"DemoBackend"}
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        s = c.get("/api/models").json()
        assert len(s["runs"]) == 6
        assert [x["kind"] for x in s["cooldowns"]] == ["limit"]
        p = {x["id"]: x for x in s["providers"]}
        assert p["claude"]["cooldown"]["kind"] == "limit"
        assert (p["anthropic"]["connected"], p["ollama"]["connected"]) == (False, False)
        origin = {"Origin": "http://127.0.0.1:8797"}
        assert c.post("/api/models/claude/test", headers=origin).json()["ok"] is True
        key = "sk-ant-demo-" + "x" * 30
        saved = c.put("/api/models/anthropic/key", json={"key": key}, headers=origin)
        assert saved.json() == {"connected": True}
        assert c.post("/api/models/anthropic/test", headers=origin).json()["ok"] is True


def test_the_demo_has_workspaces(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        spaces = {w["name"]: w for w in c.get("/api/workspaces").json()}
        assert spaces["Research"]["tabs"] == 5 and spaces["Internships"]["tabs"] == 3
        assert sum(1 for w in spaces.values() if w["note"]) == 1
        research = spaces["Research"]["id"]
        opened = c.post(f"/api/workspaces/{research}/open").json()  # the stand-in extension answers
        assert opened["opened"] + opened["reused"] == 5 and opened["window_id"] is not None
        closed = c.post(f"/api/workspaces/{research}/close", json={"note": "Demo note"}).json()
        assert closed["saved"] == 5 and closed["closed"] + closed["slept"] + closed["live"] == 5
        assert {w["name"]: w["note"] for w in c.get("/api/workspaces").json()}["Research"] == "Demo note"
        assert c.post(f"/api/workspaces/{research}/snapshot", json={}).json()["saved"] > 0


def test_the_demo_has_applications(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        body = c.get("/api/applications").json()
        assert len(body["applications"]) == 10
        assert sum(1 for n in body["counts"].values() if n) >= 5  # spread across the stages


def test_the_demo_story_check_suggests_made_up_internships(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        assert c.post("/api/applications/story-check").status_code == 202
        s = c.get("/api/applications/story-check").json()
        assert (s["last_error"], s["frames"], s["found"], s["new"]) == (None, 3, 3, 2)  # one is tracked
        assert len(c.get("/api/applications/suggestions").json()["suggestions"]) == 2


def test_the_demo_inbox_is_triaged(tmp_path):
    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        got = {t["thread_id"]: (t["triage"], t["triage_by"]) for t in c.get("/api/mail").json()["threads"]}
        assert got["demo01"] == ("new", None)  # came after the last model call
        assert got["demo10"] == ("fyi", "noreply")
        assert got["demo06"] == ("fyi", "me")
        assert got["demo03"] == ("reply", "model")
        assert got["demo09"] == ("reply", "me")
        assert c.get("/api/mail/rules").status_code == 404  # no sender rules (O2)
        assert c.post("/api/mail/triage").status_code == 410  # triage is off: nothing runs
        after = {t["thread_id"]: t["triage"] for t in c.get("/api/mail").json()["threads"]}
        assert after["demo01"] == "new"


def test_the_demo_has_notes_and_now_playing(tmp_path):
    from waypoint.notes import week_path

    app = demo_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8797") as c:
        pages = [p["path"] for p in c.get("/api/notes").json()["pages"]]
        week = week_path(date.today())
        assert {week, "research/glimpse.md", "prep/oa-notes.md"} <= set(pages)
        assert "workspaces/research.md" in pages  # I4: each box's page lists its to dos
        box = c.get("/api/notes/page", params={"path": "workspaces/research.md"}).json()["text"]
        assert box.startswith("# Research\n") and "<!-- waypoint:todos -->\n- [ ] " in box
        text = c.get("/api/notes/page", params={"path": week}).json()["text"]
        assert text.count("- [ ] ") >= 2 and "[[glimpse]]" in text
        assert c.get("/api/notes/page", params={"path": "research/glimpse.md"}).json()["backlinks"] == [week]
        assert c.get("/api/spotify").json()["state"] == "playing"
        days = c.get("/api/models/usage", params={"days": 14}).json()["days"]
        assert sum(1 for d in days if d["tokens"] > 0) >= 10
        assert len(c.get("/api/models").json()["runs"]) == 6
    demo_app(tmp_path)  # a second start keeps the pages as they are
    assert (tmp_path / "notes" / "research" / "glimpse.md").read_text().startswith("# GLIMPSE")
