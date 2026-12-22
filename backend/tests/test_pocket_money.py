"""Pocket money tests. Uses an in-memory store, never the real database."""
from datetime import date, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app.auth import get_current_user
from app.routers import mcp, pocket_money

USER = {"id": "u1", "email": "asha@example.com", "name": "Asha"}


def day(offset):
    return (date.today() + timedelta(days=offset)).isoformat()


@pytest.fixture
def env(monkeypatch):
    db = MemoryDB()
    monkeypatch.setattr(pocket_money, "get_collection", db)
    monkeypatch.setattr(mcp, "get_collection", db)
    app = FastAPI()
    app.include_router(pocket_money.router)
    app.dependency_overrides[get_current_user] = lambda: USER
    return TestClient(app), db


def spend(db, amount, when, category="Food", user_id="u1"):
    db("expenses").insert_one({"user_id": user_id, "amount": amount, "date": when, "category": category})


def add(client, amount, when=None, note="From Dad"):
    return client.post("/api/pocket-money", json={"amount": amount, "start_date": when, "note": note})


def test_balance_counts_spending_since_first_active_deposit(env):
    client, db = env
    add(client, 1000, day(-3))
    add(client, 500, day(5))
    spend(db, 100, day(-4))
    spend(db, 200, day(-2))
    spend(db, 50, day(0))
    spend(db, 5000, day(-1), category="Rent")
    spend(db, 700, day(-1), user_id="someone-else")
    summary = client.get("/api/pocket-money").json()["summary"]
    assert summary["available_balance"] == 750
    assert summary["total_spent"] == 250
    assert summary["spent_since"] == day(-3)
    assert summary["total_waiting_deposited"] == 500


def test_deposits_do_not_change_budgets(env):
    client, db = env
    db("budgets").insert_one({"user_id": "u1", "category": "Weekly Allowance", "amount": 1500})
    assert add(client, 200).status_code == 200
    mcp.execute_mcp_tool("manage_allowance", {"action": "add", "amount": 300}, USER)
    assert [b["amount"] for b in db("budgets").docs] == [1500]


def test_edit_and_delete(env):
    client, _ = env
    deposit = add(client, 200).json()
    edited = client.put(f"/api/pocket-money/{deposit['id']}", json={"amount": 250, "note": "Birthday"})
    assert edited.json()["amount"] == 250 and edited.json()["note"] == "Birthday"
    assert client.delete(f"/api/pocket-money/{deposit['id']}").status_code == 200
    assert client.get("/api/pocket-money").json()["deposits"] == []


@pytest.mark.parametrize("amount,when", [(0, None), (-5, None), (100, "tomorrow"), (100, "2026-02-30")])
def test_bad_deposits_are_rejected(env, amount, when):
    client, db = env
    assert add(client, amount, when).status_code == 422
    with pytest.raises(Exception):
        mcp.execute_mcp_tool("manage_allowance", {"action": "add", "amount": amount, "start_date": when}, USER)
    assert db("pocket_money").docs == []


def test_chatgpt_delete_reports_a_missing_deposit(env):
    with pytest.raises(Exception, match="No pocket money deposit"):
        mcp.execute_mcp_tool("manage_allowance", {"action": "delete", "deposit_id": "nope"}, USER)


def test_chatgpt_summary_includes_the_box(env):
    client, db = env
    add(client, 400)
    spend(db, 150, day(0))
    result = mcp.execute_mcp_tool("get_expense_summary", {}, USER)
    assert result["pocket_money_box"]["available_balance"] == 250
