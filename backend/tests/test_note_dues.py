import json
from datetime import date
from pathlib import Path

from waypoint import note_dues
from waypoint.note_dues import date_of, dues, lines_due
from waypoint.notes import Notes

CASES = json.loads((Path(__file__).parents[2] / "frontend/src/gallery/kit/dues.cases.json").read_text())
TODAY = date.fromisoformat(CASES["today"])


def test_reads_dates_as_the_page_does():
    got = [[text, d.isoformat() if (d := date_of(text, TODAY)) else None] for text, _ in CASES["dates"]]
    assert got == CASES["dates"]
    assert date_of("February 29", date(2027, 12, 30)) == date(2028, 2, 29)


def test_lists_a_pages_lines_with_a_date():
    got = [d | {"date": d["date"].isoformat()} for d in lines_due("\n".join(CASES["page"]), TODAY)]
    assert got == CASES["dues"]


def test_every_page_soonest_first_and_a_changed_file_is_read_again(tmp_path, monkeypatch):
    n = Notes(tmp_path / "notes")
    v = n.create("a.md", "text\nA -> far -> January 9\n")
    n.create("workspaces/b.md", "B -> near -> December 15\n")
    n.create("c.md", "nothing here\n")
    rows = dues(n, TODAY)
    assert [(d["path"], d["line"], d["what"]) for d in rows] == [
        ("workspaces/b.md", 0, "near"),
        ("a.md", 1, "far"),
    ]
    read = []
    real = Notes.read
    monkeypatch.setattr(Notes, "read", lambda self, p: read.append(p) or real(self, p))
    assert dues(n, TODAY) == rows and read == []
    n.write("a.md", "- [x] A -> far -> January 9\n", v)
    assert [d["what"] for d in dues(n, TODAY)] == ["near"] and read == ["a.md"]
    assert not any("nothing here" in text for _, text in note_dues._seen.values())


def test_the_route_answers_and_the_todos_group_brings_it(client):
    new = client.post("/api/notes/page", json={"path": "x.md", "text": "Essay -> draft -> December 1\n"})
    assert new.status_code == 201
    rows = client.get("/api/notes/dues").json()["dues"]
    assert [(d["path"], d["what"], d["from"], d["when"]) for d in rows] == [
        ("x.md", "draft", "Essay", "December 1")
    ]
    todos = client.get("/api/live", params={"group": "todos"}).json()["groups"]["todos"]["parts"]
    assert todos["/api/notes/dues"]["dues"] == rows
