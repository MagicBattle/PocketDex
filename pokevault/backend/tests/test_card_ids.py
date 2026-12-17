import pytest

from app.database import Base

# a real PokeWallet card id, 91 characters long
REAL_ID = "pk_958cf077cc4377640d4ec1890176a1bbf20a621f26f9e9d035346e44bdc7c664bc33b1e36aa5a853051db1f3"


@pytest.mark.parametrize(
    "table", [t for t in Base.metadata.sorted_tables if "card_id" in t.c]
)
def test_card_id_columns_fit_real_ids(table):
    # the tests run on SQLite, which doesn't care about column lengths, but
    # Postgres in production does. So check the length on the model itself.
    assert table.c.card_id.type.length >= len(REAL_ID)


def test_real_ids_can_be_saved_everywhere(client, make_user):
    ash = make_user("ash")
    card = {"card_id": REAL_ID, "name": "Reshiram"}

    assert client.post("/api/wishlist", json=card, headers=ash).status_code == 201

    binder = client.post("/api/folders", json={"name": "main"}, headers=ash).json()
    resp = client.post(f"/api/folders/{binder['id']}/cards", json=card, headers=ash)
    assert resp.status_code == 201

    pack = client.post("/api/packs", json={"name": "White Flare"}, headers=ash).json()
    resp = client.post(f"/api/packs/{pack['id']}/pulls", json=card, headers=ash)
    assert resp.status_code == 201


def test_too_long_id_is_a_clear_error(client, make_user):
    ash = make_user("ash")
    card = {"card_id": "x" * 500, "name": "nope"}
    assert client.post("/api/wishlist", json=card, headers=ash).status_code == 422
