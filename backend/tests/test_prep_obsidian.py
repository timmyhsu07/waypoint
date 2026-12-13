"""V7-P3a: reading the vault's problem notes and taking their done state. Code only: no model call."""

import json
import shutil
from pathlib import Path

import pytest

from waypoint.db import connect
from waypoint.prep import obsidian, store

VAULT = Path(__file__).parent / "fixtures" / "vault"


@pytest.fixture(autouse=True)
def home_is_tmp(tmp_path, monkeypatch):
    # A vault must sit under the user's home and hold .obsidian: the home is the test's tmp dir.
    monkeypatch.setenv("HOME", str(tmp_path))


def read():
    return obsidian.read_vault(VAULT, "NeetCode 150")


def test_done_rules_and_skips():
    notes, counts = read()
    by = {n["slug"]: n for n in notes}
    assert set(by) == {"two-sum", "valid-anagram", "contains-duplicate", "valid-palindrome"}
    assert by["two-sum"]["done"] and by["two-sum"]["status"] == "done"
    assert by["valid-anagram"]["done"] and by["valid-anagram"]["status"] == "not-started"
    assert by["contains-duplicate"]["done"] and by["contains-duplicate"]["status"] == "not-started"
    assert not by["valid-palindrome"]["done"]
    assert counts == {"read": 5, "skipped": 1, "unreadable": 0}


def test_note_fields():
    n = {x["slug"]: x for x in read()[0]}["two-sum"]
    assert (n["number"], n["category"], n["title"], n["neet_slug"]) == (
        1,
        "Arrays & Hashing",
        "Two Sum",
        "two-integer-sum",
    )
    assert n["body"].startswith("# Two Sum") and "status:" not in n["body"]
    assert n["checklist"] == [False] * 4


