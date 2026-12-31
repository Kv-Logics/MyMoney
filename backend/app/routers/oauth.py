import os
import re
import hashlib
import base64
import secrets
from datetime import datetime, timedelta
from typing import Optional
from urllib.parse import urlencode
from fastapi import APIRouter, HTTPException, Form, Request
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse
from bson import ObjectId
import jwt

from app.database import get_collection
from app.auth import is_session_ended, verify_password, JWT_SECRET, JWT_ALGORITHM, SESSION_LIFETIME
from app.models import GoogleLogin
from app.oauth_page import problem_page, sign_in_page
from app.routers.auth import google_login

router = APIRouter(tags=["OAuth 2.1 & Discovery"])

ISSUER = "https://mymoney-jd0n.onrender.com"
RESOURCE_URI = "https://mymoney-jd0n.onrender.com"
ALLOWED_RESOURCES = [
    RESOURCE_URI.rstrip("/"),
    f"{RESOURCE_URI.rstrip('/')}/mcp",
    "http://localhost:8000",
    "http://localhost:8000/mcp",
    "http://127.0.0.1:8000",
    "http://127.0.0.1:8000/mcp"
]
# ChatGPT uses the fixed address, or one with its own ID per connector
ALLOWED_REDIRECT_URIS = re.compile(
    r"https://chatgpt\.com/(connector_platform_oauth_redirect|connector/oauth/[A-Za-z0-9_-]+)"
    r"|https://oauth\.pstmn\.io/v1/callback"
)

def is_valid_resource(res: Optional[str]) -> bool:
    if not res:
        return True
    return res.rstrip("/") in ALLOWED_RESOURCES

def verify_pkce(code_verifier: str, code_challenge: str) -> bool:
    digest = hashlib.sha256(code_verifier.encode("utf-8")).digest()
    calculated = base64.urlsafe_b64encode(digest).decode("utf-8").rstrip("=")
    return secrets.compare_digest(calculated.encode(), code_challenge.rstrip("=").encode())

def redirect_back(redirect_uri: str, state: str, **result) -> str:
    query = {**result, "iss": ISSUER}
    if state:
        query["state"] = state
    return f"{redirect_uri}?{urlencode(query, safe=':/')}"

def oauth_error(error: str, description: str) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={"error": error, "error_description": description},
        headers={"Cache-Control": "no-store"}
    )

# --- 1. RFC 9728 Protected Resource Metadata ---
@router.get("/mcp/.well-known/oauth-protected-resource")
@router.get("/.well-known/oauth-protected-resource")
def get_oauth_protected_resource():
    return {
        "resource": RESOURCE_URI,
        "authorization_servers": [
            ISSUER
        ],
        "scopes_supported": [
            "profile:read",
            "expenses:read",
            "expenses:write",
            "budgets:read",
            "budgets:write",
            "savings:read",
            "profit:read",
            "profit:write"
        ],
        "bearer_methods_supported": [
            "header"
        ],
        "resource_documentation": f"{ISSUER}/docs"
    }

# --- 2. RFC 8414 Authorization Server Metadata ---
@router.get("/.well-known/oauth-authorization-server")
def get_oauth_authorization_server():
    return {
        "issuer": ISSUER,
        "authorization_response_iss_parameter_supported": True,
        "authorization_endpoint": f"{ISSUER}/oauth/authorize",
        "token_endpoint": f"{ISSUER}/oauth/token",
        "client_id_metadata_document_supported": True,
        "token_endpoint_auth_methods_supported": ["none"],
        "code_challenge_methods_supported": ["S256"],
        "response_types_supported": ["code"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "scopes_supported": [
            "profile:read",
            "expenses:read",
            "expenses:write",
            "budgets:read",
            "budgets:write",
            "savings:read",
            "profit:read",
            "profit:write"
        ],
        "resource_indicators_supported": True
    }

# --- 2b. OpenID Connect Discovery Metadata ---
@router.get("/.well-known/openid-configuration")
def get_openid_configuration():
    meta = get_oauth_authorization_server()
    meta["userinfo_endpoint"] = f"{ISSUER}/api/auth/me"
    meta["jwks_uri"] = f"{ISSUER}/.well-known/jwks.json"
    return meta

@router.get("/.well-known/jwks.json")
def get_jwks():
    return {"keys": []}

DEFAULT_SCOPES = "profile:read expenses:read expenses:write budgets:read budgets:write savings:read profit:read profit:write"

def check_authorize_request(params: dict):
    """Returns a response when the request cannot go ahead, otherwise None."""
    if not ALLOWED_REDIRECT_URIS.fullmatch(params["redirect_uri"]):
        # Never redirect here: the address is not one we trust
        return problem_page("This link did not come from ChatGPT. Open Plugins in ChatGPT and connect MyMoney from there.")
    problem = None
    if not is_valid_resource(params["resource"]):
        problem = ("invalid_target", "Invalid resource indicator")
    elif not params["code_challenge"] or params["code_challenge_method"] != "S256":
        problem = ("invalid_request", "PKCE with S256 is required")
    if problem:
        url = redirect_back(params["redirect_uri"], params["state"], error=problem[0], error_description=problem[1])
        return RedirectResponse(url=url, status_code=302)
    return None

def show_sign_in(params: dict, **kwargs):
    cancel_url = redirect_back(params["redirect_uri"], params["state"], error="access_denied")
    return sign_in_page(params, cancel_url, **kwargs)

# --- 3. OAuth 2.1 Consent Form (GET) ---
@router.get("/oauth/authorize", response_class=HTMLResponse)
def oauth_authorize_page(
    client_id: str = "",
    redirect_uri: str = "",
    scope: str = DEFAULT_SCOPES,
    state: str = "",
    code_challenge: str = "",
    code_challenge_method: str = "",
    resource: str = RESOURCE_URI
):
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scope": scope,
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": code_challenge_method,
        "resource": resource
    }
    return check_authorize_request(params) or show_sign_in(params)

