"""Synthetic mail and calendar for visual checks, so screenshots never show my real inbox.

`uv run python -m waypoint.demo <data_dir>` seeds that dir and serves Waypoint on http://127.0.0.1:8797
with a fake, signed-in Google that never syncs. `--seed-only` seeds and exits. It refuses the real data
dir, and any database it didn't seed itself.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

from fastapi import FastAPI

from waypoint import triage
from waypoint.app import create_app
from waypoint.calendar import local_at, monday_of
from waypoint.config import REPO_ROOT, Settings, ensure_dirs
from waypoint.db import connect, migrate
from waypoint.google_api import get_state, set_state
from waypoint.google_auth import CLIENT_FILE, GoogleAuth
from waypoint.llm import cooldowns
from waypoint.llm.backends.base import Raw
from waypoint.llm.keychain import ANTHROPIC_ACCOUNT, MemoryKeychain
from waypoint.llm.models import Model, estimate_cost
from waypoint.notes import Exists, Notes, _md, week_path, week_template
from waypoint.runlog import log_run
from waypoint.sync import daily_plan
from waypoint.tabs import GroupIn, TabHub, TabIn
from waypoint.todo_pages import sync_all

PORT = 8797
# Not the real account: demo screenshots get shared.
DEMO_ACCOUNT = "me@example.com"
ME = f"Me <{DEMO_ACCOUNT}>"

HOSTILE_HTML = """<html><head><style>body{background:#fff;color:#000;font-family:Georgia}</style></head>
<body><div style="font-size:22px;color:red">Your online assessment is ready</div>
<p>Hi there, you have <b>3 days</b> left to finish the assessment.</p>
<p><a href="https://careers.acme.example.com/oa/start">Start the assessment</a></p>
<p><img src="https://track.acme.example.com/pixel.gif" width="1" height="1">
<img src="https://cdn.acme.example.com/banner.png" alt="Acme banner"></p>
<script>alert('x')</script><img src="x" onerror="alert('y')">
<p><a href="javascript:alert('z')">Unsubscribe</a></p>
<form action="https://acme.example.com/collect"><input name="email"><button>Confirm</button></form>
</body></html>"""

RECEIPT_HTML = """<table style="width:100%"><tr><td>1 x Algorithms Illuminated</td><td>$24.00</td></tr>
<tr><td>Shipping</td><td>$0.00</td></tr><tr><td><b>Total</b></td><td><b>$24.00</b></td></tr></table>
<p>Questions? <a href="mailto:orders@bookshop.example.com">orders@bookshop.example.com</a></p>"""

# (thread id, [(sender, subject, minutes ago, text, html, labels, attachments)])
THREADS = [
    (
        "demo01",
        [
            (
                "Dr. Elena Ruiz <eruiz@lab.example.edu>",
                "Lab sync moved to 13:00",
                12,
                "Hi all,\n\nLab sync moves to 13:00 today, same room (Hill 114).\n"
                "Agenda: https://lab.example.edu/agenda\n\nElena",
                None,
                ("INBOX", "UNREAD"),
                [],
            )
        ],
    ),
    (
        "demo02",
        [
            (
                "Acme Recruiting <jobs@acme.example.com>",
                "Your online assessment: 3 days left",
                47,
                None,
                HOSTILE_HTML,
                ("INBOX", "UNREAD"),
                [],
            )
        ],
    ),
    (
        "demo03",
        [
            (
                "Priya Natarajan <priya@cs.example.edu>",
                "GLIMPSE draft comments",
                60 * 26,
                "Left comments on sections 3 and 4. The UMAP figure needs a legend.",
                None,
                ("INBOX",),
                [],
            ),
            (
                ME,
                "Re: GLIMPSE draft comments",
                60 * 20,
                "Thanks, fixing the legend tonight.\n\nOn Wed, Priya wrote:\n"
                "> Left comments on sections 3 and 4.",
                None,
                ("SENT",),
                [],
            ),
            (
                "Priya Natarajan <priya@cs.example.edu>",
                "Re: GLIMPSE draft comments",
                95,
                "Looks good now. One more pass on the abstract?\n\nOn Thu, you wrote:\n"
                "> Thanks, fixing the legend"
                " tonight.\n>\n> On Wed, Priya wrote:\n>> Left comments on sections 3 and 4.",
                None,
                ("INBOX", "UNREAD"),
                [],
            ),
        ],
    ),
    (
        "demo04",
        [
            (
                "Sam Okafor <sam@lab.example.edu>",
                "UMAP ablation results (90M)",
                60 * 5,
                "Runs finished. n_neighbors 15 beats 50 on all three sets; numbers in the sheet.",
                None,
                ("INBOX",),
                [],
            )
        ],
    ),
    (
        "demo05",
        [
            (
                "Reading Group <rg@cs.example.edu>",
                "This week: interval scheduling",
                60 * 9,
                "We meet Friday 15:00. Read chapter 4.1 before.",
                None,
                ("INBOX",),
                [],
            )
        ],
    ),
    (
        "demo06",
        [
            (
                "Bookshop <orders@bookshop.example.com>",
                "Receipt for your order",
                60 * 30,
                None,
                RECEIPT_HTML,
                ("INBOX",),
                [],
            )
        ],
    ),
    (
        "demo07",
        [
            (
                "Prof. Wei Chen <wchen@cs.example.edu>",
                "Office hours this Friday",
                60 * 50,
                "Office hours move to Friday 15:00-16:00 this week.",
                None,
                ("INBOX",),
                [],
            )
        ],
    ),
    (
        "demo08",
        [
            (
                "Alex Kim <alex@example.com>",
                "Dinner on Sunday?",
                60 * 70,
                "Are you free Sunday evening? Thinking 19:00.",
                None,
                ("INBOX",),
                [],
            )
        ],
    ),
    (
        "demo09",
        [
            (
                "Department Admin <admin@cs.example.edu>",
                "Conference travel form",
                60 * 96,
                "Please fill in the attached form by next Wednesday.",
                None,
                ("INBOX",),
                [{"filename": "travel-form.pdf", "mime": "application/pdf", "size": 88_412}],
            )
        ],
    ),
    (
        "demo10",
        [
            (
                "Example Accounts <no-reply@accounts.example.com>",
                "New sign-in on Mac",
                60 * 120,
                "We noticed a new sign-in to your account on a Mac. If this was you, nothing to do.",
                None,
                ("INBOX",),
                [],
            )
        ],
    ),
]

CALENDARS = [
    ("demo-me", "Me", "#4a90d9", 1),
    ("demo-classes", "Academic", "#e8a33a", 0),
    ("demo-lab", "Lab", "#47ffa9", 0),
]

# (calendar, summary, location, weekday 0-6, start h:m, end h:m or None for all-day, flags)
WEEK = [
    ("demo-classes", "CS 514 Algorithms", "Hill 114", 0, (10, 20), (11, 40), {}),
    ("demo-classes", "CS 514 Algorithms", "Hill 114", 2, (10, 20), (11, 40), {}),
    ("demo-me", "Gym", "", 0, (7, 30), (8, 30), {}),
    ("demo-lab", "Lab sync", "Room 202", 1, (13, 0), (14, 0), {}),
    ("demo-lab", "Lab sync", "Room 202", 3, (13, 0), (14, 0), {}),
    ("demo-me", "Advisor 1:1", "Hill 260", 3, (13, 30), (14, 30), {}),
    ("demo-me", "Paper deadline", "", 1, None, None, {}),
    ("demo-me", "Department talk", "CoRE A", 2, (16, 0), (17, 0), {"declined": 1}),
    ("demo-me", "Focus time", "", 3, (9, 0), (9, 30), {"transparent": 1}),
    ("demo-me", "Office hours", "Hill 262", 4, (15, 0), (16, 0), {}),
    ("demo-me", "Hackathon kickoff", "Student center", 4, (21, 0), (24, 30), {}),
    ("demo-me", "Groceries", "", 5, (11, 0), (12, 30), {}),
    ("demo-me", "Dinner with Alex", "", 6, (19, 0), (21, 0), {}),
]


class _Store:
    def __init__(self, data: dict | None) -> None:
        self.data = data

    def load(self) -> dict | None:
        return self.data

    def save(self, token: dict) -> None:
        self.data = token

    def clear(self) -> None:
        self.data = None


class _NoSync:
    """The demo's stand-in for the Syncer: connected, never syncing."""

    running = False
    paused = False
    part = None

    def __init__(self, auth: GoogleAuth, db_path: Path) -> None:
        self.auth = auth
        self.db_path = db_path

    def trigger(self, if_older_than: float | None = None, only: str | None = None) -> bool:
        return False

    def pause(self, paused: bool) -> bool:
        return False

    def daily(self) -> dict:
        conn = connect(self.db_path)
        try:
            return daily_plan(conn, datetime.now())
        finally:
            conn.close()


class DemoBackend:
    """A model account for the demo: answers at once and never runs `claude` or reaches the network."""

    def __init__(self, provider: str, connected) -> None:
        self.provider = provider
        self._connected = connected
        self.reads_images = provider == "chatgpt"

    def connected(self) -> bool:
        return self._connected()

    def signed_in(self) -> bool:
        return self.connected()

    def models(self) -> list[str]:
        return []

    def run(
        self,
        model: Model,
        system: str,
        prompt: str,
        schema: dict | None,
        max_output_tokens: int,
        images: tuple[Path, ...] = (),
    ) -> Raw:
        props = (schema or {}).get("properties", {})
        if "labels" in props:
            # C1: Needs reply for a line with a question in it, else FYI.
            lines = [ln for ln in prompt.split("\n") if ln[:1].isdigit() and ". " in ln]
            labels = [{"n": int(ln.split(".")[0]), "label": "reply" if "?" in ln else "fyi"} for ln in lines]
            data = {"labels": labels}
        else:
            data = {"internships": STORY_INTERNSHIPS} if "internships" in props else {"ok": True}
        return Raw(
            text='{"ok": true}',
            data=data,
            model=model.id,
            tokens_in=1480,
            tokens_out=12,
            cache_read=0,
            cache_write=0,
            est_cost_usd=estimate_cost(model, 1480, 12, 0, 0),
            duration_ms=900,
        )


# (minutes ago, call, job, feature, spec, tokens in, tokens out, error kind): two calls fell back to the API.
RUNS = [
    (95, "d1", "triage", "C1", "claude:haiku", 1520, 40, None),
    (80, "d2", "parse_event", "B5", "claude:haiku", 900, 60, None),
    (60, "d3", "draft_reply", "C2", "claude:sonnet", 2100, 380, None),
    (25, "d4", "triage", "C1", "claude:haiku", 0, 0, "limit"),
    (25, "d4", "triage", "C1", "anthropic:claude-haiku-5-5", 1480, 35, None),
    (5, "d5", "test", "K8", "anthropic:claude-haiku-5-5", 1460, 8, None),
]
LIMIT_TEXT = "You've hit your session limit · resets {}"


# K11: two weeks of earlier calls for the Tokens chart, (job, feature, tokens in, tokens out) per day back.
HISTORY_JOBS = [
    ("triage", "C1", 1400, 40),
    ("parse_event", "B5", 800, 60),
    ("story_internships", "G7", 2600, 300),
]


# Y2: what the Sync page says of each part.
SYNC_RUNS = [
    ("sync_prep", "150 notes read, 1 marked done"),
    ("sync_gmail", "3 threads changed"),
    ("sync_calendar", "4 calendars, 31 events"),
]


def seed_runs(conn, now: datetime) -> None:
    """Replaces the run log and cooldowns with two weeks of earlier calls (no call id, so the Models page
    lists only the last six), six synthetic model calls and a Claude Pro limit."""
    from waypoint.llm.models import parse_spec

    conn.execute("DELETE FROM runs")
    conn.execute("DELETE FROM cooldowns")
    conn.commit()
    noon = now.replace(hour=12, minute=0, second=0, microsecond=0)
    for back in range(13, 0, -1):
        for i, (job, feature, t_in, t_out) in enumerate(HISTORY_JOBS):
            if (back + i) % 3 == 0 and i:
                continue  # not every job runs every day
            scale = 1 + (back * 7 + i * 3) % 5
            log_run(
                conn,
                job=job,
                feature_id=feature,
                backend="claude",
                model="claude:haiku",
                tokens_in=t_in * scale,
                tokens_out=t_out,
                duration_ms=1400,
                result="ok",
                now=noon - timedelta(days=back, minutes=i * 7),
            )
    until = now + timedelta(hours=2)
    reason = LIMIT_TEXT.format(until.strftime("%-I:%M%p").lower())
    for ago, call, job, feature, spec, t_in, t_out, kind in RUNS:
        m = parse_spec(spec)
        log_run(
            conn,
            job=job,
            feature_id=feature,
            backend=m.provider,
            model=spec,
            tokens_in=t_in,
            tokens_out=t_out,
            est_cost_usd=estimate_cost(m, t_in, t_out, 0, 0) if m.provider == "anthropic" else 0.0,
            duration_ms=1400,
            result=None if kind else "ok",
            error=reason if kind else None,
            error_kind=kind,
            cooldown_until_ms=int(until.timestamp() * 1000) if kind else None,
            call_id=call,
            now=now - timedelta(minutes=ago),
        )
    cooldowns.put(conn, "claude", "limit", until, reason)
    for job, said in SYNC_RUNS:
        log_run(conn, job=job, feature_id="O1", duration_ms=900, result=said, now=now - timedelta(minutes=3))


# I1: three made-up pages; this week's links to the glimpse page and has two open lines.
NOTE_PAGES = {
    "research/glimpse.md": (
        "# GLIMPSE\n\nUMAP ablation for the imaging lab. Runs live in the lab notebook.\n\n"
        "## Runs\n\n- [x] Batch 2 with `n_neighbors=15`\n- [ ] Batch 3 with **n_neighbors=30**\n\n"
        "> Keep the seed fixed at 7.\n\nPaper: [UMAP](https://arxiv.org/abs/1802.03426)\n"
    ),
    "prep/oa-notes.md": (
        "# OA notes\n\nExample Co OA due Sunday: 90 minutes, two problems.\n\n"
        "1. Intervals first\n2. Then graphs\n"
    ),
}


def seed_notes(notes_dir: Path, today: date) -> None:
    """Makes the demo's pages once; a page already there (edited while trying the demo) stays."""
    notes = Notes(notes_dir)
    pages = dict(NOTE_PAGES)
    lines = "- [ ] Rerun [[glimpse]] batch 3\n- [ ] Email the lab about figures\n- [x] Pset 8\n"
    # N4: one due date that flashes (from 2 days before) and one that does not yet.
    lines += "".join(
        f"{what} -> {_md(today + timedelta(days=days))}\n"
        for what, days in (("Algorithms -> DP review", 1), ("Research -> UMAP figures", 6))
    )
    pages[week_path(today)] = week_template(today) + lines
    # N1: the blank Notes page.
    pages["notes.md"] = (
        f"# This week\nExample Co -> online assessment -> {_md(today + timedelta(days=2))}\n"
        f"Intro to ML -> pset 9 -> {_md(today + timedelta(days=9))}\n\n"
        "// nothing here needs a title or a folder\n"
        "- [ ] ask the lab about the figures #research\n- [x] pset 8 #academic\n"
    )
    for path, text in pages.items():
        try:
            notes.create(path, text)
        except Exists:
            pass


def no_real_vault(conn, data_dir: Path) -> None:
    """The Obsidian vault is a setting whose default is my real one, and Prep can write to it.
    The demo starts on a folder that isn't there; one picked in the demo stays."""
    with conn:
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES ('obsidian_vault', ?)",
            (json.dumps(str(data_dir / "vault")),),
        )


