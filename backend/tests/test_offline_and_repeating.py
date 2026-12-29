"""Saving the same expense twice, and expenses that come back each month. Never uses the real database."""
from datetime import date

import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app import utils
from app.auth import get_current_user
from app.routers import expenses
from app.services import repeating

USER = {"id": "u1", "email": "asha@example.com", "name": "Asha"}
ID = "65f000000000000000000001"
BODY = {"title": "Recharge", "amount": 239, "category": "Utilities", "payment_method": "UPI", "date": "2026-01-31"}


class FixedDate(date):
    now = date(2026, 1, 31)

    @classmethod
    def today(cls):
        return cls.now


@pytest.fixture
def env(monkeypatch):
    db = MemoryDB()
    for module in (expenses, repeating, utils):
        monkeypatch.setattr(module, "get_collection", db)
    monkeypatch.setattr(repeating, "date", FixedDate)
    FixedDate.now = date(2026, 1, 31)
    app = FastAPI()
    app.include_router(expenses.router)
    app.dependency_overrides[get_current_user] = lambda: USER
    return TestClient(app), db


def dates(client):
    return sorted(e["date"] for e in client.get("/api/expenses").json())


def test_sending_twice_saves_once_and_keeps_the_latest_edit(env):
    client, _ = env
    assert client.post("/api/expenses", json={**BODY, "id": ID}).json()["id"] == ID
    assert client.post("/api/expenses", json={**BODY, "id": ID, "amount": 299}).json()["amount"] == 299
    assert [e["amount"] for e in client.get("/api/expenses").json()] == [299]


def test_someone_elses_id_is_refused_and_untouched(env):
    client, db = env
    db("expenses").insert_one({"_id": ObjectId(ID), "user_id": "other", "title": "Private", "amount": 5})
    assert client.post("/api/expenses", json={**BODY, "id": ID}).status_code == 409
    assert db("expenses").docs[0]["title"] == "Private"


def test_bad_id_is_refused_and_no_id_still_works(env):
    client, _ = env
    assert client.post("/api/expenses", json={**BODY, "id": "nope"}).status_code == 422
    assert len(client.post("/api/expenses", json=BODY).json()["id"]) == 24


def test_repeats_each_month_once_and_handles_short_months(env):
    client, _ = env
    assert client.post("/api/expenses", json={**BODY, "id": ID, "repeats": True}).json()["repeats"] is True
    assert dates(client) == ["2026-01-31"]
    FixedDate.now = date(2026, 4, 30)
    assert dates(client) == ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]
    assert len(dates(client)) == 4


def test_old_date_does_not_fill_in_the_past(env):
    client, _ = env
    client.post("/api/expenses", json={**BODY, "date": "2025-09-10", "repeats": True})
    assert dates(client) == ["2025-09-10"]
    FixedDate.now = date(2026, 2, 10)
    assert dates(client) == ["2025-09-10", "2026-02-10"]


def test_editing_changes_later_months_and_turning_off_stops(env):
    client, _ = env
    client.post("/api/expenses", json={**BODY, "id": ID, "repeats": True})
    client.put(f"/api/expenses/{ID}", json={"amount": 299, "repeats": True})
    FixedDate.now = date(2026, 2, 28)
    latest = client.get("/api/expenses").json()[0]
    assert (latest["amount"], latest["repeats"]) == (299, True)
    client.put(f"/api/expenses/{latest['id']}", json={"repeats": False})
    FixedDate.now = date(2026, 6, 1)
    assert dates(client) == ["2026-01-31", "2026-02-28"]
    assert not any(e["repeats"] for e in client.get("/api/expenses").json())


def test_deleting_stops_it_and_a_deleted_month_stays_deleted(env):
    client, _ = env
    client.post("/api/expenses", json={**BODY, "id": ID, "repeats": True})
    client.delete(f"/api/expenses/{ID}")
    FixedDate.now = date(2026, 3, 31)
    assert dates(client) == []


def test_edit_without_the_field_leaves_repeating_alone(env):
    client, _ = env
    client.post("/api/expenses", json={**BODY, "id": ID, "repeats": True})
    assert client.put(f"/api/expenses/{ID}", json={"title": "Jio"}).json()["repeats"] is True


def test_two_phones_at_once_add_one_entry(env):
    client, db = env
    client.post("/api/expenses", json={**BODY, "id": ID, "repeats": True})
    rule = dict(db("repeating_expenses").docs[0])
    FixedDate.now = date(2026, 2, 28)
    client.get("/api/expenses")
    db("repeating_expenses").docs[0].update(rule)  # the other phone still saw the rule as due
    assert dates(client) == ["2026-01-31", "2026-02-28"]
