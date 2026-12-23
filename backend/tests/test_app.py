from fastapi.testclient import TestClient

from waypoint.app import create_app


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True, "version": "0.11.0", "db": "ok", "windows": False}


def test_health_says_when_a_window_list_has_come_since_the_start(client):
    """O6: Hammerspoon's watchdog pushes the list when this is False, as after a backend restart."""
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    assert client.get("/health").json()["windows"] is True


def test_settings_round_trip(client):
    assert client.put("/api/settings/colorway", json={"value": "scarlet"}).status_code == 200
    assert client.get("/api/settings").json() == {"colorway": "scarlet"}


def test_write_from_foreign_origin_is_refused(client):
    r = client.put("/api/settings/colorway", json={"value": "x"}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    assert client.get("/api/settings").json() == {}


def test_write_from_dev_server_is_allowed(client):
    r = client.put(
        "/api/settings/colorway", json={"value": "tokyo"}, headers={"Origin": "http://localhost:5173"}
    )
    assert r.status_code == 200


def test_unknown_host_is_refused(settings):
    with TestClient(create_app(settings), base_url="http://evil.example") as c:
        assert c.get("/health").status_code == 400


def test_bad_setting_key_and_oversized_value(client):
    assert client.put("/api/settings/BAD", json={"value": 1}).status_code == 422
    assert client.put("/api/settings/big", json={"value": "x" * 20_000}).status_code == 413


def test_ui_served_when_built(settings):
    settings.ui_dist.mkdir(parents=True)
    (settings.ui_dist / "index.html").write_text("<title>Waypoint</title>")
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8787") as c:
        assert "Waypoint" in c.get("/").text


def test_an_open_page_checks_for_a_new_build(settings):
    settings.ui_dist.mkdir(parents=True)
    (settings.ui_dist / "index.html").write_text("<title>Waypoint</title>")
    (settings.ui_dist / "main-abc.js").write_text("1")
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8787") as c:
        page = c.get("/")
        assert page.headers["cache-control"] == "no-cache"
        again = c.get("/", headers={"if-none-match": page.headers["etag"]})
        assert again.status_code == 304
        assert "cache-control" not in c.get("/main-abc.js").headers


def test_ui_missing_says_how_to_build(client):
    assert "make build" in client.get("/").text


CSP = (
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; "
    "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
)


def test_the_ui_is_served_with_a_csp(client):
    assert client.get("/").headers["content-security-policy"] == CSP
    assert client.get("/health").headers["content-security-policy"] == CSP


def test_only_the_design_gallery_can_be_framed_and_only_by_waypoint(client):
    # The gallery previews its variants in same-origin iframes; everything else stays unframeable (Z8).
    gallery = CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'")
    assert client.get("/gallery/").headers["content-security-policy"] == gallery
    assert client.get("/gallery/?v=topographic&embed=1").headers["content-security-policy"] == gallery
    for path in ("/", "/health", "/galleryx", "/api/settings", "/gallery/../"):
        assert client.get(path).headers["content-security-policy"] == CSP
