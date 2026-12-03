from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from database import get_db
from models import PasswordReset, Student
from schemas import (
    ForgotPasswordRequest, MessageResponse, ResetTokenResponse, StudentLogin,
    ResetPasswordRequest, StudentRegister, StudentResponse, TokenResponse,
    VerifyResetCodeRequest,
)
from security import (
    RESET_TOKEN_MINUTES, create_access_token, create_reset_token, decode_access_token,
    decode_reset_token, password_fingerprint,
)
from reset_codes import (
    DUMMY_CODE_HASH, MAX_ATTEMPTS, RESEND_SECONDS, RESET_CODE_MINUTES,
    as_utc, codes_match, generate_code, hash_code,
)
from mailer import send_reset_code


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

password_hasher = PasswordHasher()

# Reads the "Authorization: Bearer <token>" header sent by the browser
bearer_scheme = HTTPBearer(auto_error=False)

# A pretend password hash. When a student number does not exist we still check a password
# against this, so a wrong student number takes the same time as a wrong password.
DUMMY_HASH = password_hasher.hash("not-a-real-password")


# The messages shown to the student, one for each field that can clash
CONFLICT_MESSAGES = {
    "student_number": "An account with this student number already exists. Try signing in.",
    "email": "An account with this email already exists. Try signing in.",
}


def find_conflict(db: Session, student_number: str, email: str):
    """Returns "student_number" or "email" if either is already registered, otherwise None."""
    if db.query(Student).filter(Student.student_number == student_number).first():
        return "student_number"
    if db.query(Student).filter(Student.email == email).first():
        return "email"
    return None


def conflict_error(field: str) -> HTTPException:
    # "field" tells the frontend which box to put the message under
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"field": field, "message": CONFLICT_MESSAGES[field]}
    )


@router.post("/register", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
def register_student(
    student_data: StudentRegister,
    db: Session = Depends(get_db)
):

    # Friendly check first: is the student number or email already registered?
    conflict = find_conflict(db, student_data.student_number, student_data.email)
    if conflict:
        raise conflict_error(conflict)

    # Hash the password using Argon2
    hashed_password = password_hasher.hash(student_data.password)

    # Create a new student record
    new_student = Student(
        student_number=student_data.student_number,
        first_name=student_data.first_name,
        last_name=student_data.last_name,
        contact_number=student_data.contact_number,
        email=student_data.email,
        password_hash=hashed_password
    )

    # Save the student to PostgreSQL
    try:
        db.add(new_student)
        db.commit()
    except IntegrityError:
        # Two people registered at the same moment and the database stopped the second one.
        # Undo the failed save, then work out which field clashed.
        db.rollback()
        conflict = find_conflict(db, student_data.student_number, student_data.email)
        if conflict:
            raise conflict_error(conflict)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"field": None, "message": "We couldn't create your account. Please try again."}
        )

    db.refresh(new_student)
    return new_student


def unauthorized(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"field": None, "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.post("/login", response_model=TokenResponse)
def login_student(
    login_data: StudentLogin,
    db: Session = Depends(get_db)
):
    student = db.query(Student).filter(
        Student.student_number == login_data.student_number
    ).first()

    # Check the password even when the student does not exist (see DUMMY_HASH above)
    stored_hash = student.password_hash if student else DUMMY_HASH
    try:
        password_hasher.verify(stored_hash, login_data.password)
        password_ok = True
    except (VerificationError, InvalidHashError):
        password_ok = False

    # One message for both mistakes, so nobody can find out which student numbers exist
    if not student or not password_ok:
        raise unauthorized("Your student number or password is incorrect.")

    # If the hashing settings were made stronger since this password was saved, upgrade it
    if password_hasher.check_needs_rehash(student.password_hash):
        student.password_hash = password_hasher.hash(login_data.password)
        db.commit()

    return TokenResponse(
        access_token=create_access_token(student.student_number),
        student=student
    )


def get_current_student(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db)
) -> Student:
    """Use this in any route that needs a signed-in student."""
    if credentials is None:
        raise unauthorized("Please sign in.")

    student_number = decode_access_token(credentials.credentials)
    student = None
    if student_number:
        student = db.query(Student).filter(Student.student_number == student_number).first()

    if student is None:
        raise unauthorized("Your session has expired. Please sign in again.")

    return student


@router.get("/me", response_model=StudentResponse)
def read_current_student(student: Student = Depends(get_current_student)):
    return student


