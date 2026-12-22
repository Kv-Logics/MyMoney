from datetime import date

import pytest

from app.services.basic_parser import parse
from app.utils import DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS

CATEGORIES = [c["name"] for c in DEFAULT_CATEGORIES]
TODAY = date(2026, 12, 23)


def read(text, drafts=None):
    return parse(text, drafts, CATEGORIES, DEFAULT_PAYMENT_METHODS, TODAY)["extracted_expenses"]


@pytest.mark.parametrize("text,title,amount,category,payment", [
    ("Shoes for 1,500 by card", "Shoes", 1500, "Shopping", "Credit Card"),
    ("chocolate 40", "Chocolate", 40, "Miscellaneous", "Cash"),
    ("uber 180 gpay", "Uber", 180, "Travel", "UPI"),
    ("I ate dosa in the morning for 150 online", "Dosa", 150, "Food", "UPI"),
    ("Morning milk 10", "Milk", 10, "Grocery", "Cash"),
    ("coffee 45.50", "Coffee", 45.5, "Food", "Cash"),
    ("Also 50 for chai", "Chai", 50, "Food", "Cash"),
])
def test_reads_one_expense(text, title, amount, category, payment):
    [draft] = read(text)
    assert (draft["title"], draft["amount"], draft["category"], draft["payment_method"]) == (title, amount, category, payment)


def test_two_expenses_in_one_sentence():
    drafts = read("dosa in the morning for 150 online, and biryani at night for 350 cash")
    assert [(d["title"], d["amount"], d["time"], d["payment_method"]) for d in drafts] == [
        ("Dosa", 150, "09:00", "UPI"), ("Biryani", 350, "20:30", "Cash")]


def test_yesterday_and_clock_time():
    [draft] = read("yesterday at 8 PM auto 200")
    assert (draft["date"], draft["time"], draft["amount"], draft["title"]) == ("2026-12-22", "20:00", 200, "Auto")


def test_change_and_remove():
    drafts = read("dosa 150 and biryani 350")
    assert [d["amount"] for d in read("change dosa to 90", drafts)] == [90, 350]
    assert [d["amount"] for d in read("change amount to 800", drafts)] == [150, 800]
    assert [d["title"] for d in read("remove dosa", drafts)] == ["Biryani"]
    assert read("remove all", drafts) == []


def test_no_amount_keeps_drafts():
    drafts = read("dosa 150")
    assert read("hello there", drafts) == drafts
