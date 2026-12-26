"""V7-Z: the build 0.7 review's security fixes: the vault check, reserved settings, CSP, origins, links."""

import json
import shutil
from pathlib import Path

import pytest

from waypoint.db import connect
from waypoint.prep import obsidian
from waypoint.prep.vault_settings import valid_vault

VAULT = Path(__file__).parent / "fixtures" / "vault"
EVIL = [{"Origin": "http://evil.example"}, {"Origin": "null"}]


@pytest.fixture(autouse=True)
def home_is_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))


def put_setting(client, key, value):
    s = client.app.state.settings
    c = connect(s.db_path)
    c.execute("INSERT INTO settings (key, value) VALUES (?, ?)", (key, json.dumps(value)))
    c.commit()
    c.close()


def node(client) -> int:
    return client.get("/api/nodes").json()[0]["id"]


def test_valid_vault_needs_obsidian_folder_and_home(tmp_path):
    data = tmp_path / "data"
    plain = tmp_path / "plain"
    plain.mkdir()
    assert not valid_vault(plain, data)
    (plain / ".obsidian").mkdir()
    assert valid_vault(plain, data)
    assert not valid_vault(tmp_path, data)  # the home itself, no .obsidian
    assert not valid_vault(tmp_path / "missing", data)


def test_vault_outside_home_is_refused(tmp_path, monkeypatch):
    elsewhere = tmp_path / "elsewhere"
    (elsewhere / ".obsidian").mkdir(parents=True)
    home = tmp_path / "home"
    home.mkdir()
    monkeypatch.setenv("HOME", str(home))
    assert not valid_vault(elsewhere, tmp_path / "data")
    link = home / "link"
    link.symlink_to(elsewhere)  # a symlink under home that escapes it
    assert not valid_vault(link, tmp_path / "data")


def test_vault_inside_the_data_dir_is_refused(tmp_path):
    data = tmp_path / "data"
    inner = data / "notes"
    (inner / ".obsidian").mkdir(parents=True)
    assert not valid_vault(inner, data)
    assert not valid_vault(data, data)


def test_sync_refuses_a_folder_that_is_not_a_vault_and_touches_nothing(client, tmp_path):
    plain = tmp_path / "v"
    shutil.copytree(VAULT, plain)
    shutil.rmtree(plain / ".obsidian")
    before = {p: p.read_bytes() for p in plain.rglob("*") if p.is_file()}
    put_setting(client, "obsidian_vault", str(plain))
    client.put("/api/prep/sync/write", json={"on": True})
    r = client.post("/api/prep/sync")
    assert r.status_code == 409 and r.json()["detail"] == "Not an Obsidian vault at the set path"
    r = client.get("/api/prep/sync/preview")
    assert r.status_code == 409 and r.json()["detail"] == "Not an Obsidian vault at the set path"
    assert before == {p: p.read_bytes() for p in plain.rglob("*") if p.is_file()}
    assert client.get("/api/prep").json()["notes"] == []


def test_sync_refuses_a_vault_inside_the_data_dir(client, settings):
    vault = settings.data_dir / "vault"
    shutil.copytree(VAULT, vault)
    put_setting(client, "obsidian_vault", str(vault))
    assert client.post("/api/prep/sync").status_code == 409


def test_write_done_refuses_a_non_vault(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    notes, _ = obsidian.read_vault(vault, "NeetCode 150")
    changes = obsidian.plan_done(vault, "NeetCode 150", notes, {n["slug"] for n in notes})
    shutil.rmtree(vault / ".obsidian")
    before = {p: p.read_bytes() for p in vault.rglob("*.md")}
    assert obsidian.write_done(vault, "NeetCode 150", changes, obsidian.read_versions(notes))["written"] == 0
    assert before == {p: p.read_bytes() for p in vault.rglob("*.md")}


def test_read_vault_keeps_the_folder_inside_the_vault(tmp_path):
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    for folder in ("", ".", "..", str(tmp_path)):
        assert obsidian.read_vault(vault, folder)[0] == []


def test_vault_route_validates(client, tmp_path):
    plain = tmp_path / "plain"
    plain.mkdir()
    r = client.put("/api/prep/vault", json={"vault": str(plain), "folder": "x"})
    assert r.status_code == 409
    vault = tmp_path / "v"
    shutil.copytree(VAULT, vault)
    assert client.put("/api/prep/vault", json={"vault": str(vault), "folder": ".."}).status_code == 422
    before = client.get("/api/settings").json()
    missing = client.put("/api/prep/vault", json={"vault": str(vault), "folder": "No such folder"})
    assert missing.status_code == 422 and missing.json()["detail"] == "No such folder in the vault"
    assert client.get("/api/settings").json() == before
    ok = client.put("/api/prep/vault", json={"vault": str(vault), "folder": "NeetCode 150"})
    assert ok.status_code == 200
    assert client.post("/api/prep/sync").status_code == 200


@pytest.mark.parametrize("key", ["obsidian_vault", "obsidian_folder", "prep_vault_write", "prep_x"])
def test_settings_route_refuses_reserved_keys(client, key):
    assert client.put(f"/api/settings/{key}", json={"value": "x"}).status_code == 403
    assert client.put("/api/settings/theme", json={"value": "ice"}).status_code == 200


def test_csp_has_the_extra_directives(client):
    for path in ("/", "/health", "/api/nodes"):
        csp = client.get(path).headers["content-security-policy"]
        for d in ("base-uri 'none'", "form-action 'none'", "object-src 'none'"):
            assert d in csp


@pytest.mark.parametrize("headers", EVIL)
def test_foreign_origins_get_403(client, headers):
    n = node(client)
    calls = [
        ("POST", "/api/prep/timer/start", None),
        ("PUT", "/api/prep/sync/write", {"on": True}),
        ("POST", f"/api/nodes/{n}/links", {"title": "", "url": "https://a.example"}),
        ("PUT", "/api/mail/abc/priority", {"priority": True}),
        ("PUT", "/api/calendar/done", {"done": True}),
    ]
    for method, path, body in calls:
        r = client.request(method, path, json=body, headers=headers)
        assert r.status_code == 403, path
    assert client.get(f"/api/nodes/{n}/links").json() == []


def test_wrong_host_gets_400(client):
    r = client.post("/api/prep/timer/start", headers={"Host": "evil.example"})
    assert r.status_code == 400
    assert client.get("/health", headers={"Host": "evil.example"}).status_code == 400


def test_link_cap_and_credentials(client):
    n = node(client)
    for url in ("https://user:pw@a.example/x", "https://user@a.example/"):
        r = client.post(f"/api/nodes/{n}/links", json={"title": "", "url": url})
        assert r.status_code == 422
    for i in range(200):
        assert client.post(f"/api/nodes/{n}/links", json={"url": f"https://a.example/{i}"}).status_code == 201
    assert client.post(f"/api/nodes/{n}/links", json={"url": "https://a.example/more"}).status_code == 409
