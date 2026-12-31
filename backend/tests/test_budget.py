"""Budget rules. The same cases as tests/budget.test.js, so the app and ChatGPT agree."""
from datetime import date

import pytest
from pydantic import ValidationError

from app.models import BudgetCreate
from app.routers import expenses as expenses_router
from app.services import budget as budget_service
from memory_db import MemoryDB

TODAY = date(2026, 12, 22)  # Tuesday


@pytest.fixture
def db(monkeypatch):
    store = MemoryDB()
    monkeypatch.setattr(budget_service, "get_collection", store)
    monkeypatch.setattr(expenses_router, "get_collection", store)
    return store


def spend(db, amount, day, category="Food", user="u"):
    db("expenses").insert_one({"user_id": user, "amount": amount, "date": day, "category": category})


def status(category="Overall", amount=4000, **more):
    return budget_service.with_spending([{"category": category, "amount": amount, **more}], "u", TODAY)[0]


def test_overall_leaves_out_rent_other_months_and_other_people(db):
    spend(db, 1000, "2026-12-05")
    spend(db, 5000, "2026-12-01", "Rent")
    spend(db, 900, "2026-11-30")
    spend(db, 700, "2026-12-05", user="someone else")
    result = status()
    assert (result["spent"], result["left"], result["days_left"]) == (1000, 3000, 10)
    assert status("rent", 5000)["left"] == 0


def test_later_entries_and_repeats_are_still_to_come(db):
    spend(db, 500, "2026-12-30")
    db("repeating_expenses").insert_one({"user_id": "u", "amount": 299, "category": "Bills", "next_date": "2026-12-28"})
    db("repeating_expenses").insert_one({"user_id": "u", "amount": 100, "category": "Bills", "next_date": "2027-01-02"})
    result = status()
    assert (result["spent"], result["still_to_come"], result["left_after_coming"]) == (0, 799, 3201)


def test_weekly_runs_monday_to_sunday(db):
    spend(db, 200, "2026-12-21")
    spend(db, 90, "2026-12-20")
    result = status("Food", 700, period="weekly")
    assert (result["from"], result["to"], result["spent"]) == ("2026-12-21", "2026-12-27", 200)


def test_saving_keeps_the_period_unless_it_is_given(db):
    budget_service.save_budget("u", BudgetCreate(category="Food", amount=700, period="weekly"))
    assert budget_service.save_budget("u", BudgetCreate(category="Food", amount=800))["period"] == "weekly"
    assert budget_service.save_budget("u", BudgetCreate(category="Food", amount=800, period="monthly"))["period"] == "monthly"
    assert len(db("budgets").docs) == 1


@pytest.mark.parametrize("amount", [0, -5, float("nan"), float("inf")])
def test_a_limit_must_be_a_real_amount(amount):
    with pytest.raises(ValidationError):
        BudgetCreate(category="Food", amount=amount)


def test_alert_ignores_rent_and_is_sent_once(db):
    today = budget_service.datetime.now(budget_service.INDIA).date().isoformat()
    db("budgets").insert_one({"user_id": "u", "category": "Overall", "amount": 1000, "period": "monthly"})
    spend(db, 5000, today, "Rent")
    expenses_router.check_budget_thresholds("u", "a@example.com", "Rent", 5000)
    assert db("notifications").docs == []
    spend(db, 600, today)
    expenses_router.check_budget_thresholds("u", "a@example.com", "Food", 600)
    spend(db, 10, today)
    expenses_router.check_budget_thresholds("u", "a@example.com", "Food", 10)
    assert [n["message"] for n in db("notifications").docs] == ["You have used 50% of your monthly overall budget (Limit: 1000)."]
