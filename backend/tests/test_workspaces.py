"""L1-L4, L10: a box as a workspace (saved tabs, a note, open and close)."""

import pytest
from tab_fixtures import sock

from waypoint.workspaces import state_of


def box(client, name: str) -> int:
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
    assert [w["name"] for w in got] == ["Admin", "Research"]  # the same order as /api/nodes
    admin, res = got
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
    b = box(client, "Research")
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


def send_tabs(ws, tabs: list[dict], groups: list[dict] | None = None) -> None:
    msg = {"type": "tabs", "tabs": tabs} | ({"groups": groups} if groups is not None else {})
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
            ("https://a.example/2", "Tab 2", None, True, "close"),
            ("https://a.example/3", "Tab 3", "Docs", False, "close"),
            ("https://a.example/4", "Tab 4", "Docs", False, "close"),
        ]
        (w,) = client.get("/api/workspaces").json()
        assert (w["window_open"], w["state"]) == (True, "LIVE")
        r = client.post(f"/api/workspaces/{b}/snapshot", json={"window_id": 1})
        assert r.json() == {"saved": 1, "skipped": 0}
        assert [i[0] for i in saved(client, b)] == ["https://a.example/1"]
    (w,) = client.get("/api/workspaces").json()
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
        ("https://a.example/2", "close"),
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
