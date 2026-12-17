import httpx
import pytest

from app.cards_api import _extract_price, _image_url


def tcg(*prices):
    return {"tcgplayer": {"prices": [{"sub_type_name": n, **p} for n, p in prices]}}


@pytest.mark.parametrize(
    "raw, price",
    [
        # holo wins over the others, whatever order they come in
        (tcg(("Normal", {"market_price": 1}), ("Holofoil", {"market_price": 9})), 9),
        (tcg(("Normal", {"market_price": 1}), ("Reverse Holofoil", {"market_price": 3})), 3),
        # no market price on the holo, so use its mid price
        (tcg(("Holofoil", {"market_price": None, "mid_price": 7.126})), 7.13),
        # no price at all on the holo, so move on to the next kind
        (tcg(("Holofoil", {}), ("Normal", {"market_price": 2})), 2),
        # a kind we don't know still counts if it's the only one
        (tcg(("Cosmos", {"market_price": 4})), 4),
        # nothing from TCGplayer, so use Cardmarket (can be a list or one object)
        ({"tcgplayer": None, "cardmarket": {"prices": [{"trend": 5}]}}, 5),
        ({"cardmarket": {"prices": {"trend": 0, "avg": 6}}}, 6),
        # 0 means we don't have a price
        ({}, 0),
        ({"tcgplayer": {"prices": None}, "cardmarket": None}, 0),
    ],
)
def test_extract_price(raw, price):
    assert _extract_price(raw) == price


def test_image_comes_from_the_tcgplayer_product_id():
    raw = {"tcgplayer": {"url": "https://www.tcgplayer.com/product/1234/some-card"}}
    assert _image_url(raw).endswith("/1234.jpg")
    assert _image_url({}) == ""


def test_search_cleans_up_cards_and_caches_them(client, card_api):
    raw = {"id": "c1", "card_info": {"name": "Mew", "set_name": "151", "rarity": None}}
    card_api.reply = httpx.Response(200, json={"results": [raw]})

    first = client.get("/api/cards/search?q=Mew").json()
    assert first == [
        {
            "card_id": "c1",
            "name": "Mew",
            "set_name": "151",
            "image_url": "",
            "rarity": "",
            "market_price": 0.0,
        }
    ]
    # same search again is answered from the cache
    assert client.get("/api/cards/search?q=mew").json() == first
    assert len(card_api.calls) == 1


def test_gives_up_after_three_tries(client, card_api):
    card_api.reply = httpx.Response(503)
    assert client.get("/api/cards/c1").status_code == 502
    assert len(card_api.calls) == 3


@pytest.mark.parametrize("path", ["search?q=mew", "sets?q=base", "set/BS", "c1"])
@pytest.mark.parametrize(
    "reply", [httpx.ConnectError("down"), httpx.Response(429), httpx.Response(401)]
)
def test_card_api_failure_is_a_clear_502(client, card_api, path, reply):
    card_api.reply = reply
    resp = client.get(f"/api/cards/{path}")
    assert resp.status_code == 502
    assert "unavailable" in resp.json()["detail"]


def test_unknown_card_is_404(client, card_api):
    assert client.get("/api/cards/nope").status_code == 404


@pytest.mark.parametrize("path", ["search?q=mew", "sets?q=base", "set/BS", "c1"])
def test_reply_that_is_not_json_is_a_502(client, card_api, path):
    # like an html "down for maintenance" page sent with a 200
    card_api.reply = httpx.Response(200, text="<h1>back soon</h1>")
    assert client.get(f"/api/cards/{path}").status_code == 502


def test_search_asks_for_the_right_page(client, card_api):
    # "Show more" on the Find Cards page asks for page 2, 3 and so on
    seen = []

    def handle(request):
        seen.append(dict(request.url.params))
        return httpx.Response(200, json={"results": []})

    card_api.handle = handle
    assert client.get("/api/cards/search?q=reshiram&page=2&page_size=24").status_code == 200
    assert seen[0]["page"] == "2"
    assert seen[0]["limit"] == "24"
