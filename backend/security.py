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


def create_access_token(student_number: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": student_number,                                    # who this token is for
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
            options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWTError:
        return None

    student_number = payload.get("sub")
    return student_number if isinstance(student_number, str) else None