import hashlib
import hmac
import os
import secrets
from datetime import datetime, timezone

from security import JWT_SECRET

# How long a code works, in minutes
RESET_CODE_MINUTES = int(os.getenv("RESET_CODE_MINUTES", "10"))

# How long a student must wait before a new code is sent, in seconds
RESEND_SECONDS = int(os.getenv("RESET_RESEND_SECONDS", "60"))

# After this many wrong guesses the code is cancelled
MAX_ATTEMPTS = 5


def generate_code() -> str:
    """A random 6-digit code such as 048213 (leading zeros are kept)."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_code(student_number: str, code: str) -> str:
    # The code is tied to the student number and to a secret only the server knows
    key = hashlib.sha256(("reset-code:" + JWT_SECRET).encode()).digest()
    return hmac.new(key, f"{student_number}:{code}".encode(), hashlib.sha256).hexdigest()


def codes_match(stored_hash: str, student_number: str, code: str) -> bool:
    # compare_digest takes the same time however many characters match
    return hmac.compare_digest(stored_hash, hash_code(student_number, code))


def as_utc(moment: datetime) -> datetime:
    """Some databases return times without a timezone. Treat those as UTC."""
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


# A pretend code hash. When no code exists we still compare against this,
# so the reply time does not reveal whether a student asked for a code.
DUMMY_CODE_HASH = hash_code("0000000", "000000")