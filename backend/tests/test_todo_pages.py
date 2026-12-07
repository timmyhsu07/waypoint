"""I4: each box's to dos are written into its Notes page, boxes/<Box>.md, between two markers."""

import time

from waypoint import todo_pages
from waypoint.notes import Notes, valid_path
from waypoint.todo_pages import END, START, block, due_text, merge, page_path, sync_box

DAY_MS = 86_400_000


def task(title, status="open", due=None, done_ms=None):
    return {"title": title, "status": status, "due": due, "done_ms": done_ms}


def test_due_text_matches_the_ui():
    assert due_text("2026-12-11") == "Due Fri 12.11"
    assert due_text("2027-01-04") == "Due Mon 01.04"


def test_block_lists_open_then_recent_done():
    now = int(time.time() * 1000)
    tasks = [
        task("No date"),
        task("Later", due="2026-12-20"),
        task("Pset 8", due="2026-12-11"),
        task("Old win", "done", done_ms=now - 8 * DAY_MS),
        task("Fresh win", "done", due="2026-12-04", done_ms=now - DAY_MS),
    ]
    assert block(tasks, now_ms=now) == "\n".join(
        [
            START,
            "- [ ] Pset 8 -> Due Fri 12.11",
            "- [ ] Later -> Due Sun 12.20",
            "- [ ] No date",
            "- [x] Fresh win -> Due Fri 12.04",
            END,
        ]
    )


def test_page_name_is_safe():
    assert page_path("Internships") == "boxes/Internships.md"
    assert page_path("R&D / Lab") == "boxes/R-D - Lab.md"
    assert page_path("  ...  ") == "boxes/box.md"
    assert page_path("Café") == "boxes/Caf-.md"
    assert page_path(None) == "boxes/Unsorted.md"
    long = page_path("x" * 200)
    assert valid_path(long) and long.endswith(".md")
    for name in ["Internships", "R&D / Lab", "  ...  ", "Café", ".hidden", "a" * 300]:
        assert valid_path(page_path(name)), name


def test_a_new_page_gets_a_title():
    text = merge("", "Research", f"{START}\n- [ ] A\n{END}")
    assert text.startswith("# Research\n\n")
    assert f"{START}\n- [ ] A\n{END}\n" in text


def test_my_text_outside_the_block_stays():
    mine = f"# Research\n\nmy notes above\n\n{START}\n- [ ] Old\n{END}\n\nmy notes below\n"
    out = merge(mine, "Research", f"{START}\n- [ ] New\n{END}")
    assert out == f"# Research\n\nmy notes above\n\n{START}\n- [ ] New\n{END}\n\nmy notes below\n"
    # A page without markers keeps all of its text and gets the list at the end.
    assert merge("just mine\n", "Research", f"{START}\n{END}") == f"just mine\n\n{START}\n{END}\n"


def test_creating_a_task_writes_its_box_page(client, settings):
    box = client.post("/api/nodes", json={"name": "Research"}).json()
    client.post("/api/tasks", json={"title": "Pset 8", "node_id": box["id"], "due": "2026-12-11"})
    client.post("/api/tasks", json={"title": "Loose end"})
    notes = Notes(settings.notes_dir)
    assert "- [ ] Pset 8 -> Due Fri 12.11" in notes.read("boxes/Research.md")["text"]
    assert "- [ ] Loose end" in notes.read("boxes/Unsorted.md")["text"]
    # Moving it to Unsorted and finishing it rewrites both pages.
    tid = client.get("/api/tasks").json()["tasks"][0]["id"]
    client.patch(f"/api/tasks/{tid}", json={"node_id": None})
    assert "Pset 8" not in notes.read("boxes/Research.md")["text"]
    assert "- [ ] Pset 8" in notes.read("boxes/Unsorted.md")["text"]
    client.delete(f"/api/tasks/{tid}")
    assert "Pset 8" not in notes.read("boxes/Unsorted.md")["text"]


def test_renaming_a_box_moves_its_page(client, settings):
    box = client.post("/api/nodes", json={"name": "Research"}).json()
    notes = Notes(settings.notes_dir)
    page = notes.read("boxes/Research.md")
    notes.write("boxes/Research.md", page["text"] + "\nmy idea\n", page["version"])
    client.patch(f"/api/nodes/{box['id']}", json={"name": "Lab"})
    paths = [p["path"] for p in notes.list()]
    assert "boxes/Research.md" not in paths
    text = notes.read("boxes/Lab.md")["text"]
    assert text.startswith("# Lab\n") and "my idea" in text


def test_unchanged_page_is_not_rewritten(conn, settings):
    notes = Notes(settings.notes_dir)
    conn.execute("INSERT INTO nodes (name, created_ms) VALUES ('Research', 0)")
    node_id = conn.execute("SELECT id FROM nodes").fetchone()[0]
    assert sync_box(conn, notes, node_id) is True
    assert sync_box(conn, notes, node_id) is False


def test_a_page_error_never_fails_the_request(client, settings, monkeypatch, caplog):
    def broken(*_args):
        raise OSError("disk full")

    monkeypatch.setattr(todo_pages, "sync_box", broken)
    r = client.post("/api/tasks", json={"title": "Still saved"})
    assert r.status_code == 201
    assert "Still saved" not in caplog.text
