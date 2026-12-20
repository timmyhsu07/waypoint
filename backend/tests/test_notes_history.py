import os
import shutil
import subprocess

import pytest

from waypoint.notes import Notes, NotesGit

pytestmark = pytest.mark.skipif(shutil.which("git") is None, reason="git missing")

BASE = 1_700_000_000


def _git(root, *args, when=None):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    if when is not None:
        env["GIT_AUTHOR_DATE"] = env["GIT_COMMITTER_DATE"] = f"{when} +0000"
    cfg = ["-c", "user.name=T", "-c", "user.email=t@localhost", "-c", "commit.gpgsign=false"]
    subprocess.run(["git", "-C", str(root), *cfg, *args], check=True, capture_output=True, env=env)


def _commit(root, msg, when):
    _git(root, "add", "-A")
    _git(root, "commit", "-q", "-m", msg, when=when)


def _repo(tmp_path):
    root = tmp_path / "notes"
    root.mkdir()
    _git(root, "init", "-q")
    return root


def test_history_counts_and_orders(tmp_path):
    root = _repo(tmp_path)
    for i in range(3):
        (root / "a.md").write_text(f"v{i}\n")
        _commit(root, "c", BASE + i * 100)
    h = NotesGit(root).history("a.md")
    assert h == {
        "ok": True,
        "count": 3,
        "last_ms": (BASE + 200) * 1000,
        "recent": [(BASE + t) * 1000 for t in (200, 100, 0)],
    }
    assert NotesGit(root).history("a.md", limit=2)["recent"] == [(BASE + 200) * 1000, (BASE + 100) * 1000]


def test_history_follows_a_rename(tmp_path):
    root = _repo(tmp_path)
    for i in range(3):
        (root / "a.md").write_text(f"line one\nline two\nv{i}\n")
        _commit(root, "c", BASE + i * 100)
    _git(root, "mv", "a.md", "b.md")
    _commit(root, "mv", BASE + 300)
    assert NotesGit(root).history("b.md")["count"] == 4


def test_never_committed_page(tmp_path):
    root = _repo(tmp_path)
    (root / "a.md").write_text("x\n")
    _commit(root, "c", BASE)
    h = NotesGit(root).history("new.md")
    assert h == {"ok": True, "count": 0, "last_ms": None, "recent": []}


def test_no_repo_is_not_created(tmp_path):
    root = tmp_path / "notes"
    root.mkdir()
    h = NotesGit(root).history("a.md")
    assert h == {"ok": False, "count": 0, "last_ms": None, "recent": []}
    assert not (root / ".git").exists()


def test_history_route(client, tmp_path):
    root = _repo(tmp_path)
    (root / "a.md").write_text("x\n")
    _commit(root, "c", BASE)
    client.app.state.notes = Notes(root)
    client.app.state.notes_git = NotesGit(root)
    r = client.get("/api/notes/history", params={"path": "a.md"})
    assert r.status_code == 200 and r.json()["count"] == 1
    assert client.get("/api/notes/history", params={"path": "../x.md"}).status_code == 422


def test_recent_returns_the_eight_newest(client, tmp_path):
    root = tmp_path / "notes"
    n = Notes(root)
    for i in range(10):
        n.create(f"p{i}.md", "x")
        os.utime(root / f"p{i}.md", (BASE + i, BASE + i))
    client.app.state.notes = n
    pages = client.get("/api/notes/recent").json()["pages"]
    assert [p["path"] for p in pages] == [f"p{i}.md" for i in range(9, 1, -1)]
    assert pages[0] == {"path": "p9.md", "mtime_ms": (BASE + 9) * 1000}
