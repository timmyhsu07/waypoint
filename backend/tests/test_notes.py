import shutil
import subprocess
from datetime import date

import pytest

from waypoint.notes import (
    MAX_BODY,
    BadPath,
    Exists,
    Notes,
    NotesGit,
    Stale,
    backlinks,
    valid_path,
    week_path,
    week_template,
)

HAS_GIT = shutil.which("git") is not None


def test_week_path_is_the_iso_week():
    assert week_path(date(2026, 12, 6)) == "week/2026-w49.md"
    assert week_path(date(2026, 11, 30)) == "week/2026-w49.md"
    assert week_path(date(2027, 1, 1)) == "week/2026-w53.md"
    assert week_path(date(2027, 1, 4)) == "week/2027-w01.md"


def test_week_template_names_monday_to_sunday():
    assert week_template(date(2026, 12, 6)) == "# Week 49 · Nov 30 – Dec 6\n\n"
    assert week_template(date(2027, 1, 1)) == "# Week 53 · Dec 28 – Jan 3\n\n"


def test_create_read_write_delete(tmp_path):
    n = Notes(tmp_path / "notes")
    v1 = n.create("research/glimpse.md", "# GLIMPSE\n")
    got = n.read("research/glimpse.md")
    assert got == {"path": "research/glimpse.md", "text": "# GLIMPSE\n", "version": v1}
    v2 = n.write("research/glimpse.md", "# GLIMPSE\n\nnew line\n", v1)
    assert v2 != v1 and n.read("research/glimpse.md")["text"].endswith("new line\n")
    n.create("inbox.md")
    assert [p["path"] for p in n.list()] == ["inbox.md", "research/glimpse.md"]
    assert n.list()[0]["bytes"] == 0 and n.list()[1]["mtime_ms"] > 0
    with pytest.raises(Exists):
        n.create("inbox.md")
    n.delete("inbox.md")
    assert [p["path"] for p in n.list()] == ["research/glimpse.md"]
    with pytest.raises(FileNotFoundError):
        n.read("inbox.md")
    assert not list((tmp_path / "notes" / "research").glob(".*"))  # no temp files left behind


def test_save_refuses_a_stale_base(tmp_path):
    n = Notes(tmp_path / "notes")
    v1 = n.create("a.md", "one")
    (tmp_path / "notes" / "a.md").write_text("changed outside")
    with pytest.raises(Stale) as e:
        n.write("a.md", "two", v1)
    assert e.value.version == n.read("a.md")["version"]
    assert n.read("a.md")["text"] == "changed outside"


def test_a_save_to_a_page_deleted_outside_puts_it_back(tmp_path):
    n = Notes(tmp_path / "notes")
    v1 = n.create("a.md", "one")
    (tmp_path / "notes" / "a.md").unlink()
    n.write("a.md", "two", v1)
    assert n.read("a.md")["text"] == "two"


def test_text_over_a_megabyte_is_refused(tmp_path):
    n = Notes(tmp_path / "notes")
    with pytest.raises(ValueError):
        n.create("big.md", "x" * 1_000_001)


def test_paths_outside_the_folder_are_refused(tmp_path):
    n = Notes(tmp_path / "notes")
    bad = ["../x.md", "/etc/x.md", "a\\b.md", "x.txt", "a/b/c/d/e.md", ".hidden.md", "a//b.md", "", "a/.md"]
    for p in bad:
        assert not valid_path(p), p
        with pytest.raises(BadPath):
            n.create(p, "x")
        with pytest.raises(BadPath):
            n.read(p)
    for p in ["a.md", "week/2026-w49.md", "a/b/c.md", "a/b/c/d.md", "Big Ideas 2.md", "x" * 57 + ".md"]:
        assert valid_path(p), p
    assert not valid_path("x" * 58 + ".md")


def test_a_symlink_out_of_the_folder_is_refused(tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "secret.md").write_text("secret")
    n = Notes(tmp_path / "notes")
    n.create("ok.md", "fine")
    (tmp_path / "notes" / "link").symlink_to(outside)
    (tmp_path / "notes" / "leak.md").symlink_to(outside / "secret.md")
    for p in ["link/secret.md", "leak.md"]:
        with pytest.raises(BadPath):
            n.read(p)
        with pytest.raises(BadPath):
            n.write(p, "x", "0")
    assert [p["path"] for p in n.list()] == ["ok.md"]
    assert (outside / "secret.md").read_text() == "secret"


def test_ensure_week_creates_once(tmp_path):
    n = Notes(tmp_path / "notes")
    assert n.ensure_week(date(2026, 12, 6)) == ("week/2026-w49.md", True)
    n.write("week/2026-w49.md", "mine", n.read("week/2026-w49.md")["version"])
    assert n.ensure_week(date(2026, 12, 2)) == ("week/2026-w49.md", False)
    assert n.read("week/2026-w49.md")["text"] == "mine"


def test_week_is_created_by_post_not_get(client, settings):
    body = client.get("/api/notes").json()
    assert body["pages"] == [] and body["week"].startswith("week/")
    assert not (settings.data_dir / "notes" / body["week"]).exists()
    r = client.post("/api/notes/week")
    assert r.status_code == 200 and r.json() == {"path": body["week"], "created": True}
    assert client.post("/api/notes/week").json()["created"] is False
    assert [p["path"] for p in client.get("/api/notes").json()["pages"]] == [body["week"]]


