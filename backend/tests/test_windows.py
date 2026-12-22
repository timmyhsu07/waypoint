from waypoint.windows import WindowIn, list_windows, remove_app, sync_windows


def w(wid: int, space: int, **kw) -> WindowIn:
    return WindowIn(wid=wid, app="App", space=space, **kw)


def test_sync_scoped_to_spaces_keeps_other_spaces(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(1, space=10)], [10], now_ms=2)  # a rescan of Space 10 only
    assert {r["wid"] for r in list_windows(conn)} == {1, 2}


def test_sync_scoped_to_spaces_removes_missing_windows(conn):
    sync_windows(conn, [w(1, space=10), w(3, space=10)], [10], now_ms=1)
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2) == (1, 1)
    assert [r["wid"] for r in list_windows(conn)] == [1]


def test_full_sweep_replaces_everything(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(5, space=30)], None, now_ms=2)
    assert [r["wid"] for r in list_windows(conn)] == [5]


def test_window_moved_to_another_space_survives_old_space_rescan(conn):
    sync_windows(conn, [w(1, space=10)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=20)], [20], now_ms=2)  # seen on Space 20 now
    sync_windows(conn, [], [10], now_ms=3)  # Space 10 is empty
    assert [(r["wid"], r["space"]) for r in list_windows(conn)] == [(1, 20)]


def test_remove_app_drops_its_windows_on_every_space(conn):
    sync_windows(conn, [w(1, space=10, pid=7), w(2, space=20, pid=7), w(3, space=10, pid=8)], None, now_ms=1)
    assert remove_app(conn, 7) == 2
    assert [r["wid"] for r in list_windows(conn)] == [3]


def test_list_windows_orders_by_recent_focus_unknown_last(conn):
    sync_windows(
        conn, [w(1, space=10, focused_ms=100), w(2, space=10), w(3, space=10, focused_ms=300)], None, now_ms=1
    )
    assert [r["wid"] for r in list_windows(conn)] == [3, 1, 2]


def test_focus_time_is_kept_when_a_push_omits_it(conn):
    sync_windows(conn, [w(1, space=10, focused_ms=100)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=10, title="renamed")], [10], now_ms=2)
    row = list_windows(conn)[0]
    assert (row["title"], row["focused_ms"]) == ("renamed", 100)


def test_long_title_is_clipped_not_refused():
    assert len(WindowIn(wid=1, app="A", title="x" * 5000, space=1).title) == 500


def test_put_then_get_windows(client):
    body = {
        "windows": [
            {"wid": 9, "app": "Code", "title": "waypoint", "space": 4, "space_index": 2, "fullscreen": True}
        ],
        "spaces": [4],
    }
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 0}
    assert client.get("/api/windows").json() == [
        {
            "id": 1,
            "wid": 9,
            "app": "Code",
            "bundle_id": None,
            "title": "waypoint",
            "space": 4,
            "space_index": 2,
            "fullscreen": True,
            "mode": "bar",
            "locked": False,
            "node_id": None,
            "pointer": None,
            "focused_ms": None,
            "closed_ms": None,
            "mem_mb": None,
        }
    ]


def test_empty_object_means_no_windows(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    r = client.put("/api/windows", json={"windows": {}, "spaces": [4]})
    assert r.json() == {"upserted": 0, "removed": 1}


def test_quit_endpoint_removes_the_apps_windows(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Calculator", "pid": 77, "space": 4}]})
    assert client.post("/api/windows/quit", json={"pid": 77}).json() == {"removed": 1}


def test_rows_on_spaces_that_no_longer_exist_are_dropped(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20), w(3, space=30)], None, now_ms=1)
    # Space 20 held a full-screen app that closed; this push comes from Space 10.
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2, live_spaces=[10, 30]) == (1, 1)
    assert sorted(r["wid"] for r in list_windows(conn)) == [1, 3]


