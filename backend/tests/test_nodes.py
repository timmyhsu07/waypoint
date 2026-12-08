def windows(client, *wids: int) -> dict[int, int]:
    """Push one Space with these window ids; returns wid -> row id."""
    scan = [{"wid": i, "app": f"App{i}", "space": 4} for i in wids]
    client.put("/api/windows", json={"windows": scan, "spaces": [4]})
    return {r["wid"]: r["id"] for r in client.get("/api/windows").json() if r["wid"] is not None}


def test_create_list_rename_and_delete_a_category(client):
    r = client.post("/api/nodes", json={"name": "  Scratch "})
    assert r.status_code == 201
    node = r.json()
    assert (node["name"], node["windows"]) == ("Scratch", 0)
    client.post("/api/nodes", json={"name": "Seminar"})
    assert [n["name"] for n in client.get("/api/nodes").json()] == [
        "Academic",
        "Internships",
        "Prep",
        "RealTorch",
        "Research",
        "Scratch",
        "Seminar",
    ]
    renamed = client.patch(f"/api/nodes/{node['id']}", json={"name": "Real Torch"})
    assert renamed.json()["name"] == "Real Torch"
    assert client.delete(f"/api/nodes/{node['id']}").json() == {"moved": 0}
    assert [n["name"] for n in client.get("/api/nodes").json()] == [
        "Academic",
        "Internships",
        "Prep",
        "RealTorch",
        "Research",
        "Seminar",
    ]
    assert client.delete(f"/api/nodes/{node['id']}").status_code == 404
    assert client.patch(f"/api/nodes/{node['id']}", json={"name": "X"}).status_code == 404


def test_blank_name_is_refused(client):
    assert client.post("/api/nodes", json={"name": "   "}).status_code == 422
    assert client.post("/api/nodes", json={"name": "x" * 61}).status_code == 422


def test_duplicate_name_is_refused_in_any_case(client):
    client.post("/api/nodes", json={"name": "Scratch"})
    r = client.post("/api/nodes", json={"name": "scratch"})
    assert (r.status_code, r.json()["detail"]) == (409, "A box named Scratch already exists")


def test_rename_onto_another_category_is_refused(client):
    other = client.post("/api/nodes", json={"name": "Other"}).json()
    client.post("/api/nodes", json={"name": "Seminar"})
    r = client.patch(f"/api/nodes/{other['id']}", json={"name": "SEMINAR"})
    assert (r.status_code, r.json()["detail"]) == (409, "A box named Seminar already exists")


def test_rename_changing_only_case_is_allowed(client):
    node = client.post("/api/nodes", json={"name": "scratch"}).json()
    assert client.patch(f"/api/nodes/{node['id']}", json={"name": "Scratch"}).json()["name"] == "Scratch"


def test_delete_moves_its_windows_to_unsorted_and_keeps_locks(client):
    n = client.post("/api/nodes", json={"name": "Scratch"}).json()["id"]
    rows = windows(client, 1, 2)
    client.patch(f"/api/windows/{rows[1]}", json={"node_id": n, "locked": True})
    client.patch(f"/api/windows/{rows[2]}", json={"node_id": n})
    windows(client, 1)  # window 2 closed: filed, so it stays as a Closed entry
    assert client.delete(f"/api/nodes/{n}").json() == {"moved": 2}
    after = {r["id"]: r for r in client.get("/api/windows").json()}
    locked = after[rows[1]]
    assert (locked["node_id"], locked["locked"], locked["mode"]) == (None, True, "bar")
    assert (after[rows[2]]["node_id"], after[rows[2]]["mode"]) == (None, "closed")


def test_categories_count_their_windows(client):
    n = client.post("/api/nodes", json={"name": "Scratch"}).json()["id"]
    rows = windows(client, 1, 2)
    client.patch(f"/api/windows/{rows[1]}", json={"node_id": n})
    node = next(x for x in client.get("/api/nodes").json() if x["id"] == n)
    assert (node["id"], node["name"], node["windows"]) == (n, "Scratch", 1)


def test_a_box_keeps_its_place_on_the_board(client):
    box = client.post("/api/nodes", json={"name": "Seminar"}).json()
    assert (box["x"], box["y"], box["w"], box["h"]) == (None, None, None, None)
    r = client.put(f"/api/nodes/{box['id']}/place", json={"x": 50, "y": 75, "w": 350, "h": 300})
    assert r.status_code == 200, r.text
    assert {k: r.json()[k] for k in ("x", "y", "w", "h")} == {"x": 50, "y": 75, "w": 350, "h": 300}
    ws = next(x for x in client.get("/api/workspaces").json() if x["id"] == box["id"])
    assert (ws["x"], ws["y"], ws["w"], ws["h"]) == (50, 75, 350, 300)


def test_a_place_off_the_board_is_refused(client):
    box = client.post("/api/nodes", json={"name": "Seminar"}).json()
    for bad in [{"x": -1}, {"y": 20001}, {"w": 249}, {"h": 174}, {"w": 2001}]:
        place = {"x": 0, "y": 0, "w": 350, "h": 300, **bad}
        assert client.put(f"/api/nodes/{box['id']}/place", json=place).status_code == 422, bad
    assert client.put("/api/nodes/999/place", json={"x": 0, "y": 0, "w": 350, "h": 300}).status_code == 404


def test_the_five_fixed_workspaces_exist_and_cannot_be_renamed_or_deleted(client):
    nodes = {n["name"]: n for n in client.get("/api/nodes").json() if n["fixed"]}
    assert sorted(nodes) == ["Academic", "Internships", "Prep", "RealTorch", "Research"]
    for n in nodes.values():
        r = client.patch(f"/api/nodes/{n['id']}", json={"name": "Other"})
        assert (r.status_code, r.json()["detail"]) == (409, "fixed workspace")
        r = client.delete(f"/api/nodes/{n['id']}")
        assert (r.status_code, r.json()["detail"]) == (409, "fixed workspace")
    other = client.post("/api/nodes", json={"name": "Other"}).json()
    assert other["fixed"] is False
    assert client.patch(f"/api/nodes/{other['id']}", json={"name": "Other2"}).status_code == 200


def test_map_and_workspaces_places_are_separate(client):
    n = next(x for x in client.get("/api/nodes").json() if x["name"] == "Prep")
    assert (n["map_x"], n["map_y"]) == (None, None)
    r = client.put(f"/api/nodes/{n['id']}/place", json={"board": "map", "x": -300, "y": 40})
    assert r.status_code == 200, r.text
    got = r.json()
    assert (got["map_x"], got["map_y"], got["x"], got["y"], got["w"], got["h"]) == (
        -300,
        40,
        None,
        None,
        None,
        None,
    )
    client.put(f"/api/nodes/{n['id']}/place", json={"x": 50, "y": 75, "w": 350, "h": 300})
    client.put(f"/api/nodes/{n['id']}/place", json={"board": "map", "x": 5, "y": 6})
    got = next(x for x in client.get("/api/nodes").json() if x["id"] == n["id"])
    assert (got["x"], got["y"], got["w"], got["h"], got["map_x"], got["map_y"]) == (50, 75, 350, 300, 5, 6)
    bad = client.put(f"/api/nodes/{n['id']}/place", json={"board": "map", "x": 20001, "y": 0})
    assert bad.status_code == 422