def _no_flow(cfg: dict, scopes: list[str]) -> dict:
    raise RuntimeError("the demo server never signs in")


def _fake_auth(data_dir: Path) -> GoogleAuth:
    token = {
        "token": "demo",
        "refresh_token": "demo",
        "client_id": "demo",
        "client_secret": "demo",
        "token_uri": "https://oauth2.googleapis.com/token",
    }
    return GoogleAuth(
        data_dir / CLIENT_FILE,
        _Store({"creds": token, "email": DEMO_ACCOUNT}),
        _no_flow,
        fetch_email=lambda creds: DEMO_ACCOUNT,
        refresh=lambda creds: None,
        revoke=lambda token: None,
    )


# Boxes and to dos from docs/design-brief.md section 10 and the T-Today draft (synthetic). Each is
# (title, box, minutes, days from today or None, importance); the last one is done today.
BOXES = ["Research", "Internships", "Prep", "Academic"]
# Synthetic windows for the Map and the switcher: (app, title, box or None for Unsorted, stored, Space).
WINDOWS = [
    ("Google Chrome", "GLIMPSE notebook · colab", "Research", False, 1),
    ("Google Chrome", "UMAP paper · arxiv", "Research", True, 1),
    ("Code", "glimpse/pipeline.py", "Research", False, 2),
    ("Zotero", "Library", "Research", True, 2),
    ("Terminal", "glimpse · ssh", "Research", False, 2),
    ("Preview", "umap-figures.pdf", "Research", False, 1),
    ("Notes", "Lab sync agenda", "Research", True, 1),
    ("Google Chrome", "Jane Street OA portal", "Internships", False, 3),
    ("Google Chrome", "Applications tracker", "Internships", False, 3),
    ("Mail", "Recruiter thread", "Internships", True, 3),
    ("Google Chrome", "LeetCode · intervals", "Prep", False, 4),
    ("Notes", "patterns.md", "Prep", False, 4),
    ("Google Chrome", "Canvas · Linear Algebra", "Academic", False, 1),
    ("Preview", "pset9.pdf", "Academic", False, 1),
    ("Finder", "Downloads", None, False, 1),
    ("Spotify", "", None, True, 1),
]
TASKS = [
    ("GLIMPSE · UMAP ablation", "Research", 90, 2, 2),
    ("Jane Street OA", "Internships", 60, 4, 3),
    ("LeetCode review · intervals", "Prep", 30, 0, 2),
    ("Pset 9 · linear algebra", "Academic", 120, 1, 2),
    ("Startup interview prep", "Internships", 45, 6, 2),
    ("Final exam · algorithms", "Academic", 180, 13, 3),
    ("Lab notebook backfill", "Research", 30, -2, 1),
    ("Fig drafts for lab sync", "Research", 45, None, 2),
]
DONE_TODAY = ("Seg QC batch 3", "Research", 30, None, 2)


