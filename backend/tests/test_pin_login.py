"""PIN login tests. Uses an in-memory store, never the real database."""
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app import auth as app_auth, pin
from app.routers import auth

EMAIL = "asha@example.com"
PIN = "4815"


@pytest.fixture
def client(monkeypatch):
    db = MemoryDB()
    monkeypatch.setattr(auth, "get_collection", db)
    monkeypatch.setattr(app_auth, "get_collection", db)
    monkeypatch.setattr(auth, "log_audit_action", lambda **kw: None)
    app = FastAPI()
    app.include_router(auth.router)
    test = TestClient(app)
    test.db = db
    return test


def register(client):
    return client.post("/api/auth/register", json={"name": "Asha", "email": EMAIL, "password": "secret"}).json()


def set_pin(client, token, new=PIN, **more):
    return client.post("/api/auth/pin", json={"pin": new, **more}, headers={"Authorization": f"Bearer {token}"})


def login(client, value=PIN):
    return client.post("/api/auth/pin-login", json={"email": EMAIL.upper(), "pin": value})


def method(client, email=EMAIL):
    return client.post("/api/auth/login-method", json={"email": email}).json()["method"]


def test_the_email_decides_what_is_asked(client):
    assert method(client) == "new"
    token = register(client)["access_token"]
    assert method(client) == "password"
    assert set_pin(client, token).status_code == 200
    assert method(client) == "pin"
    client.db("users").insert_one({"email": "g@example.com", "google_id": "1"})
    assert method(client, "g@example.com") == "google"


def test_pin_logs_in_and_is_never_sent_back(client):
    set_pin(client, register(client)["access_token"])
    session = login(client)
    assert session.json()["user"]["has_pin"] is True
    assert "pin_hash" not in session.text and "pin_tries" not in session.text
    assert PIN not in str(client.db("users").docs)


def wait(monkeypatch):
    later = time.time() + pin.LOCKED_FOR + 1
    monkeypatch.setattr(pin.time, "time", lambda: later)


def test_five_wrong_pins_lock_even_the_right_one(client, monkeypatch):
    set_pin(client, register(client)["access_token"])
    replies = [login(client, "0000") for _ in range(5)]
    assert [r.status_code for r in replies] == [400] * 4 + [429]
    assert "1 try left" in replies[3].json()["detail"]
    assert login(client).status_code == 429
    wait(monkeypatch)
    assert login(client).status_code == 200


def test_ten_wrong_pins_need_another_login(client, monkeypatch):
    set_pin(client, register(client)["access_token"])
    [login(client, "0000") for _ in range(5)]
    wait(monkeypatch)
    replies = [login(client, "0000") for _ in range(5)]
    assert "password or Google" in replies[-1].json()["detail"]
    later = pin.time.time() + 30 * 86400
    monkeypatch.setattr(pin.time, "time", lambda: later)
    assert login(client).status_code == 429
    assert method(client) == "password"
    assert client.post("/api/auth/login", json={"email": EMAIL, "password": "secret"}).status_code == 200
    assert method(client) == "pin"
    assert login(client).status_code == 200


def test_a_right_pin_clears_earlier_mistakes(client):
    set_pin(client, register(client)["access_token"])
    for _ in range(3):
        for _ in range(4):
            login(client, "0000")
        assert login(client).status_code == 200


@pytest.mark.parametrize("easy", ["1111", "1234", "4321", "1212", "7890"])
def test_easy_pins_are_refused(client, easy):
    assert set_pin(client, register(client)["access_token"], easy).status_code == 400


@pytest.mark.parametrize("bad", ["123", "12345", "12a4", "", "١٢٣٤"])
def test_a_pin_is_four_digits(client, bad):
    assert set_pin(client, register(client)["access_token"], bad).status_code == 422


def test_an_older_session_must_prove_itself(client):
    session = register(client)
    renewed = client.post("/api/auth/refresh", json={"refresh_token": session["refresh_token"]}).json()["access_token"]
    assert set_pin(client, renewed).status_code == 400
    assert set_pin(client, renewed, current="wrong").status_code == 400
    assert set_pin(client, renewed, current="secret").status_code == 200
    assert set_pin(client, renewed, "9091", current="secret").status_code == 400
    assert set_pin(client, renewed, "9091", current=PIN).status_code == 200
    assert login(client, "9091").status_code == 200


def test_an_api_key_cannot_set_a_pin(client):
    register(client)
    raw, hashed = app_auth.generate_api_key()
    client.db("users").update_one({"email": EMAIL}, {"$set": {"api_key_hash": hashed, "api_key_active": True}})
    assert set_pin(client, raw).status_code == 400


def test_changing_the_password_or_removing_the_pin_ends_it(client):
    token = register(client)["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    set_pin(client, token)
    assert client.get("/api/auth/me", headers=headers).json()["has_pin"] is True
    client.post("/api/auth/change-password", json={"old_password": "secret", "new_password": "secret2"}, headers=headers)
    assert login(client).status_code == 400
    set_pin(client, token)
    client.delete("/api/auth/pin", headers=headers)
    assert method(client) == "password"
