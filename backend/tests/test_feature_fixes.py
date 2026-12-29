"""Sharing, API key, savings, voice and account deletion tests. In-memory store, never the real database."""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app import auth as app_auth
from app import google_auth, utils
from app.auth import create_access_token, hash_password
from app.routers import auth, expenses, mcp, sharing
from app.services import ai_access


@pytest.fixture
def db(monkeypatch):
    db = MemoryDB()
    for module in (app_auth, utils, auth, expenses, mcp, sharing, ai_access):
        monkeypatch.setattr(module, "get_collection", db)
    return db


@pytest.fixture
def client(db):
    app = FastAPI()
    for module in (auth, expenses, mcp, sharing):
        app.include_router(module.router)
    return TestClient(app)


def add_user(db, email, **fields):
    user_id = db("users").insert_one({"name": email.split("@")[0], "email": email, **fields}).inserted_id
    return str(user_id), {"Authorization": f"Bearer {create_access_token({'email': email})}"}


def test_shared_expenses_are_visible_until_access_is_revoked(client, db):
    # Older accounts can have capitals in the email
    owner_id, owner = add_user(db, "Asha@example.com")
    viewer_id, viewer = add_user(db, "Ravi@example.com")
    db("expenses").insert_one({"user_id": owner_id, "title": "Rent", "amount": 9000, "date": "2026-12-01"})
    db("expenses").insert_one({"user_id": viewer_id, "title": "Tea", "amount": 10, "date": "2026-12-01"})

    def view():
        return client.get("/api/expenses", params={"owner_email": "asha@example.com"}, headers=viewer)

    assert view().status_code == 403
    client.post("/api/sharing/invite", json={"email": "ravi@example.com", "permission": "view"}, headers=owner)
    assert [e["title"] for e in view().json()] == ["Rent"]

    # Sharing is one way and view only
    own = client.get("/api/expenses", headers=viewer).json()
    assert [e["title"] for e in own] == ["Tea"]
    assert client.get("/api/expenses", params={"owner_email": "ravi@example.com"}, headers=owner).status_code == 403
    rent_id = view().json()[0]["id"]
    assert client.delete(f"/api/expenses/{rent_id}", headers=viewer).status_code == 404

    access = client.get("/api/sharing/shared-with", headers=owner).json()[0]
    client.delete(f"/api/sharing/revoke/{access['id']}", headers=owner)
    assert view().status_code == 403


def test_api_key_can_be_created_without_a_body(client, db):
    _, headers = add_user(db, "asha@example.com")
    res = client.post("/api/auth/api-key", headers={**headers, "Content-Type": "application/json"})
    assert res.status_code == 200
    assert res.json()["api_key"].startswith("mm_live_")


def test_chatgpt_lists_goals_saved_in_the_app(db):
    db("savings_goals").insert_one({"user_id": "u1", "name": "Bike"})
    goals = mcp.execute_mcp_tool("list_savings_goals", {}, {"id": "u1", "name": "Asha", "email": "a@example.com"})
    assert [g["name"] for g in goals] == ["Bike"]


def test_voice_agent_uses_the_server_key_for_approved_users(client, db, monkeypatch):
    used = {}

    async def fake_narration(**kwargs):
        used.update(kwargs)
        return {"reply_message": "ok", "extracted_expenses": []}

    monkeypatch.setattr(expenses, "process_voice_narration", fake_narration)
    monkeypatch.setenv("GEMINI_API_KEY", "server-key")
    user_id, headers = add_user(db, "asha@example.com")
    db("ai_access").insert_one({"user_id": user_id, "status": "approved"})
    res = client.post("/api/expenses/voice-agent", json={"narration": "tea 10"}, headers=headers)
    assert used["custom_gemini_key"] == "server-key"
    assert res.status_code == 200, res.text


@pytest.fixture
def google(monkeypatch):
    claims = {"sub": "g-1", "email": "ravi@gmail.com", "email_verified": True}
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client")
    monkeypatch.setattr(google_auth.id_token, "verify_oauth2_token", lambda *a, **kw: dict(claims))
    return claims


def test_google_only_account_is_deleted_with_its_own_google_sign_in(client, db, google):
    user_id, headers = add_user(db, "ravi@gmail.com", google_id="g-1")
    db("expenses").insert_one({"user_id": user_id, "title": "Tea", "amount": 10})
    db("audit_logs").insert_one({"user_id": user_id, "action": "expense_created", "details": "Tea 10"})

    def delete(**body):
        return client.post("/api/auth/delete-account", json=body, headers=headers).status_code

    assert delete() == 400
    assert delete(password="anything") == 400
    google["sub"] = "someone-else"
    assert delete(google_credential="token") == 400
    assert db("users").count_documents({}) == 1

    google["sub"] = "g-1"
    assert delete(google_credential="token") == 200
    assert db("users").count_documents({}) == db("expenses").count_documents({"user_id": user_id}) == 0
    assert [log["action"] for log in db("audit_logs").find()] == ["delete_account"]


def test_password_account_still_needs_the_right_password(client, db, google):
    _, headers = add_user(db, "asha@example.com", password=hash_password("secret"))

    def delete(**body):
        return client.post("/api/auth/delete-account", json=body, headers=headers).status_code

    assert delete(password="wrong") == 400
    assert delete(google_credential="token") == 400
    assert delete(password="secret") == 200
    assert db("users").count_documents({}) == 0