# F9: probability questions: (days ago, question, topic, minutes, result, how sure).
QUESTIONS = [
    (1, "Expected flips to see HH", "Expectation", 9, "right", 3),
    (1, "Stick broken in three", "Geometry", 14, "hint", 2),
    (2, "Two aces, one is known", "Conditional", 6, "right", 4),
    (3, "Random walk to +3 or -2", "Markov chains", 12, "wrong", 1),
    (4, "Shared birthday, 23 people", "Counting", 4, "right", 4),
]
# H1: practice problems for the Prep page: (slug, title, difficulty, tags, attempts, review). An attempt
# is (days ago, hour, verdict, minutes, confidence, hint); a review is (step, due in days), 6 due by today.
# Saved tabs (L2) in two boxes: (box, url, title, group, park mode). Synthetic public pages.
WORKSPACE_TABS = [
    ("Research", "https://arxiv.org/abs/1706.03762", "Attention Is All You Need", "Papers", "sleep"),
    (
        "Research",
        "https://arxiv.org/abs/2005.14165",
        "Language Models are Few-Shot Learners",
        "Papers",
        "sleep",
    ),
    ("Research", "https://pytorch.org/docs/stable/nn.html", "torch.nn — PyTorch docs", "Docs", "live"),
    ("Research", "https://docs.python.org/3/library/asyncio.html", "asyncio — Python docs", "Docs", "close"),
    ("Research", "https://github.com/karpathy/nanoGPT", "karpathy/nanoGPT", None, "close"),
    (
        "Internships",
        "https://www.janestreet.com/join-jane-street/internships/",
        "Jane Street internships",
        None,
        "close",
    ),
    ("Internships", "https://www.citadel.com/careers/open-opportunities/", "Citadel careers", None, "close"),
    ("Internships", "https://simplify.jobs/", "Simplify", None, "sleep"),
]
WORKSPACE_NOTE = ("Research", "Stopped at section 3.2 of the attention paper; rerun the ablation")


