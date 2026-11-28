from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from database import get_db
from models import Student
from schemas import StudentRegister, StudentResponse, StudentLogin, TokenResponse
from security import create_access_token, decode_access_token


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