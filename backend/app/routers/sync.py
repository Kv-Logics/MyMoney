import json
import asyncio
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from app.auth import get_current_user
from app.services.sync_manager import subscribe, unsubscribe, get_user_version

router = APIRouter(prefix="/api/sync", tags=["Sync"])


@router.get("/version")
def get_sync_version(current_user: dict = Depends(get_current_user)):
    """Lightweight endpoint to check if user data has changed since last fetch."""
    uid = str(current_user["_id"])
    return {"ts": get_user_version(uid)}


@router.get("/stream")
async def sync_stream(request: Request, token: str = Query(..., description="JWT access token")):
    """
    Server-Sent Events (SSE) stream for real-time Web & Android App sync.
    Pushes 'data_changed' events whenever MCP or another device mutates data.
    """
    current_user = get_current_user(token=token)
    uid = str(current_user["_id"])
    entry = subscribe(uid)
    _, queue = entry

    async def event_generator():
        try:
            # Send initial connected event with current version
            init_payload = json.dumps({"type": "connected", "ts": get_user_version(uid)})
            yield f"data: {init_payload}\n\n"

            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=25.0)
                    yield f"data: {json.dumps(payload)}\n\n"
                except asyncio.TimeoutError:
                    # Keepalive comment so Render / proxies keep the stream open
                    yield ": keepalive\n\n"
        finally:
            unsubscribe(uid, entry)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

