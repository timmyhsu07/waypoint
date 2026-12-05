import re

import pytest

from waypoint.config import REPO_ROOT
from waypoint.google_api import GoogleApi, GoogleError


class FakeResponse:
    def __init__(self, status: int, body: dict) -> None:
        self.status_code = status
        self._body = body

    def json(self) -> dict:
        return self._body


class FakeSession:
    def __init__(self, status: int = 200, body: dict | None = None) -> None:
        self.status, self.body = status, body or {}
        self.calls: list[tuple[str, dict | None]] = []

    def get(self, url, params=None, timeout=None):
        self.calls.append((url, params))
        return FakeResponse(self.status, self.body)


@pytest.mark.parametrize(
    "path",
    [
        "gmail/v1/users/me/profile",
        "gmail/v1/users/me/threads",
        "gmail/v1/users/me/threads/18c2f0a9b1d2e3f4",
        "gmail/v1/users/me/history",
        "calendar/v3/users/me/calendarList",
        "calendar/v3/calendars/en.usa%23holiday%40group.v.calendar.google.com/events",
    ],
)
def test_allowed_reads_go_through(path):
    s = FakeSession(body={"ok": 1})
    assert GoogleApi(s).get(path, {"q": 1}) == {"ok": 1}
    assert s.calls == [(f"https://www.googleapis.com/{path}", {"q": 1})]


@pytest.mark.parametrize(
    "path",
    [
        "gmail/v1/users/me/messages/send",
        "gmail/v1/users/me/drafts",
        "gmail/v1/users/me/threads/abc/trash",
        "gmail/v1/users/other@example.com/threads",
        "calendar/v3/calendars/primary/events/quickAdd",
        "https://evil.example.com/gmail/v1/users/me/profile",
    ],
)
def test_anything_else_is_refused(path):
    s = FakeSession()
    with pytest.raises(ValueError):
        GoogleApi(s).get(path)
    assert s.calls == []


def test_errors_carry_status_and_reason():
    s = FakeSession(404, {"error": {"code": 404, "errors": [{"reason": "notFound"}], "status": "NOT_FOUND"}})
    with pytest.raises(GoogleError) as e:
        GoogleApi(s).get("gmail/v1/users/me/history")
    assert (e.value.status, e.value.reason) == (404, "notFound")


def test_the_client_has_no_write_methods():
    public = {n for n in dir(GoogleApi) if not n.startswith("_")}
    assert public == {"get"}


def test_nothing_in_the_backend_calls_gmail_send():
    for path in (REPO_ROOT / "backend" / "waypoint").glob("*.py"):
        text = path.read_text()
        assert not re.search(r"(messages|drafts)/send", text), path.name
