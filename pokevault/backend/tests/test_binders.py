PIKACHU = {"card_id": "c1", "name": "Pikachu", "rarity": "Common", "market_price": 5.0}


def make_binder(client, user, name="Mine"):
    return client.post("/api/folders", json={"name": name}, headers=user).json()


def test_totals_count_quantity(client, make_user):
    ash = make_user("ash")
    binder = make_binder(client, ash)
    url = f"/api/folders/{binder['id']}"
    client.post(f"{url}/cards", json={**PIKACHU, "quantity": 2}, headers=ash)
    # adding the same card again bumps the quantity, it doesn't make a new row
    client.post(f"{url}/cards", json=PIKACHU, headers=ash)

    detail = client.get(url, headers=ash).json()
    assert len(detail["cards"]) == 1
    assert detail["card_count"] == 3
    assert detail["total_value"] == 15.0


def test_other_users_cannot_touch_a_binder(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    binder = make_binder(client, ash)
    url = f"/api/folders/{binder['id']}"
    card = client.post(f"{url}/cards", json=PIKACHU, headers=ash).json()

    assert client.get("/api/folders", headers=gary).json() == []
    assert client.get("/api/folders/top-cards", headers=gary).json() == []
    assert client.get("/api/folders/composition", headers=gary).json()["total_cards"] == 0

    # 404 and not 403, so gary can't even tell that the binder exists
    assert client.get(url, headers=gary).status_code == 404
    assert client.patch(url, json={"name": "x"}, headers=gary).status_code == 404
    assert client.delete(url, headers=gary).status_code == 404
    assert client.post(f"{url}/cards", json=PIKACHU, headers=gary).status_code == 404
    assert client.delete(f"{url}/cards/{card['id']}", headers=gary).status_code == 404

    # and nothing changed for ash
    after = client.get(url, headers=ash).json()
    assert after["name"] == "Mine"
    assert after["card_count"] == 1


def test_cannot_delete_a_card_through_your_own_binder(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    ash_binder, gary_binder = make_binder(client, ash), make_binder(client, gary)
    card = client.post(
        f"/api/folders/{ash_binder['id']}/cards", json=PIKACHU, headers=ash
    ).json()

    # gary owns the binder in the url, but the card is in ash's binder
    url = f"/api/folders/{gary_binder['id']}/cards/{card['id']}"
    assert client.delete(url, headers=gary).status_code == 404


def test_share_link_only_works_while_sharing_is_on(client, make_user):
    ash, gary = make_user("ash"), make_user("gary")
    binder = make_binder(client, ash)
    url = f"/api/folders/{binder['id']}"
    shared = f"/api/folders/shared/{binder['share_id']}"
    client.post(f"{url}/cards", json=PIKACHU, headers=ash)

    assert client.get(shared).status_code == 404
    assert client.post(f"{shared}/copy", headers=gary).status_code == 404

    client.patch(url, json={"is_public": True}, headers=ash)
    assert client.get(shared).json()["total_value"] == 5.0

    copy = client.post(f"{shared}/copy", headers=gary).json()
    assert copy["name"] == "Mine (copy)"
    assert copy["card_count"] == 1
    assert copy["is_public"] is False  # gary's copy starts out private

    client.patch(url, json={"is_public": False}, headers=ash)
    assert client.get(shared).status_code == 404


def test_copying_a_binder_with_a_long_name_still_fits(client, make_user):
    # the name column holds 120 characters. SQLite doesn't check, Postgres does.
    ash, gary = make_user("ash"), make_user("gary")
    binder = make_binder(client, ash, name="x" * 120)
    client.patch(f"/api/folders/{binder['id']}", json={"is_public": True}, headers=ash)
    copy = client.post(f"/api/folders/shared/{binder['share_id']}/copy", headers=gary).json()
    assert len(copy["name"]) == 120
    assert copy["name"].endswith(" (copy)")
