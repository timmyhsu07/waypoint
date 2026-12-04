from waypoint.pointers import pointer_for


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
