"""Session tests. Uses an in-memory store, never the real database."""
import time

import jwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app import auth as app_auth
from app.routers import auth


@pytest.fixture
def client(monkeypatch):
    db = MemoryDB()
    monkeypatch.setattr(auth, "get_collection", db)
    monkeypatch.setattr(app_auth, "get_collection", db)
    monkeypatch.setattr(auth, "log_audit_action", lambda **kw: None)
    app = FastAPI()
    app.include_router(auth.router)
    return TestClient(app)


def register(client):
    return client.post("/api/auth/register", json={"name": "Asha", "email": "asha@example.com", "password": "secret"}).json()


def renew(client, token):
    return client.post("/api/auth/refresh", json={"refresh_token": token})


def test_each_renewal_starts_a_new_year(client):
    session = register(client)
    renewed = renew(client, session["refresh_token"]).json()
    claims = jwt.decode(renewed["refresh_token"], options={"verify_signature": False})
    assert claims["exp"] - time.time() > 364 * 86400
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {renewed['access_token']}"})
    assert me.json()["email"] == "asha@example.com"


def test_changing_the_password_ends_other_devices_only(client):
    session = register(client)
    time.sleep(1.1)  # token times are whole seconds
    changed = client.post(
        "/api/auth/change-password",
        json={"old_password": "secret", "new_password": "secret2"},
        headers={"Authorization": f"Bearer {session['access_token']}"},
    ).json()
    assert renew(client, session["refresh_token"]).status_code == 401
    assert renew(client, changed["refresh_token"]).status_code == 200


def test_an_access_token_cannot_renew(client):
    assert renew(client, register(client)["access_token"]).status_code == 401


def test_using_the_phone_app_is_remembered(client):
    token = register(client)["access_token"]

    def has_app(origin):
        return client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}", "Origin": origin}).json()["has_app"]

    assert has_app("https://my-money-avv.vercel.app") is False
    assert has_app("https://localhost") is True
    assert has_app("https://my-money-avv.vercel.app") is True
