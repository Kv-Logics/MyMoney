"""Google sign-in tests. Uses an in-memory store, never the real database."""
import re

import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import google_auth
from app.auth import hash_password
from app.routers import auth as auth_router


class FakeCollection:
    def __init__(self):
        self.docs = []

    def find_one(self, query):
        def matches(doc):
            for key, want in query.items():
                have = doc.get(key)
                if isinstance(want, dict):
                    if not re.match(want["$regex"], have or "", re.I):
                        return False
                elif have != want:
                    return False
            return True
        return next((dict(d) for d in self.docs if matches(d)), None)

    def insert_one(self, doc):
        doc["_id"] = ObjectId()
        self.docs.append(dict(doc))
        return type("Result", (), {"inserted_id": doc["_id"]})

    def update_one(self, query, update):
        next(d for d in self.docs if d["_id"] == query["_id"]).update(update["$set"])


@pytest.fixture
def env(monkeypatch):
    store = {}
    claims = {"sub": "g-1", "email": "Asha@gmail.com", "email_verified": True, "name": "Asha"}
    monkeypatch.setattr(auth_router, "get_collection", lambda n: store.setdefault(n, FakeCollection()))
    monkeypatch.setattr(auth_router, "log_audit_action", lambda **kw: None)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client")
    monkeypatch.setattr(google_auth.id_token, "verify_oauth2_token", lambda *a, **kw: dict(claims))
    app = FastAPI()
    app.include_router(auth_router.router)
    users = store.setdefault("users", FakeCollection())
    return TestClient(app), users, claims


def sign_in(client, **extra):
    return client.post("/api/auth/google", json={"credential": "token", **extra})


def add_password_user(users, email="asha@gmail.com"):
    users.insert_one({"name": "Asha", "email": email, "password": hash_password("secret"), "api_key_hash": "h"})


def test_new_user_is_created_once(env):
    client, users, _ = env
    first = sign_in(client).json()
    second = sign_in(client).json()
    assert first["user"]["id"] == second["user"]["id"]
    assert first["user"]["email"] == "asha@gmail.com"
    assert first["user"]["has_password"] is False
    assert len(users.docs) == 1


def test_existing_account_is_linked_and_password_still_works(env):
    client, users, _ = env
    add_password_user(users)
    res = sign_in(client, expected_email="asha@gmail.com")
    assert res.status_code == 200 and res.json()["user"]["google_linked"] is True
    assert len(users.docs) == 1
    login = client.post("/api/auth/login", json={"email": "asha@gmail.com", "password": "secret"})
    assert login.status_code == 200


def test_login_never_returns_credential_hashes(env):
    client, users, _ = env
    add_password_user(users)
    user = client.post("/api/auth/login", json={"email": "asha@gmail.com", "password": "secret"}).json()["user"]
    assert not {"password", "api_key_hash", "google_id"} & user.keys()


def test_google_only_account_rejects_password_login(env):
    client, _, _ = env
    sign_in(client)
    res = client.post("/api/auth/login", json={"email": "asha@gmail.com", "password": ""})
    assert res.status_code == 400


def test_wrong_google_account_is_rejected_when_connecting(env):
    client, users, _ = env
    add_password_user(users, "other@gmail.com")
    assert sign_in(client, expected_email="other@gmail.com").status_code == 400
    assert len(users.docs) == 1 and "google_id" not in users.docs[0]


def test_second_google_account_cannot_take_over(env):
    client, _, claims = env
    sign_in(client)
    claims["sub"] = "g-2"
    assert sign_in(client).status_code == 409


def test_non_authoritative_email_is_not_linked(env):
    client, users, claims = env
    add_password_user(users, "asha@example.com")
    claims["email"] = "asha@example.com"
    assert sign_in(client).status_code == 409
    assert "google_id" not in users.docs[0]


def test_unverified_email_is_rejected(env):
    client, _, claims = env
    claims["email_verified"] = False
    assert sign_in(client).status_code == 401


def test_invalid_token_is_rejected(env, monkeypatch):
    client, _, _ = env
    def fail(*a, **kw):
        raise ValueError("bad signature")
    monkeypatch.setattr(google_auth.id_token, "verify_oauth2_token", fail)
    assert sign_in(client).status_code == 401


def test_missing_client_id_disables_endpoint(env, monkeypatch):
    client, _, _ = env
    monkeypatch.delenv("GOOGLE_CLIENT_ID")
    assert sign_in(client).status_code == 503