# Made-up internship applications (G1): (company, role, track, stage, deadline in days, days since the stage
# moved, verified, referral). Two are stale (16 and 21 days), one Open one is due in 3 days.
APPLICATIONS = [
    ("Orbital Capital", "Quant Research Intern", "quant", "open", 3, 1, True, None),
    ("Northwind Trading", "Trader Intern", "quant", "open", 18, 2, False, None),
    ("Lumen Labs", "ML Intern", "ml", "open", None, 0, True, None),
    ("Cobalt Systems", "SWE Intern", "swe", "applied", None, 16, True, "Priya"),
    ("Harbor Analytics", "Data Intern", "other", "applied", None, 4, True, None),
    ("Vertex Markets", "SWE Intern", "swe", "oa", None, 21, True, None),
    ("Kestrel AI", "Research Intern", "ml", "oa", None, 2, True, None),
    ("Meridian Quant", "QR Intern", "quant", "interview", None, 5, True, "Sam"),
    ("Atlas Robotics", "SWE Intern", "swe", "rejected", None, 30, True, None),
    ("Pinecrest", "Analyst Intern", "other", "withdrawn", None, 12, False, None),
]


class DemoTabs(TabHub):
    """A stand-in for the Chrome extension: always connected, with one window of tabs, and it answers open,
    park and focus itself, so the Workspaces page works in the demo without Chrome."""

    def __init__(self) -> None:
        super().__init__()
        self._next_window = 700
        tabs = [
            ("https://news.ycombinator.com/", "Hacker News"),
            ("https://docs.python.org/3/library/sqlite3.html", "sqlite3 — Python docs"),
            ("https://example.com/", "Example Domain"),
        ]
        self.store(
            [
                TabIn(id=600 + i, window_id=500, index=i, title=t, url=u, active=i == 0, last_accessed=1e12)
                for i, (u, t) in enumerate(tabs)
            ],
            [],
            "demo",
        )

    @property
    def connected(self) -> bool:
        return True

    async def request(self, kind: str, timeout_s: float | None = None, **payload) -> dict:
        tabs = [TabIn.model_validate(t) for t in self.tabs()]
        if kind == "open_tabs":
            window_id, self._next_window = self._next_window, self._next_window + 1
            moved = {t.get("tab_id") for t in payload["tabs"]}
            opened = [
                TabIn(id=window_id * 100 + i, window_id=window_id, index=i, title=t["url"], url=t["url"])
                for i, t in enumerate(payload["tabs"])
            ]
            self.store([t for t in tabs if t.id not in moved] + opened, [], "demo")
            return {"ok": True, "window_id": window_id}
        if kind == "park":
            parked = {t["tab_id"]: t["mode"] for t in payload["tabs"]}
            self.store([t for t in tabs if t.id not in parked], [GroupIn(id=1, title="Asleep")], "demo")
            modes = list(parked.values())
            return {
                "ok": True,
                **{k: modes.count(m) for k, m in (("closed", "close"), ("slept", "sleep"), ("live", "live"))},
            }
        if kind == "story_frames":  # G7: three made-up frames, read by the demo's ChatGPT below
            return {
                "ok": True,
                "frames": [f"https://scontent.cdninstagram.com/demo/{i}.jpg" for i in (1, 2, 3)],
            }
        return {"ok": True}


