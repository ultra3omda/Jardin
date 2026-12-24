"""What the tests share: an invented site, and no waiting between two requests."""
import sys
import types
from pathlib import Path

import pytest
from scrapling.engines.toolbelt.custom import Response

try:
    import xlrd  # noqa: F401
except ImportError:
    # No test reads a real spreadsheet: they run without the library that does.
    sys.modules["xlrd"] = types.SimpleNamespace(open_workbook=None)

import config

FIXTURES = Path(__file__).parent / "fixtures"
LOGIN_PAGE = "<form action='/login'>Mot de passe <button>Se connecter</button></form>"


def answer(content: str | bytes, status: int = 200) -> Response:
    """A response as the HTTP library gives it."""
    return Response(
        url=config.BASE_URL, content=content, status=status, reason="",
        cookies={}, headers={}, request_headers={},
    )


def fixture(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


class FakeSession:
    """Answers with the first page whose key is in the address; raises an exception given as a page."""

    def __init__(self, pages: dict):
        self.pages = pages
        self.asked: list[str] = []

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get(self, url: str):
        self.asked.append(url)
        page = next(page for key, page in self.pages.items() if key in url)
        if isinstance(page, Exception):
            raise page
        return page


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch):
    monkeypatch.setattr(config, "REQUEST_DELAY_SECONDS", 0)
