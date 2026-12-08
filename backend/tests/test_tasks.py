"""D1: tasks with a box, due date, length, importance, status and link."""

import pytest


def add(client, **fields) -> dict:
    r = client.post("/api/tasks", json={"title": "A task", **fields})
    assert r.status_code == 201, r.text
    return r.json()


def ids(client, status: str | None = None) -> list[int]:
    params = {"status": status} if status else None
    return [t["id"] for t in client.get("/api/tasks", params=params).json()["tasks"]]


def test_add_and_list_a_task(client):
    box = next(n for n in client.get("/api/nodes").json() if n["name"] == "Internships")
    t = add(
        client,
        title=" Jane Street OA ",
        node_id=box["id"],
        due="2026-12-06",
        minutes=60,
        importance=3,
    )
    assert (t["title"], t["box"], t["due"], t["minutes"], t["importance"], t["status"]) == (
        "Jane Street OA",
        "Internships",
        "2026-12-06",
        60,
        3,
        "open",
    )
    assert t["touched_ms"] == t["created_ms"]
    assert t["done_ms"] is None and t["link"] is None
    assert ids(client) == [t["id"]]


def test_done_and_reopen(client):
    t = add(client)
    done = client.patch(f"/api/tasks/{t['id']}", json={"status": "done"}).json()
    assert done["status"] == "done" and done["done_ms"] is not None
    assert done["touched_ms"] >= t["touched_ms"]
    assert ids(client) == []
    assert ids(client, "done") == [t["id"]]
    assert ids(client, "all") == [t["id"]]
    back = client.patch(f"/api/tasks/{t['id']}", json={"status": "open"}).json()
    assert (back["status"], back["done_ms"]) == ("open", None)
    assert ids(client) == [t["id"]]


def test_patch_changes_only_what_it_names(client):
    t = add(client, due="2026-12-10", link="https://example.com/a")
    renamed = client.patch(f"/api/tasks/{t['id']}", json={"title": "x"}).json()
    assert (renamed["title"], renamed["due"], renamed["link"]) == ("x", "2026-12-10", "https://example.com/a")
    cleared = client.patch(f"/api/tasks/{t['id']}", json={"due": None}).json()
    assert (cleared["title"], cleared["due"]) == ("x", None)


@pytest.mark.parametrize(
    ("fields", "status", "detail"),
    [
        ({"title": "  "}, 422, "A to do needs a title"),
        (
            {"link": "javascript:alert(1)"},
            422,
            "Links must start with http:// or https://, or be a note: page",
        ),
        ({"node_id": 999}, 404, "No such box"),
        ({"importance": 4}, 422, None),
        ({"minutes": 0}, 422, None),
        ({"due": "12/06"}, 422, None),
    ],
)
def test_bad_tasks_are_refused(client, fields, status, detail):
    r = client.post("/api/tasks", json={"title": "A task", **fields})
    assert r.status_code == status
    if detail:
        assert r.json()["detail"] == detail
    t = add(client)
    r = client.patch(f"/api/tasks/{t['id']}", json=fields)
    assert r.status_code == status
    if detail:
        assert r.json()["detail"] == detail


def test_an_unknown_task_is_404(client):
    for r in (client.patch("/api/tasks/999", json={"title": "x"}), client.delete("/api/tasks/999")):
        assert (r.status_code, r.json()["detail"]) == (404, "No such to do")


def test_delete_a_task(client):
    t = add(client)
    assert client.delete(f"/api/tasks/{t['id']}").json() == {"deleted": t["id"]}
    assert ids(client, "all") == []


def test_deleting_a_box_keeps_its_tasks(client):
    box = client.post("/api/nodes", json={"name": "Clubs"}).json()
    t = add(client, node_id=box["id"])
    client.delete(f"/api/nodes/{box['id']}")
    [kept] = client.get("/api/tasks").json()["tasks"]
    assert (kept["id"], kept["node_id"], kept["box"]) == (t["id"], None, None)


def test_a_task_may_link_a_note(client):
    for link in ["note:week/2026-w49.md", "note:Big%20Ideas.md"]:
        r = client.post("/api/tasks", json={"title": "Rerun", "link": link})
        assert r.status_code == 201, link
        assert r.json()["link"] == link
    for link in ["note:../x.md", "note:x.txt", "note:", "note:a b.md"]:
        r = client.post("/api/tasks", json={"title": "Rerun", "link": link})
        assert r.status_code == 422, link
        assert r.json()["detail"] == "Links must start with http:// or https://, or be a note: page"


def test_notes_create_patch_clear_and_limit(client):
    t = add(client, notes="  skim first  ")
    assert t["notes"] == "skim first"
    assert add(client)["notes"] is None
    assert add(client, notes="   ")["notes"] is None
    r = client.patch(f"/api/tasks/{t['id']}", json={"notes": "new"})
    assert r.json()["notes"] == "new"
    r = client.patch(f"/api/tasks/{t['id']}", json={"importance": 3})
    assert r.json()["notes"] == "new"
    r = client.patch(f"/api/tasks/{t['id']}", json={"notes": None})
    assert r.json()["notes"] is None
    assert add(client, notes="x" * 500)["notes"] == "x" * 500
    r = client.post("/api/tasks", json={"title": "A", "notes": "x" * 501})
    assert r.status_code == 422
