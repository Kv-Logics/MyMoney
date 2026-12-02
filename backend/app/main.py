import os
import time
import asyncio
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.routers import (
    auth,
    categories,
    payment_methods,
    sharing,
    budgets,
    expenses,
    savings,
    misc,
    tasks,
    ai,
    oauth,
    mcp,
    profit,
    push,
    pocket_money,
    sync
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="MyMoney - Expense Tracker API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_last_reminder_check = 0.0

@app.middleware("http")
async def opportunistic_push_reminder_middleware(request: Request, call_next):
    global _last_reminder_check
    now = time.time()
    # Check at most once every 120 seconds, non-blockingly in background
    if now - _last_reminder_check > 120:
        _last_reminder_check = now
        from app.routers.push import check_and_dispatch_due_reminders
        asyncio.create_task(asyncio.to_thread(check_and_dispatch_due_reminders))
    return await call_next(request)

@app.on_event("startup")
async def on_startup():
    # Run immediate check on server wake-up/boot
    from app.routers.push import check_and_dispatch_due_reminders
    asyncio.create_task(asyncio.to_thread(check_and_dispatch_due_reminders))

def add_cors_headers(request: Request, response: JSONResponse) -> JSONResponse:
    origin = request.headers.get("origin")
    if origin:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
    else:
        response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "*"
    return response

# Exception Handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    response = JSONResponse(
        status_code=500,
        content={"detail": f"An unexpected error occurred: {str(exc)}"}
    )
    return add_cors_headers(request, response)

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    response = JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )
    return add_cors_headers(request, response)

# Root & Health Endpoints
@app.get("/")
def read_root():
    return {"status": "ok", "message": "MyMoney - Expense Tracker API is running"}

@app.get("/health")
@app.get("/api/health")
@app.get("/ping")
@app.get("/api/ping")
@app.get("/api/status")
def health_check():
    return {"status": "ok", "message": "MyMoney API is healthy and ready"}

# Include Modular Routers
app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(payment_methods.router)
app.include_router(sharing.router)
app.include_router(budgets.router)
app.include_router(expenses.router)
app.include_router(savings.router)
app.include_router(misc.router)
app.include_router(tasks.router)
app.include_router(ai.router)
app.include_router(oauth.router)
app.include_router(mcp.router)
app.include_router(profit.router)
app.include_router(push.router)
app.include_router(pocket_money.router)
app.include_router(sync.router)

# Mount receipt uploads folder statically
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
upload_dir = os.path.join(base_dir, "uploads")
if not os.path.exists(upload_dir):
    os.makedirs(upload_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
