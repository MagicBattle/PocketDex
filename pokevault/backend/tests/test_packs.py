import pytest


def make_pack(client, user, name, packs, price):
    body = {"name": name, "pack_count": packs, "price_per_pack": price}
    return client.post("/api/packs", json=body, headers=user).json()


def pull(client, user, pack, price, quantity=1, card_id="c1"):
    body = {"card_id": card_id, "name": "Card", "market_price": price, "quantity": quantity}
    resp = client.post(f"/api/packs/{pack['id']}/pulls", json=body, headers=user)
    assert resp.status_code == 201
    return resp.json()


@pytest.mark.parametrize(
    "pulled, net, roi, lost_money",
    [
        (75, 25, 0.5, False),
        (50, 0, 0, False),  # breaking even is not a loss
        (20, -30, -0.6, True),
    ],
)
def test_return_on_one_set(client, make_user, pulled, net, roi, lost_money):
    ash = make_user("ash")
    pack = make_pack(client, ash, "151", packs=10, price=5)
    pull(client, ash, pack, pulled)

    got = client.get(f"/api/packs/{pack['id']}", headers=ash).json()
    assert got["total_spent"] == 50
    assert got["total_pulled"] == pulled
    assert got["net"] == net
    assert got["roi"] == roi
    assert got["silly_goose"] is lost_money


def test_free_packs_do_not_divide_by_zero(client, make_user):
    ash = make_user("ash")
    pack = make_pack(client, ash, "Gift", packs=3, price=0)
    pull(client, ash, pack, 12)
    got = client.get(f"/api/packs/{pack['id']}", headers=ash).json()
    assert got["net"] == 12
    assert got["roi"] == 0


def test_same_card_twice_adds_up(client, make_user):
    ash = make_user("ash")
    pack = make_pack(client, ash, "151", packs=1, price=5)
    pull(client, ash, pack, 4, quantity=2)
    pull(client, ash, pack, 4)
    got = client.get(f"/api/packs/{pack['id']}", headers=ash).json()
    assert len(got["pulls"]) == 1
    assert got["pull_count"] == 3
    assert got["total_pulled"] == 12


def test_overall_return_uses_the_totals(client, make_user):
    ash = make_user("ash")
    big = make_pack(client, ash, "Big", packs=10, price=10)
    small = make_pack(client, ash, "Small", packs=1, price=10)
    pull(client, ash, big, 50)  # -50%
    pull(client, ash, small, 20)  # +100%

    # 110 spent, 70 back. Averaging the two percentages would wrongly say +25%.
    stats = client.get("/api/packs/stats", headers=ash).json()
    assert stats["total_spent"] == 110
    assert stats["net"] == -40
    assert stats["roi"] == -0.3636

    only_small = client.get(f"/api/packs/stats?ids={small['id']}", headers=ash).json()
    assert only_small["session_count"] == 1
    assert only_small["roi"] == 1


def test_set_names_are_unique_per_user(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    make_pack(client, ash, "Crown Zenith", 1, 5)
    again = {"name": " crown zenith "}
    assert client.post("/api/packs", json=again, headers=ash).status_code == 409
    assert client.post("/api/packs", json=again, headers=gary).status_code == 201


def test_other_users_cannot_touch_a_set(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    pack = make_pack(client, ash, "151", 1, 5)
    card = pull(client, ash, pack, 4)
    url = f"/api/packs/{pack['id']}"

    assert client.get("/api/packs", headers=gary).json() == []
    stats = client.get(f"/api/packs/stats?ids={pack['id']}", headers=gary).json()
    assert stats["session_count"] == 0
    assert client.get(url, headers=gary).status_code == 404
    assert client.patch(url, json={"pack_count": 9}, headers=gary).status_code == 404
    assert client.delete(url, headers=gary).status_code == 404
    pull_url = f"{url}/pulls/{card['id']}"
    assert client.patch(pull_url, json={"market_price": 0}, headers=gary).status_code == 404
    assert client.delete(pull_url, headers=gary).status_code == 404
