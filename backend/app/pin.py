"""Six-digit PIN login. A PIN is short, so only a few guesses are allowed before it is locked."""
import time

from fastapi import HTTPException

from app.auth import hash_password, verify_password

MAX_TRIES = 5
LOCKED_FOR = 15 * 60
# Fields to clear when a PIN is removed, or when the password it stands in for changes
NO_PIN = {"pin_hash": None, "pin_tries": 0, "pin_locked_until": 0}


def is_easy_pin(pin: str) -> bool:
    """111111, 123456, 121212 and 123123 are what people try first."""
    in_a_row = pin in "01234567890" or pin in "09876543210"
    return in_a_row or any(pin == pin[:size] * (6 // size) for size in (1, 2, 3))


def new_pin(pin: str) -> dict:
    return {**NO_PIN, "pin_hash": hash_password(pin)}


def check_pin(users, user: dict, pin: str):
    """Raises unless the PIN is right. Each try is counted before the PIN is looked at, so
    many tries sent at the same moment cannot get past the limit."""
    now = int(time.time())
    own = {"_id": user["_id"]}
    users.update_one({**own, "pin_locked_until": {"$gt": 0, "$lte": now}}, {"$set": {"pin_tries": 0, "pin_locked_until": 0}})
    if users.update_one({**own, "pin_tries": {"$lt": MAX_TRIES}}, {"$inc": {"pin_tries": 1}}).matched_count == 0:
        until = users.find_one(own).get("pin_locked_until") or _lock(users, own, now)
        raise _locked(until - now)
    if verify_password(pin, user.get("pin_hash") or ""):
        users.update_one(own, {"$set": {"pin_tries": 0, "pin_locked_until": 0}})
        return
    left = MAX_TRIES - users.find_one(own).get("pin_tries", MAX_TRIES)
    if left <= 0:
        raise _locked(_lock(users, own, now) - now)
    raise HTTPException(status_code=400, detail=f"Wrong PIN. {left} {'try' if left == 1 else 'tries'} left.")


def _lock(users, own: dict, now: int) -> int:
    users.update_one(own, {"$set": {"pin_locked_until": now + LOCKED_FOR}})
    return now + LOCKED_FOR


def _locked(seconds: int) -> HTTPException:
    minutes = max(1, -(-seconds // 60))
    return HTTPException(
        status_code=429,
        detail=f"Too many wrong PINs. Try again in {minutes} {'minute' if minutes == 1 else 'minutes'}, or log in another way."
    )
