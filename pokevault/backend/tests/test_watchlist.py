import httpx
import pytest


def watch(client, user, market, target, card_id="c1"):
    body = {"card_id": card_id, "name": "Mew", "market_price": market, "target_price": target}
    resp = client.post("/api/wishlist", json=body, headers=user)
    assert resp.status_code == 201
    return resp.json()


@pytest.mark.parametrize(
    "market, target, pct",
    [(120, 100, 20.0), (80, 100, -20.0), (100, 100, 0.0), (10, 3, 233.3)],
)
def test_percent_from_target(client, make_user, market, target, pct):
    assert watch(client, make_user("ash"), market, target)["pct_from_target"] == pct


def test_changing_the_target_changes_the_percent(client, make_user):
    ash = make_user("ash")
    item = watch(client, ash, 120, 100)
    url = f"/api/wishlist/{item['id']}"
    got = client.patch(url, json={"target_price": 150}, headers=ash)
    assert got.json()["pct_from_target"] == -20.0
    assert client.patch(url, json={"target_price": -1}, headers=ash).status_code == 422


def test_same_card_cannot_be_watched_twice(client, make_user):
    ash = make_user("ash")
    watch(client, ash, 1, 1)
    again = {"card_id": "c1", "name": "Mew"}
    assert client.post("/api/wishlist", json=again, headers=ash).status_code == 409


def test_other_users_cannot_touch_a_watchlist(client, make_user, card_api):
    ash, gary = make_user("ash"), make_user("gary")
    item = watch(client, ash, 120, 100)
    url = f"/api/wishlist/{item['id']}"

    assert client.get("/api/wishlist", headers=gary).json() == []
    assert client.patch(url, json={"target_price": 1}, headers=gary).status_code == 404
    assert client.post(f"{url}/refresh", headers=gary).status_code == 404
    assert client.delete(url, headers=gary).status_code == 404
    assert card_api.calls == []  # no API call wasted on someone else's card
    assert client.get("/api/wishlist", headers=ash).json()[0]["target_price"] == 100


def test_refresh_saves_the_new_price(client, make_user, card_api):
    ash = make_user("ash")
    item = watch(client, ash, 120, 100)
    card_api.reply = httpx.Response(
        200,
        json={
            "id": "c1",
            "tcgplayer": {"prices": [{"sub_type_name": "Normal", "market_price": 90}]},
        },
    )
    got = client.post(f"/api/wishlist/{item['id']}/refresh", headers=ash).json()
    assert got["market_price"] == 90
    assert got["pct_from_target"] == -10.0
    assert client.get("/api/wishlist", headers=ash).json()[0]["market_price"] == 90


@pytest.mark.parametrize(
    "reply, status",
    [
        (httpx.ConnectTimeout("too slow"), 502),
        (httpx.Response(500), 502),
        (httpx.Response(429), 502),
        (httpx.Response(404), 200),  # the card is gone from the API
        (httpx.Response(200, json={"id": "c1"}), 200),  # the API has no price for it
    ],
)
def test_failed_refresh_keeps_the_old_price(client, make_user, card_api, reply, status):
    ash = make_user("ash")
    item = watch(client, ash, 120, 100)
    card_api.reply = reply
    resp = client.post(f"/api/wishlist/{item['id']}/refresh", headers=ash)
    assert resp.status_code == status
    assert client.get("/api/wishlist", headers=ash).json()[0]["market_price"] == 120


def test_card_without_a_price_has_no_percent(client, make_user):
    # 0 means we don't know the price. It used to show up as "100% under" target.
    ash = make_user("ash")
    assert watch(client, ash, 0, 100)["pct_from_target"] is None
    # same when there's no target to compare with
    assert watch(client, ash, 50, 0, card_id="c2")["pct_from_target"] is None