# G7: what the demo's ChatGPT "reads" in the story; Orbital Capital is already tracked, so two are new.
STORY_INTERNSHIPS = [
    {"company": "Quillon Systems", "role": "SWE Intern", "track": "swe", "deadline": None, "link": None},
    {
        "company": "Ferrow Capital",
        "role": "Quant Trader Intern",
        "track": "quant",
        "deadline": "2026-12-31",
        "link": "https://example.com/ferrow",
    },
    {"company": "Orbital Capital", "role": "", "track": "quant", "deadline": None, "link": None},
]
DEMO_JPEG = b"\xff\xd8\xff\xe0" + b"0" * 64


PROBLEMS = [
    (
        "valid-palindrome",
        "Valid Palindrome",
        "Easy",
        ["two-pointers", "string"],
        [(19, 20, "Accepted", 15, 4, False), (4, 21, "Accepted", 8, 4, False)],
        (3, 10),
    ),
    (
        "container-with-most-water",
        "Container With Most Water",
        "Medium",
        ["array", "two-pointers", "greedy"],
        [(9, 19, "Wrong Answer", 35, 2, False), (9, 20, "Accepted", 20, 2, False)],
        (2, -3),
    ),
    (
        "longest-substring-without-repeating-characters",
        "Longest Substring Without Repeating Characters",
        "Medium",
        ["hash-table", "string", "sliding-window"],
        [(6, 22, "Accepted", 40, 3, False)],
        (1, -2),
    ),
    (
        "binary-search",
        "Binary Search",
        "Easy",
        ["array", "binary-search"],
        [(25, 18, "Accepted", 10, 4, False)],
        (4, 5),
    ),
    (
        "search-in-rotated-sorted-array",
        "Search in Rotated Sorted Array",
        "Medium",
        ["array", "binary-search"],
        [(3, 21, "Time Limit Exceeded", 45, 1, False), (3, 22, "Accepted", 25, 2, True)],
        (0, -1),
    ),
    (
        "number-of-islands",
        "Number of Islands",
        "Medium",
        ["depth-first-search", "breadth-first-search", "union-find"],
        [(2, 20, "Accepted", 30, 3, False)],
        (0, 0),
    ),
    (
        "course-schedule",
        "Course Schedule",
        "Medium",
        ["depth-first-search", "graph", "topological-sort"],
        [(8, 19, "Runtime Error", 50, 2, False), (1, 20, "Accepted", 45, 2, False)],
        (0, 0),
    ),
    (
        "kth-largest-element-in-an-array",
        "Kth Largest Element in an Array",
        "Medium",
        ["array", "sorting", "heap-priority-queue"],
        [(1, 22, "Accepted", 20, 4, False)],
        (1, 2),
    ),
    (
        "daily-temperatures",
        "Daily Temperatures",
        "Medium",
        ["array", "stack", "monotonic-stack"],
        [(14, 21, "Accepted", 35, 3, False)],
        (2, 0),
    ),
    (
        "merge-intervals",
        "Merge Intervals",
        "Medium",
        ["array", "sorting"],
        [(0, 9, "Accepted", 25, 3, False)],
        (0, 1),
    ),
    (
        "climbing-stairs",
        "Climbing Stairs",
        "Easy",
        ["math", "dynamic-programming", "memoization"],
        [(30, 17, "Accepted", 10, 4, False), (16, 18, "Accepted", 5, 4, False)],
        (3, 12),
    ),
    (
        "subsets",
        "Subsets",
        "Medium",
        ["array", "backtracking", "bit-manipulation"],
        [(5, 20, "Wrong Answer", 30, 1, False)],
        None,
    ),
    (
        "implement-trie-prefix-tree",
        "Implement Trie (Prefix Tree)",
        "Medium",
        ["hash-table", "design", "trie"],
        [(0, 8, "Accepted", 55, 3, False)],
        (0, 1),
    ),
]