def test_symlink_outside_the_folder_is_not_followed(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    outside = tmp_path / "outside.md"
    outside.write_text("# X\n[LeetCode](https://leetcode.com/problems/secret-one/)\n")
    (vault / "NeetCode 150" / "02 Two Pointers" / "link.md").symlink_to(outside)
    notes, counts = obsidian.read_vault(vault, "NeetCode 150")
    assert "secret-one" not in {n["slug"] for n in notes}
    assert counts["unreadable"] == 1


def test_import_twice_is_stable_and_done_is_never_unmarked(conn):
    notes, _ = read()
    first = obsidian.import_notes(conn, notes, 1000)
    assert first == {"imported": 4, "done_from_vault": 3}
    assert store.problem(conn, "valid-palindrome") is None
    assert store.problem(conn, "two-sum")["done"]
    second = obsidian.import_notes(conn, notes, 2000)
    assert second == {"imported": 4, "done_from_vault": 0}
    assert conn.execute("SELECT done_ms FROM problems WHERE slug = 'two-sum'").fetchone()[0] == 1000
    for n in notes:
        n["done"] = False
    obsidian.import_notes(conn, notes, 3000)
    assert store.problem(conn, "two-sum")["done"]
    assert conn.execute("SELECT count(*) FROM prep_notes").fetchone()[0] == 4


def test_a_neetcode_slug_becomes_the_notes_leetcode_slug(conn):
    obsidian.import_notes(conn, read()[0], 1000)
    assert store.ensure_problem(conn, "is-palindrome")["slug"] == "valid-palindrome"
    assert store.problem(conn, "is-palindrome") is None
    assert store.resolve_slug(conn, "valid-palindrome") == "valid-palindrome"
    assert store.resolve_slug(conn, "unrelated") == "unrelated"


def set_vault(client, path):
    """Straight into the settings table (the generic route refuses obsidian_ keys); the shared fixture
    vault sits outside the test's home, so it is copied in first."""
    s = client.app.state.settings
    if Path(path) == VAULT:
        path = s.data_dir.parent / "vault-copy"
        shutil.copytree(VAULT, path)
    c = connect(s.db_path)
    c.execute(
        "INSERT INTO settings (key, value) VALUES ('obsidian_vault', ?)"
        " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (json.dumps(str(path)),),
    )
    c.execute(  # the fixture vault keeps its notes in "NeetCode 150", not the real default folder
        "INSERT INTO settings (key, value) VALUES ('obsidian_folder', ?)"
        " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (json.dumps("NeetCode 150"),),
    )
    c.commit()
    c.close()


def test_sync_and_note_routes(client):
    set_vault(client, VAULT)
    r = client.post("/api/prep/sync")
    assert r.status_code == 200
    assert r.json() == {
        "read": 5,
        "imported": 4,
        "done_from_vault": 3,
        "skipped": 1,
        "written": 0,
        "skipped_changed": 0,
        "skipped_no_frontmatter": 0,
        "would_write": 2,
    }
    note = client.get("/api/prep/notes/two-sum").json()
    assert note["title"] == "Two Sum" and note["done"] and note["number"] == 1
    assert client.get("/api/prep/notes/nope").status_code == 404
    body = client.get("/api/prep").json()
    assert "two-sum" in body["notes"]
    client.post("/api/prep/attempts", json={"problem": "is-palindrome", "verdict": "Accepted"})
    assert client.get("/api/prep").json()["recent"][0]["slug"] == "valid-palindrome"
    assert client.post("/api/prep/problems/valid-palindrome/done").json()["done"] is True
    assert client.post("/api/prep/problems/nope/done").status_code == 404


def test_missing_vault_is_refused(client, tmp_path):
    set_vault(client, tmp_path / "nowhere")
    r = client.post("/api/prep/sync")
    assert r.status_code == 409 and r.json()["detail"] == "Not an Obsidian vault at the set path"


def test_done_rules_case_and_checklist_count(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    cat = vault / "NeetCode 150" / "02 Two Pointers"

    def note(name, slug, boxes):
        lines = "\n".join(f"- [{b}] step" for b in boxes)
        (cat / name).write_text(
            f"---\nstatus: not-started\n---\n# T\n[LeetCode](https://leetcode.com/problems/{slug}/)\n"
            f"\n## Practice checklist\n\n{lines}\n"
        )

    note("010 Lower - done.md", "lower-one", " " * 4)
    note("011 Five.md", "five-boxes", "x" * 5)
    note("012 Mixed.md", "mixed-boxes", "xxxx" + " ")
    note("013 Three.md", "three-boxes", "x" * 3)
    by = {n["slug"]: n for n in obsidian.read_vault(vault, "NeetCode 150")[0]}
    assert by["lower-one"]["done"] and by["five-boxes"]["done"]
    assert not by["mixed-boxes"]["done"] and not by["three-boxes"]["done"]


def test_a_symlink_loop_is_unreadable(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    cat = vault / "NeetCode 150" / "02 Two Pointers"
    (cat / "loop.md").symlink_to(cat / "loop.md")
    notes, counts = obsidian.read_vault(vault, "NeetCode 150")
    assert counts["unreadable"] == 1 and len(notes) == 4


def test_a_note_that_is_gone_is_dropped_but_done_stays(conn):
    notes, _ = read()
    obsidian.import_notes(conn, notes, 1000)
    obsidian.import_notes(conn, [n for n in notes if n["slug"] != "two-sum"], 2000)
    assert store.note_slugs(conn) == ["contains-duplicate", "valid-anagram", "valid-palindrome"]
    assert store.problem(conn, "two-sum")["done"]


def test_note_route_agrees_with_sticky_done_and_done_route_resolves(client):
    set_vault(client, VAULT)
    client.post("/api/prep/sync")
    assert client.get("/api/prep/notes/valid-palindrome").json()["done"] is False
    client.post("/api/prep/attempts", json={"problem": "valid-palindrome", "verdict": "Accepted"})
    assert client.post("/api/prep/problems/is-palindrome/done").json()["slug"] == "valid-palindrome"
    assert client.get("/api/prep/notes/valid-palindrome").json()["done"] is True


def vault_copy(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    return vault, vault / "NeetCode 150"


def done_everywhere(client):
    for slug in ("valid-palindrome", "two-sum", "valid-anagram", "contains-duplicate"):
        client.post("/api/prep/attempts", json={"problem": slug, "verdict": "Accepted"})
        client.post(f"/api/prep/problems/{slug}/done")


def test_write_back_is_off_by_default_and_preview_writes_nothing(client, tmp_path):
    vault, root = vault_copy(tmp_path)
    set_vault(client, vault)
    client.post("/api/prep/sync")
    done_everywhere(client)
    target = root / "02 Two Pointers" / "004 Valid Palindrome.md"
    before = target.read_bytes()
    r = client.post("/api/prep/sync").json()
    assert r["written"] == 0 and r["would_write"] == 3
    p = client.get("/api/prep/sync/preview").json()
    assert p["write"] is False
    assert {c["path"] for c in p["changes"]} >= {"02 Two Pointers/004 Valid Palindrome.md"}
    assert target.read_bytes() == before


def test_write_back_sets_only_the_status_line(client, tmp_path):
    vault, root = vault_copy(tmp_path)
    set_vault(client, vault)
    client.post("/api/prep/sync")
    done_everywhere(client)
    cat = root / "01 Arrays & Hashing"
    dup = cat / "003 Contains Duplicate.md"
    ana = cat / "002 Anagram - Done.md"
    pal = root / "02 Two Pointers" / "004 Valid Palindrome.md"
    dup_before, ana_before, pal_before = dup.read_bytes(), ana.read_bytes(), pal.read_bytes()
    assert client.put("/api/prep/sync/write", json={"on": True}).json() == {"write": True}
    r = client.post("/api/prep/sync").json()
    assert r["written"] == 3 and r["would_write"] == 0
    assert ana.exists() and ana.name == "002 Anagram - Done.md"
    for f, old in ((dup, dup_before), (ana, ana_before), (pal, pal_before)):
        assert f.read_bytes() == old.replace(b"status: not-started", b"status: done")
    assert client.post("/api/prep/sync").json()["written"] == 0
    assert not list(root.rglob(".waypoint-*"))


def test_missing_key_is_added_and_crlf_is_kept(tmp_path):
    vault, root = vault_copy(tmp_path)
    cat = root / "02 Two Pointers"
    note = (
        b"---\r\nnumber: 9\r\ncategory: X\r\n---\r\n# T\r\n"
        b"[LeetCode](https://leetcode.com/problems/crlf-one/)\r\n"
    )
    (cat / "009 Crlf.md").write_bytes(note)
    notes, _ = obsidian.read_vault(vault, "NeetCode 150")
    changes = obsidian.plan_done(vault, "NeetCode 150", notes, {"crlf-one"})
    assert changes == [{"path": "02 Two Pointers/009 Crlf.md", "before": None, "after": "status: done"}]
    r = obsidian.write_done(vault, "NeetCode 150", changes, obsidian.read_versions(notes))
    assert r["written"] == 1
    assert (cat / "009 Crlf.md").read_bytes() == note.replace(b"---\r\n# T", b"status: done\r\n---\r\n# T")


def test_no_frontmatter_is_skipped_and_changed_since_read_is_skipped(tmp_path):
    vault, root = vault_copy(tmp_path)
    cat = root / "02 Two Pointers"
    bare = b"# T\n[LeetCode](https://leetcode.com/problems/bare-one/)\n"
    (cat / "020 Bare.md").write_bytes(bare)
    notes, _ = obsidian.read_vault(vault, "NeetCode 150")
    changes = obsidian.plan_done(vault, "NeetCode 150", notes, {"bare-one", "valid-palindrome"})
    changed = cat / "004 Valid Palindrome.md"
    changed.write_bytes(changed.read_bytes() + b"\nmore\n")
    edited = changed.read_bytes()
    r = obsidian.write_done(vault, "NeetCode 150", changes, obsidian.read_versions(notes))
    assert r == {"written": 0, "skipped_changed": 1, "skipped_no_frontmatter": 1}
    assert (cat / "020 Bare.md").read_bytes() == bare and changed.read_bytes() == edited


def test_only_the_top_level_status_value_changes(tmp_path):
    vault, root = vault_copy(tmp_path)
    cat = root / "02 Two Pointers"
    link = b"[LeetCode](https://leetcode.com/problems/%s/)\n"
    nested = b"---\nmeta:\n  status: x\nstatus: todo  # why\n---\n# T\n" + link % b"nested-one"
    twice = b"---\nstatus: a\nstatus: b\n---\n# T\n" + link % b"twice-one"
    (cat / "030 Nested.md").write_bytes(nested)
    (cat / "031 Twice.md").write_bytes(twice)
    notes, _ = obsidian.read_vault(vault, "NeetCode 150")
    changes = obsidian.plan_done(vault, "NeetCode 150", notes, {"nested-one", "twice-one"})
    r = obsidian.write_done(vault, "NeetCode 150", changes, obsidian.read_versions(notes))
    assert r == {"written": 1, "skipped_changed": 0, "skipped_no_frontmatter": 1}
    assert (cat / "030 Nested.md").read_bytes() == nested.replace(
        b"status: todo  # why", b"status: done  # why"
    )
    assert (cat / "031 Twice.md").read_bytes() == twice


def test_a_folder_outside_the_vault_is_never_written(tmp_path):
    vault, root = vault_copy(tmp_path)
    notes, _ = obsidian.read_vault(vault, "NeetCode 150")
    changes = obsidian.plan_done(vault, "NeetCode 150", notes, {n["slug"] for n in notes})
    before = {p: p.read_bytes() for p in root.rglob("*.md")}
    for folder in ("", ".", "..", str(tmp_path)):
        r = obsidian.write_done(vault, folder, changes, obsidian.read_versions(notes))
        assert r["written"] == 0
    assert before == {p: p.read_bytes() for p in root.rglob("*.md")}
