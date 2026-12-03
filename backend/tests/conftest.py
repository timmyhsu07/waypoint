import pytest

from waypoint.config import Settings, ensure_dirs
from waypoint.db import connect, migrate


@pytest.fixture
def settings(tmp_path):
    return Settings(
        data_dir=tmp_path / "data",
        db_path=tmp_path / "data" / "waypoint.db",
        ui_dist=tmp_path / "dist",
    )


@pytest.fixture
def conn(settings):
    ensure_dirs(settings)
    c = connect(settings.db_path)
    migrate(c)
    yield c
    c.close()
