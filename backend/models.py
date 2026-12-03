from sqlalchemy import Column, ForeignKey, Integer, String, DateTime
from sqlalchemy.sql import func

from database import Base


class Student(Base):
    __tablename__ = "students"

    student_number = Column(String(7), primary_key=True)

    first_name = Column(String(100), nullable=False)

    last_name = Column(String(100), nullable=False)

    contact_number = Column(String(12), nullable=False)

    email = Column(String(150), unique=True, nullable=False)

    password_hash = Column(String(255), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Course(Base):
    """One row per Wits course code, filled from the handbooks by seed_courses.sql."""
    __tablename__ = "courses"

    # The official course code, for example COMS1015A
    code = Column(String(12), primary_key=True)

    # The full course title, for example Basic Computer Organisation I
    title = Column(String(255), nullable=False)

    # NQF credits for the course. Some courses are listed with 0.
    credits = Column(Integer, nullable=False)

    # NQF level (5 to 10). Empty when the handbook does not give one.
    nqf_level = Column(Integer, nullable=True)

    # The first digit of the code: 1 to 3 are undergraduate years, higher digits are honours and postgraduate
    level_digit = Column(Integer, nullable=False)

    # The four-letter subject prefix of the code, for example COMS
    subject_code = Column(String(5), nullable=False)

    # The faculties that list the course, separated by "|"
    faculties = Column(String(255), nullable=False)

    # The handbook year the course came from
    source_year = Column(Integer, nullable=False)


class PasswordReset(Base):
    """A one-time code emailed to a student who forgot their password."""
    __tablename__ = "password_resets"

    id = Column(Integer, primary_key=True)

    # Which student asked for the code
    student_number = Column(
        String(7),
        ForeignKey("students.student_number", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # The code is never saved as plain text. This is a scrambled (HMAC-SHA256) version of it.
    code_hash = Column(String(64), nullable=False)

    # After this time the code stops working
    expires_at = Column(DateTime(timezone=True), nullable=False)

    # How many wrong guesses were made. The code is cancelled after too many.
    attempts = Column(Integer, nullable=False, default=0)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)