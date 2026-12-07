import json
import os

from waypoint.pointers import pointer_for, vscode_folders

VSCODE = "com.microsoft.VSCode"
OBSIDIAN = "md.obsidian"


def test_document_with_a_file_or_web_scheme_is_the_pointer():
    assert pointer_for("com.apple.TextEdit", "a.txt", "file:///tmp/a.txt", None) == "file:///tmp/a.txt"
    assert pointer_for("com.google.Chrome", "Docs", "https://example.com/x", None) == "https://example.com/x"


def test_other_schemes_and_empty_documents_are_ignored():
    for doc in ("javascript:alert(1)", "vscode://x", "", None):
        assert pointer_for("com.apple.TextEdit", "a", doc, None) is None


def test_vscode_title_names_a_project_folder(tmp_path):
    (tmp_path / "RealTorch").mkdir()
    got = pointer_for("com.microsoft.VSCode", "context.py — RealTorch", "", tmp_path)
    assert got == (tmp_path / "RealTorch").as_uri()


def test_vscode_title_without_a_project_folder_has_no_pointer(tmp_path):
    assert pointer_for("com.microsoft.VSCode", "context.py — Elsewhere", "", tmp_path) is None
    assert pointer_for("com.microsoft.VSCode", "Welcome", "", tmp_path) is None


def test_vscode_title_segment_must_be_a_plain_folder_name(tmp_path):
    (tmp_path / "a" / "b").mkdir(parents=True)
    for title in ("x — ..", "x — .", "x — a/b"):
        assert pointer_for("com.microsoft.VSCode", title, "", tmp_path) is None


def storage(tmp_path, last=None, opened=(), backup=()):
    p = tmp_path / "storage.json"
    state = {
        "lastActiveWindow": {"folder": last} if last else {},
        "openedWindows": [{"folder": f} for f in opened],
    }
    backups = {"folders": [{"folderUri": u} for u in backup]}
    p.write_text(json.dumps({"windowsState": state, "backupWorkspaces": backups}))
    return p


def test_vscode_folders_lists_the_open_ones_then_the_last_session(tmp_path):
    p = storage(
        tmp_path,
        last="file:///Users/me/work/RealTorch",
        opened=["file:///Users/me/src/site", "file:///Users/me/work/RealTorch"],
        backup=["file:///Users/me/src/new%20thing", "vscode-remote://ssh-remote%2Bbox/x"],
    )
    assert vscode_folders(p) == [
        "file:///Users/me/src/new%20thing",  # open now (VS Code keeps this list current)
        "file:///Users/me/work/RealTorch",
        "file:///Users/me/src/site",
    ]


def test_vscode_folders_is_empty_without_a_readable_file(tmp_path):
    assert vscode_folders(None) == []
    assert vscode_folders(tmp_path / "missing.json") == []
    odd = '{"windowsState": 3, "backupWorkspaces": {"folders": [7, {"folderUri": 1}]}}'
    for text in ("not json", "[]", odd):
        (tmp_path / "bad.json").write_text(text)
        os.utime(tmp_path / "bad.json", ns=(0, len(text) * 10**9))  # a new mtime each time
        assert vscode_folders(tmp_path / "bad.json") == []


def test_vscode_folders_reads_the_file_again_only_when_it_changes(tmp_path):
    p = storage(tmp_path, last="file:///a/One")
    os.utime(p, ns=(0, 10**9))
    assert vscode_folders(p) == ["file:///a/One"]
    p.write_text(json.dumps({"windowsState": {"lastActiveWindow": {"folder": "file:///a/Two"}}}))
    os.utime(p, ns=(0, 10**9))  # same mtime: the cached list stays
    assert vscode_folders(p) == ["file:///a/One"]
    os.utime(p, ns=(0, 2 * 10**9))
    assert vscode_folders(p) == ["file:///a/Two"]


def test_vscode_title_matches_a_folder_vscode_has_open_first(tmp_path):
    there = tmp_path / "work" / "RealTorch"
    spaced = tmp_path / "src" / "new thing"
    there.mkdir(parents=True)
    spaced.mkdir(parents=True)
    (tmp_path / "RealTorch").mkdir()  # the projects folder rule would find this one
    folders = [there.as_uri(), spaced.as_uri()]
    assert pointer_for(VSCODE, "context.py — RealTorch", "", tmp_path, folders) == there.as_uri()
    assert pointer_for(VSCODE, "● notes.md — new thing", "", tmp_path, folders) == spaced.as_uri()


def test_vscode_folder_that_is_gone_or_remote_is_skipped(tmp_path):
    (tmp_path / "RealTorch").mkdir()
    folders = [(tmp_path / "gone" / "RealTorch").as_uri(), "vscode-remote://ssh/RealTorch"]
    got = pointer_for(VSCODE, "context.py — RealTorch", "", tmp_path, folders)
    assert got == (tmp_path / "RealTorch").as_uri()  # the projects folder rule after


def test_vscode_window_with_only_a_folder_open(tmp_path):
    there = tmp_path / "work" / "RealTorch"
    there.mkdir(parents=True)
    assert pointer_for(VSCODE, "RealTorch", "", None, [there.as_uri()]) == there.as_uri()


def test_obsidian_title_gives_its_vault_and_note():
    got = pointer_for(OBSIDIAN, "Week 49 - Personal - Obsidian v1.7.7", "", None)
    assert got == "obsidian://open?vault=Personal&file=Week%2049"


def test_obsidian_note_name_may_hold_dashes_and_odd_characters():
    got = pointer_for(OBSIDIAN, "A - B & C=d? - My Vault - Obsidian v1.10.3", "", None)
    assert got == "obsidian://open?vault=My%20Vault&file=A%20-%20B%20%26%20C%3Dd%3F"


def test_obsidian_title_with_only_a_vault():
    assert pointer_for(OBSIDIAN, "Personal - Obsidian v1.7.7", "", None) == "obsidian://open?vault=Personal"


def test_obsidian_title_that_is_not_a_note_has_no_pointer():
    for title in ("Obsidian", "", "Settings", " - Obsidian v1.7.7", "Week 49 - Personal"):
        assert pointer_for(OBSIDIAN, title, "", None) is None


def test_an_obsidian_url_is_only_made_for_obsidian():
    assert pointer_for("com.apple.TextEdit", "a - b - Obsidian v1.7.7", "", None) is None
    assert pointer_for("com.apple.TextEdit", "a", "obsidian://open?vault=x", None) is None
