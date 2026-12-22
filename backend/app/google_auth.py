"""Verification of Google Sign-In ID tokens."""
import os

from google.auth import exceptions as google_exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token


class GoogleAuthNotConfigured(Exception):
    pass


class GoogleTokenInvalid(Exception):
    pass


class GoogleUnavailable(Exception):
    pass


def verify_google_credential(credential: str) -> dict:
    """Checks signature, expiry, issuer and audience, and returns the token claims."""
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        # Never verify without an audience: any app's Google token would be accepted.
        raise GoogleAuthNotConfigured()
    try:
        claims = id_token.verify_oauth2_token(
            credential, google_requests.Request(), client_id, clock_skew_in_seconds=10
        )
    except google_exceptions.TransportError as exc:
        raise GoogleUnavailable() from exc
    except (ValueError, google_exceptions.GoogleAuthError) as exc:
        raise GoogleTokenInvalid() from exc

    if not claims.get("sub") or not claims.get("email") or claims.get("email_verified") is not True:
        raise GoogleTokenInvalid()
    return claims


def is_email_authoritative(claims: dict) -> bool:
    """Google only vouches for current ownership of Gmail and Workspace addresses."""
    return claims["email"].strip().lower().endswith("@gmail.com") or bool(claims.get("hd"))
