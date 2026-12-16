from datetime import date, timedelta

from app import price_history, trends
from app.database import SessionLocal
from app.models import PriceHistory

TODAY = date(2026, 12, 15)


def days_ago(n):
    return TODAY - timedelta(days=n)


# ---- the maths, no database ----


def test_no_rows_means_no_trends():
    assert trends.card_trends([]) == {}


def test_one_price_has_no_change_yet():
    result = trends.card_trends([("a", TODAY, 10.0)])["a"]
    assert result["latest_price"] == 10.0
    assert result["points"] == 1
    assert result["change_7d"] is None
    assert result["change_30d"] is None


def test_seven_and_thirty_day_change():
    rows = [
        ("a", days_ago(30), 5.0),
        ("a", days_ago(7), 8.0),
        ("a", days_ago(3), 9.0),
        ("a", TODAY, 10.0),
    ]
    result = trends.card_trends(rows)["a"]
    assert result["change_7d"] == 25.0  # 8 -> 10
    assert result["change_30d"] == 100.0  # 5 -> 10
    assert result["latest_date"] == TODAY
    assert result["points"] == 4


def test_a_missing_day_uses_the_closest_earlier_day():
    # nothing saved exactly 7 days ago, but 8 days ago is close enough
    rows = [("a", days_ago(8), 20.0), ("a", TODAY, 15.0)]
    assert trends.card_trends(rows)["a"]["change_7d"] == -25.0


def test_a_gap_that_is_too_big_gives_no_answer():
    # the closest price before "7 days ago" is 12 days ago, too far to count
    rows = [("a", days_ago(12), 20.0), ("a", days_ago(2), 18.0), ("a", TODAY, 15.0)]
    assert trends.card_trends(rows)["a"]["change_7d"] is None


def test_short_history_has_a_7_day_change_but_no_30_day_one():
    rows = [("a", days_ago(10), 4.0), ("a", TODAY, 5.0)]
    result = trends.card_trends(rows)["a"]
    assert result["change_7d"] == 25.0
    assert result["change_30d"] is None


def test_cards_are_worked_out_separately():
    rows = [
        ("a", days_ago(7), 10.0),
        ("b", days_ago(7), 10.0),
        ("a", TODAY, 11.0),
        ("b", TODAY, 5.0),
    ]
    result = trends.card_trends(rows)
    assert result["a"]["change_7d"] == 10.0
    assert result["b"]["change_7d"] == -50.0


def test_rows_out_of_order_still_work():
    rows = [("a", TODAY, 10.0), ("a", days_ago(7), 5.0)]
    result = trends.card_trends(rows)["a"]
    assert result["latest_price"] == 10.0
    assert result["change_7d"] == 100.0


def test_movers_rank_by_size_of_the_move_and_skip_unknowns():
    fake = {
        "up": {"change_7d": 5.0},
        "down": {"change_7d": -20.0},
        "flat": {"change_7d": 0.0},
        "new": {"change_7d": None},
        "big": {"change_7d": 40.0},
    }
    assert trends.biggest_movers(fake) == ["big", "down", "up"]
    assert trends.biggest_movers(fake, count=1) == ["big"]


def test_no_movers_without_history():
    assert trends.biggest_movers({}) == []
    assert trends.biggest_movers({"a": {"change_7d": None}}) == []


# ---- the route ----


def add_price(card_id, day, price):
    with SessionLocal() as db:
        db.add(PriceHistory(card_id=card_id, date=day, price=price))
        db.commit()


def watch(client, user, card_id, name=None):
    body = {"card_id": card_id, "name": name or card_id, "image_url": f"http://img/{card_id}"}
    assert client.post("/api/wishlist", json=body, headers=user).status_code == 201


def test_trends_need_a_login(client):
    assert client.get("/api/prices/trends").status_code == 401


def test_trends_for_my_cards(client, make_user, monkeypatch):
    monkeypatch.setattr(price_history, "_today", lambda: TODAY)
    me = make_user("ash")
    watch(client, me, "pika", "Pikachu")
    binder = client.post("/api/folders", json={"name": "main"}, headers=me).json()
    client.post(
        f"/api/folders/{binder['id']}/cards",
        json={"card_id": "char", "name": "Charizard"},
        headers=me,
    )
    watch(client, me, "brand-new")  # no prices saved for this one

    add_price("pika", days_ago(7), 10.0)
    add_price("pika", TODAY, 12.0)
    add_price("char", days_ago(7), 100.0)
    add_price("char", TODAY, 80.0)

    body = client.get("/api/prices/trends", headers=me).json()
    cards = {c["card_id"]: c for c in body["cards"]}

    assert set(cards) == {"pika", "char", "brand-new"}
    assert cards["pika"]["name"] == "Pikachu"
    assert cards["pika"]["image_url"] == "http://img/pika"
    assert cards["pika"]["change_7d"] == 20.0
    assert cards["char"]["change_7d"] == -20.0

    # no saved prices means no numbers at all, not zeros
    assert cards["brand-new"]["latest_price"] is None
    assert cards["brand-new"]["change_7d"] is None
    assert cards["brand-new"]["points"] == 0

    # both moved 20%, the card that never got a price isn't a mover
    assert {m["card_id"] for m in body["movers"]} == {"pika", "char"}


def test_trends_only_show_my_own_cards(client, make_user, monkeypatch):
    monkeypatch.setattr(price_history, "_today", lambda: TODAY)
    ash = make_user("ash")
    misty = make_user("misty")
    watch(client, ash, "pika")
    watch(client, misty, "staryu")
    add_price("staryu", days_ago(7), 1.0)
    add_price("staryu", TODAY, 2.0)

    body = client.get("/api/prices/trends", headers=ash).json()
    assert [c["card_id"] for c in body["cards"]] == ["pika"]
    assert body["movers"] == []


def test_trends_ignore_prices_older_than_the_window(client, make_user, monkeypatch):
    monkeypatch.setattr(price_history, "_today", lambda: TODAY)
    me = make_user("ash")
    watch(client, me, "pika")
    add_price("pika", days_ago(200), 1.0)

    card = client.get("/api/prices/trends", headers=me).json()["cards"][0]
    assert card["latest_price"] is None
