"""G2: the internship Sheet. One spreadsheet, the one tab its link names, a row per Add."""

import json

import pytest
import requests
from google.auth.exceptions import RefreshError
from google_fixtures import TOKEN, MemoryStore, make_auth, stored
from sheet_fakes import LINK, SHEET_ID, FakeSheets

from waypoint import sheets
from waypoint.google_auth import SCOPES
from waypoint.sheets import (
    ALREADY,
    API_OFF,
    BAD_LINK,
    CONNECT_AGAIN,
    NO_HEADER,
    NO_TAB,
    NOT_LINKED,
    SheetError,
    SheetsApi,
    append,
    find_columns,
    parse_link,
)

TAB = "Main Companies"
HEADER = ["Company?", "POSITION", "Status", "Apply Link", "Deadline", "Date added", "Source"]


def grid() -> list[list[str]]:
    """Merged title rows, the header on row 3, two roles, a Status checkbox down to row 9 and a Source note
    on row 6 with no company."""
    return [
        ["2027 Internships", "", "", "", "", "", ""],
        [],
        list(HEADER),
        ["Jane Street", "SWE Intern", "FALSE"],
        ["Citadel", "", "TRUE"],
        ["", "", "FALSE", "", "", "", "ask Sam"],
        ["", "", "FALSE"],
        ["", "", "FALSE"],
        ["", "", "FALSE"],
    ]


AKUNA = {
    "company": "Akuna Capital",
    "role": "Quant Intern",
    "link": "https://akunacapital.com/careers",
    "deadline": "2026-12-20",
    "track": "Quant",
    "added": "2026-12-07",
    "source": "zero2sudo story 2026-12-07",
}


