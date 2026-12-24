import json

import pytest

import genre_rescrape

HEAD = "<tr><th></th><th>Nom</th><th>Téléphone</th><th>Genre</th></tr>"


def row(sid: int, name: str, sex: str) -> str:
    link = f"<a href='studentfile?studentid={sid}'>{name}</a>"
    return f"<tr><td></td><td>{link}</td><td>2012345{sid % 10}</td><td>{sex}</td></tr>"


def rows(*sexes: str, first: int = 101) -> list[dict]:
    parser = genre_rescrape.RowParser()
    parser.feed(HEAD + "".join(row(first + i, "Testfam Sami", sex) for i, sex in enumerate(sexes)))
    return parser.rows


def test_finds_the_column_by_what_it_holds():
    assert genre_rescrape.find_sex_column(rows("Masculin", "", "Féminin")) == 3


def test_accepts_the_column_it_is_given_once_checked():
    assert genre_rescrape.find_sex_column(rows("Masculin", "Féminin"), 3) == 3


def test_accepts_a_column_where_nobody_filled_the_sex():
    assert genre_rescrape.find_sex_column(rows("", ""), 3) == 3


@pytest.mark.parametrize("asked", [1, 2])
def test_refuses_a_column_that_holds_something_else_without_quoting_it(asked):
    with pytest.raises(SystemExit) as stop:
        genre_rescrape.find_sex_column(rows("Masculin", "Féminin"), asked)
    assert f"column {asked}" in str(stop.value)
    assert "Testfam" not in str(stop.value) and "2012345" not in str(stop.value)


def test_refuses_a_page_where_no_column_holds_a_sex():
    with pytest.raises(SystemExit, match="--col"):
        genre_rescrape.find_sex_column(rows("?", "?"))


def test_tolerates_one_odd_value_in_a_school():
    assert genre_rescrape.find_sex_column(rows(*["Masculin"] * 40, "à compléter")) == 3


@pytest.fixture
def school(tmp_path, monkeypatch):
    pupils = [
        {"student_id": "101", "class_id": "710", "name": "Testfam Sami"},
        {"student_id": "102", "class_id": "710", "name": "Testfam Lina"},
        {"student_id": "103", "class_id": "711", "name": "Autrefam Adam"},
    ]
    (tmp_path / "students.json").write_text(json.dumps(pupils), encoding="utf-8")
    # The second pupil is also listed in the class they are moving to, not filled in yet.
    pages = {"710": rows("Masculin", "Féminin"), "711": rows("", "", first=102)}
    monkeypatch.setattr(genre_rescrape, "DATA", tmp_path)
    monkeypatch.setattr(genre_rescrape, "read_env", lambda: {
        "EDUCAKIDS_IDENTIFIANT": "someone", "EDUCAKIDS_PASSWORD": "not-a-password"
    })
    monkeypatch.setattr(genre_rescrape, "login", lambda *args: None)
    monkeypatch.setattr(genre_rescrape, "fetch_class", lambda opener, gid: pages[gid])
    return tmp_path


@pytest.mark.parametrize("arguments", [[], ["--col", "3"]])
def test_adds_the_sex_to_the_pupils_and_prints_counts(school, monkeypatch, capsys, arguments):
    monkeypatch.setattr("sys.argv", ["genre_rescrape.py", *arguments])
    genre_rescrape.main()

    pupils = json.loads((school / "students.json").read_text(encoding="utf-8"))
    assert [pupil.get("sex") for pupil in pupils] == ["M", "F", None]
    printed = capsys.readouterr().out
    assert "2/3" in printed
    assert "Testfam" not in printed and "2012345" not in printed


def test_no_longer_prints_the_rows_of_a_class(school, monkeypatch, capsys):
    monkeypatch.setattr("sys.argv", ["genre_rescrape.py", "--probe"])
    with pytest.raises(SystemExit):
        genre_rescrape.main()
    captured = capsys.readouterr()
    assert "Testfam" not in captured.out + captured.err
