"""An in-memory Google Sheet with the SheetsApi surface (G2): tabs by gid, each a grid of rows."""

from __future__ import annotations

import re

from waypoint.sheets import SheetError, quote_tab

_A1 = re.compile(r"([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?")
SHEET_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_ab"  # made up
LINK = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit?gid=0#gid=0"


def col_index(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def _trim(values: list[str]) -> list[str]:
    while values and values[-1] == "":
        values = values[:-1]
    return values


class FakeSheets:
    def __init__(
        self, grids: dict[int, tuple[str, list[list[str]]]], error: SheetError | None = None
    ) -> None:
        self.grids = grids
        self.error = error
        self.writes: list[dict[str, str]] = []
        self.reads: list[list[str]] = []

    def tabs(self) -> dict[int, str]:
        if self.error:
            raise self.error
        return {gid: title for gid, (title, _) in self.grids.items()}

    def _rows(self, tab: str) -> list[list[str]]:
        return next(rows for title, rows in self.grids.values() if title == tab)

    def _range(self, tab: str, rng: str) -> tuple[int, int, int, int]:
        prefix = quote_tab(tab) + "!"
        assert rng.startswith(prefix), rng
        m = _A1.fullmatch(rng[len(prefix) :])
        assert m, rng
        c0, r0, c1, r1 = m.groups()
        rows = self._rows(tab)
        return (
            col_index(c0),
            int(r0) - 1,
            col_index(c1 or c0),
            int(r1) - 1 if r1 else max(len(rows) - 1, int(r0) - 1),
        )

    def read(self, tab: str, ranges: list[str], major: str = "ROWS") -> list[list[list[str]]]:
        self.reads.append(list(ranges))
        rows = self._rows(tab)
        out = []
        for rng in ranges:
            c0, r0, c1, r1 = self._range(tab, rng)
            grid = [
                [(rows[r][c] if r < len(rows) and c < len(rows[r]) else "") for c in range(c0, c1 + 1)]
                for r in range(r0, r1 + 1)
            ]
            if major == "COLUMNS":
                grid = [list(col) for col in zip(*grid, strict=True)] if grid else []
            lines = [_trim(line) for line in grid]
            while lines and not lines[-1]:
                lines.pop()
            out.append(lines)
        return out

    def write(self, tab: str, cells: dict[str, str]) -> None:
        self.writes.append(dict(cells))
        rows = self._rows(tab)
        for rng, value in cells.items():
            c, r, _, _ = self._range(tab, rng)
            while len(rows) <= r:
                rows.append([])
            rows[r] += [""] * (c + 1 - len(rows[r]))
            rows[r][c] = value
