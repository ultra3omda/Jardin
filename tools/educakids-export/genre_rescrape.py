"""Re-scrape student GENRE from EducaKids using stdlib only (no scrapling/lxml).

Login is a plain form POST (POST /login {username,password}); searchstd returns
a 9-cell HTML table per class. We parse it with html.parser and merge the genre
into output/data/students.json (adds a `sex` field: 'M' | 'F').

The other columns hold names and phones, and the output goes to a public log: the
column is found by what it holds, and only counts are printed.

Usage (WSL):
  python3 genre_rescrape.py             # finds the column of the genre
  python3 genre_rescrape.py --col <N>   # genre at td index N, checked all the same
"""
import argparse
import json
import os
import time
from html.parser import HTMLParser
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.parse import urlencode, urljoin
from urllib.request import HTTPCookieProcessor, Request, build_opener

BASE_URL = "https://admin.educakids.tn"
LOGIN_PATH = "/login"
DATA = Path(__file__).parent / "output" / "data"
# Below it, a column holds something else than a sex.
RECOGNISED_SHARE = 0.95


def read_env() -> dict:
    # CI : credentials fournis via variables d'environnement (secrets).
    # Local : fichier .env (override).
    env = dict(os.environ)
    p = Path(__file__).parent / ".env"
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def make_opener():
    return build_opener(HTTPCookieProcessor(CookieJar()))


def login(opener, ident: str, pwd: str) -> None:
    opener.open(BASE_URL, timeout=30).read()  # prime cookies
    data = urlencode({"username": ident, "password": pwd}).encode()
    body = opener.open(Request(urljoin(BASE_URL, LOGIN_PATH), data=data), timeout=30).read().decode("utf-8", "replace")
    low = body.lower()
    if "mot de passe" in low and "se connecter" in low:
        raise SystemExit("Login failed — still on login page.")


class RowParser(HTMLParser):
    """Collect rows as lists of cell-texts, plus the studentid from any <a href>."""

    def __init__(self):
        super().__init__()
        self.rows: list[dict] = []
        self._in_tr = False
        self._in_td = False
        self._cells: list[str] = []
        self._buf: list[str] = []
        self._sid = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self._in_tr, self._cells, self._sid = True, [], None
        elif tag == "td" and self._in_tr:
            self._in_td, self._buf = True, []
        elif tag == "a" and self._in_tr:
            for k, v in attrs:
                if k == "href" and v and "studentid=" in v.lower():
                    self._sid = v.lower().split("studentid=")[1].split("&")[0]

    def handle_data(self, data):
        if self._in_td:
            self._buf.append(data)

    def handle_endtag(self, tag):
        if tag == "td" and self._in_td:
            self._cells.append(" ".join("".join(self._buf).split()).strip())
            self._in_td = False
        elif tag == "tr" and self._in_tr:
            if any(self._cells):
                self.rows.append({"cells": self._cells, "sid": self._sid})
            self._in_tr = False


def fetch_class(opener, gid: str) -> list[dict]:
    qs = urlencode({"nom": "", "prenom": "", "age": "", "numad": "", "genre": "0", "groupe": gid})
    url = urljoin(BASE_URL, "/searchstd?" + qs)
    time.sleep(1.0)
    html = opener.open(url, timeout=30).read().decode("utf-8", "replace")
    p = RowParser()
    p.feed(html)
    return p.rows


def norm_sex(raw: str) -> str | None:
    r = raw.strip().lower()
    if r in ("m", "masculin", "garçon", "garcon", "garçons", "garcons", "male", "ذكر"):
        return "M"
    if r in ("f", "féminin", "feminin", "fille", "filles", "female", "أنثى", "انثى"):
        return "F"
    return None


def cell(row: dict, col: int) -> str:
    return row["cells"][col] if col < len(row["cells"]) else ""


def find_sex_column(rows: list[dict], asked: int | None = None) -> int:
    """The index of the column that holds the sex, judged by its content.

    `asked` is checked too: the layout of the site may have changed since.
    """
    def count(col: int) -> tuple[int, int]:
        filled = [text for text in (cell(row, col) for row in rows) if text]
        return sum(1 for text in filled if norm_sex(text)), len(filled)

    if asked is not None:
        known, filled = count(asked)
        if known < filled * RECOGNISED_SHARE:
            raise SystemExit(
                f"The column {asked} does not hold a sex: {known} cells recognised of {filled}."
            )
        return asked

    width = max((len(row["cells"]) for row in rows), default=0)
    counts = {col: count(col) for col in range(width)}
    holding = [
        col for col, (known, filled) in counts.items()
        if known and known >= filled * RECOGNISED_SHARE
    ]
    if not holding:
        raise SystemExit("No column holds a sex. If nobody filled it in, name it with --col.")
    return max(holding, key=lambda col: counts[col][0])


def main() -> None:
    parser = argparse.ArgumentParser(description="Adds the sex of each pupil to students.json.")
    parser.add_argument("--col", type=int, help="index of the column, when it cannot be found")
    args = parser.parse_args()

    env = read_env()
    ident = env.get("EDUCAKIDS_IDENTIFIANT", "")
    pwd = env.get("EDUCAKIDS_PASSWORD", "")
    if not ident or not pwd:
        raise SystemExit("Missing EDUCAKIDS_IDENTIFIANT / EDUCAKIDS_PASSWORD in .env")

    students = json.loads((DATA / "students.json").read_text(encoding="utf-8"))
    class_ids = sorted({s["class_id"] for s in students})

    opener = make_opener()
    login(opener, ident, pwd)

    rows = [row for gid in class_ids for row in fetch_class(opener, gid)]
    col = find_sex_column(rows, args.col)
    # A pupil left without a sex is listed by the import, which asks what to do.
    known = {row["sid"]: sex for row in rows if row["sid"] and (sex := norm_sex(cell(row, col)))}
    completed = [
        {**s, "sex": known[str(s["student_id"])]} if str(s["student_id"]) in known else s
        for s in students
    ]
    (DATA / "students.json").write_text(
        json.dumps(completed, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"sex found in column {col}")
    print(f"students with a sex: {sum(1 for s in completed if s.get('sex'))}/{len(students)}")


if __name__ == "__main__":
    main()
