from datetime import date, timedelta

import pytest

from app import alerts, cards_api, price_history
from app.database import SessionLocal
from app.models import PriceAlert
# cron_secret is an autouse fixture, importing it turns it on here too
from test_price_history import CRON, PricesByCard, add_row, cron_secret, watch  # noqa: F401

DAY1 = date(2026, 3, 1)


def set_target(client, user, card_id, target):
    items = client.get("/api/wishlist", headers=user).json()
    item = next(i for i in items if i["card_id"] == card_id)
    resp = client.patch(f"/api/wishlist/{item['id']}", json={"target_price": target}, headers=user)
    assert resp.status_code == 200


def run_job_on(client, monkeypatch, day):
    # card lookups are cached for 10 minutes, and these fake days are only
    # seconds apart, so drop the cache to see the new day's price
    cards_api._CACHE.clear()
    monkeypatch.setattr(price_history, "_today", lambda: day)
    assert client.get("/api/cron/prices", headers=CRON).status_code == 200


def alerts_for(client, user):
    resp = client.get("/api/alerts", headers=user)
    assert resp.status_code == 200
    return resp.json()


@pytest.mark.parametrize(
    "before, now, target, expected",
    [
        (50, 38, 40, True),  # dropped below
        (50, 40, 40, True),  # dropped to exactly the target
        (41, 39, 40, True),
        (38, 35, 40, False),  # was already under, no second alert
        (40, 35, 40, False),  # was already at the target
        (38, 45, 40, False),  # went back up
        (50, 45, 40, False),  # still above
        (None, 30, 40, False),  # first price ever, nothing to compare with
        (50, 10, 0, False),  # no target set
    ],
)
def test_crossed(before, now, target, expected):
    assert alerts.crossed(before, now, target) is expected


def test_one_alert_per_drop_and_rearms(client, make_user, card_api, monkeypatch):
    ash = make_user("ash")
    watch(client, ash, "mew")
    set_target(client, ash, "mew", 40)
    api = PricesByCard(card_api, {})

    # price each day, and how many alerts ash should have after that day
    days = [(50, 0), (38, 1), (35, 1), (45, 1), (40, 2)]
    for n, (price, expected) in enumerate(days):
        api.prices["mew"] = price
        run_job_on(client, monkeypatch, DAY1 + timedelta(days=n))
        assert len(alerts_for(client, ash)) == expected

    newest = alerts_for(client, ash)[0]
    assert newest["price"] == 40
    assert newest["target_price"] == 40
    assert newest["date"] == str(DAY1 + timedelta(days=4))
    assert newest["is_read"] is False


def test_missed_days_compare_with_the_last_saved_price(client, make_user, card_api, monkeypatch):
    ash = make_user("ash")
    watch(client, ash, "mew")
    set_target(client, ash, "mew", 40)
    add_row("mew", DAY1, 50)
    PricesByCard(card_api, {"mew": 30})

    # a week with no saved prices, then a drop
    run_job_on(client, monkeypatch, DAY1 + timedelta(days=7))
    assert len(alerts_for(client, ash)) == 1


def test_each_watcher_gets_their_own_alert(client, make_user, card_api, monkeypatch):
    ash, gary, misty = make_user("ash"), make_user("gary"), make_user("misty")
    for user in (ash, gary, misty):
        watch(client, user, "mew")
    set_target(client, ash, "mew", 40)
    set_target(client, gary, "mew", 20)  # the drop doesn't reach gary's target
    # misty has no target at all
    add_row("mew", DAY1, 50)
    PricesByCard(card_api, {"mew": 35})

    run_job_on(client, monkeypatch, DAY1 + timedelta(days=1))
    assert len(alerts_for(client, ash)) == 1
    assert alerts_for(client, gary) == []
    assert alerts_for(client, misty) == []


def test_alert_stays_after_the_card_is_removed(client, make_user, card_api, monkeypatch):
    ash = make_user("ash")
    watch(client, ash, "mew")
    set_target(client, ash, "mew", 40)
    add_row("mew", DAY1, 50)
    PricesByCard(card_api, {"mew": 35})
    run_job_on(client, monkeypatch, DAY1 + timedelta(days=1))

    item = client.get("/api/wishlist", headers=ash).json()[0]
    client.delete(f"/api/wishlist/{item['id']}", headers=ash)
    assert alerts_for(client, ash)[0]["name"] == "mew"


def add_alert(owner_headers, client, card_id):
    """Puts an alert straight in the database for whoever owns these headers."""
    me = client.get("/api/auth/me", headers=owner_headers).json()
    with SessionLocal() as db:
        alert = PriceAlert(
            owner_id=me["id"], card_id=card_id, name=card_id,
            target_price=10, price=9, date=DAY1,
        )
        db.add(alert)
        db.commit()
        return alert.id


def unread(client, user):
    return client.get("/api/alerts/unread", headers=user).json()["unread"]


def test_mark_read_and_unread_count(client, make_user):
    ash = make_user("ash")
    first = add_alert(ash, client, "mew")
    add_alert(ash, client, "pikachu")
    assert unread(client, ash) == 2

    resp = client.post(f"/api/alerts/{first}/read", headers=ash)
    assert resp.status_code == 200
    assert resp.json()["is_read"] is True
    assert unread(client, ash) == 1

    assert client.post("/api/alerts/read-all", headers=ash).status_code == 204
    assert unread(client, ash) == 0
    assert len(alerts_for(client, ash)) == 2  # read alerts are kept, just not counted


def test_users_only_see_their_own_alerts(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    garys = add_alert(gary, client, "mew")

    assert alerts_for(client, ash) == []
    assert unread(client, ash) == 0
    assert client.post(f"/api/alerts/{garys}/read", headers=ash).status_code == 404
    client.post("/api/alerts/read-all", headers=ash)
    assert unread(client, gary) == 1  # ash's read-all didn't touch gary's


def test_alerts_need_login(client):
    assert client.get("/api/alerts").status_code == 401
    assert client.get("/api/alerts/unread").status_code == 401
