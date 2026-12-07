"""K9: what kind of failure an attempt was, and how long its cooldown lasts.

Claude Code prints its limits as text ("You've hit your session limit · resets 3pm (America/Los_Angeles)",
"Claude AI usage limit reached|<epoch>"); the API gives a status, an error type and a retry-after header.
A stated reset time replaces the kind's default cooldown, capped at 8 days. An `output` failure (refusal,
cut off, bad JSON) has no cooldown: the provider is fine, the next model is tried.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta, tzinfo
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from waypoint.llm.backends.base import BackendError
from waypoint.llm.models import Model

COOLDOWN_S = {"limit": 300, "credit": 3600, "auth": 600, "down": 120, "busy": 120, "missing": 1800}
MAX_COOLDOWN = timedelta(days=8)
MODEL_SCOPED = {"busy", "missing"}
MAX_MESSAGE = 300


@dataclass
class Failure:
    kind: str
    key: str | None  # the provider, the model's spec for busy and missing, None for output
    until: datetime | None
    message: str


CREDIT = re.compile(r"credit balance|spend limit|out of usage credits|billing", re.I)
AUTH = re.compile(r"\b40[13]\b|/login|not logged in|invalid api key|oauth token", re.I)
LIMIT = re.compile(r"limit|\b429\b|quota|resource.exhausted", re.I)
MISSING = re.compile(r"\b404\b|not_found|issue with the selected model", re.I)
BUSY = re.compile(r"\b529\b|overloaded", re.I)


def _kind(err: BackendError) -> str:
    if err.output:
        return "output"
    text, etype, code = err.message or "", err.error_type or "", err.error_code or ""
    s = err.status
    if s is not None:
        if (
            s == 402
            or etype == "billing_error"
            or code == "enforced_spend_limit_reached"
            or CREDIT.search(text)
        ):
            return "credit"
        if s in (401, 403):
            return "auth"
        if s == 429:
            return "limit"
        if s == 404:
            return "missing"
        if s == 529 or etype == "overloaded_error":
            return "busy"
        return "down" if s >= 500 else "output"
    for kind, pattern in (("credit", CREDIT), ("auth", AUTH), ("limit", LIMIT), ("missing", MISSING)):
        if pattern.search(text):
            return kind
    return "busy" if BUSY.search(text) else "down"


def classify(model: Model, err: BackendError, now: datetime) -> Failure:
    message = (err.message or "")[:MAX_MESSAGE]
    kind = _kind(err)
    if kind == "output":
        return Failure("output", None, None, message)
    key = model.spec if kind in MODEL_SCOPED else model.provider
    if err.retry_after_s:
        until = now + timedelta(seconds=err.retry_after_s)
    else:
        until = parse_reset(message, now)
    if until is None or until <= now:
        until = now + timedelta(seconds=COOLDOWN_S[kind])
    return Failure(kind, key, min(until, now + MAX_COOLDOWN), message)


MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
EPOCH = re.compile(r"\|(\d{9,13})\b")
RESET = re.compile(
    r"\bresets?\s+(?:at\s+)?"
    r"(?:(?P<mon>jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?P<day>\d{1,2})(?!\d|:)"
    r"(?:st|nd|rd|th)?,?\s*(?:at\s+)?)?"
    r"(?:(?P<h>\d{1,2})(?::(?P<m>\d{2}))?\s*(?P<ampm>[ap]\.?m\.?)|(?P<h24>\d{1,2}):(?P<m24>\d{2}))?"
    r"(?:\s*\((?P<zone>[A-Za-z_]+(?:/[A-Za-z0-9_+-]+)*)\))?",
    re.I,
)
TRY_AGAIN = re.compile(r"try again in\s+(\d+)\s*(second|sec|minute|min|hour|hr)s?\b", re.I)
UNITS = {
    "second": "seconds",
    "sec": "seconds",
    "minute": "minutes",
    "min": "minutes",
    "hour": "hours",
    "hr": "hours",
}
# A date-only reset more than this far behind is next year's ("resets Jan 2" read in December).
YEAR_WRAP = timedelta(days=180)


def _zone(name: str | None, now: datetime) -> tzinfo:
    if name:
        try:
            return ZoneInfo(name)
        except (ZoneInfoNotFoundError, ValueError):
            pass
    return now.tzinfo or ZoneInfo("UTC")


def parse_reset(text: str, now: datetime) -> datetime | None:
    """When a limit message says it resets, or None. A time without a date that has passed means tomorrow."""
    if m := EPOCH.search(text):
        n = int(m.group(1))
        at = datetime.fromtimestamp(n / 1000 if n > 10**11 else n, tz=now.tzinfo)
        return at if at > now else None
    if m := TRY_AGAIN.search(text):
        return now + timedelta(**{UNITS[m.group(2).lower()]: int(m.group(1))})
    for m in RESET.finditer(text):
        if m.group("mon") or m.group("h") or m.group("h24"):
            return _reset_at(m, now)
    return None


def _reset_at(m: re.Match, now: datetime) -> datetime | None:
    tz = _zone(m.group("zone"), now)
    here = now.astimezone(tz)
    hour = minute = 0
    if m.group("h"):
        hour, minute = int(m.group("h")) % 12, int(m.group("m") or 0)
        if m.group("ampm").lower().startswith("p"):
            hour += 12
    elif m.group("h24"):
        hour, minute = int(m.group("h24")), int(m.group("m24"))
    if hour > 23 or minute > 59:
        return None
    if m.group("mon"):
        month = MONTHS.index(m.group("mon").lower()[:3]) + 1
        try:
            day = date(here.year, month, int(m.group("day")))
            at = datetime(day.year, day.month, day.day, hour, minute, tzinfo=tz)
            if at <= now and now - at > YEAR_WRAP:
                at = at.replace(year=here.year + 1)
        except ValueError:
            return None
        return at if at > now else None
    at = datetime(here.year, here.month, here.day, hour, minute, tzinfo=tz)
    return at if at > now else at + timedelta(days=1)
