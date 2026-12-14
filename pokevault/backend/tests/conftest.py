import os
import tempfile

# The app reads its settings when it's imported, so these have to be set first.
# Real environment variables win over .env, so a local .env can't point the
# tests at a real database or use a real API key.
_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}/test.db"
os.environ["JWT_SECRET"] = "only-used-by-the-tests-not-a-real-secret"
os.environ["POKEWALLET_API_KEY"] = ""
os.environ["POKEWALLET_BASE_URL"] = "http://card-api.test"
os.environ["DEMO_MODE"] = "false"

import httpx
import pytest
from fastapi.testclient import TestClient

from app import cards_api
from app.database import Base, engine
from app.main import app


@pytest.fixture
def client():
    # fresh tables for every test so they can't affect each other
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


@pytest.fixture
def make_user(client):
    """Signs up a user and gives back the headers to act as them."""

    def _make(name):
        resp = client.post(
            "/api/auth/signup",
            json={"email": f"{name}@example.com", "username": name, "password": "password1"},
        )
        assert resp.status_code == 201
        return {"Authorization": f"Bearer {resp.json()['access_token']}"}

    return _make


class FakeCardApi:
    """Stands in for PokeWallet. Set `reply` to a response or an exception."""

    def __init__(self):
        self.reply = httpx.Response(404)
        self.calls = []

    def handle(self, request):
        self.calls.append(request.url.path)
        if isinstance(self.reply, Exception):
            raise self.reply
        # a new response each time, because a retry can't reuse the old one
        return httpx.Response(self.reply.status_code, content=self.reply.content)


@pytest.fixture(autouse=True)
def card_api(monkeypatch):
    """Used by every test, so nothing here can ever call the real card API."""
    fake = FakeCardApi()
    real_client = httpx.AsyncClient

    def fake_client(**kwargs):
        return real_client(transport=httpx.MockTransport(fake.handle), **kwargs)

    async def no_wait(_seconds):
        pass

    monkeypatch.setattr(cards_api.httpx, "AsyncClient", fake_client)
    monkeypatch.setattr(cards_api.asyncio, "sleep", no_wait)  # skip the retry waits
    cards_api._CACHE.clear()
    return fake