# --- 4. OAuth 2.1 Authorization Code Issuance (POST) ---
@router.post("/oauth/authorize")
def handle_oauth_authorize(
    email: str = Form(""),
    password: str = Form(""),
    credential: str = Form(""),
    client_id: str = Form(""),
    redirect_uri: str = Form(""),
    state: str = Form(""),
    scope: str = Form(DEFAULT_SCOPES),
    code_challenge: str = Form(""),
    code_challenge_method: str = Form(""),
    resource: str = Form(RESOURCE_URI)
):
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scope": scope,
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": code_challenge_method,
        "resource": resource
    }
    blocked = check_authorize_request(params)
    if blocked:
        return blocked

    users_col = get_collection("users")
    if credential:
        try:
            session = google_login(GoogleLogin(credential=credential))
        except HTTPException as exc:
            return show_sign_in(params, error=exc.detail, status_code=exc.status_code)
        user = users_col.find_one({"_id": ObjectId(session["user"]["id"])})
    else:
        clean_email = email.strip().lower()
        user = users_col.find_one({"email": {"$regex": f"^{re.escape(clean_email)}$", "$options": "i"}})
        if not user or not verify_password(password, user.get("password", "")):
            # Same words whether or not the account exists
            hint = " If you joined with Google, use the Google button." if os.getenv("GOOGLE_CLIENT_ID", "").strip() else ""
            return show_sign_in(params, error=f"Wrong email or password.{hint}", email=clean_email, status_code=401)

    auth_code = f"mcpc_{secrets.token_hex(20)}"
    get_collection("auth_codes").insert_one({
        "auth_code": auth_code,
        "user_id": str(user["_id"]),
        "user_email": user["email"],
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scope": scope,
        "resource": resource or RESOURCE_URI,
        "code_challenge": code_challenge,
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(minutes=10)
    })
    return RedirectResponse(url=redirect_back(redirect_uri, state, code=auth_code), status_code=302)

# --- 5. OAuth 2.1 Token Exchange (POST /oauth/token) ---
@router.post("/oauth/token")
async def oauth_token_endpoint(request: Request):
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        body = await request.json()
    else:
        form = await request.form()
        body = dict(form)

    grant_type = body.get("grant_type", "authorization_code")

    users_col = get_collection("users")
    scope = DEFAULT_SCOPES

    if grant_type == "refresh_token":
        try:
            payload = jwt.decode(
                body.get("refresh_token") or "", JWT_SECRET, algorithms=[JWT_ALGORITHM], audience=RESOURCE_URI, issuer=ISSUER
            )
        except jwt.PyJWTError:
            return oauth_error("invalid_grant", "Invalid or expired refresh token")
        if payload.get("token_type") != "mcp_refresh_token":
            return oauth_error("invalid_grant", "Invalid token type")
        user_id = payload.get("sub")
        scope = payload.get("scope", scope)

    elif grant_type == "authorization_code":
        auth_codes_col = get_collection("auth_codes")
        record = auth_codes_col.find_one({"auth_code": str(body.get("code") or "")})
        # Each code works once, even if two requests arrive together
        if not record or auth_codes_col.delete_one({"_id": record["_id"]}).deleted_count == 0:
            return oauth_error("invalid_grant", "Invalid or expired authorization code")
        if record["expires_at"] < datetime.utcnow():
            return oauth_error("invalid_grant", "Authorization code expired")
        if not is_valid_resource(body.get("resource")):
            return oauth_error("invalid_target", "Resource parameter mismatch")
        for field in ("client_id", "redirect_uri"):
            if body.get(field) and body[field] != record.get(field):
                return oauth_error("invalid_grant", f"{field} does not match the sign-in request")
        if not verify_pkce(str(body.get("code_verifier") or ""), record.get("code_challenge") or ""):
            return oauth_error("invalid_grant", "PKCE verification failed")
        user_id = record["user_id"]
        scope = record.get("scope", scope)

    else:
        return oauth_error("unsupported_grant_type", "Unsupported grant_type")

    user = users_col.find_one({"_id": ObjectId(user_id)})
    if not user:
        return oauth_error("invalid_grant", "User not found")
    if grant_type == "refresh_token" and is_session_ended(user, payload):
        return oauth_error("invalid_grant", "Password changed. Please connect again.")

    # Issue audience-bound OAuth Access Token with sub, iss, aud, exp, scope claims
    now = datetime.utcnow()
    access_expires_delta = timedelta(days=30)
    refresh_expires_delta = SESSION_LIFETIME
    
    access_payload = {
        "sub": str(user["_id"]),
        "email": user["email"],
        "name": user.get("name", "User"),
        "iss": ISSUER,
        "aud": RESOURCE_URI,
        "scope": scope,
        "token_type": "mcp_oauth_token",
        "iat": now,
        "exp": now + access_expires_delta
    }
    access_token = jwt.encode(access_payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

    refresh_payload = {
        "sub": str(user["_id"]),
        "iss": ISSUER,
        "aud": RESOURCE_URI,
        "scope": scope,
        "token_type": "mcp_refresh_token",
        "iat": now,
        "exp": now + refresh_expires_delta
    }
    refresh_token = jwt.encode(refresh_payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "Bearer",
        "expires_in": 2592000,
        "scope": scope
    }
