import pytest
from fastapi.testclient import TestClient
from google_fixtures import make_auth

from waypoint.app import create_app
from waypoint.config import Settings, ensure_dirs
from waypoint.db import connect, migrate


@pytest.fixture
def settings(tmp_path):
    return Settings(
        data_dir=tmp_path / "data",
        db_path=tmp_path / "data" / "waypoint.db",
        ui_dist=tmp_path / "dist",
        sync=False,
    )


@pytest.fixture
def conn(settings):
    ensure_dirs(settings)
    c = connect(settings.db_path)
    migrate(c)
    yield c
    c.close()


@pytest.fixture
def client(settings, tmp_path):
    # A fake Google sign-in: no test reads or writes the real Keychain.
    google = make_auth(tmp_path / "google", client=False)
    with TestClient(create_app(settings, google=google), base_url="http://127.0.0.1:8787") as c:
        yield c
