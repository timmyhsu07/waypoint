"""I4: each workspace's to dos are written into its Notes page, workspaces/<slug>.md, between two markers."""

import time

from waypoint import todo_pages
from waypoint.notes import Notes, valid_path
from waypoint.todo_pages import END, START, block, due_text, merge, migrate_boxes, page_path, slug, sync_box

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
    assert page_path("Internships") == "workspaces/internships.md"
    assert page_path("R&D / Lab") == "workspaces/r-d-lab.md"
    assert page_path("  ...  ") == "workspaces/workspace.md"
    assert page_path("Café") == "workspaces/caf.md"
    assert page_path(None) == "workspaces/unsorted.md"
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
    box = next(n for n in client.get("/api/nodes").json() if n["name"] == "Research")
    client.post("/api/tasks", json={"title": "Pset 8", "node_id": box["id"], "due": "2026-12-11"})
    client.post("/api/tasks", json={"title": "Loose end"})
    notes = Notes(settings.notes_dir)
    assert "- [ ] Pset 8 -> Due Fri 12.11" in notes.read("workspaces/research.md")["text"]
    assert "- [ ] Loose end" in notes.read("workspaces/unsorted.md")["text"]
    # Moving it to Unsorted and finishing it rewrites both pages.
    tid = client.get("/api/tasks").json()["tasks"][0]["id"]
    client.patch(f"/api/tasks/{tid}", json={"node_id": None})
    assert "Pset 8" not in notes.read("workspaces/research.md")["text"]
    assert "- [ ] Pset 8" in notes.read("workspaces/unsorted.md")["text"]
    client.delete(f"/api/tasks/{tid}")
    assert "Pset 8" not in notes.read("workspaces/unsorted.md")["text"]


def test_renaming_a_box_moves_its_page(client, settings):
    box = client.post("/api/nodes", json={"name": "Seminar"}).json()
    notes = Notes(settings.notes_dir)
    page = notes.read("workspaces/seminar.md")
    notes.write("workspaces/seminar.md", page["text"] + "\nmy idea\n", page["version"])
    client.patch(f"/api/nodes/{box['id']}", json={"name": "Lab"})
    paths = [p["path"] for p in notes.list()]
    assert "workspaces/seminar.md" not in paths
    text = notes.read("workspaces/lab.md")["text"]
    assert text.startswith("# Lab\n") and "my idea" in text


def test_unchanged_page_is_not_rewritten(conn, settings):
    notes = Notes(settings.notes_dir)
    node_id = conn.execute("SELECT id FROM nodes WHERE name = 'Research'").fetchone()[0]
    assert sync_box(conn, notes, node_id) is True
    assert sync_box(conn, notes, node_id) is False


def test_a_page_error_never_fails_the_request(client, settings, monkeypatch, caplog):
    def broken(*_args):
        raise OSError("disk full")

    monkeypatch.setattr(todo_pages, "sync_box", broken)
    r = client.post("/api/tasks", json={"title": "Still saved"})
    assert r.status_code == 201
    assert "Still saved" not in caplog.text


def test_slugs_match_the_frontend():
    assert slug("Academic") == "academic"
    assert slug("RealTorch") == "realtorch"
    assert slug("Time Series!") == "time-series"
    assert slug("***") == "workspace"
    assert len(slug("a" * 80)) == 57


def test_boxes_move_to_workspaces_once(tmp_path):
    notes = Notes(tmp_path / "notes")
    notes.create("boxes/Classes.md", f"# Classes\n\nmine\n{START}\n- [ ] A\n{END}\n")
    notes.create("boxes/RealTorch.md", f"# RealTorch\n{START}\n{END}\n")
    notes.create("boxes/Research.md", "old research\n")
    notes.create("workspaces/research.md", "new research\n")
    notes.create(
        "week/2026-w50.md", "see [[boxes/RealTorch]] and [[boxes/Classes.md]] note:boxes/RealTorch.md\n"
    )
    assert migrate_boxes(notes) == 2
    assert notes.read("workspaces/academic.md")["text"].startswith("# Classes\n\nmine\n" + START)
    assert START in notes.read("workspaces/realtorch.md")["text"]
    assert notes.read("workspaces/research.md")["text"] == "new research\n"
    assert notes.read("boxes/Research.md")["text"] == "old research\n"
    text = notes.read("week/2026-w50.md")["text"]
    assert (
        text == "see [[workspaces/realtorch]] and [[workspaces/academic.md]] note:workspaces/realtorch.md\n"
    )
    assert "[[boxes/Research]]" not in text  # a page left in boxes/ keeps its links
    before = {p["path"]: notes.read(p["path"])["version"] for p in notes.list()}
    assert migrate_boxes(notes) == 0
    assert before == {p["path"]: notes.read(p["path"])["version"] for p in notes.list()}


def test_the_move_uses_git_and_drops_the_empty_folder(tmp_path):
    from waypoint.notes import NotesGit

    notes = Notes(tmp_path / "notes")
    git = NotesGit(notes.root)
    notes.create("boxes/Classes.md", "x\n")
    git.commit_if_dirty()
    assert migrate_boxes(notes, git) == 1
    assert not (notes.root / "boxes").exists()
    assert git.commit_if_dirty()


def test_the_move_relinks_only_moved_pages_and_skips_bad_bytes(tmp_path):
    notes = Notes(tmp_path / "notes")
    notes.create("boxes/Real Torch.md", "x\n")
    notes.create("boxes/Research.md", "old\n")
    notes.create("workspaces/research.md", "new\n")
    notes.create("a.md", "note:boxes/Real Torch.md [[boxes/Research]]\n")
    (notes.root / "b.md").write_bytes(b"[[boxes/Real Torch]] \xff\n")
    assert migrate_boxes(notes) == 1
    assert notes.read("a.md")["text"] == "note:workspaces/real-torch.md [[boxes/Research]]\n"
    assert (notes.root / "b.md").read_bytes() == b"[[boxes/Real Torch]] \xff\n"
