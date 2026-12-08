"""L1-L4, L10: a box as a workspace (saved tabs, a note, open and close)."""

import pytest
from tab_fixtures import post_in_thread, sock

from waypoint.workspaces import state_of


def box(client, name: str) -> int:
    for n in client.get("/api/nodes").json():  # the fixed workspaces already exist
        if n["name"].lower() == name.lower():
            return n["id"]
    return client.post("/api/nodes", json={"name": name}).json()["id"]


def push(client, *rows: dict) -> dict[int, int]:
    """One Space with these windows ({wid, app, focused_ms?, ...}); returns wid -> row id."""
    scan = [{"space": 4, **r} for r in rows]
    client.put("/api/windows", json={"windows": scan, "spaces": [4]})
    return {r["wid"]: r["id"] for r in client.get("/api/windows").json() if r["wid"] is not None}


def file(client, row_id: int, node_id: int | None) -> None:
    assert client.patch(f"/api/windows/{row_id}", json={"node_id": node_id}).status_code == 200


def add_items(conn, node_id: int, *urls: str, mode: str = "close") -> list[int]:
    with conn:
        ids = [
            conn.execute(
                "INSERT INTO workspace_items (node_id, url, title, park_mode, position)"
                " VALUES (?, ?, ?, ?, ?)",
                (node_id, u, f"T{i}", mode, i),
            ).lastrowid
            for i, u in enumerate(urls)
        ]
    return ids


def dump(conn) -> list[str]:
    return list(conn.iterdump())


@pytest.mark.parametrize(
    ("open_", "closed", "tabs", "window_open", "state"),
    [
        (0, 0, 0, False, "EMPTY"),
        (0, 2, 0, False, "ASLEEP"),
        (0, 0, 3, False, "ASLEEP"),  # saved tabs, their window closed, nothing else open
        (2, 0, 0, False, "LIVE"),
        (1, 0, 3, True, "LIVE"),
        (0, 0, 3, True, "LIVE"),
        (1, 1, 0, False, "MIXED"),
        (1, 0, 3, False, "MIXED"),  # tabs saved but their window isn't open: parked
        (0, 1, 3, True, "MIXED"),
    ],
)
def test_state_of(open_, closed, tabs, window_open, state):
    assert state_of(open_, closed, tabs, window_open) == state


def test_list_counts_windows_todos_and_tabs(client, conn):
    research, empty = box(client, "Research"), box(client, "Admin")
    rows = push(client, {"wid": 1, "app": "Preview"}, {"wid": 2, "app": "TextEdit"})
    file(client, rows[1], research)
    file(client, rows[2], research)
    push(client, {"wid": 1, "app": "Preview"})  # wid 2 goes away: a filed window becomes Closed
    client.post("/api/tasks", json={"title": "Read paper", "node_id": research})
    client.post("/api/tasks", json={"title": "Elsewhere"})
    done = client.post("/api/tasks", json={"title": "Done one", "node_id": research}).json()
    client.patch(f"/api/tasks/{done['id']}", json={"status": "done"})
    add_items(conn, research, "https://a.example/1", "https://a.example/2")

    got = client.get("/api/workspaces").json()
    # the same order as /api/nodes: the five fixed workspaces and Admin
    assert [w["name"] for w in got] == ["Academic", "Admin", "Internships", "Prep", "RealTorch", "Research"]
    admin, res = got[1], got[5]
    assert (admin["id"], admin["open"], admin["closed"], admin["todos"], admin["tabs"]) == (empty, 0, 0, 0, 0)
    assert admin["state"] == "EMPTY"
    assert (res["id"], res["open"], res["closed"], res["todos"], res["tabs"]) == (research, 1, 1, 1, 2)
    assert res["state"] == "MIXED"
    assert (res["note"], res["last_opened_ms"], res["last_closed_ms"], res["window_open"]) == (
        None,
        None,
        None,
        False,
    )
    items = client.get(f"/api/workspaces/{research}/items").json()
    assert [(i["url"], i["position"], i["park_mode"], i["pinned"]) for i in items] == [
        ("https://a.example/1", 0, "close", False),
        ("https://a.example/2", 1, "close", False),
    ]
    assert client.get("/api/workspaces/999/items").status_code == 404


