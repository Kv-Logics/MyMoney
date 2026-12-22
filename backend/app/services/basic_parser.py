"""Rule-based expense parser, used when no Gemini key is set or Gemini is unavailable."""
import copy
import re
from datetime import date, timedelta

CATEGORY_WORDS = [
    (["Grocery"], "grocery groceries supermarket vegetable vegetables milk biscuit biscuits dmart provisions fruits"),
    (["Fuel"], "fuel petrol diesel gas bunk"),
    (["Travel", "Transport"], "auto cab uber ola bus train metro flight taxi travel ticket rapido"),
    (["Shopping"], "shopping dress clothes shirt pant shoes amazon flipkart myntra"),
    (["Medical"], "medical medicine medicines pharmacy doctor hospital tablets"),
    (["Rent"], "rent"),
    (["Electricity", "Utilities"], "electricity current eb"),
    (["Entertainment"], "movie movies cinema concert"),
    (["Subscription"], "netflix spotify subscription recharge"),
    (["Food"], "dosa idli vada biryani meals meal coffee tea chai roti paratha paneer pizza burger sandwich thali "
               "curry rice eat ate food lunch dinner breakfast restaurant hotel snack snacks juice swiggy zomato"),
]
PAYMENT_WORDS = [
    ("UPI", "upi gpay phonepe paytm scan online"),
    ("Debit Card", "debit"),
    ("Credit Card", "card credit"),
    ("Cash", "cash"),
]
TIMES_OF_DAY = [
    ("09:00", "morning breakfast"),
    ("13:00", "afternoon lunch midday"),
    ("17:30", "evening snacks"),
    ("20:30", "night tonight dinner supper"),
]
CLOCK = re.compile(r"\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", re.I)
AMOUNT = re.compile(r"(?:rs\.?|₹|\$|inr)?\s*(\d+(?:\.\d{1,2})?)\s*(?:rupees|rs|/-)?", re.I)
CHANGE = re.compile(r"\b(change|make it|actually|correct|update|instead)\b", re.I)
REMOVE = re.compile(r"\b(remove|delete|cancel)\b", re.I)
LEADING = re.compile(r"^(?:i|we|my|have|spent|paid|for|ate|had|bought|gave|got|on|at|a|the|was|yesterday|today|morning|afternoon|evening|night)\s+", re.I)
TRAILING = re.compile(
    r"\s+(?:(?:using|by|via|through|with|in|at|on|for|from|cash|upi|card|gpay|phonepe|paytm|online|today|yesterday|tonight"
    r"|last night|this morning|the|morning|afternoon|evening|night|rupees)\s*)+$", re.I)


def _has(text, words):
    return any(re.search(rf"\b{re.escape(w)}\b", text) for w in words.split())


def _pick(options, available):
    return next((o for o in options if o in available), None)


def _payment(text, available):
    return next((name for name, words in PAYMENT_WORDS if name in available and _has(text, words)), None)


def _title(clause):
    text = re.sub(r"\s+", " ", AMOUNT.sub(" ", clause)).strip(" -:")
    previous = None
    while previous != text:
        previous = text
        text = TRAILING.sub("", LEADING.sub("", text)).strip()
    return text


def _target(drafts, clause):
    """The draft a correction names, or the last one."""
    return next((d for d in drafts if (d.get("title") or "").lower() and d["title"].lower() in clause), drafts[-1])


def parse(narration, existing_drafts, categories, payment_methods, today):
    drafts = copy.deepcopy(existing_drafts or [])
    added = changed = removed = 0
    text = re.sub(r"(?<=\d),(?=\d{2,3}\b)", "", narration)  # 1,500 is one amount

    for clause in re.split(r",|\n|\.(?!\d)|\band\b|\bthen\b|\balso\b", text, flags=re.I):
        lower = clause.strip().lower()
        if not lower:
            continue

        if drafts and REMOVE.search(lower):
            if re.search(r"\b(all|everything)\b", lower):
                removed += len(drafts)
                drafts = []
            else:
                drafts.remove(_target(drafts, lower))
                removed += 1
            continue

        clock = CLOCK.search(lower)
        spoken = CLOCK.sub(" ", clause)
        amount = AMOUNT.search(spoken)
        payment = _payment(lower, payment_methods)

        if drafts and CHANGE.search(lower):
            draft = _target(drafts, lower)
            if amount:
                draft["amount"] = float(amount.group(1))
            if payment:
                draft["payment_method"] = payment
            changed += bool(amount or payment)
            continue
        if not amount or float(amount.group(1)) <= 0:
            continue

        category = next(
            (match for names, words in CATEGORY_WORDS if _has(lower, words) and (match := _pick(names, categories))),
            None,
        ) or _pick(["Miscellaneous", "Other"], categories) or categories[0]

        if clock:
            hour = int(clock.group(1)) % 12 + (12 if clock.group(3) == "pm" else 0)
            time = f"{hour:02d}:{clock.group(2) or '00'}"
        else:
            time = next((t for t, words in TIMES_OF_DAY if _has(lower, words)), "")

        drafts.append({
            "title": (_title(spoken) or f"{category} expense").capitalize(),
            "amount": float(amount.group(1)),
            "category": category,
            "payment_method": payment or _pick(["Cash"], payment_methods) or payment_methods[0],
            "date": (today - timedelta(days=1) if re.search(r"\b(yesterday|last night)\b", narration, re.I) else today).isoformat(),
            "time": time,
            "location": "",
            "description": "",
        })
        added += 1

    parts = [f"{verb} {count}" for verb, count in (("added", added), ("changed", changed), ("removed", removed)) if count]
    if parts:
        reply = f"I {', '.join(parts)}. " + ("Check the list, then save." if drafts else "The list is empty now.")
    else:
        reply = "I could not find an amount in that. Try something like \"200 for lunch by UPI\"."
    return {
        "reply_message": reply,
        "extracted_expenses": drafts,
        "confidence": 0.7,
        "requires_clarification": not parts,
    }
