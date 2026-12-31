"""What is left of a budget, for ChatGPT. The same rules as src/budget.js, so both give one answer."""
import calendar
from datetime import date, datetime, timedelta, timezone

from app.database import get_collection

OVERALL = "Overall"
INDIA = timezone(timedelta(hours=5, minutes=30))
COVERS_ALL = {"overall", "weekly allowance"}


def _same(value) -> str:
    return (value or "").strip().lower()


def save_budget(user_id: str, budget) -> dict:
    """Sets the limit of a category. Leaving the period out keeps the one it has."""
    budgets = get_collection("budgets")
    category = budget.category.strip()
    existing = budgets.find_one({"user_id": user_id, "category": category})
    period = budget.period or (existing or {}).get("period") or ("weekly" if "allowance" in category.lower() else "monthly")
    now = datetime.utcnow()
    if existing:
        budgets.update_one({"_id": existing["_id"]}, {"$set": {"amount": budget.amount, "period": period, "updated_at": now}})
        return budgets.find_one({"_id": existing["_id"]})
    saved = {"user_id": user_id, "category": category, "amount": budget.amount, "period": period, "created_at": now}
    saved["_id"] = budgets.insert_one(saved).inserted_id
    return saved


def with_spending(budgets: list, user_id: str, today: date = None) -> list:
    today = today or datetime.now(INDIA).date()
    expenses = list(get_collection("expenses").find({"user_id": user_id}))
    rules = list(get_collection("repeating_expenses").find({"user_id": user_id}))
    return [{**budget, **_status(budget, expenses, rules, today)} for budget in budgets]


def _status(budget: dict, expenses: list, rules: list, today: date) -> dict:
    if budget.get("period") == "weekly":
        start = today - timedelta(days=today.weekday())
        end = start + timedelta(days=6)
    else:
        start = today.replace(day=1)
        end = today.replace(day=calendar.monthrange(today.year, today.month)[1])
    first, now, last = start.isoformat(), today.isoformat(), end.isoformat()
    name = _same(budget["category"])

    def counts(item):
        category = _same(item.get("category"))
        return category != "rent" if name in COVERS_ALL else category == name

    def total(items):
        return round(sum(float(item.get("amount") or 0) for item in items), 2)

    own = [e for e in expenses if e.get("date") and counts(e)]
    spent = total(e for e in own if first <= e["date"] <= now)
    coming = round(total(e for e in own if now < e["date"] <= last)
                   + total(r for r in rules if counts(r) and now < r["next_date"] <= last), 2)
    left = round(budget["amount"] - spent, 2)
    return {"spent": spent, "left": left, "still_to_come": coming, "left_after_coming": round(left - coming, 2),
            "from": first, "to": last, "days_left": (end - today).days + 1, "counts_rent": name == "rent"}
