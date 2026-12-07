def test_spotify_is_unknown_until_pushed(client):
    assert client.get("/api/spotify").json() == {"state": "unknown"}


def test_a_push_is_read_back(client):
    body = {
        "installed": True,
        "state": "playing",
        "title": "Song",
        "artist": "Band",
        "album": "Record",
        "position_s": 12.5,
        "duration_s": 200.0,
    }
    assert client.put("/api/spotify", json=body).status_code == 200
    got = client.get("/api/spotify").json()
    assert {k: got[k] for k in body} == body
    assert isinstance(got["at_ms"], int) and got["at_ms"] > 0


def test_closed_needs_no_track(client):
    assert client.put("/api/spotify", json={"installed": True, "state": "closed"}).status_code == 200
    got = client.get("/api/spotify").json()
    assert got["state"] == "closed" and got["title"] is None and got["position_s"] is None


def test_long_fields_are_refused(client):
    r = client.put("/api/spotify", json={"installed": True, "state": "playing", "title": "x" * 301})
    assert r.status_code == 422
    assert client.put("/api/spotify", json={"installed": True, "state": "loud"}).status_code == 422
    r = client.put("/api/spotify", json={"installed": True, "state": "paused", "position_s": -1})
    assert r.status_code == 422
    assert client.get("/api/spotify").json() == {"state": "unknown"}