def _seed_prep(conn, today: date, now: datetime) -> None:
    for table in ("reviews", "attempts", "problems", "prep_sessions", "prob_log"):
        conn.execute(f"DELETE FROM {table}")
    added = int(now.timestamp() * 1000)
    # SP-C2: a few practice timer sessions this week and last, so Calendar's practice lane has blocks.
    for ago, hour, minute, minutes in ((1, 19, 10, 45), (2, 20, 0, 90), (3, 9, 30, 60), (8, 18, 0, 50)):
        day = today - timedelta(days=ago)
        start = datetime(day.year, day.month, day.day, hour, minute)
        end = start + timedelta(minutes=minutes)
        conn.execute(
            "INSERT INTO prep_sessions (start_ms, end_ms, minutes) VALUES (?, ?, ?)",
            (int(start.timestamp() * 1000), int(end.timestamp() * 1000), minutes),
        )
    for ago, question, topic, minutes, result, sure in QUESTIONS:
        at = min(datetime(today.year, today.month, today.day, 20) - timedelta(days=ago), now)
        conn.execute(
            "INSERT INTO prob_log (question, topic, at_ms, minutes, result, confidence)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (question, topic, int(at.timestamp() * 1000), minutes, result, sure),
        )
    for slug, title, difficulty, tags, attempts, review in PROBLEMS:
        conn.execute(
            "INSERT INTO problems (slug, title, difficulty, lc_tags, url, added_ms)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (slug, title, difficulty, json.dumps(tags), f"https://leetcode.com/problems/{slug}/", added),
        )
        for ago, hour, verdict, minutes, confidence, hint in attempts:
            day = today - timedelta(days=ago)
            at = min(datetime(day.year, day.month, day.day, hour, 10), now - timedelta(hours=1))
            conn.execute(
                "INSERT INTO attempts (slug, at_ms, verdict, lang, source, minutes, confidence, hint)"
                " VALUES (?, ?, ?, 'python3', 'manual', ?, ?, ?)",
                (slug, int(at.timestamp() * 1000), verdict, minutes, confidence, int(hint)),
            )
        if review is not None:
            step, due_in = review
            conn.execute(
                "INSERT INTO reviews (slug, step, due_date, last_result) VALUES (?, ?, ?, 'pass')",
                (slug, step, (today + timedelta(days=due_in)).isoformat()),
            )


def _addr(sender: str) -> tuple[str, str]:
    name, _, rest = sender.partition(" <")
    return name, rest.rstrip(">")