def test_park_mode_round_trip(client, conn):
    b = box(client, "Research")
    (item,) = add_items(conn, b, "https://a.example/1")
    r = client.patch(f"/api/workspaces/{b}/items/{item}", json={"park_mode": "sleep"})
    assert (r.status_code, r.json()["park_mode"]) == (200, "sleep")
    assert client.get(f"/api/workspaces/{b}/items").json()[0]["park_mode"] == "sleep"
    assert client.patch(f"/api/workspaces/{b}/items/{item}", json={"park_mode": "nap"}).status_code == 422
    other = box(client, "Other")
    r = client.patch(f"/api/workspaces/{other}/items/{item}", json={"park_mode": "live"})
    assert r.status_code == 404
    assert client.delete(f"/api/workspaces/{other}/items/{item}").status_code == 404
    assert client.delete(f"/api/workspaces/{b}/items/{item}").status_code == 204
    assert client.get(f"/api/workspaces/{b}/items").json() == []
    assert client.delete(f"/api/workspaces/{b}/items/{item}").status_code == 404


def test_deleting_a_box_drops_its_workspace(client, conn):
    b = box(client, "Scratch")
    rows = push(client, {"wid": 1, "app": "Preview"})
    file(client, rows[1], b)
    add_items(conn, b, "https://a.example/1")
    with conn:
        conn.execute("INSERT INTO workspace_state (node_id, note) VALUES (?, ?)", (b, "left off"))
    assert client.delete(f"/api/nodes/{b}").json() == {"moved": 1}
    assert conn.execute("SELECT COUNT(*) FROM workspace_items").fetchone()[0] == 0
    assert conn.execute("SELECT COUNT(*) FROM workspace_state").fetchone()[0] == 0
    assert client.get("/api/windows").json()[0]["node_id"] is None


def test_file_front_files_the_last_focused_window(client):
    b = box(client, "Research")
    assert client.post(f"/api/workspaces/{b}/file-front").status_code == 409  # no open window
    push(
        client,
        {"wid": 1, "app": "Preview", "focused_ms": 100},
        {"wid": 2, "app": "TextEdit", "focused_ms": 200},
        {"wid": 3, "app": "Hammerspoon", "bundle_id": "org.hammerspoon.Hammerspoon", "focused_ms": 300},
    )
    r = client.post(f"/api/workspaces/{b}/file-front")
    assert r.status_code == 200
    assert (r.json()["wid"], r.json()["node_id"]) == (2, b)
    assert client.post("/api/workspaces/999/file-front").status_code == 404
    assert client.post(f"/api/workspaces/{b}/file-front").json()["wid"] == 2  # again: no change


def test_file_front_skips_waypoint_app(client):
    # M11: Waypoint.app's own window is never the window "used before Waypoint".
    b = box(client, "Research")
    push(
        client,
        {"wid": 1, "app": "Preview", "focused_ms": 100},
        {"wid": 2, "app": "TextEdit", "focused_ms": 200},
        {"wid": 4, "app": "Waypoint", "bundle_id": "com.timhsu.waypoint.app", "focused_ms": 400},
    )
    assert client.post(f"/api/workspaces/{b}/file-front").json()["wid"] == 2


def test_file_front_with_only_waypoint_open_says_so(client):
    b = box(client, "Research")
    hs = {"wid": 3, "app": "Hammerspoon", "bundle_id": "org.hammerspoon.Hammerspoon", "focused_ms": 300}
    push(client, hs)
    r = client.post(f"/api/workspaces/{b}/file-front")
    assert (r.status_code, r.json()["detail"]) == (409, "No window to file")


