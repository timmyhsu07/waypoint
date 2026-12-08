"""V7-P3a: reading the vault's problem notes and taking their done state. Code only: no model call."""

import shutil
from pathlib import Path

from waypoint.prep import obsidian, store

VAULT = Path(__file__).parent / "fixtures" / "vault"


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
    assert client.put("/api/settings/obsidian_vault", json={"value": str(path)}).status_code == 200


def test_sync_and_note_routes(client):
    set_vault(client, VAULT)
    r = client.post("/api/prep/sync")
    assert r.status_code == 200
    assert r.json() == {"read": 5, "imported": 4, "done_from_vault": 3, "skipped": 1}
    note = client.get("/api/prep/notes/two-sum").json()
    assert note["title"] == "Two Sum" and note["done"] and note["number"] == 1
    assert client.get("/api/prep/notes/nope").status_code == 404
    body = client.get("/api/prep").json()
    assert "two-sum" in body["notes"]
    client.post("/api/prep/attempts", json={"problem": "is-palindrome", "verdict": "Accepted"})
    assert client.get("/api/prep").json()["recent"][0]["slug"] == "valid-palindrome"
    assert client.post("/api/prep/problems/valid-palindrome/done").json()["done"] is True
    assert client.post("/api/prep/problems/nope/done").status_code == 404


def test_missing_vault_is_404(client, tmp_path):
    set_vault(client, tmp_path / "nowhere")
    r = client.post("/api/prep/sync")
    assert r.status_code == 404 and r.json()["detail"] == "No vault at the set path"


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
