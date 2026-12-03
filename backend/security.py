import hashlib
import os
from datetime import datetime, timedelta, timezone

import jwt
from dotenv import load_dotenv

load_dotenv()

# The secret key that signs every token. Only the server knows it, so nobody else can
# make a token that looks real. It lives in your .env file, never in the code.
JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET or len(JWT_SECRET) < 32:
    raise RuntimeError(
        "JWT_SECRET is missing or too short. Add a long random value to your .env file. "
        "Create one with: python -c \"import secrets; print(secrets.token_hex(32))\""
    )

JWT_ALGORITHM = "HS256"

# How long a token works before the student has to sign in again
ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "60"))

# How long the student has to choose a new password after entering a correct reset code
RESET_TOKEN_MINUTES = int(os.getenv("RESET_TOKEN_MINUTES", "15"))


def create_access_token(student_number: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": student_number,                                    # who this token is for
        "typ": "access",                                          # what this token may be used for
        "iat": now,                                               # when it was made
        "exp": now + timedelta(minutes=ACCESS_TOKEN_MINUTES),     # when it stops working
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str):
    """Returns the student number inside a valid token, or None if it is fake, changed or expired."""
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["exp", "sub", "typ"]},
        )
    except jwt.PyJWTError:
        return None

    # A password reset token must never work as a login token
    if payload.get("typ") != "access":
        return None

    student_number = payload.get("sub")
    return student_number if isinstance(student_number, str) else None


def password_fingerprint(password_hash: str) -> str:
    """A short fingerprint of the current password. It changes when the password changes."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def create_reset_token(student_number: str, password_hash: str) -> str:
    """A short-lived token that only allows choosing a new password."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": student_number,
        "typ": "reset",
        "pwf": password_fingerprint(password_hash),     # stops the token working twice
        "iat": now,
        "exp": now + timedelta(minutes=RESET_TOKEN_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_reset_token(token: str):
    """Returns (student_number, fingerprint) for a valid reset token, otherwise None."""
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["exp", "sub", "typ", "pwf"]},
        )
    except jwt.PyJWTError:
        return None

    if payload.get("typ") != "reset":
        return None
    if not isinstance(payload.get("sub"), str) or not isinstance(payload.get("pwf"), str):
        return None
    return payload["sub"], payload["pwf"]