def test_get_workspaces_changes_nothing(client, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    before = dump(conn)
    client.get("/api/workspaces")
    client.get(f"/api/workspaces/{b}/items")
    assert dump(conn) == before


def tab(i: int, window_id: int = 1, **kw) -> dict:
    return {
        "id": i,
        "window_id": window_id,
        "index": i,
        "title": f"Tab {i}",
        "url": f"https://a.example/{i}",
        **kw,
    }


def send_tabs(ws, tabs: list[dict], groups: list[dict] | None = None, session: str = "s1") -> None:
    msg = {"type": "tabs", "tabs": tabs, "session": session} | (
        {"groups": groups} if groups is not None else {}
    )
    ws.send_json(msg)
    assert ws.receive_json()["type"] == "ack"


def saved(client, node_id: int) -> list[tuple]:
    got = client.get(f"/api/workspaces/{node_id}/items").json()
    return [(i["url"], i["title"], i["tab_group"], i["pinned"], i["park_mode"]) for i in got]


def test_snapshot_saves_the_front_window(client, settings):
    b = box(client, "Research")
    with sock(client, settings) as ws:
        send_tabs(
            ws,
            [
                tab(1, window_id=1, last_accessed=50.0),
                tab(3, window_id=2, index=1, group_id=7, last_accessed=90.0),
                tab(2, window_id=2, index=0, pinned=True),
                tab(4, window_id=2, index=2, group_id=7),
            ],
            [{"id": 7, "title": "Docs", "color": "blue", "collapsed": False}],
        )
        r = client.post(f"/api/workspaces/{b}/snapshot", json={})
        assert (r.status_code, r.json()) == (200, {"saved": 3, "skipped": 0})
        assert saved(client, b) == [
            ("https://a.example/2", "Tab 2", None, True, "sleep"),  # no mode saved yet: sleeps
            ("https://a.example/3", "Tab 3", "Docs", False, "sleep"),
            ("https://a.example/4", "Tab 4", "Docs", False, "sleep"),
        ]
        (w,) = [x for x in client.get("/api/workspaces").json() if x["id"] == b]
        assert (w["window_open"], w["state"]) == (True, "LIVE")
        r = client.post(f"/api/workspaces/{b}/snapshot", json={"window_id": 1})
        assert r.json() == {"saved": 1, "skipped": 0}
        assert [i[0] for i in saved(client, b)] == ["https://a.example/1"]
    (w,) = [x for x in client.get("/api/workspaces").json() if x["id"] == b]
    assert (w["window_open"], w["state"]) == (False, "ASLEEP")  # Chrome gone: the tabs are parked


def test_snapshot_keeps_only_web_pages(client, settings):
    b = box(client, "Research")
    urls = [
        "chrome://settings",
        "file:///Users/me/a.pdf",
        "javascript:alert(1)",
        "data:text/html,x",
        "",
        "http://ok.example/",
    ]
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(i, url=u) for i, u in enumerate(urls)] + [tab(9, url="http://ok.example/")])
        r = client.post(f"/api/workspaces/{b}/snapshot", json={"window_id": 1})
    assert r.json() == {"saved": 1, "skipped": 6}  # five not web pages, one repeat
    assert [i[0] for i in saved(client, b)] == ["http://ok.example/"]


def test_snapshot_keeps_park_modes(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", mode="sleep")
    add_items(conn, b, "https://gone.example/", mode="live")
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(1), tab(2)])
        client.post(f"/api/workspaces/{b}/snapshot", json={})
    assert [(i[0], i[4]) for i in saved(client, b)] == [
        ("https://a.example/1", "sleep"),
        ("https://a.example/2", "sleep"),  # new: the default
    ]


