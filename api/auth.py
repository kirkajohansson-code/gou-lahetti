"""Honkio-compatible two-token authentication microservice (Access JWT + Refresh Cookie).

Endpoints:
- POST /auth/login   -> returns short-lived JWT access_token + HttpOnly refresh_token cookie
- POST /auth/refresh -> rotates refresh_token (SHA-256 hash stored in `sessions`), issues new access_token
- POST /auth/logout  -> deletes refresh session from DB and clears cookie
"""

from __future__ import annotations

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Callable

import jwt
from flask import Blueprint, g, jsonify, make_response, request

from db import db

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")

JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-in-production")
ACCESS_TOKEN_MINUTES = 15
REFRESH_TOKEN_DAYS = 14
REFRESH_COOKIE_NAME = "gou_refresh_token"
COOKIE_SECURE = os.getenv("FLASK_ENV") == "production"


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _issue_access_token(user_id: str, role: str = "customer") -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ACCESS_TOKEN_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def _create_refresh_session(user_id: str, device: str) -> str:
    raw_refresh = secrets.token_urlsafe(48)
    now = datetime.now(timezone.utc)
    db.collection("sessions").insert_one(
        {
            "user_id": user_id,
            "token_hash": _hash_token(raw_refresh),
            "created_at": now.isoformat(),
            "expires_at": (now + timedelta(days=REFRESH_TOKEN_DAYS)).isoformat(),
            "device": device[:120],
        }
    )
    return raw_refresh


def require_auth(fn: Callable[..., Any]) -> Callable[..., Any]:
    """Verify `Authorization: Bearer <access_token>` and inject `g.user_id`."""

    @wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify({"error": "Missing Bearer access token"}), 401
        token = header.split(" ", 1)[1].strip()
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            g.user_id = payload["sub"]
            g.user_role = payload.get("role", "customer")
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Access token expired"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid access token"}), 401
        return fn(*args, **kwargs)

    return wrapper


@auth_bp.post("/login")
def login() -> Any:
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    user = db.collection("users").find_one({"email": email})
    if not user or user.get("password") != password:
        return jsonify({"error": "Virheellinen sähköposti tai salasana"}), 401

    access_token = _issue_access_token(user["id"], user.get("role", "customer"))
    raw_refresh = _create_refresh_session(
        user["id"], request.headers.get("User-Agent", "web")
    )

    resp = make_response(
        jsonify(
            {
                "access_token": access_token,
                "expires_in": ACCESS_TOKEN_MINUTES * 60,
                "user": {
                    "id": user["id"],
                    "email": user["email"],
                    "name": user.get("name"),
                    "role": user.get("role", "customer"),
                },
            }
        )
    )
    resp.set_cookie(
        REFRESH_COOKIE_NAME,
        raw_refresh,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="Lax",
        max_age=REFRESH_TOKEN_DAYS * 86400,
        path="/auth",
    )
    return resp


@auth_bp.post("/refresh")
def refresh() -> Any:
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw_refresh:
        return jsonify({"error": "Missing refresh token cookie"}), 401

    token_hash = _hash_token(raw_refresh)
    session = db.collection("sessions").find_one({"token_hash": token_hash})
    if not session:
        return jsonify({"error": "Invalid or revoked refresh token"}), 401

    if datetime.fromisoformat(session["expires_at"]) < datetime.now(timezone.utc):
        db.collection("sessions").delete_one({"token_hash": token_hash})
        return jsonify({"error": "Refresh token expired"}), 401

    user_id = session["user_id"]
    # Rotate refresh token: invalidate old hash and issue a new one
    db.collection("sessions").delete_one({"token_hash": token_hash})
    new_refresh = _create_refresh_session(
        user_id, request.headers.get("User-Agent", "web")
    )
    user = db.collection("users").find_one({"id": user_id}) or {}
    access_token = _issue_access_token(user_id, user.get("role", "customer"))

    resp = make_response(
        jsonify(
            {
                "access_token": access_token,
                "expires_in": ACCESS_TOKEN_MINUTES * 60,
            }
        )
    )
    resp.set_cookie(
        REFRESH_COOKIE_NAME,
        new_refresh,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="Lax",
        max_age=REFRESH_TOKEN_DAYS * 86400,
        path="/auth",
    )
    return resp


@auth_bp.post("/logout")
def logout() -> Any:
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    if raw_refresh:
        db.collection("sessions").delete_one({"token_hash": _hash_token(raw_refresh)})

    resp = make_response(jsonify({"ok": True}))
    resp.delete_cookie(REFRESH_COOKIE_NAME, path="/auth")
    return resp
