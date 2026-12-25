import pytest
from conftest import LOGIN_PAGE, FakeSession, answer, fixture
from scrapling.parser import Selector

import http_client
import students

NO_PUPIL = "<table><tr><th>Nom</th></tr></table>"


def site(**classes) -> FakeSession:
    """A school of two classes, 710 and 711, whose pages can be replaced."""
    pages = {
        "groupe=710": answer(fixture("student_class.html")),
        "groupe=711": answer(NO_PUPIL),
        "/student": answer(fixture("student_page.html")),
    }
    return FakeSession({**pages, **{f"groupe={gid[1:]}": page for gid, page in classes.items()}})


def test_get_class_options_skips_placeholder():
    classes = students.get_class_options(Selector(fixture("student_page.html")))
    assert classes == [
        {"id": "710", "label": "Jardin 3 ans: Les Essais"},
        {"id": "711", "label": "Jardin 4 ans: Les Protos"},
    ]


def test_extract_students_from_class_parses_clean_record():
    page = Selector(fixture("student_class.html"))
    recs = students.extract_students_from_class(page, "710", "Jardin 3 ans: Les Essais")
    assert len(recs) == 2
    assert recs[0] == {
        "class_id": "710",
        "class_label": "Jardin 3 ans: Les Essais",
        "student_id": "101",
        "name": "Testfam Sami",
        "admission_number": "101",
        "code": "ess-101",
        "birth_date": "2022-10-18",
        "phone": "20123456",
    }


def test_to_record_handles_short_rows():
    rec = students.to_record(["0", "Solo"], "1", "x", None)
    assert rec["name"] == "Solo"
    assert rec["phone"] == ""


def test_extract_students_skips_header_only_rows():
    assert students.extract_students_from_class(Selector(NO_PUPIL), "1", "x") == []


def test_extract_students_skips_a_message_in_place_of_the_rows():
    page = Selector("<table><tr><td colspan='9'>Aucun élève</td></tr></table>")
    assert students.extract_students_from_class(page, "1", "x") == []


def test_a_page_without_a_table_is_not_an_empty_class():
    with pytest.raises(http_client.UnusablePage, match="no table"):
        students.extract_students_from_class(Selector("<p>Une erreur est survenue</p>"), "1", "x")


def test_a_pupil_without_an_id_is_never_left_out_in_silence():
    page = Selector("<table><tr><td></td><td>Testfam Sami</td><td>101</td></tr></table>")
    with pytest.raises(http_client.UnusablePage, match="without an id") as stop:
        students.extract_students_from_class(page, "1", "x")
    assert "Testfam" not in str(stop.value)


def test_extract_all_students_counts_every_class_the_empty_ones_included():
    roster, groups = students.extract_all_students(site())
    assert [s["student_id"] for s in roster] == ["101", "102"]
    assert groups == [{"id": "710", "pupils": 2}, {"id": "711", "pupils": 0}]


@pytest.mark.parametrize(
    "page, reason",
    [
        (TimeoutError("read timed out"), "711 (TimeoutError)"),
        (answer(LOGIN_PAGE), "711 (login page)"),
        (answer("<p>Erreur</p>", status=500), "711 (HTTP 500)"),
        (answer("<p>Erreur</p>"), "711 (no table)"),
    ],
)
def test_a_class_that_fails_to_load_stops_the_export(page, reason):
    with pytest.raises(SystemExit) as stop:
        students.extract_all_students(site(g711=page))
    assert reason in str(stop.value)
    assert "710" not in str(stop.value)


def test_all_the_classes_that_failed_are_named_at_once():
    broken = answer("", status=503)
    with pytest.raises(SystemExit, match="710.*711"):
        students.extract_all_students(site(g710=broken, g711=broken))


def test_a_school_without_any_class_stops_the_export():
    with pytest.raises(SystemExit, match="no class"):
        students.extract_all_students(FakeSession({"/student": answer("<p>Bonjour</p>")}))