def test_snapshot_without_the_extension_changes_nothing(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    before = dump(conn)
    r = client.post(f"/api/workspaces/{b}/snapshot", json={})
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")
    with sock(client, settings) as ws:
        send_tabs(ws, [])
        r = client.post(f"/api/workspaces/{b}/snapshot", json={})
        assert (r.status_code, r.json()["detail"]) == (409, "No Chrome window")
        send_tabs(ws, [tab(1)])
        r = client.post(f"/api/workspaces/{b}/snapshot", json={"window_id": 5})
        assert (r.status_code, r.json()["detail"]) == (409, "No Chrome window")
        assert client.post("/api/workspaces/999/snapshot", json={}).status_code == 404
    assert dump(conn) == before


def closed_window(
    conn, node_id: int, pointer: str | None, bundle_id: str | None = "com.apple.TextEdit"
) -> None:
    with conn:
        conn.execute(
            "INSERT INTO windows (wid, app, bundle_id, pointer, node_id, seen_ms, closed_ms)"
            " VALUES (NULL, 'TextEdit', ?, ?, ?, 1, 2)",
            (bundle_id, pointer, node_id),
        )


def state(conn, node_id: int) -> dict:
    row = conn.execute("SELECT * FROM workspace_state WHERE node_id = ?", (node_id,)).fetchone()
    return dict(row) if row else {}


def opened(client, ws, path: str, answer: dict, body: dict | None = None) -> tuple[dict, dict]:
    """POSTs path, takes the command it sends the extension, answers it; returns (command, response)."""
    t, out = post_in_thread(client, path, body)
    msg = ws.receive_json()
    ws.send_json({"type": "result", "id": msg["id"], "ok": True, **answer})
    t.join(2)
    assert out["r"].status_code == 200, out["r"].json()
    return msg, out["r"].json()


def test_open_sends_saved_tabs_and_lists_closed_windows(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", "https://a.example/2")
    with conn:
        conn.execute("UPDATE workspace_items SET tab_group = 'Docs', pinned = 1 WHERE url LIKE '%/2'")
    closed_window(conn, b, "file:///Users/me/notes.txt")
    closed_window(conn, b, None)  # TextEdit opens with the file above: not launched twice
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, url="https://elsewhere.example/")])
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 42})
    assert msg["type"] == "open_tabs"
    assert msg["tabs"] == [
        {"url": "https://a.example/1", "pinned": False, "group": None},
        {"url": "https://a.example/2", "pinned": True, "group": "Docs"},
    ]
    assert body == {
        "opened": 2,
        "reused": 0,
        "window_id": 42,
        "restored": False,
        "note": None,
        "reopen": [{"bundle_id": "com.apple.TextEdit", "pointer": "file:///Users/me/notes.txt"}],
    }
    st = state(conn, b)
    assert st["chrome_window_id"] == 42 and st["last_opened_ms"] > 0


def test_open_reuses_tabs_already_open(client, settings, conn):
    b, other = box(client, "Research"), box(client, "Other")
    add_items(conn, b, "https://a.example/1", "https://a.example/2", "https://a.example/3")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, 4, 's1')",
            (other,),
        )
    with sock(client, settings) as ws:
        send_tabs(
            ws,
            [
                tab(5, window_id=3, url="https://a.example/2"),  # asleep somewhere: moved in
                tab(6, window_id=4, url="https://a.example/3"),  # in Other's open window: left there
            ],
        )
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 42})
    assert [t.get("tab_id") for t in msg["tabs"]] == [None, 5, None]
    assert (body["opened"], body["reused"]) == (2, 1)


def test_open_with_its_window_still_there_brings_it_back(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, 2, 's1')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(
            ws, [tab(10, window_id=2), tab(11, window_id=2, active=True), tab(12, window_id=3, active=True)]
        )
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {})
    assert (msg["type"], msg["window_id"]) == ("show_window", 2)
    assert (body["opened"], body["reused"], body["window_id"], body["restored"]) == (0, 0, 2, False)


def test_open_without_tabs_needs_no_extension(client, conn):
    b = box(client, "Research")
    closed_window(conn, b, "file:///Users/me/notes.txt")
    r = client.post(f"/api/workspaces/{b}/open")
    assert r.status_code == 200
    assert r.json() == {
        "opened": 0,
        "reused": 0,
        "window_id": None,
        "restored": False,
        "note": None,
        "reopen": [{"bundle_id": "com.apple.TextEdit", "pointer": "file:///Users/me/notes.txt"}],
    }
    assert state(conn, b)["last_opened_ms"] > 0
    assert client.post("/api/workspaces/999/open").status_code == 404


CLAUDE = "com.anthropic.claudefordesktop"


def reopened(client, b: int) -> list[dict]:
    r = client.post(f"/api/workspaces/{b}/open")
    assert r.status_code == 200
    return r.json()["reopen"]


def test_open_reopens_apps_without_a_pointer(client, conn):
    b = box(client, "Research")
    closed_window(conn, b, None, bundle_id=CLAUDE)
    assert reopened(client, b) == [{"bundle_id": CLAUDE, "pointer": None}]


def test_apps_without_a_pointer_launch_once(client, conn):
    b = box(client, "Research")
    for _ in range(3):
        closed_window(conn, b, None, bundle_id=CLAUDE)
    closed_window(conn, b, "file:///Users/me/a.txt")
    closed_window(conn, b, "file:///Users/me/a.txt")
    assert reopened(client, b) == [
        {"bundle_id": "com.apple.TextEdit", "pointer": "file:///Users/me/a.txt"},
        {"bundle_id": CLAUDE, "pointer": None},
    ]