def test_window_leaving_full_screen_keeps_its_row(conn):
    sync_windows(conn, [w(1, space=99, fullscreen=True)], [99], now_ms=1, live_spaces=[16, 99])
    before = list_windows(conn)[0]["id"]
    # Leaving full screen closes Space 99; the same scan sees the window back on the desktop.
    assert sync_windows(conn, [w(1, space=16)], [16], now_ms=2, live_spaces=[16]) == (1, 0)
    assert [(r["id"], r["space"], r["fullscreen"]) for r in list_windows(conn)] == [(before, 16, False)]


def test_put_drops_windows_on_closed_spaces(client):
    both = [{"wid": 9, "app": "Code", "space": 4}, {"wid": 8, "app": "Spotify", "space": 5}]
    client.put("/api/windows", json={"windows": both})
    body = {"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4], "live_spaces": [4]}
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 1}


def test_empty_live_spaces_drops_nothing(conn):
    # hs.spaces can briefly report no Spaces (the Dock restarting); there is always at least one.
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2, live_spaces=[]) == (1, 0)
    assert sorted(r["wid"] for r in list_windows(conn)) == [1, 2]


def test_put_with_lua_empty_live_spaces_keeps_other_spaces(client):
    both = [{"wid": 9, "app": "Code", "space": 4}, {"wid": 8, "app": "Spotify", "space": 5}]
    client.put("/api/windows", json={"windows": both})
    body = {"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4], "live_spaces": {}}
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 0}


# N5: filed and locked windows outlive their window as Closed entries; N4: filing.

TEXTEDIT = "com.apple.TextEdit"
DOC = "file:///tmp/a.txt"


def node(conn, name: str = "Scratch") -> int:
    with conn:
        return conn.execute("INSERT INTO nodes (name, created_ms) VALUES (?, 0)", (name,)).lastrowid


def file_into(conn, wid: int, node_id: int | None, locked: bool = False) -> None:
    with conn:
        conn.execute("UPDATE windows SET node_id = ?, locked = ? WHERE wid = ?", (node_id, int(locked), wid))


def add_closed(conn, node_id: int, closed_ms: int, title: str = "", pointer: str | None = None) -> None:
    """A Closed TextEdit entry in node_id (inserted directly: a window seen first would revive it)."""
    with conn:
        conn.execute(
            "INSERT INTO windows (wid, app, bundle_id, title, node_id, pointer, seen_ms, closed_ms)"
            " VALUES (NULL, 'App', ?, ?, ?, ?, 0, ?)",
            (TEXTEDIT, title, node_id, pointer, closed_ms),
        )


def test_filed_window_that_closes_stays_closed_in_its_category(conn):
    n = node(conn)
    sync_windows(conn, [w(1, space=10, bundle_id=TEXTEDIT, document=DOC)], [10], now_ms=1)
    file_into(conn, 1, n)
    assert sync_windows(conn, [], [10], now_ms=2) == (0, 1)
    [r] = list_windows(conn)
    assert (r["mode"], r["wid"], r["node_id"], r["pointer"], r["closed_ms"]) == ("closed", None, n, DOC, 2)


def test_locked_unsorted_window_that_closes_stays_closed(conn):
    sync_windows(conn, [w(1, space=10)], [10], now_ms=1)
    file_into(conn, 1, None, locked=True)
    sync_windows(conn, [], [10], now_ms=2)
    [r] = list_windows(conn)
    assert (r["mode"], r["node_id"], r["locked"]) == ("closed", None, True)


def test_unfiled_window_that_closes_is_forgotten(conn):
    sync_windows(conn, [w(1, space=10)], [10], now_ms=1)
    assert sync_windows(conn, [], [10], now_ms=2) == (0, 1)
    assert list_windows(conn) == []


def test_quitting_an_app_closes_its_filed_windows_and_forgets_the_rest(conn):
    n = node(conn)
    sync_windows(conn, [w(1, space=10, pid=7), w(2, space=20, pid=7), w(3, space=10, pid=8)], None, now_ms=1)
    file_into(conn, 1, n)
    assert remove_app(conn, 7, now_ms=5) == 2
    rows = [(r["wid"], r["mode"], r["closed_ms"]) for r in list_windows(conn)]
    assert rows == [(3, "bar", None), (None, "closed", 5)]


