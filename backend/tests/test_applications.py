"""G1: internship applications."""

STAGES = ["open", "applied", "oa", "interview", "offer", "rejected", "withdrawn"]


def add(client, company: str, **kw) -> dict:
    r = client.post("/api/applications", json={"company": company, **kw})
    assert r.status_code == 201, r.json()
    return r.json()


def listed(client) -> list[tuple]:
    return [
        (a["company"], a["role"], a["stage"]) for a in client.get("/api/applications").json()["applications"]
    ]


def test_add_and_list_in_stage_order(client):
    a = add(
        client,
        "Jane Street",
        role="SWE Intern",
        track="swe",
        deadline="2026-12-20",
        source_url="https://www.janestreet.com/join-jane-street/internships/",
        referral="Alex",
    )
    assert (a["stage"], a["verified"], a["track"], a["deadline"]) == ("open", False, "swe", "2026-12-20")
    add(client, "Akuna", role="Quant Intern", track="quant", deadline="2026-12-10")
    add(client, "Two Sigma", role="QR Intern", track="quant")
    add(client, "Citadel", role="SWE Intern", stage="applied")
    add(client, "HRT", role="Algo Dev", stage="interview")
    assert listed(client) == [
        ("Akuna", "Quant Intern", "open"),
        ("Jane Street", "SWE Intern", "open"),
        ("Two Sigma", "QR Intern", "open"),  # no deadline: after the ones with one
        ("Citadel", "SWE Intern", "applied"),
        ("HRT", "Algo Dev", "interview"),
    ]
    counts = client.get("/api/applications").json()["counts"]
    assert counts == {
        "open": 3,
        "applied": 1,
        "oa": 0,
        "interview": 1,
        "offer": 0,
        "rejected": 0,
        "withdrawn": 0,
    }


def test_two_roles_at_one_company_are_two_rows(client):
    add(client, "Jane Street", role="SWE Intern")
    trader = add(client, "Jane Street", role="Trader Intern")
    assert len(listed(client)) == 2
    r = client.post("/api/applications", json={"company": "jane street ", "role": "swe intern"})
    assert (r.status_code, r.json()["detail"]) == (409, "Already tracked")
    r = client.patch(f"/api/applications/{trader['id']}", json={"role": "SWE INTERN"})
    assert (r.status_code, r.json()["detail"]) == (409, "Already tracked")


def test_stage_moves_and_the_stale_clock(client, conn):
    a = add(client, "Citadel", role="SWE Intern")
    with conn:
        conn.execute("UPDATE applications SET stage_ms = 1 WHERE id = ?", (a["id"],))
    moved = client.post(f"/api/applications/{a['id']}/advance").json()
    assert moved["stage"] == "applied" and moved["stage_ms"] > 1
    for stage in ("oa", "interview", "offer", "offer"):
        moved = client.post(f"/api/applications/{a['id']}/advance").json()
        assert moved["stage"] == stage
    with conn:
        conn.execute("UPDATE applications SET stage_ms = 1 WHERE id = ?", (a["id"],))
    assert client.patch(f"/api/applications/{a['id']}", json={"note": "Team match"}).json()["stage_ms"] == 1
    rejected = client.patch(f"/api/applications/{a['id']}", json={"stage": "rejected"}).json()
    assert rejected["stage"] == "rejected" and rejected["stage_ms"] > 1
    assert client.post(f"/api/applications/{a['id']}/advance").json()["stage"] == "rejected"
    for path in ("advance",):
        assert client.post(f"/api/applications/999/{path}").status_code == 404
    assert client.patch("/api/applications/999", json={"note": "x"}).status_code == 404
    assert client.delete(f"/api/applications/{a['id']}").status_code == 204
    assert client.delete(f"/api/applications/{a['id']}").status_code == 404
    assert listed(client) == []


def test_bad_fields_are_422(client):
    for body in (
        {"company": "A", "track": "hft"},
        {"company": "A", "deadline": "12/15"},
        {"company": "A", "source_url": "javascript:alert(1)"},
        {"company": "   "},
        {"company": "A", "stage": "ghosted"},
        {"company": "x" * 121},
    ):
        assert client.post("/api/applications", json=body).status_code == 422, body
    a = add(client, "A")
    assert (
        client.patch(f"/api/applications/{a['id']}", json={"source_url": "file:///etc/hosts"}).status_code
        == 422
    )
    assert client.patch(f"/api/applications/{a['id']}", json={"company": ""}).status_code == 422


def test_get_applications_changes_nothing(client, conn):
    add(client, "Akuna", role="Quant Intern", deadline="2026-12-10")
    before = list(conn.iterdump())
    client.get("/api/applications")
    assert list(conn.iterdump()) == before


def test_the_stage_list_matches_the_table(client):
    assert list(client.get("/api/applications").json()["counts"]) == STAGES