def test_a_link_gives_the_sheet_and_its_tab():
    assert parse_link(LINK) == (SHEET_ID, 0)
    assert parse_link(f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit#gid=1234") == (SHEET_ID, 1234)
    assert parse_link(f" https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit ") == (SHEET_ID, 0)
    for bad in (
        f"https://evil.example/spreadsheets/d/{SHEET_ID}/edit",
        f"https://docs.google.com/document/d/{SHEET_ID}/edit",
        "https://docs.google.com/spreadsheets/d/short/edit",
        f"http://docs.google.com/spreadsheets/d/{SHEET_ID}/edit",
    ):
        with pytest.raises(SheetError) as e:
            parse_link(bad)
        assert (e.value.status, e.value.message) == (422, BAD_LINK)


def test_the_header_row_is_found_below_merged_title_rows():
    assert find_columns(grid()) == (
        3,
        {"company": 0, "role": 1, "link": 3, "deadline": 4, "added": 5, "source": 6},
    )
    with pytest.raises(SheetError) as e:
        find_columns([["Title"], ["Firm name", "Role"]])
    assert e.value.message == NO_HEADER


def test_add_writes_the_next_row_of_the_matched_columns_only():
    s = FakeSheets({0: (TAB, grid()), 5: ("Application History", [["Password"]])})
    assert append(s, 0, AKUNA) == {"tab": TAB, "row": 7}
    q = "'Main Companies'!"
    assert s.writes == [
        {
            q + "A7": "Akuna Capital",
            q + "B7": "Quant Intern",
            q + "D7": "https://akunacapital.com/careers",
            q + "E7": "2026-12-20",
            q + "F7": "2026-12-07",
            q + "G7": "zero2sudo story 2026-12-07",
        }
    ]
    assert s.grids[0][1][6][2] == "FALSE"  # the Status checkbox on that row stays
    assert all(r.startswith(q) for reads in s.reads for r in reads)  # never another tab
    assert append(s, 0, {**AKUNA, "company": "Two Sigma", "role": ""})["row"] == 8


def test_a_role_already_in_the_sheet_is_refused():
    for company, role in (("jane  street", "swe intern"), ("Citadel", "Quant Intern"), ("Jane Street", "")):
        s = FakeSheets({0: (TAB, grid())})
        with pytest.raises(SheetError) as e:
            append(s, 0, {**AKUNA, "company": company, "role": role})
        assert (e.value.status, e.value.message) == (409, ALREADY)
        assert s.writes == []


def test_text_that_looks_like_a_formula_is_written_as_text():
    s = FakeSheets({0: (TAB, grid())})
    append(s, 0, {**AKUNA, "company": '=IMPORTXML("http://x.example")', "role": "+1", "source": "@me"})
    (cells,) = s.writes
    assert cells["'Main Companies'!A7"] == '\'=IMPORTXML("http://x.example")'
    assert cells["'Main Companies'!B7"] == "'+1"
    assert cells["'Main Companies'!G7"] == "'@me"


def test_the_tab_is_found_by_its_gid_after_a_rename():
    rows = grid()
    s = FakeSheets({0: ("Other", [["Company"]]), 77: ("Bob's list", rows)})
    assert append(s, 77, AKUNA) == {"tab": "Bob's list", "row": 7}
    assert all(k.startswith("'Bob''s list'!") for k in s.writes[0])
    with pytest.raises(SheetError) as e:
        append(s, 78, AKUNA)
    assert e.value.message == NO_TAB


def test_the_source_goes_in_notes_without_a_source_column():
    rows = [["Company", "Role", "Notes"], ["Jane Street", "SWE"]]
    s = FakeSheets({0: (TAB, rows)})
    assert append(s, 0, AKUNA) == {"tab": TAB, "row": 3}
    assert s.writes == [
        {
            "'Main Companies'!A3": "Akuna Capital",
            "'Main Companies'!B3": "Quant Intern",
            "'Main Companies'!C3": "zero2sudo story 2026-12-07",
        }
    ]


class Resp:
    def __init__(self, status: int, body: dict) -> None:
        self.status_code, self._body = status, body

    def json(self) -> dict:
        return self._body


class Session:
    """Only get and post exist, so the client can't do anything else."""

    def __init__(self, resp: Resp | Exception | None = None) -> None:
        self.calls: list[tuple] = []
        self.resp = resp

    def _answer(self, body: dict) -> Resp:
        if isinstance(self.resp, Exception):
            raise self.resp
        return self.resp or Resp(200, body)

    def get(self, url, params=None, timeout=None):
        self.calls.append(("GET", url, params))
        return self._answer({"sheets": [{"properties": {"sheetId": 0, "title": TAB}}], "valueRanges": []})

    def post(self, url, json=None, timeout=None):
        self.calls.append(("POST", url, json))
        return self._answer({})


def test_the_client_reaches_only_its_sheet_and_tab():
    session = Session()
    api = SheetsApi(session, SHEET_ID)
    base = f"https://sheets.googleapis.com/v4/spreadsheets/{SHEET_ID}"
    assert api.tabs() == {0: TAB}
    api.read(TAB, ["'Main Companies'!A1:AZ12", "'Main Companies'!B4:B"], "COLUMNS")
    api.write(TAB, {"'Main Companies'!B7": "x"})
    assert session.calls == [
        ("GET", base, {"fields": "sheets.properties(sheetId,title)"}),
        (
            "GET",
            base + "/values:batchGet",
            {"ranges": ["'Main Companies'!A1:AZ12", "'Main Companies'!B4:B"], "majorDimension": "COLUMNS"},
        ),
        (
            "POST",
            base + "/values:batchUpdate",
            {
                "valueInputOption": "USER_ENTERED",
                "data": [{"range": "'Main Companies'!B7", "values": [["x"]]}],
            },
        ),
    ]
    for tab, rng in (
        (TAB, "'Application History'!A1:Z9"),
        (TAB, "Main Companies!A1"),
        (TAB, "'Main Companies'!A1:B2;x"),
        ("Bob's", "'Bob's'!A1"),
    ):
        with pytest.raises(ValueError):
            api.read(tab, [rng])
    with pytest.raises(ValueError):
        api.write(TAB, {"'Main Companies'!A1:B2": "x"})  # single cells only
    with pytest.raises(ValueError):
        SheetsApi(session, "../../drive/v3/files")
    assert len(session.calls) == 3


def test_google_refusals_read_plainly():
    disabled = {
        "error": {
            "code": 403,
            "message": "Google Sheets API has not been used in project 1 before or it is disabled.",
            "status": "PERMISSION_DENIED",
            "details": [{"reason": "SERVICE_DISABLED"}],
        }
    }
    scope = {
        "error": {
            "code": 403,
            "status": "PERMISSION_DENIED",
            "details": [{"reason": "ACCESS_TOKEN_SCOPE_INSUFFICIENT"}],
        }
    }
    no_tab = {
        "error": {
            "code": 400,
            "message": "Unable to parse range: 'Gone'!A1:AZ12",
            "status": "INVALID_ARGUMENT",
        }
    }
    full = {
        "error": {
            "code": 400,
            "message": "Range ('Main Companies'!A1114) exceeds grid limits. Max rows: 1113, max columns: 29",
            "status": "INVALID_ARGUMENT",
        }
    }
    cases = [
        (Resp(403, disabled), 503, API_OFF),
        (Resp(403, scope), 409, CONNECT_AGAIN),
        (Resp(400, no_tab), 409, NO_TAB),
        (Resp(404, {"error": {"code": 404}}), 404, sheets.NOT_FOUND),
        (Resp(400, full), 409, sheets.TAB_FULL),
        (Resp(500, {}), 502, "Google Sheets said 500"),
        (requests.ConnectionError("offline"), 503, sheets.NO_ANSWER),
        (RefreshError("invalid_grant: Token has been expired or revoked."), 503, "Google not connected"),
        (RefreshError("temporarily unavailable"), 503, sheets.NO_ANSWER),
    ]
    for resp, status, message in cases:
        with pytest.raises(SheetError) as e:
            SheetsApi(Session(resp), SHEET_ID).tabs()
        assert (e.value.status, e.value.message) == (status, message)


def connect(client, tmp_path, scopes=SCOPES, sheet=None):
    client.app.state.google = make_auth(
        tmp_path / "g", client=False, store=MemoryStore(stored(dict(TOKEN, scopes=scopes)))
    )
    made = []

    def factory(creds, sheet_id):
        made.append(sheet_id)
        return sheet

    client.app.state.sheets_factory = factory
    return made


def test_link_check_and_unlink(client, tmp_path, conn):
    made = connect(client, tmp_path, sheet=FakeSheets({0: (TAB, grid())}))
    assert client.get("/api/sheet").json() == {
        "linked": False,
        "gid": None,
        "connected": True,
        "allowed": True,
    }
    assert client.get("/api/sheet/columns").json() == {"detail": NOT_LINKED}
    r = client.put("/api/sheet", json={"url": "https://example.com/x"})
    assert (r.status_code, r.json()["detail"]) == (422, BAD_LINK)
    r = client.put("/api/sheet", json={"url": LINK})
    assert r.json() == {"linked": True, "gid": 0, "connected": True, "allowed": True}
    assert SHEET_ID not in r.text and made == []  # linking calls nothing
    assert dict(conn.execute("SELECT key, value FROM google_state WHERE key LIKE 'sheet%'").fetchall()) == {
        "sheet_id": SHEET_ID,
        "sheet_gid": "0",
    }
    r = client.get("/api/sheet/columns")
    assert r.json() == {
        "tab": TAB,
        "header_row": 3,
        "columns": {"company": "A", "role": "B", "link": "D", "deadline": "E", "added": "F", "source": "G"},
    }
    assert made == [SHEET_ID]
    assert client.delete("/api/sheet").json()["linked"] is False


def test_a_sign_in_from_before_the_sheet_must_connect_again(client, tmp_path):
    made = connect(client, tmp_path, scopes=SCOPES[:2], sheet=FakeSheets({0: (TAB, grid())}))
    client.put("/api/sheet", json={"url": LINK})
    assert client.get("/api/sheet").json()["allowed"] is False
    r = client.get("/api/sheet/columns")
    assert (r.status_code, r.json()["detail"]) == (409, CONNECT_AGAIN)
    assert made == []


def test_signed_out_says_so(client):
    client.put("/api/sheet", json={"url": LINK})
    assert client.get("/api/sheet").json() == {"linked": True, "gid": 0, "connected": False, "allowed": False}
    r = client.get("/api/sheet/columns")
    assert (r.status_code, r.json()["detail"]) == (503, "Google not connected")


def test_get_sheet_changes_nothing_and_calls_nothing(client, tmp_path, conn):
    made = connect(client, tmp_path, sheet=FakeSheets({0: (TAB, grid())}))
    client.put("/api/sheet", json={"url": LINK})
    before = list(conn.execute("SELECT * FROM google_state"))
    client.get("/api/sheet")
    assert made == [] and list(conn.execute("SELECT * FROM google_state")) == before
    assert json.dumps(client.get("/api/google/status").json()).count(SHEET_ID) == 0


MINE = ["Company", "Position", "Date Applied", "Application Status", "Details / Apply Link", "Password"]


def test_a_header_with_halves_matches_either_and_a_password_column_never():
    assert find_columns([[], list(MINE)]) == (2, {"company": 0, "role": 1, "link": 4, "notes": 4})
    assert find_columns([["Company", "Notes / Password", "Passwords"]]) == (1, {"company": 0})


def test_one_field_per_column_the_link_first_else_the_story():
    s = FakeSheets({0: (TAB, [list(MINE), ["Jane Street", "SWE Intern", "", "", "", "secret"]])})
    assert append(s, 0, AKUNA) == {"tab": TAB, "row": 3}
    assert append(s, 0, {**AKUNA, "company": "Two Sigma", "link": None}) == {"tab": TAB, "row": 4}
    q = "'Main Companies'!"
    assert s.writes == [
        {q + "A3": "Akuna Capital", q + "B3": "Quant Intern", q + "E3": "https://akunacapital.com/careers"},
        {q + "A4": "Two Sigma", q + "B4": "Quant Intern", q + "E4": "zero2sudo story 2026-12-07"},
    ]
    assert not any(
        "F" in r.split("!")[1] for reads in s.reads[1:] for r in reads
    )  # never the Password column
