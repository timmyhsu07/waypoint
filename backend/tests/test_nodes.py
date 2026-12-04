def windows(client, *wids: int) -> dict[int, int]:
    """Push one Space with these window ids; returns wid -> row id."""
    scan = [{"wid": i, "app": f"App{i}", "space": 4} for i in wids]
    client.put("/api/windows", json={"windows": scan, "spaces": [4]})
    return {r["wid"]: r["id"] for r in client.get("/api/windows").json() if r["wid"] is not None}


def test_create_list_rename_and_delete_a_category(client):
    r = client.post("/api/nodes", json={"name": "  RealTorch "})
    assert r.status_code == 201
    node = r.json()
    assert (node["name"], node["windows"]) == ("RealTorch", 0)
    client.post("/api/nodes", json={"name": "Classes"})
    assert [n["name"] for n in client.get("/api/nodes").json()] == ["Classes", "RealTorch"]
    renamed = client.patch(f"/api/nodes/{node['id']}", json={"name": "Real Torch"})
    assert renamed.json()["name"] == "Real Torch"
    assert client.delete(f"/api/nodes/{node['id']}").json() == {"moved": 0}
    assert [n["name"] for n in client.get("/api/nodes").json()] == ["Classes"]
    assert client.delete(f"/api/nodes/{node['id']}").status_code == 404
    assert client.patch(f"/api/nodes/{node['id']}", json={"name": "X"}).status_code == 404


def test_blank_name_is_refused(client):
    assert client.post("/api/nodes", json={"name": "   "}).status_code == 422
    assert client.post("/api/nodes", json={"name": "x" * 61}).status_code == 422


def test_duplicate_name_is_refused_in_any_case(client):
    client.post("/api/nodes", json={"name": "RealTorch"})
    r = client.post("/api/nodes", json={"name": "realtorch"})
    assert (r.status_code, r.json()["detail"]) == (409, "A category named RealTorch already exists")


def test_rename_onto_another_category_is_refused(client):
    research = client.post("/api/nodes", json={"name": "Research"}).json()
    client.post("/api/nodes", json={"name": "Classes"})
    r = client.patch(f"/api/nodes/{research['id']}", json={"name": "CLASSES"})
    assert (r.status_code, r.json()["detail"]) == (409, "A category named Classes already exists")


def test_rename_changing_only_case_is_allowed(client):
    node = client.post("/api/nodes", json={"name": "realtorch"}).json()
    assert client.patch(f"/api/nodes/{node['id']}", json={"name": "RealTorch"}).json()["name"] == "RealTorch"


def test_delete_moves_its_windows_to_unsorted_and_keeps_locks(client):
    n = client.post("/api/nodes", json={"name": "RealTorch"}).json()["id"]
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
    n = client.post("/api/nodes", json={"name": "RealTorch"}).json()["id"]
    rows = windows(client, 1, 2)
    client.patch(f"/api/windows/{rows[1]}", json={"node_id": n})
    assert client.get("/api/nodes").json() == [{"id": n, "name": "RealTorch", "windows": 1}]