@pytest.mark.skipif(not HAS_GIT, reason="git is not installed")
def test_git_commits_when_dirty(tmp_path):
    root = tmp_path / "notes"
    n = Notes(root)
    g = NotesGit(root)
    assert g.ensure_repo() and g.ok and g.last_commit_ms is None
    assert g.commit_if_dirty() is True  # the .gitignore for temp files
    assert g.commit_if_dirty() is False
    n.create("a.md", "one")
    assert g.commit_if_dirty() is True
    assert g.last_commit_ms is not None
    assert g.commit_if_dirty() is False
    log = subprocess.run(["git", "-C", str(root), "log", "--format=%an %s"], capture_output=True, text=True)
    assert log.stdout.startswith("Waypoint Notes ")
    again = NotesGit(root)  # after a restart, the last commit's time comes from git
    assert again.ensure_repo() and again.last_commit_ms is not None


def test_saves_work_without_git(client, tmp_path):
    root = tmp_path / "data" / "notes"
    g = NotesGit(root, git="/nonexistent/git")
    assert g.ensure_repo() is False and g.ok is False and g.commit_if_dirty() is False
    client.app.state.notes_git = g
    assert client.post("/api/notes/page", json={"path": "a.md", "text": "hi"}).status_code == 201
    assert client.get("/api/notes").json()["git"] == {"ok": False, "last_commit_ms": None}


def test_api_round_trip(client):
    r = client.post("/api/notes/page", json={"path": "research/glimpse.md", "text": "# G\n"})
    assert r.status_code == 201
    v1 = r.json()["version"]
    assert client.post("/api/notes/page", json={"path": "research/glimpse.md"}).status_code == 409
    page = client.get("/api/notes/page", params={"path": "research/glimpse.md"}).json()
    assert page == {"path": "research/glimpse.md", "text": "# G\n", "version": v1, "backlinks": []}
    r = client.put("/api/notes/page", json={"path": "research/glimpse.md", "text": "# G\nmore\n", "base": v1})
    assert r.status_code == 200
    v2 = r.json()["version"]
    stale = client.put("/api/notes/page", json={"path": "research/glimpse.md", "text": "x", "base": v1})
    assert stale.status_code == 409 and stale.json() == {"detail": "changed", "version": v2}
    assert client.get("/api/notes/page", params={"path": "../x.md"}).status_code == 422
    assert client.get("/api/notes/page", params={"path": "nope.md"}).status_code == 404
    assert client.delete("/api/notes/page", params={"path": "research/glimpse.md"}).status_code == 204
    assert client.get("/api/notes/page", params={"path": "research/glimpse.md"}).status_code == 404
    assert client.delete("/api/notes/page", params={"path": "research/glimpse.md"}).status_code == 404
    big = client.post("/api/notes/page", json={"path": "big.md", "text": "x" * 1_000_001})
    assert big.status_code == 413


def test_backlinks_find_wiki_links_by_name_and_path(tmp_path, client):
    n = Notes(tmp_path / "notes")
    n.create("research/glimpse.md", "# GLIMPSE\nsee [[glimpse]] myself")
    n.create("week/2026-w49.md", "- [ ] rerun [[GLIMPSE]]")
    n.create("inbox.md", "about [[research/glimpse]] and [[other]]")
    n.create("plain.md", "glimpse without brackets")
    assert backlinks(n, "research/glimpse.md") == ["inbox.md", "week/2026-w49.md"]
    assert backlinks(n, "inbox.md") == []
    client.app.state.notes = n
    page = client.get("/api/notes/page", params={"path": "research/glimpse.md"}).json()
    assert page["backlinks"] == ["inbox.md", "week/2026-w49.md"]


def test_a_body_over_the_cap_is_refused_before_it_is_parsed(client):
    """Not JSON at all, yet 413, not 422: the size is checked first, so a huge body is never parsed."""
    junk = b"x" * (MAX_BODY + 1)
    json_type = {"Content-Type": "application/json"}
    for method in ("PUT", "POST"):
        r = client.request(method, "/api/notes/page", content=junk, headers=json_type)
        assert r.status_code == 413


def test_a_chunked_body_over_the_cap_is_refused(client):
    def chunks():
        for _ in range(MAX_BODY // 65536 + 2):
            yield b"x" * 65536

    json_type = {"Content-Type": "application/json"}
    r = client.request("PUT", "/api/notes/page", content=chunks(), headers=json_type)
    assert r.status_code == 413


def test_the_largest_page_still_fits_under_the_body_cap(client):
    """A 1 MB page of the characters JSON escapes longest (6 bytes each) still saves."""
    text = "\x01" * 1_000_000
    assert client.post("/api/notes/page", json={"path": "worst.md", "text": text}).status_code == 201


def test_a_bad_page_body_is_422(client):
    r = client.put("/api/notes/page", json={"path": "a.md", "text": "x"})
    assert r.status_code == 422
    r = client.post("/api/notes/page", content=b"{", headers={"Content-Type": "application/json"})
    assert r.status_code == 422