def test_filed_window_on_a_closed_space_becomes_closed(conn):
    n = node(conn)
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    file_into(conn, 2, n)
    sync_windows(conn, [w(1, space=10)], [10], now_ms=2, live_spaces=[10])
    rows = [(r["wid"], r["mode"], r["node_id"]) for r in list_windows(conn)]
    assert rows == [(1, "bar", None), (None, "closed", n)]


def test_minimized_or_hidden_window_is_stored(conn):
    scan = [w(1, space=10, minimized=True), w(2, space=10, hidden=True), w(3, space=10)]
    sync_windows(conn, scan, [10], now_ms=1)
    assert {r["wid"]: r["mode"] for r in list_windows(conn)} == {1: "stored", 2: "stored", 3: "bar"}


def test_reopened_window_with_the_same_pointer_returns_to_its_category(conn):
    n = node(conn)
    add_closed(conn, n, 2, title="a.txt", pointer=DOC)
    again = w(9, space=10, bundle_id=TEXTEDIT, title="a.txt — Edited", document=DOC)
    sync_windows(conn, [again], [10], now_ms=5)
    [r] = list_windows(conn)
    assert (r["wid"], r["mode"], r["node_id"], r["closed_ms"]) == (9, "bar", n, None)
    assert r["title"] == "a.txt — Edited"


def test_reopened_window_with_the_same_title_returns_to_its_category(conn):
    n = node(conn)
    add_closed(conn, n, 2, title="Notes")
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT, title="Notes")], [10], now_ms=5)
    assert [(r["wid"], r["node_id"]) for r in list_windows(conn)] == [(9, n)]


def test_restart_brings_filed_windows_back_in_one_sweep(conn):
    # After a Mac restart every window has a new id; the first sweep must close the old rows and
    # revive them in the same push, or the new windows land in Unsorted for good.
    n = node(conn)
    sync_windows(conn, [w(1, space=10, bundle_id=TEXTEDIT, title="Notes")], None, now_ms=1)
    file_into(conn, 1, n)
    sync_windows(conn, [w(50, space=10, bundle_id=TEXTEDIT, title="Notes")], None, now_ms=100)
    assert [(r["wid"], r["node_id"], r["mode"]) for r in list_windows(conn)] == [(50, n, "bar")]


def test_a_reopened_app_window_without_a_pointer_takes_its_closed_row(conn):
    # Claude, Spotify, Notion: one window titled like the app, no document. Reopened, it goes back to its box.
    n = node(conn)
    sync_windows(conn, [w(1, space=10, bundle_id=TEXTEDIT, title="App")], [10], now_ms=1)  # w(): app "App"
    file_into(conn, 1, n)
    sync_windows(conn, [], [10], now_ms=2)
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT, title="App")], [10], now_ms=5)
    assert [(r["wid"], r["node_id"], r["mode"]) for r in list_windows(conn)] == [(9, n, "bar")]


def test_an_untitled_app_window_without_a_pointer_takes_its_closed_row(conn):
    n = node(conn)
    add_closed(conn, n, 2)
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT)], [10], now_ms=5)
    assert [(r["wid"], r["node_id"]) for r in list_windows(conn)] == [(9, n)]


def test_a_window_with_a_pointer_never_takes_a_pointerless_row(conn):
    n = node(conn)
    add_closed(conn, n, 2, title="App")
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT, title="App", document=DOC)], [10], now_ms=5)
    assert [(r["wid"], r["node_id"]) for r in list_windows(conn)] == [(9, None), (None, n)]


def test_a_pointerless_window_never_takes_a_row_with_a_pointer(conn):
    n = node(conn)
    add_closed(conn, n, 2, title="App", pointer=DOC)
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT, title="App")], [10], now_ms=5)
    assert [(r["wid"], r["node_id"]) for r in list_windows(conn)] == [(9, None), (None, n)]


def test_revive_prefers_the_most_recently_closed_match(conn):
    old, new = node(conn, "Old"), node(conn, "New")
    add_closed(conn, old, 2, title="Notes")
    add_closed(conn, new, 11, title="Notes")
    sync_windows(conn, [w(9, space=10, bundle_id=TEXTEDIT, title="Notes")], [10], now_ms=20)
    assert {r["wid"]: r["node_id"] for r in list_windows(conn)} == {9: new, None: old}