def test_an_app_already_open_is_not_launched_again(client, conn):
    b, other = box(client, "Research"), box(client, "Other")
    closed_window(conn, b, None, bundle_id=CLAUDE)
    with conn:
        conn.execute(
            "INSERT INTO windows (wid, app, bundle_id, node_id, seen_ms) VALUES (7, 'Claude', ?, ?, 1)",
            (CLAUDE, other),
        )
    assert reopened(client, b) == []


def test_a_closed_window_with_no_app_id_is_skipped(client, conn):
    b = box(client, "Research")
    closed_window(conn, b, None, bundle_id=None)
    assert reopened(client, b) == []


def test_open_with_tabs_and_no_extension_changes_nothing(client, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    before = dump(conn)
    r = client.post(f"/api/workspaces/{b}/open")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")
    assert dump(conn) == before


def test_close_saves_first_then_parks_by_mode(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", mode="sleep")
    add_items(conn, b, "https://a.example/4", mode="live")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, 2, 's1')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(
            ws,
            [
                tab(1, window_id=2),
                tab(2, window_id=2),  # not saved before: saved now, and sleeps
                tab(3, window_id=2, url="chrome://settings"),  # never saved: sleeps
                tab(4, window_id=2),
                tab(9, window_id=7),  # another window: untouched
            ],
        )
        msg, body = opened(
            client,
            ws,
            f"/api/workspaces/{b}/close",
            {"closed": 0, "slept": 3, "live": 1, "kept": True},
            {"note": "Stopped at section 3"},
        )
    assert (msg["type"], msg["label"], msg["window_id"]) == ("park", "Research", 2)
    assert msg["tabs"] == [
        {"tab_id": 1, "mode": "sleep"},
        {"tab_id": 2, "mode": "sleep"},
        {"tab_id": 3, "mode": "sleep"},
        {"tab_id": 4, "mode": "live"},
    ]
    assert body == {
        "saved": 3,
        "closed": 0,
        "slept": 3,
        "live": 1,
        "kept": True,
        "close_wids": [],
        "quit_wids": [],
    }
    assert [(i[0], i[4]) for i in saved(client, b)] == [
        ("https://a.example/1", "sleep"),
        ("https://a.example/2", "sleep"),
        ("https://a.example/4", "live"),
    ]
    st = state(conn, b)
    assert st["note"] == "Stopped at section 3" and st["last_closed_ms"] > 0


def test_close_spares_locked_windows_and_chrome(client, conn):
    b = box(client, "Research")
    rows = push(
        client,
        {"wid": 1, "app": "TextEdit", "bundle_id": "com.apple.TextEdit"},
        {"wid": 2, "app": "Preview", "bundle_id": "com.apple.Preview"},
        {"wid": 3, "app": "Google Chrome", "bundle_id": "com.google.Chrome"},
        {"wid": 4, "app": "TextEdit", "bundle_id": "com.apple.TextEdit"},
    )
    for wid in (1, 2, 3):
        file(client, rows[wid], b)
    client.patch(f"/api/windows/{rows[2]}", json={"locked": True})
    closed_window(conn, b, "file:///Users/me/notes.txt")
    r = client.post(f"/api/workspaces/{b}/close", json={"note": ""})
    assert r.json() == {
        "saved": 0,
        "closed": 0,
        "slept": 0,
        "live": 0,
        "kept": False,
        "close_wids": [1],
        "quit_wids": [],
    }
    assert state(conn, b)["note"] is None


def test_close_with_its_window_gone_only_saves_the_note(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", mode="sleep")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, 2, 's1')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, window_id=7)])
        r = client.post(f"/api/workspaces/{b}/close", json={"note": "Halfway"})
    assert r.json() == {
        "saved": 0,
        "closed": 0,
        "slept": 0,
        "live": 0,
        "kept": False,
        "close_wids": [],
        "quit_wids": [],
    }
    assert state(conn, b)["note"] == "Halfway"
    assert [(i[0], i[4]) for i in saved(client, b)] == [("https://a.example/1", "sleep")]
    r = client.post(f"/api/workspaces/{b}/close", json={"note": "Again"})  # no extension at all
    assert r.status_code == 200 and state(conn, b)["note"] == "Again"
    assert client.post("/api/workspaces/999/close", json={"note": ""}).status_code == 404


def test_the_note_is_one_line(client, conn):
    b = box(client, "Research")
    client.post(f"/api/workspaces/{b}/close", json={"note": "  line one\nline two\r\n "})
    assert state(conn, b)["note"] == "line one line two"
    assert client.post(f"/api/workspaces/{b}/close", json={"note": "x" * 201}).status_code == 422
    assert client.post(f"/api/workspaces/{b}/close", json={"note": "x" * 200}).status_code == 200


def test_open_returns_the_note(client):
    b = box(client, "Research")
    client.post(f"/api/workspaces/{b}/close", json={"note": "Left off at the proof"})
    assert client.post(f"/api/workspaces/{b}/open").json()["note"] == "Left off at the proof"
    got = {w["id"]: w for w in client.get("/api/workspaces").json()}
    assert got[b]["note"] == "Left off at the proof"


def test_a_window_id_from_another_chrome_session_is_not_the_workspaces(client, settings, conn):
    # Chrome numbers windows again after it restarts: an old id may now be some other window.
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", mode="sleep")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, 2, 'old')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(5, window_id=2, url="https://unrelated.example/")], session="new")
        assert client.get("/api/workspaces").json()[0]["window_open"] is False
        r = client.post(f"/api/workspaces/{b}/close", json={"note": "Later"})
        assert r.json() == {
            "saved": 0,
            "closed": 0,
            "slept": 0,
            "live": 0,
            "kept": False,
            "close_wids": [],
            "quit_wids": [],
        }
        assert [(i[0], i[4]) for i in saved(client, b)] == [("https://a.example/1", "sleep")]
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 9})
    assert msg["type"] == "open_tabs" and body["window_id"] == 9
    assert state(conn, b)["chrome_session"] == "new"