def seed(conn, today: date, now: datetime | None = None) -> None:
    """Replaces all mail, calendar and task rows with the synthetic set, around `today`; adds its boxes."""
    now_ms = int((now or datetime.now()).timestamp() * 1000)
    with conn:
        for table in ("mail_threads", "mail_messages", "calendars", "events"):
            conn.execute(f"DELETE FROM {table}")
        for tid, msgs in THREADS:
            for i, (sender, _subject, ago, text, html, labels, attachments) in enumerate(msgs):
                name, addr = _addr(sender)
                conn.execute(
                    "INSERT INTO mail_messages (id, thread_id, from_name, from_addr, to_addrs, date_ms,"
                    " labels, message_id, text, html, attachments, fetched)"
                    " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
                    (
                        f"{tid}m{i}",
                        tid,
                        name,
                        addr,
                        json.dumps([DEMO_ACCOUNT]),
                        now_ms - ago * 60_000,
                        json.dumps(sorted(labels)),
                        f"<{tid}m{i}@mail.example.com>",
                        text,
                        html,
                        json.dumps(attachments),
                    ),
                )
            theirs = [m for m in msgs if "SENT" not in m[5]]
            name, addr = _addr(theirs[-1][0])
            last = msgs[-1]
            snippet = (last[3] or "Your online assessment is ready. Hi there, you have 3 days left")[:90]
            conn.execute(
                "INSERT INTO mail_threads (thread_id, subject, from_name, from_addr, date_ms, snippet,"
                " unread, count, message_id, history_id, labels, last_id, mine_last)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo', ?, ?, ?)",
                (
                    tid,
                    msgs[0][1],
                    name,
                    addr,
                    now_ms - last[2] * 60_000,
                    " ".join(snippet.split()),
                    int(any("UNREAD" in m[5] for m in msgs)),
                    len(msgs),
                    f"<{tid}m{len(msgs) - 1}@mail.example.com>",
                    json.dumps(sorted(set().union(*(m[5] for m in msgs)))),
                    f"{tid}m{len(msgs) - 1}",
                    int("SENT" in last[5]),
                ),
            )
        conn.executemany(
            "INSERT INTO calendars (id, summary, color, is_primary, selected) VALUES (?, ?, ?, ?, 1)",
            CALENDARS,
        )
        monday = monday_of(today)
        n = 0
        for week_offset in (-7, 0, 7):
            for cal, summary, place, wd, start, end, flags in WEEK:
                day = monday + timedelta(days=week_offset + wd)
                n += 1
                if start is None:
                    s_ms = int(local_at(day).timestamp() * 1000)
                    e_ms = int(local_at(day + timedelta(days=1)).timestamp() * 1000)
                    s_txt, e_txt, all_day = day.isoformat(), (day + timedelta(days=1)).isoformat(), 1
                else:
                    s_dt = local_at(day, start[0], minute=start[1])
                    e_dt = local_at(day + timedelta(days=end[0] // 24), end[0] % 24, minute=end[1])
                    s_ms, e_ms = int(s_dt.timestamp() * 1000), int(e_dt.timestamp() * 1000)
                    s_txt, e_txt, all_day = s_dt.isoformat(), e_dt.isoformat(), 0
                conn.execute(
                    "INSERT INTO events (calendar_id, id, summary, location, start, end, start_ms, end_ms,"
                    " all_day, status, transparent, declined, html_link, series)"
                    " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed',"
                    " ?, ?, NULL, ?)",
                    (
                        cal,
                        f"demo-event-{n}",
                        summary,
                        place,
                        s_txt,
                        e_txt,
                        s_ms,
                        e_ms,
                        all_day,
                        flags.get("transparent", 0),
                        flags.get("declined", 0),
                        f"demo-series-{(n - 1) % len(WEEK)}",  # each one is there every week
                    ),
                )
        conn.execute("DELETE FROM tasks")
        for name in BOXES:
            conn.execute("INSERT OR IGNORE INTO nodes (name, created_ms) VALUES (?, ?)", (name, now_ms))
        boxes = {r["name"]: r["id"] for r in conn.execute("SELECT id, name FROM nodes")}
        conn.execute("DELETE FROM windows")
        for n, (app, title, box, stored, space) in enumerate(WINDOWS):
            conn.execute(
                "INSERT INTO windows (wid, app, title, space, space_index, minimized, node_id, focused_ms,"
                " seen_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    9000 + n,
                    app,
                    title,
                    100 + space,
                    space,
                    int(stored),
                    boxes.get(box),
                    now_ms - n * 90_000,
                    now_ms,
                ),
            )
        for n, (title, box, minutes, days, importance) in enumerate([*TASKS, DONE_TODAY]):
            due = (today + timedelta(days=days)).isoformat() if days is not None else None
            done = (title, box, minutes, days, importance) == DONE_TODAY
            conn.execute(
                "INSERT INTO tasks (title, node_id, due, minutes, importance, status, created_ms, touched_ms,"
                " done_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    title,
                    boxes[box],
                    due,
                    minutes,
                    importance,
                    "done" if done else "open",
                    now_ms - n * 60_000,
                    now_ms,
                    now_ms if done else None,
                ),
            )
        _seed_prep(conn, today, now or datetime.now())
        conn.execute("DELETE FROM workspace_items")
        conn.execute("DELETE FROM workspace_state")
        for n, (box, url, title, group, mode) in enumerate(WORKSPACE_TABS):
            conn.execute(
                "INSERT INTO workspace_items (node_id, url, title, tab_group, park_mode, position)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (boxes[box], url, title, group, mode, n),
            )
        conn.execute(
            "INSERT INTO workspace_state (node_id, note, last_opened_ms, last_closed_ms) VALUES (?, ?, ?, ?)",
            (boxes[WORKSPACE_NOTE[0]], WORKSPACE_NOTE[1], now_ms - 26 * 3_600_000, now_ms - 20 * 3_600_000),
        )
        conn.execute("DELETE FROM applications")
        for company, role, track, stage, due_in, since, verified, referral in APPLICATIONS:
            deadline = (today + timedelta(days=due_in)).isoformat() if due_in is not None else None
            conn.execute(
                "INSERT INTO applications (company, role, track, stage, deadline, verified, referral,"
                " source_url, created_ms, stage_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    company,
                    role,
                    track,
                    stage,
                    deadline,
                    int(verified),
                    referral,
                    "https://example.com/careers",
                    now_ms - (since + 5) * 86_400_000,
                    now_ms - since * 86_400_000,
                ),
            )
        set_state(conn, "demo", "1", commit=False)
        set_state(conn, "last_sync", str(now_ms), commit=False)
    _seed_triage(conn, now_ms)


