"""ChatGPT connection tests. Uses an in-memory store, never the real database."""
import base64
import hashlib
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from memory_db import MemoryDB

from app import google_auth
from app.auth import hash_password
from app.routers import auth, mcp, oauth

VERIFIER = "v" * 50
CHALLENGE = base64.urlsafe_b64encode(hashlib.sha256(VERIFIER.encode()).digest()).decode().rstrip("=")
STATE = "a+b/c=&d"
REQUEST = {
    "client_id": "https://chatgpt.com/oauth/client.json",
    "redirect_uri": "https://chatgpt.com/connector_platform_oauth_redirect",
    "state": STATE,
    "code_challenge": CHALLENGE,
    "code_challenge_method": "S256",
    "resource": "https://mymoney-jd0n.onrender.com/mcp",
}
LOGIN = {"email": "Asha@example.com", "password": "secret"}


@pytest.fixture
def client(monkeypatch):
    db = MemoryDB()
    for module in (auth, mcp, oauth):
        monkeypatch.setattr(module, "get_collection", db)
    monkeypatch.setattr(auth, "log_audit_action", lambda **kw: None)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client")
    monkeypatch.setattr(google_auth.id_token, "verify_oauth2_token", lambda *a, **kw: {
        "sub": "g-1", "email": "ravi@gmail.com", "email_verified": True, "name": "Ravi"})
    db("users").insert_one({"name": "Asha", "email": "asha@example.com", "password": hash_password("secret")})
    app = FastAPI()
    for module in (auth, mcp, oauth):
        app.include_router(module.router)
    return TestClient(app, follow_redirects=False)


def sign_in(client, **fields):
    return client.post("/oauth/authorize", data={**REQUEST, **fields})


def returned(response):
    assert response.status_code == 302
    return {k: v[0] for k, v in parse_qs(urlsplit(response.headers["location"]).query).items()}


def exchange(client, code, **fields):
    return client.post("/oauth/token", data={
        "grant_type": "authorization_code", "code": code, "code_verifier": VERIFIER,
        "client_id": REQUEST["client_id"], "redirect_uri": REQUEST["redirect_uri"], **fields})


def profile(client, token):
    res = client.post("/mcp", headers={"Authorization": f"Bearer {token}"}, json={
        "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "get_user_profile", "arguments": {}}})
    return res.json()["result"]["content"][0]["text"]


@pytest.mark.parametrize("fields,name", [(LOGIN, "Asha"), ({"credential": "google-token"}, "Ravi")])
def test_connects_with_password_or_google(client, fields, name):
    back = returned(sign_in(client, **fields))
    assert back["state"] == STATE and back["iss"] == oauth.ISSUER
    tokens = exchange(client, back["code"]).json()
    assert name in profile(client, tokens["access_token"])
    fresh = client.post("/oauth/token", data={"grant_type": "refresh_token", "refresh_token": tokens["refresh_token"]})
    assert name in profile(client, fresh.json()["access_token"])


def test_wrong_password_stays_on_the_page(client):
    res = sign_in(client, email="asha@example.com", password="nope")
    assert res.status_code == 401 and "Wrong email or password" in res.text
    assert 'value="asha@example.com"' in res.text and "nope" not in res.text


def test_connector_specific_address_is_allowed(client):
    res = client.get("/oauth/authorize", params={**REQUEST, "redirect_uri": "https://chatgpt.com/connector/oauth/abc_12-3"})
    assert res.status_code == 200 and "Connect ChatGPT" in res.text


@pytest.mark.parametrize("address", [
    "", "https://evil.example/cb", "https://chatgpt.com.evil.example/connector/oauth/a",
    "https://chatgpt.com/connector/oauth/a?next=https://evil.example", "https://chatgpt.com/connector/oauth/../../x",
    "https://chatgpt.com/connector_platform_oauth_redirect\n"])
def test_other_addresses_never_get_a_code(client, address):
    for res in (client.get("/oauth/authorize", params={**REQUEST, "redirect_uri": address}),
                sign_in(client, **LOGIN, redirect_uri=address)):
        assert res.status_code == 400 and "location" not in res.headers


def test_page_escapes_what_it_is_given(client):
    res = client.get("/oauth/authorize", params={**REQUEST, "state": '"><script>alert(1)</script>'})
    assert "<script>alert(1)" not in res.text


def test_pkce_is_required(client):
    assert returned(sign_in(client, **LOGIN, code_challenge=""))["error"] == "invalid_request"
    for verifier in ("", "wrong"):
        code = returned(sign_in(client, **LOGIN))["code"]
        assert exchange(client, code, code_verifier=verifier).json()["error"] == "invalid_grant"


def test_code_works_once_and_only_for_the_same_request(client):
    code = returned(sign_in(client, **LOGIN))["code"]
    assert exchange(client, code).status_code == 200
    assert exchange(client, code).json()["error"] == "invalid_grant"
    code = returned(sign_in(client, **LOGIN))["code"]
    assert exchange(client, code, client_id="someone-else").json()["error"] == "invalid_grant"


def test_bad_refresh_token(client):
    res = client.post("/oauth/token", data={"grant_type": "refresh_token", "refresh_token": "junk"})
    assert res.status_code == 400 and res.json()["error"] == "invalid_grant"