def test_a_second_window_of_an_open_app_does_not_take_a_pointerless_row(conn):
    n = node(conn)
    add_closed(conn, n, 2)
    sync_windows(conn, [w(1, space=10, bundle_id=TEXTEDIT, title="Draft", document=DOC)], [10], now_ms=3)
    both = [w(1, space=10, bundle_id=TEXTEDIT, document=DOC), w(9, space=10, bundle_id=TEXTEDIT)]
    sync_windows(conn, both, [10], now_ms=5)
    assert {r["wid"]: r["node_id"] for r in list_windows(conn)} == {1: None, 9: None, None: n}


def test_existing_window_never_takes_over_a_closed_row(conn):
    n = node(conn)
    add_closed(conn, n, 2, title="Notes", pointer=DOC)  # with a pointer: a window without one can't take it
    sync_windows(conn, [w(5, space=10, bundle_id=TEXTEDIT, title="Draft")], [10], now_ms=5)
    sync_windows(conn, [w(5, space=10, bundle_id=TEXTEDIT, title="Notes")], [10], now_ms=6)
    assert {r["wid"]: r["node_id"] for r in list_windows(conn)} == {5: None, None: n}


def test_window_id_reused_by_another_app_does_not_inherit_the_category(conn):
    n = node(conn)
    sync_windows(conn, [w(5, space=10, bundle_id="com.a")], [10], now_ms=1)
    file_into(conn, 5, n)
    sync_windows(conn, [w(5, space=10, bundle_id="com.b")], [10], now_ms=2)
    rows = {(r["wid"], r["bundle_id"]): r for r in list_windows(conn)}
    assert rows[(5, "com.b")]["node_id"] is None
    assert (rows[(None, "com.a")]["node_id"], rows[(None, "com.a")]["mode"]) == (n, "closed")


def test_patch_files_moves_and_locks_a_window(client, conn):
    n = node(conn)
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    url = f"/api/windows/{client.get('/api/windows').json()[0]['id']}"
    assert client.patch(url, json={"node_id": n}).json()["node_id"] == n
    r = client.patch(url, json={"locked": True}).json()
    assert (r["node_id"], r["locked"]) == (n, True)
    assert client.patch(url, json={"node_id": None}).json()["node_id"] is None
    bad = client.patch(url, json={"node_id": 999})
    assert (bad.status_code, bad.json()["detail"]) == (422, "no such box")
    assert client.patch("/api/windows/12345", json={"locked": True}).status_code == 404


def test_only_closed_windows_can_be_forgotten(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    row_id = client.get("/api/windows").json()[0]["id"]
    client.patch(f"/api/windows/{row_id}", json={"locked": True})
    live = client.delete(f"/api/windows/{row_id}")
    assert (live.status_code, live.json()["detail"]) == (409, "open windows can't be forgotten")
    client.put("/api/windows", json={"windows": [], "spaces": [4]})  # it closed; locked, so it stays Closed
    assert client.delete(f"/api/windows/{row_id}").status_code == 204
    assert client.get("/api/windows").json() == []


def test_a_vscode_window_points_at_the_folder_vscode_has_open(client, tmp_path):
    import dataclasses
    import json

    project = tmp_path / "work" / "RealTorch"
    project.mkdir(parents=True)
    code = tmp_path / "storage.json"
    code.write_text(json.dumps({"backupWorkspaces": {"folders": [{"folderUri": project.as_uri()}]}}))
    state = client.app.state
    state.settings = dataclasses.replace(state.settings, vscode_storage=code, projects_dir=tmp_path / "none")
    window = {"wid": 9, "app": "Code", "bundle_id": "com.microsoft.VSCode", "title": "a.py — RealTorch"}
    window["space"] = 4
    client.put("/api/windows", json={"windows": [window], "spaces": [4]})
    assert client.get("/api/windows").json()[0]["pointer"] == project.as_uri()
