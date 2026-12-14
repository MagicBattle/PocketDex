from datetime import datetime, timedelta, timezone

import jwt

from app.config import settings

ASH = {"email": "ash@example.com", "username": "ash", "password": "pikachu123"}


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_signup_then_login(client):
    signup = client.post("/api/auth/signup", json=ASH)
    assert signup.status_code == 201
    assert "password" not in signup.text

    login = client.post(
        "/api/auth/login", json={"email": ASH["email"], "password": ASH["password"]}
    )
    assert login.status_code == 200

    me = client.get("/api/auth/me", headers=bearer(login.json()["access_token"]))
    assert me.json()["username"] == "ash"


def test_wrong_password_and_unknown_email_look_the_same(client):
    client.post("/api/auth/signup", json=ASH)
    wrong = client.post(
        "/api/auth/login", json={"email": ASH["email"], "password": "nope"}
    )
    unknown = client.post(
        "/api/auth/login", json={"email": "who@example.com", "password": "nope"}
    )
    assert wrong.status_code == unknown.status_code == 401
    # a different message would tell people which emails have accounts
    assert wrong.json() == unknown.json()


def test_email_and_username_can_only_be_used_once(client):
    client.post("/api/auth/signup", json=ASH)

    same_email = client.post("/api/auth/signup", json={**ASH, "username": "gary"})
    assert same_email.status_code == 409
    assert "email" in same_email.json()["detail"]

    same_name = client.post("/api/auth/signup", json={**ASH, "email": "gary@example.com"})
    assert same_name.status_code == 409
    assert "username" in same_name.json()["detail"]


def test_missing_and_bad_tokens_are_refused(client):
    client.post("/api/auth/signup", json=ASH)
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=bearer("garbage")).status_code == 401

    later = datetime.now(timezone.utc) + timedelta(hours=1)
    forged = jwt.encode({"sub": "1", "exp": later}, "x" * 32, algorithm="HS256")
    assert client.get("/api/auth/me", headers=bearer(forged)).status_code == 401


def test_expired_token_is_refused(client):
    client.post("/api/auth/signup", json=ASH)
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    old = jwt.encode({"sub": "1", "exp": past}, settings.jwt_secret, algorithm="HS256")
    assert client.get("/api/auth/me", headers=bearer(old)).status_code == 401


def test_demo_login_is_off_by_default(client):
    assert client.post("/api/auth/demo").status_code == 404
