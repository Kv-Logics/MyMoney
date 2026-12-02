import asyncio
import time
from typing import Dict, Set, Tuple, Any

# Track active SSE subscribers per user_id: { user_id: set of (loop, queue) }
_subscribers: Dict[str, Set[Tuple[asyncio.AbstractEventLoop, asyncio.Queue]]] = {}
_user_versions: Dict[str, float] = {}


def get_user_version(user_id: str) -> float:
    """Return the latest mutation timestamp for a user."""
    uid = str(user_id)
    if uid not in _user_versions:
        _user_versions[uid] = time.time()
    return _user_versions[uid]


def notify_user_sync(user_id: str, resource: str = "all") -> float:
    """
    Record a data mutation for user_id and push a real-time sync event
    to all connected SSE clients (Web & Android App). Safe to call from
    both async endpoints and sync threadpool workers.
    """
    uid = str(user_id)
    ts = time.time()
    _user_versions[uid] = ts

    subs = _subscribers.get(uid)
    if not subs:
        return ts

    payload: Dict[str, Any] = {
        "type": "data_changed",
        "resource": resource,
        "ts": ts,
    }

    for loop, queue in list(subs):
        try:
            if not loop.is_closed():
                loop.call_soon_threadsafe(queue.put_nowait, payload)
        except Exception:
            pass

    return ts


def subscribe(user_id: str) -> Tuple[asyncio.AbstractEventLoop, asyncio.Queue]:
    """Subscribe the current async task to sync events for user_id."""
    uid = str(user_id)
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue(maxsize=50)
    if uid not in _subscribers:
        _subscribers[uid] = set()
    entry = (loop, queue)
    _subscribers[uid].add(entry)
    return entry


def unsubscribe(user_id: str, entry: Tuple[asyncio.AbstractEventLoop, asyncio.Queue]) -> None:
    """Remove an SSE subscriber."""
    uid = str(user_id)
    subs = _subscribers.get(uid)
    if subs and entry in subs:
        subs.discard(entry)
        if not subs:
            _subscribers.pop(uid, None)

