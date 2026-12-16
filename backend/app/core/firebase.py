import json
import logging
import os
from dataclasses import dataclass
from typing import Optional

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials
from fastapi import HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_firebase_app: Optional[firebase_admin.App] = None
_has_admin_credential: bool = False
_google_request = google_requests.Request()


@dataclass
class FirebaseIdentity:
    uid: str
    email: str
    email_verified: bool
    name: str
    picture: Optional[str]
    sign_in_provider: str


def init_firebase_admin() -> Optional[firebase_admin.App]:
    global _firebase_app, _has_admin_credential
    if _firebase_app is not None:
        return _firebase_app

    if firebase_admin._apps:
        _firebase_app = firebase_admin.get_app()
        return _firebase_app

    settings = get_settings()
    sa_raw = (settings.FIREBASE_SERVICE_ACCOUNT_JSON or "").strip()

    if sa_raw:
        if sa_raw.startswith("{"):
            cred_dict = json.loads(sa_raw)
            cred = credentials.Certificate(cred_dict)
        elif os.path.exists(sa_raw):
            cred = credentials.Certificate(sa_raw)
        else:
            raise RuntimeError("FIREBASE_SERVICE_ACCOUNT_JSON is neither valid JSON nor an existing file path.")
        _firebase_app = firebase_admin.initialize_app(
            cred,
            {"storageBucket": settings.FIREBASE_STORAGE_BUCKET} if settings.FIREBASE_STORAGE_BUCKET else None,
        )
        _has_admin_credential = True
        return _firebase_app

    if os.environ.get("GOOGLE_APPLICATION_CREDENTIALS"):
        _firebase_app = firebase_admin.initialize_app()
        _has_admin_credential = True
        return _firebase_app

    if settings.FIREBASE_PROJECT_ID:
        _firebase_app = firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
        _has_admin_credential = False
        return _firebase_app

    return None


def verify_firebase_id_token(id_token: str) -> FirebaseIdentity:
    """Verify a Firebase ID token cryptographically and return normalized identity."""
    if not id_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token.")

    settings = get_settings()
    app = init_firebase_admin()
    if app is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Firebase Admin SDK is not configured on the backend.",
        )

    try:
        if _has_admin_credential:
            decoded = firebase_auth.verify_id_token(id_token, app=app)
        else:
            if not settings.FIREBASE_PROJECT_ID:
                raise ValueError("FIREBASE_PROJECT_ID is required to verify Firebase tokens.")
            decoded = google_id_token.verify_firebase_token(
                id_token,
                _google_request,
                audience=settings.FIREBASE_PROJECT_ID,
            )
            expected_iss = f"https://securetoken.google.com/{settings.FIREBASE_PROJECT_ID}"
            if decoded.get("iss") != expected_iss:
                raise ValueError("Invalid Firebase token issuer.")
    except firebase_auth.ExpiredIdTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication token has expired.")
    except firebase_auth.RevokedIdTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication token has been revoked.")
    except Exception as exc:
        logger.warning("Firebase ID token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Firebase authentication token.",
        )

    uid = decoded.get("uid") or decoded.get("user_id") or decoded.get("sub")
    email = decoded.get("email") or ""
    if not uid or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase token is missing required uid or email claims.",
        )

    firebase_info = decoded.get("firebase") or {}
    provider = firebase_info.get("sign_in_provider") or "password"

    return FirebaseIdentity(
        uid=uid,
        email=email.lower(),
        email_verified=bool(decoded.get("email_verified", False)),
        name=decoded.get("name") or email.split("@")[0],
        picture=decoded.get("picture"),
        sign_in_provider=provider,
    )