# C1, O2: the model's labels from a call 20 minutes ago and one correction of mine. demo01 came after it,
# so it waits (New); the no-reply sender goes by rule.
TRIAGE_MODEL = {"demo02": "fyi", "demo03": "reply", "demo04": "fyi", "demo07": "fyi", "demo08": "reply"}
TRIAGE_ME = {"demo05": "fyi", "demo06": "fyi", "demo09": "reply"}


def _seed_triage(conn, now_ms: int) -> None:
    with conn:
        for by, labels in (("model", TRIAGE_MODEL), ("me", TRIAGE_ME)):
            for tid, label in labels.items():
                conn.execute(
                    "UPDATE mail_threads SET triage = ?, triage_by = ?, triage_id = last_id"
                    " WHERE thread_id = ?",
                    (label, by, tid),
                )
        set_state(
            conn,
            "triage",
            json.dumps({"last_ms": now_ms - 20 * 60_000, "labeled": len(TRIAGE_MODEL), "error": None}),
            commit=False,
        )
    triage.apply_rules(conn)


def _real_data_dir() -> Path:
    return Path(os.environ.get("HOME") or Path.home()) / "Library" / "Application Support" / "Waypoint"


def refusal(data_dir: Path) -> str | None:
    if data_dir.resolve() == _real_data_dir().resolve():
        return "Refusing: that is Waypoint's real data dir."
    db = data_dir / "waypoint.db"
    if db.exists():
        conn = connect(db)
        try:
            migrate(conn)
            if get_state(conn, "demo") != "1":
                return "Refusing: that database was not made by waypoint.demo."
        finally:
            conn.close()
    return None


def demo_app(data_dir: Path) -> FastAPI:
    settings = Settings(
        data_dir=data_dir,
        db_path=data_dir / "waypoint.db",
        ui_dist=REPO_ROOT / "frontend" / "dist",
        port=PORT,
        sync=False,
    )
    ensure_dirs(settings)
    conn = connect(settings.db_path)
    try:
        migrate(conn)
        seed(conn, date.today())
        seed_runs(conn, datetime.now().astimezone())
        no_real_vault(conn, data_dir)
        seed_notes(settings.notes_dir, date.today())
        sync_all(conn, Notes(settings.notes_dir))  # I4: each box's Notes page lists its to dos
    finally:
        conn.close()
    auth = _fake_auth(data_dir)
    # No real Keychain and no real model: a saved key lives in a dict, and every account answers at once.
    keychain = MemoryKeychain()
    backends = {
        "claude": DemoBackend("claude", lambda: True),
        "anthropic": DemoBackend("anthropic", lambda: keychain.read(ANTHROPIC_ACCOUNT) is not None),
        "ollama": DemoBackend("ollama", lambda: False),
        "chatgpt": DemoBackend("chatgpt", lambda: True),
        "gemini": DemoBackend("gemini", lambda: True),
    }
    app = create_app(settings, google=auth, llm_backends=backends, keychain=keychain)
    app.state.syncer = _NoSync(auth, settings.db_path)
    app.state.tabs = DemoTabs()
    app.state.story_fetch = lambda url: DEMO_JPEG
    # O14: a made-up track, so Now playing has something to show.
    app.state.spotify = {
        "installed": True,
        "state": "playing",
        "title": "Night Drive",
        "artist": "Demo Band",
        "album": "Test Record",
        "position_s": 84.0,
        "duration_s": 227.0,
        "at_ms": int(datetime.now().timestamp() * 1000),
    }
    # I1: the demo's notes are a git repo too (the real one sets this up with the sync on).
    app.state.notes_git.ensure_repo()
    app.state.notes_git.commit_if_dirty()
    return app


def main(argv: list[str]) -> int:
    if not argv:
        print("usage: python -m waypoint.demo <data_dir> [--seed-only]", file=sys.stderr)
        return 2
    data_dir = Path(argv[0])
    reason = refusal(data_dir)
    if reason:
        print(reason, file=sys.stderr)
        return 2
    app = demo_app(data_dir)
    if "--seed-only" in argv:
        return 0
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
