import asyncio
from datetime import date, timedelta

import httpx
import pytest

from app import price_history
from app.config import settings
from app.database import SessionLocal
from app.models import PriceHistory

SECRET = "only-for-tests"
CRON = {"Authorization": f"Bearer {SECRET}"}


@pytest.fixture(autouse=True)
def cron_secret(monkeypatch):
    monkeypatch.setattr(settings, "cron_secret", SECRET)


def watch(client, user, card_id):
    body = {"card_id": card_id, "name": card_id}
    assert client.post("/api/wishlist", json=body, headers=user).status_code == 201


def put_in_binder(client, user, card_id):
    binder = client.post("/api/folders", json={"name": "main"}, headers=user).json()
    body = {"card_id": card_id, "name": card_id}
    resp = client.post(f"/api/folders/{binder['id']}/cards", json=body, headers=user)
    assert resp.status_code == 201


def priced(card_id, price):
    return {
        "id": card_id,
        "tcgplayer": {"prices": [{"sub_type_name": "Normal", "market_price": price}]},
    }


class PricesByCard:
    """A fake card API that answers per card. A card can map to a price, None
    (the API has no price for it), or an error status code like 500."""

    def __init__(self, card_api, prices):
        self.calls = []
        card_api.handle = self.handle
        self.prices = prices

    def handle(self, request):
        card_id = request.url.path.rsplit("/", 1)[-1]
        self.calls.append(card_id)
        answer = self.prices.get(card_id, 404)
        if answer is None:
            return httpx.Response(200, json={"id": card_id})
        if isinstance(answer, int) and answer >= 400:
            return httpx.Response(answer)
        return httpx.Response(200, json=priced(card_id, answer))


def saved_rows():
    with SessionLocal() as db:
        rows = db.query(PriceHistory).order_by(PriceHistory.card_id).all()
        return [(r.card_id, r.date, r.price) for r in rows]


def add_row(card_id, day, price):
    with SessionLocal() as db:
        db.add(PriceHistory(card_id=card_id, date=day, price=price))
        db.commit()


@pytest.mark.parametrize(
    "headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": SECRET}]
)
def test_job_needs_the_secret(client, headers):
    assert client.get("/api/cron/prices", headers=headers).status_code == 401


def test_job_refuses_when_no_secret_is_set(client, monkeypatch):
    monkeypatch.setattr(settings, "cron_secret", None)
    assert client.get("/api/cron/prices", headers=CRON).status_code == 503
    monkeypatch.setattr(settings, "cron_secret", "")
    # an empty secret must not let "Bearer " in
    assert client.get("/api/cron/prices", headers={"Authorization": "Bearer "}).status_code == 503


def test_job_saves_each_card_once(client, make_user, card_api):
    ash, gary = make_user("ash"), make_user("gary")
    watch(client, ash, "mew")
    put_in_binder(client, ash, "pikachu")
    watch(client, gary, "mew")  # same card twice should only be looked up once
    api = PricesByCard(card_api, {"mew": 120.5, "pikachu": 4})

    got = client.get("/api/cron/prices", headers=CRON).json()
    assert got == {"recorded": 2, "no_price": 0, "failed": 0, "left": 0}
    assert sorted(api.calls) == ["mew", "pikachu"]
    today = price_history._today()
    assert saved_rows() == [("mew", today, 120.5), ("pikachu", today, 4.0)]

    # running again the same day changes nothing and costs no API calls
    again = client.get("/api/cron/prices", headers=CRON).json()
    assert again == {"recorded": 0, "no_price": 0, "failed": 0, "left": 0}
    assert len(api.calls) == 2
    assert len(saved_rows()) == 2


def test_missing_or_zero_prices_are_not_saved(client, make_user, card_api):
    ash = make_user("ash")
    for card in ["gone", "unpriced", "good"]:
        watch(client, ash, card)
    PricesByCard(card_api, {"gone": 404, "unpriced": None, "good": 10})

    got = client.get("/api/cron/prices", headers=CRON).json()
    assert got == {"recorded": 1, "no_price": 2, "failed": 0, "left": 0}
    assert [row[0] for row in saved_rows()] == ["good"]


def test_one_bad_card_does_not_stop_the_rest(client, make_user, card_api):
    ash = make_user("ash")
    for card in ["a", "broken", "c"]:
        watch(client, ash, card)
    PricesByCard(card_api, {"a": 1, "broken": 500, "c": 3})

    got = client.get("/api/cron/prices", headers=CRON).json()
    assert got == {"recorded": 2, "no_price": 0, "failed": 1, "left": 0}
    assert [row[0] for row in saved_rows()] == ["a", "c"]


def test_running_out_of_api_requests_stops_the_run(client, make_user, card_api):
    ash = make_user("ash")
    for card in ["a", "b", "c"]:
        watch(client, ash, card)
    api = PricesByCard(card_api, {"a": 1, "b": 429, "c": 3})

    got = client.get("/api/cron/prices", headers=CRON).json()
    assert got == {"recorded": 1, "no_price": 0, "failed": 1, "left": 1}
    assert "c" not in api.calls  # no point asking once the hour's limit is used


def test_least_recently_recorded_go_first(client, make_user, card_api):
    ash = make_user("ash")
    for card in ["new", "old", "older"]:
        watch(client, ash, card)
    today = price_history._today()
    add_row("old", today - timedelta(days=1), 5)
    add_row("older", today - timedelta(days=3), 5)
    PricesByCard(card_api, {"new": 1, "old": 2, "older": 3})

    with SessionLocal() as db:
        assert price_history.cards_to_record(db, today) == ["new", "older", "old"]

        # a cap of 2 means "old" waits for the next run
        got = asyncio.run(price_history.record_prices(db, max_cards=2))
    assert got == {"recorded": 2, "no_price": 0, "failed": 0, "left": 1}
    saved_today = [row[0] for row in saved_rows() if row[1] == today]
    assert saved_today == ["new", "older"]


def test_time_budget_stops_the_run(client, make_user, card_api):
    ash = make_user("ash")
    watch(client, ash, "a")
    watch(client, ash, "b")
    api = PricesByCard(card_api, {"a": 1, "b": 2})
    with SessionLocal() as db:
        got = asyncio.run(price_history.record_prices(db, time_budget=-1))
    assert got == {"recorded": 0, "no_price": 0, "failed": 0, "left": 2}
    assert api.calls == []


def test_history_needs_login(client):
    assert client.get("/api/prices/mew/history").status_code == 401


def test_history_is_oldest_first_and_only_within_the_range(client, make_user):
    ash = make_user("ash")
    today = price_history._today()
    add_row("mew", today, 12)
    add_row("mew", today - timedelta(days=2), 10)  # a missed day stays missing
    add_row("mew", today - timedelta(days=40), 9)
    add_row("pikachu", today, 1)

    got = client.get("/api/prices/mew/history?days=30", headers=ash).json()
    assert got == [
        {"date": str(today - timedelta(days=2)), "price": 10.0},
        {"date": str(today), "price": 12.0},
    ]
    every = client.get("/api/prices/mew/history", headers=ash).json()
    assert len(every) == 3
    assert client.get("/api/prices/nothing/history", headers=ash).json() == []
    assert client.get("/api/prices/mew/history?days=0", headers=ash).status_code == 422


def test_one_row_per_card_per_day(client):
    add_row("mew", date(2026, 1, 1), 1)
    with pytest.raises(Exception):
        add_row("mew", date(2026, 1, 1), 2)
