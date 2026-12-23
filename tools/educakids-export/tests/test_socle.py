import json
from datetime import datetime

import pytest
from conftest import LOGIN_PAGE, FakeSession, answer, fixture

import config
import run

XLS = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
CASH = [{"Espece null   null": "Sami Testfam", "col3": "150.0"}]
CHEQUES = [{"col0": "Lina Autrefam", "col3": "300.0"}, {"col0": "Sami Testfam", "col3": "90.0"}]
SHEETS = {b"cash": CASH, b"cheques": CHEQUES, b"teachers": []}


@pytest.fixture
def site(tmp_path, monkeypatch):
    """An invented school, whose pages a test can replace."""
    for name in ("DATA_DIR", "CSV_DIR", "FILES_DIR", "AUDIT_DIR"):
        monkeypatch.setattr(config, name, tmp_path / name.lower())
    monkeypatch.setattr(config, "ERRORS_FILE", tmp_path / "errors.json")
    session = FakeSession({
        "/ExportExcel2": answer(XLS + b"cheques"),
        "/ExportExcel": answer(XLS + b"cash"),
        "/ExportteacherFile": answer(XLS + b"teachers"),
        "groupe=710": answer(fixture("student_class.html")),
        "groupe=711": answer("<table><tr><th>Nom</th></tr></table>"),
        "/student": answer(fixture("student_page.html")),
    })
    monkeypatch.setattr(run.http_client, "build_session", lambda: session)
    monkeypatch.setattr(run.auth, "login", lambda session: None)
    monkeypatch.setattr(
        run.tabular, "xls_to_records", lambda path: SHEETS[path.read_bytes().removeprefix(XLS)]
    )
    return session


def read(name: str):
    return json.loads((config.DATA_DIR / name).read_text(encoding="utf-8"))


def test_writes_the_pupils_and_the_three_spreadsheets(site):
    run.run_socle()
    assert [s["student_id"] for s in read("students.json")] == ["101", "102"]
    assert read("export_ExportExcel.json") == CASH
    assert read("export_ExportExcel2.json") == CHEQUES
    assert read("export_ExportteacherFile.json") == []


def test_says_in_a_manifest_what_the_import_must_find(site):
    run.run_socle()
    manifest = read("manifest.json")
    assert manifest["groups"] == [{"id": "710", "pupils": 2}, {"id": "711", "pupils": 0}]
    assert manifest["rows"] == {
        "students.json": 2,
        "export_ExportExcel.json": 1,
        "export_ExportExcel2.json": 2,
        "export_ExportteacherFile.json": 0,
    }
    assert datetime.fromisoformat(manifest["extractedAt"]).utcoffset() is not None


def test_prints_counts_and_nobody(site, capsys):
    run.run_socle()
    printed = capsys.readouterr().out
    assert "students: 2 rows" in printed
    assert "Testfam" not in printed and "20123456" not in printed


@pytest.mark.parametrize("page", [TimeoutError("read timed out"), answer(LOGIN_PAGE)])
def test_a_missing_spreadsheet_stops_the_export(site, page):
    site.pages["/ExportExcel2"] = page
    with pytest.raises(SystemExit, match="ExportExcel2"):
        run.run_socle()
    assert not config.DATA_DIR.joinpath("students.json").exists()


def test_a_spreadsheet_of_an_earlier_run_is_not_taken_for_a_new_one(site):
    run.run_socle()
    site.pages["/ExportExcel2"] = TimeoutError("read timed out")
    with pytest.raises(SystemExit, match="ExportExcel2"):
        run.run_socle()
    # Without its manifest, the import does not trust what the earlier run left.
    assert not config.DATA_DIR.joinpath("manifest.json").exists()


def test_a_spreadsheet_that_cannot_be_read_stops_the_export_without_quoting_it(site, monkeypatch):
    def refuse(path):
        raise ValueError("bad cell: Sami Testfam")

    monkeypatch.setattr(run.tabular, "xls_to_records", refuse)
    with pytest.raises(SystemExit, match=r"ExportExcel .*ValueError") as stop:
        run.run_socle()
    assert "Testfam" not in str(stop.value)


def test_a_class_that_fails_to_load_stops_the_export(site):
    site.pages["groupe=711"] = answer("", status=500)
    with pytest.raises(SystemExit, match="711"):
        run.run_socle()
    assert not config.DATA_DIR.joinpath("manifest.json").exists()
