import pytest
from conftest import LOGIN_PAGE, FakeSession, answer

import config
import http_client


def test_looks_like_login_true_on_real_login_page():
    assert http_client.looks_like_login(LOGIN_PAGE) is True


def test_looks_like_login_false_on_dashboard():
    assert http_client.looks_like_login("<a href='/logout'>Déconnexion</a> students table") is False


def test_get_takes_any_answer_unless_told_to_check_it():
    session = FakeSession({"/x": answer(LOGIN_PAGE, status=500)})
    assert http_client.get(session, "/x").status == 500


@pytest.mark.parametrize(
    "page, reason", [(answer(LOGIN_PAGE), "login page"), (answer("<p></p>", status=404), "HTTP 404")]
)
def test_get_asks_again_for_a_page_that_is_refused_then_gives_up(page, reason):
    session = FakeSession({"/x": page})
    with pytest.raises(http_client.UnusablePage, match=reason):
        http_client.get(session, "/x", http_client.require_page)
    assert len(session.asked) == config.MAX_RETRIES