# The same answer is given whether or not the student number has an account.
# Otherwise anyone could use this page to find out which student numbers are registered.
FORGOT_PASSWORD_MESSAGE = "We've sent a 6-digit code to your email."


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    request_data: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    student = db.query(Student).filter(
        Student.student_number == request_data.student_number
    ).first()

    # Not registered: no code is made and no email is sent
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "field": "student_number",
                "message": "This student number is not registered. Check the number, or create an account."
            }
        )

    if student:
        now = datetime.now(timezone.utc)

        latest = db.query(PasswordReset).filter(
            PasswordReset.student_number == student.student_number
        ).order_by(PasswordReset.created_at.desc()).first()

        asked_a_moment_ago = (
            latest is not None
            and (now - as_utc(latest.created_at)).total_seconds() < RESEND_SECONDS
        )

        # If a code was just sent, do nothing, so nobody can flood a student's inbox
        if not asked_a_moment_ago:
            # Only the newest code works, so remove any older ones
            db.query(PasswordReset).filter(
                PasswordReset.student_number == student.student_number
            ).delete()

            code = generate_code()
            db.add(PasswordReset(
                student_number=student.student_number,
                code_hash=hash_code(student.student_number, code),
                expires_at=now + timedelta(minutes=RESET_CODE_MINUTES),
            ))
            db.commit()

            # Sending the email can be slow, so it happens after the answer is returned.
            # That also keeps the reply time the same for every student number.
            background_tasks.add_task(
                send_reset_code, student.email, student.first_name, code, RESET_CODE_MINUTES
            )

    return {"message": FORGOT_PASSWORD_MESSAGE}


# Every kind of failure gets this same message, so nobody can learn which student numbers
# exist, who asked for a code, or how many guesses are left.
INVALID_CODE_MESSAGE = "That code is incorrect or has expired. Check it, or ask for a new code."


def invalid_code() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"field": "code", "message": INVALID_CODE_MESSAGE}
    )


@router.post("/verify-reset-code", response_model=ResetTokenResponse)
def verify_reset_code(
    verify_data: VerifyResetCodeRequest,
    db: Session = Depends(get_db)
):
    now = datetime.now(timezone.utc)

    # with_for_update makes simultaneous guesses wait for each other, so they cannot beat the limit
    reset = db.query(PasswordReset).filter(
        PasswordReset.student_number == verify_data.student_number
    ).order_by(PasswordReset.created_at.desc()).with_for_update().first()

    if reset is None:
        # Do the same amount of work as a real check
        codes_match(DUMMY_CODE_HASH, verify_data.student_number, verify_data.code)
        raise invalid_code()

    # Expired, or all the guesses are already used: cancel the code
    if as_utc(reset.expires_at) <= now or reset.attempts >= MAX_ATTEMPTS:
        db.delete(reset)
        db.commit()
        raise invalid_code()

    # Count this guess before checking it
    reset.attempts += 1

    if not codes_match(reset.code_hash, verify_data.student_number, verify_data.code):
        if reset.attempts >= MAX_ATTEMPTS:
            db.delete(reset)            # that was the last guess
        db.commit()
        raise invalid_code()

    # Correct. The code can only be used once.
    student = db.query(Student).filter(
        Student.student_number == verify_data.student_number
    ).first()
    db.delete(reset)
    db.commit()

    if student is None:
        raise invalid_code()

    return {
        "reset_token": create_reset_token(student.student_number, student.password_hash),
        "expires_in_minutes": RESET_TOKEN_MINUTES,
    }


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    reset_data: ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    expired = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"field": None, "message": "This reset has expired. Please start again."}
    )

    # The token only exists if the student entered a correct code in step 2
    decoded = decode_reset_token(reset_data.reset_token)
    if decoded is None:
        raise expired

    student_number, fingerprint = decoded

    student = db.query(Student).filter(
        Student.student_number == student_number
    ).with_for_update().first()

    # The fingerprint no longer matches once the password has been changed,
    # so a reset token can only be used once
    if student is None or fingerprint != password_fingerprint(student.password_hash):
        raise expired

    student.password_hash = password_hasher.hash(reset_data.new_password)

    # Remove any codes that are still waiting
    db.query(PasswordReset).filter(
        PasswordReset.student_number == student_number
    ).delete()

    db.commit()

    return {"message": "Your password has been changed. You can now sign in."}