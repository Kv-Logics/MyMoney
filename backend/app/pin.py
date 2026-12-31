"""Four-digit PIN login. There are only 10,000 PINs, so few guesses are ever allowed."""
import time

from fastapi import HTTPException

from app.auth import hash_password, verify_password

# A wait after the first five wrong tries. After ten the PIN stops until another kind of login.
TRIES_BEFORE_WAIT = 5
MAX_TRIES = 10
LOCKED_FOR = 15 * 60
# Fields to clear when a PIN is removed, or when the password it stands in for changes
NO_PIN = {"pin_hash": None, "pin_tries": 0, "pin_locked_until": 0}


def is_easy_pin(pin: str) -> bool:
    """1111, 1234 and 1212 are what people try first."""
    in_a_row = pin in "01234567890" or pin in "09876543210"
    return in_a_row or any(pin == pin[:size] * (4 // size) for size in (1, 2))


def new_pin(pin: str) -> dict:
    return {**NO_PIN, "pin_hash": hash_password(pin)}


def is_pin_off(user: dict) -> bool:
    """Too many wrong tries. The PIN works again after logging in with the password or Google."""
    return user.get("pin_tries", 0) >= MAX_TRIES


def allow_pin_again(users, user: dict):
    if user.get("pin_tries"):
        users.update_one({"_id": user["_id"]}, {"$set": {"pin_tries": 0, "pin_locked_until": 0}})


def check_pin(users, user: dict, pin: str):
    """Raises unless the PIN is right. Each try is counted before the PIN is looked at, so
    many tries sent at the same moment cannot get past MAX_TRIES."""
    now = int(time.time())
    own = {"_id": user["_id"]}
    may_try = {**own, "pin_locked_until": {"$lte": now}, "pin_tries": {"$lt": MAX_TRIES}}
    if users.update_one(may_try, {"$inc": {"pin_tries": 1}}).matched_count == 0:
        latest = users.find_one(own)
        raise _off() if is_pin_off(latest) else _locked(latest["pin_locked_until"] - now)
    if verify_password(pin, user.get("pin_hash") or ""):
        users.update_one(own, {"$set": {"pin_tries": 0, "pin_locked_until": 0}})
        return
    tries = users.find_one(own)["pin_tries"]
    if tries >= MAX_TRIES:
        raise _off()
    left = TRIES_BEFORE_WAIT - tries % TRIES_BEFORE_WAIT
    if left == TRIES_BEFORE_WAIT:
        users.update_one(own, {"$set": {"pin_locked_until": now + LOCKED_FOR}})
        raise _locked(LOCKED_FOR)
    raise HTTPException(status_code=400, detail=f"Wrong PIN. {left} {'try' if left == 1 else 'tries'} left.")


def _off() -> HTTPException:
    return HTTPException(status_code=429, detail="Too many wrong PINs. Log in with your password or Google to use your PIN again.")


def _locked(seconds: int) -> HTTPException:
    minutes = max(1, -(-seconds // 60))
    return HTTPException(
        status_code=429,
        detail=f"Too many wrong PINs. Try again in {minutes} {'minute' if minutes == 1 else 'minutes'}, or log in another way."
    )
