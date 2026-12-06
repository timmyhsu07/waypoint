"""Z10: the LaunchAgent template and its install script (packaging/install-agent.sh)."""

import os
import plistlib
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "packaging" / "install-agent.sh"


def run_script(*args: str, **env: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["bash", str(SCRIPT), *args], env={**os.environ, **env}, capture_output=True, text=True
    )


def test_render_fills_the_template(tmp_path):
    out = tmp_path / "a.plist"
    r = run_script("render", str(out), WAYPOINT_AGENT_HOME="/Users/x y")
    assert r.returncode == 0, r.stderr
    p = plistlib.loads(out.read_bytes())
    assert p["Label"] == "com.timhsu.waypoint"
    assert p["ProgramArguments"] == [
        "/Users/x y/Programming/waypoint/backend/.venv/bin/python",
        "-m",
        "waypoint",
    ]
    assert p["WorkingDirectory"] == "/Users/x y/Programming/waypoint/backend"
    assert p["RunAtLoad"] is True and p["KeepAlive"] == {"SuccessfulExit": False}
    assert (p["ThrottleInterval"], p["Umask"]) == (30, 63)
    assert p["StandardOutPath"] == "/dev/null"
    assert p["StandardErrorPath"] == "/Users/x y/Library/Logs/Waypoint/stderr.log"
    assert p["EnvironmentVariables"] == {
        "PATH": "/Users/x y/.local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin",
        "PYTHONUNBUFFERED": "1",
    }
    assert "HOME/" not in out.read_text()
    assert subprocess.run(["plutil", "-lint", str(out)], capture_output=True).returncode == 0


def test_render_refuses_a_home_that_would_break_the_xml(tmp_path):
    out = tmp_path / "a.plist"
    r = run_script("render", str(out), WAYPOINT_AGENT_HOME="/Users/a&b")
    assert r.returncode == 1
    assert not out.exists()


def test_install_refuses_a_venv_that_doesnt_start(tmp_path):
    r = run_script("check-venv", WAYPOINT_VENV_PY=str(tmp_path / "nope"))
    assert r.returncode == 1 and "cd backend && uv sync" in r.stdout + r.stderr
