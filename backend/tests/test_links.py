import sqlite3

from waypoint.db import MIGRATIONS, connect, migrate


def node(client, name: str = "Prep") -> int:
    return next(n["id"] for n in client.get("/api/nodes").json() if n["name"] == name)


def test_links_crud(client):
    n = node(client)
    assert client.get(f"/api/nodes/{n}/links").json() == []
    a = client.post(f"/api/nodes/{n}/links", json={"title": " Docs ", "url": "https://a.example/x"})
    assert a.status_code == 201
    a = a.json()
    assert (a["title"], a["url"], a["node_id"]) == ("Docs", "https://a.example/x", n)
    b = client.post(f"/api/nodes/{n}/links", json={"title": "", "url": "http://b.example:8080/y"}).json()
    assert b["title"] == "b.example"
    assert [x["id"] for x in client.get(f"/api/nodes/{n}/links").json()] == [a["id"], b["id"]]
    r = client.put(f"/api/links/{a['id']}", json={"title": "New", "url": "https://c.example"})
    assert (r.status_code, r.json()["title"], r.json()["url"]) == (200, "New", "https://c.example")
    assert client.delete(f"/api/links/{a['id']}").status_code == 200
    assert [x["id"] for x in client.get(f"/api/nodes/{n}/links").json()] == [b["id"]]
    assert client.delete(f"/api/links/{a['id']}").status_code == 404
    assert (
        client.put(f"/api/links/{a['id']}", json={"title": "x", "url": "https://c.example"}).status_code
        == 404
    )


def test_link_validation(client):
    n = node(client)
    url = f"/api/nodes/{n}/links"
    for bad in [
        "javascript:alert(1)",
        "ftp://a.example/f",
        "https://",
        "a.example",
        "",
        "https://a.example/" + "x" * 2000,
    ]:
        assert client.post(url, json={"title": "t", "url": bad}).status_code == 422, bad
    assert client.post(url, json={"title": "t" * 121, "url": "https://a.example"}).status_code == 422
    assert (
        client.post("/api/nodes/999/links", json={"title": "t", "url": "https://a.example"}).status_code
        == 404
    )
    assert client.get("/api/nodes/999/links").status_code == 404


def test_links_go_with_their_node(client, conn):
    n = client.post("/api/nodes", json={"name": "Scratch"}).json()["id"]
    client.post(f"/api/nodes/{n}/links", json={"title": "t", "url": "https://a.example"})
    assert conn.execute("SELECT COUNT(*) FROM links").fetchone()[0] == 1
    assert client.delete(f"/api/nodes/{n}").status_code == 200
    assert conn.execute("SELECT COUNT(*) FROM links").fetchone()[0] == 0


def _old_db(tmp_path, names):
    conn = connect(tmp_path / "old.db")
    conn.executescript("BEGIN;\n" + "\n".join(MIGRATIONS[:16]) + "\nPRAGMA user_version = 16;\nCOMMIT;")
    for name in names:
        conn.execute("INSERT INTO nodes (name, created_ms) VALUES (?, 0)", (name,))
    conn.commit()
    return conn


def test_migration_renames_classes_and_fixes_five(tmp_path):
    conn = _old_db(tmp_path, ["Classes", "prep", "Lab"])
    assert migrate(conn) == len(MIGRATIONS)
    rows = {r["name"]: r["fixed"] for r in conn.execute("SELECT name, fixed FROM nodes")}
    assert rows == {
        "Academic": 1,
        "Research": 1,
        "Internships": 1,
        "RealTorch": 1,
        "Prep": 1,
        "Lab": 0,
    }


def test_migration_keeps_an_existing_academic(tmp_path):
    conn = _old_db(tmp_path, ["Classes", "academic"])
    migrate(conn)
    names = [r["name"] for r in conn.execute("SELECT name FROM nodes ORDER BY name")]
    assert names == ["Academic", "Classes", "Internships", "Prep", "RealTorch", "Research"]


def test_a_fresh_database_has_the_five(tmp_path):
    conn = connect(tmp_path / "new.db")
    migrate(conn)
    rows = conn.execute("SELECT name FROM nodes WHERE fixed = 1 ORDER BY name").fetchall()
    assert [r["name"] for r in rows] == ["Academic", "Internships", "Prep", "RealTorch", "Research"]
    assert isinstance(conn, sqlite3.Connection)
