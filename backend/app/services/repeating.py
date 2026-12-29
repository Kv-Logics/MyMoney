"""Expenses that come back every month, such as rent or a recharge.

A rule is stored under the id of the expense it was made from. Due entries are added when the
person's expenses are read, because the server sleeps when nobody uses it.
"""
import calendar
import hashlib
from datetime import date, datetime

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.database import get_collection

COPIED = ("title", "amount", "category", "payment_method", "time", "location", "description", "notes")


def next_month(day: date, anchor: int) -> date:
    """The same day next month. The 31st becomes the last day of a shorter month."""
    year, month = (day.year + 1, 1) if day.month == 12 else (day.year, day.month + 1)
    return date(year, month, min(anchor, calendar.monthrange(year, month)[1]))


def _entry_id(rule_id, day: str) -> ObjectId:
    # The same rule and day always give the same id, so two phones can never add an entry twice
    return ObjectId(hashlib.sha256(f"{rule_id}:{day}".encode()).digest()[:12])


def set_repeat(expense: dict, repeats: bool, today: date = None):
    """Starts, updates or stops the rule behind an expense."""
    rules = get_collection("repeating_expenses")
    rule_id = ObjectId(expense.get("repeat_id") or str(expense["_id"]))
    query = {"_id": rule_id, "user_id": expense["user_id"]}
    if not repeats:
        rules.delete_one(query)
        return

    details = {name: expense.get(name) for name in COPIED}
    if rules.find_one(query):
        rules.update_one(query, {"$set": details})
        return
    today = today or date.today()
    first = date.fromisoformat(expense["date"])
    due = next_month(first, first.day)
    while due <= today:  # an old date starts repeating from now, it does not fill in the past
        due = next_month(due, first.day)
    try:
        rules.insert_one({**query, **details, "anchor": first.day, "next_date": due.isoformat()})
    except DuplicateKeyError:
        pass


def add_due_expenses(user: dict, today: date = None):
    rules = get_collection("repeating_expenses")
    expenses = get_collection("expenses")
    today = (today or date.today()).isoformat()
    for rule in rules.find({"user_id": user["id"], "next_date": {"$lte": today}}):
        due = rule["next_date"]
        while due <= today:
            try:
                expenses.insert_one({
                    "_id": _entry_id(rule["_id"], due),
                    **{name: rule.get(name) for name in COPIED},
                    "date": due,
                    "user_id": user["id"],
                    "user_email": user["email"],
                    "repeat_id": str(rule["_id"]),
                    "created_at": datetime.utcnow(),
                })
            except DuplicateKeyError:
                pass
            due = next_month(date.fromisoformat(due), rule["anchor"]).isoformat()
        rules.update_one({"_id": rule["_id"]}, {"$set": {"next_date": due}})


def mark_repeating(expenses: list, user_id: str) -> list:
    """Tells the app which entries still repeat. Works on raw documents."""
    active = {str(rule["_id"]) for rule in get_collection("repeating_expenses").find({"user_id": user_id})}
    for expense in expenses:
        expense["repeats"] = (expense.get("repeat_id") or str(expense["_id"])) in active
    return expenses
