from waypoint.windows import WindowIn, list_open, remove_app, sync_windows


def w(wid: int, space: int, **kw) -> WindowIn:
    return WindowIn(wid=wid, app="App", space=space, **kw)


def test_sync_scoped_to_spaces_keeps_other_spaces(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(1, space=10)], [10], now_ms=2)  # a rescan of Space 10 only
    assert {r["wid"] for r in list_open(conn)} == {1, 2}


def test_sync_scoped_to_spaces_removes_missing_windows(conn):
    sync_windows(conn, [w(1, space=10), w(3, space=10)], [10], now_ms=1)
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2) == (1, 1)
    assert [r["wid"] for r in list_open(conn)] == [1]


def test_full_sweep_replaces_everything(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(5, space=30)], None, now_ms=2)
    assert [r["wid"] for r in list_open(conn)] == [5]


def test_window_moved_to_another_space_survives_old_space_rescan(conn):
    sync_windows(conn, [w(1, space=10)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=20)], [20], now_ms=2)  # seen on Space 20 now
    sync_windows(conn, [], [10], now_ms=3)  # Space 10 is empty
    assert [(r["wid"], r["space"]) for r in list_open(conn)] == [(1, 20)]


def test_remove_app_drops_its_windows_on_every_space(conn):
    sync_windows(conn, [w(1, space=10, pid=7), w(2, space=20, pid=7), w(3, space=10, pid=8)], None, now_ms=1)
    assert remove_app(conn, 7) == 2
    assert [r["wid"] for r in list_open(conn)] == [3]


def test_list_open_orders_by_recent_focus_unknown_last(conn):
    sync_windows(
        conn, [w(1, space=10, focused_ms=100), w(2, space=10), w(3, space=10, focused_ms=300)], None, now_ms=1
    )
    assert [r["wid"] for r in list_open(conn)] == [3, 1, 2]


def test_focus_time_is_kept_when_a_push_omits_it(conn):
    sync_windows(conn, [w(1, space=10, focused_ms=100)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=10, title="renamed")], [10], now_ms=2)
    row = list_open(conn)[0]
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
            "wid": 9,
            "app": "Code",
            "bundle_id": None,
            "title": "waypoint",
            "space": 4,
            "space_index": 2,
            "fullscreen": True,
            "focused_ms": None,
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
    assert sorted(r["wid"] for r in list_open(conn)) == [1, 3]


def test_put_drops_windows_on_closed_spaces(client):
    both = [{"wid": 9, "app": "Code", "space": 4}, {"wid": 8, "app": "Spotify", "space": 5}]
    client.put("/api/windows", json={"windows": both})
    body = {"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4], "live_spaces": [4]}
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 1}


def test_empty_live_spaces_drops_nothing(conn):
    # hs.spaces can briefly report no Spaces (the Dock restarting); there is always at least one.
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2, live_spaces=[]) == (1, 0)
    assert sorted(r["wid"] for r in list_open(conn)) == [1, 2]


def test_put_with_lua_empty_live_spaces_keeps_other_spaces(client):
    both = [{"wid": 9, "app": "Code", "space": 4}, {"wid": 8, "app": "Spotify", "space": 5}]
    client.put("/api/windows", json={"windows": both})
    body = {"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4], "live_spaces": {}}
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 0}