def test_snapshot_of_a_window_without_web_pages_keeps_the_saved_tabs(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    before = dump(conn)
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(1, url="chrome://newtab/")])
        r = client.post(f"/api/workspaces/{b}/snapshot", json={})
    assert (r.status_code, r.json()["detail"]) == (409, "No web pages in that window")
    assert dump(conn) == before


def with_window(conn, b: int, window_id: int = 2) -> None:
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, ?, 's1')",
            (b, window_id),
        )


def test_close_with_every_tab_closing_keeps_chromes_copy(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", "https://a.example/2", mode="close")
    with_window(conn, b)
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(1, window_id=2), tab(2, window_id=2)])
        answer = {"closed": 2, "slept": 0, "live": 0, "kept": False, "restore_id": "417"}
        _, body = opened(client, ws, f"/api/workspaces/{b}/close", answer, {"note": ""})
    assert (body["closed"], body["kept"]) == (2, False)
    st = state(conn, b)
    assert (st["chrome_restore"], st["chrome_window_id"]) == ("417", None)


def test_open_restores_chromes_copy_of_the_window(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1", "https://a.example/2")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_restore, chrome_session) VALUES (?, '417', 's1')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, window_id=7)])
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 50})
    assert (msg["type"], msg["session_id"]) == ("restore", "417")
    assert (body["window_id"], body["restored"], body["opened"]) == (50, True, 2)
    st = state(conn, b)
    assert (st["chrome_window_id"], st["chrome_restore"]) == (50, None)


def test_open_falls_back_to_the_saved_tabs_when_chrome_has_no_copy(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_restore, chrome_session) VALUES (?, '417', 's1')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, window_id=7)])
        t, out = post_in_thread(client, f"/api/workspaces/{b}/open", None)
        first = ws.receive_json()
        ws.send_json({"type": "result", "id": first["id"], "ok": False, "error": "Chrome has no copy"})
        second = ws.receive_json()
        ws.send_json({"type": "result", "id": second["id"], "ok": True, "window_id": 51})
        t.join(2)
    assert (first["type"], second["type"]) == ("restore", "open_tabs")
    body = out["r"].json()
    assert (body["window_id"], body["restored"], body["opened"]) == (51, False, 1)
    assert state(conn, b)["chrome_restore"] is None  # tried once, then forgotten


def test_open_after_its_window_went_without_a_copy_opens_the_saved_tabs(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    with_window(conn, b, 2)  # closed by hand: no tab of window 2 left
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, window_id=7)])
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 52})
    assert msg["type"] == "open_tabs" and body["window_id"] == 52


CHATGPT = "com.openai.codex"  # ChatGPT.app on this Mac


def test_close_quits_chatgpt_and_claude_when_only_this_box_has_them_open(client, conn):
    b = box(client, "Research")
    rows = push(
        client,
        {"wid": 1, "app": "ChatGPT", "bundle_id": CHATGPT},
        {"wid": 2, "app": "ChatGPT", "bundle_id": CHATGPT},
        {"wid": 3, "app": "Claude", "bundle_id": CLAUDE},
        {"wid": 4, "app": "TextEdit", "bundle_id": "com.apple.TextEdit"},
        {"wid": 5, "app": "ChatGPT", "bundle_id": "com.openai.chat"},
    )
    for wid in rows:
        file(client, rows[wid], b)
    body = client.post(f"/api/workspaces/{b}/close", json={"note": ""}).json()
    assert (body["close_wids"], body["quit_wids"]) == ([4], [1, 3, 5])  # one window per app to quit


def test_close_only_closes_a_quit_apps_window_when_it_is_open_elsewhere(client, conn):
    b, c = box(client, "Research"), box(client, "Writing")
    rows = push(
        client,
        {"wid": 1, "app": "ChatGPT", "bundle_id": CHATGPT},
        {"wid": 2, "app": "ChatGPT", "bundle_id": CHATGPT},
        {"wid": 3, "app": "Claude", "bundle_id": CLAUDE},
        {"wid": 4, "app": "Claude", "bundle_id": CLAUDE},
    )
    file(client, rows[1], b)
    file(client, rows[2], c)  # another box uses ChatGPT
    file(client, rows[3], b)  # wid 4: Claude open in no box
    body = client.post(f"/api/workspaces/{b}/close", json={"note": ""}).json()
    assert (body["close_wids"], body["quit_wids"]) == ([1, 3], [])


def test_close_never_quits_an_app_with_a_locked_window(client, conn):
    b = box(client, "Research")
    rows = push(
        client,
        {"wid": 1, "app": "Claude", "bundle_id": CLAUDE},
        {"wid": 2, "app": "Claude", "bundle_id": CLAUDE},
    )
    file(client, rows[1], b)
    file(client, rows[2], b)
    client.patch(f"/api/windows/{rows[1]}", json={"locked": True})
    body = client.post(f"/api/workspaces/{b}/close", json={"note": ""}).json()
    assert (body["close_wids"], body["quit_wids"]) == ([2], [])


def test_open_launches_a_quit_chatgpt_again(client, conn):
    b = box(client, "Research")
    closed_window(conn, b, None, CHATGPT)
    body = client.post(f"/api/workspaces/{b}/open").json()
    assert body["reopen"] == [{"bundle_id": CHATGPT, "pointer": None}]


def test_chromes_copy_from_before_chrome_restarted_is_not_tried(client, settings, conn):
    b = box(client, "Research")
    add_items(conn, b, "https://a.example/1")
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, chrome_restore, chrome_session) VALUES (?, '417', 'old')",
            (b,),
        )
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(9, window_id=7)])  # session s1: Chrome restarted since, its ids mean other windows
        msg, body = opened(client, ws, f"/api/workspaces/{b}/open", {"window_id": 53})
    assert msg["type"] == "open_tabs" and (body["window_id"], body["restored"]) == (53, False)
    assert state(conn, b)["chrome_restore"] is None


def test_a_new_chrome_window_for_the_box_drops_the_older_copy(client, settings, conn):
    b = box(client, "Research")
    with conn:
        sql = "INSERT INTO workspace_state (node_id, chrome_restore, chrome_session) VALUES (?, '417', 's1')"
        conn.execute(sql, (b,))
    with sock(client, settings) as ws:
        send_tabs(ws, [tab(1, window_id=3)])
        client.post(f"/api/workspaces/{b}/snapshot", json={"window_id": 3})  # Save tabs: now the box's
    st = state(conn, b)
    assert (st["chrome_window_id"], st["chrome_restore"]) == (3, None)
