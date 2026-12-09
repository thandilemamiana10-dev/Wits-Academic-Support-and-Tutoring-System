from sqlalchemy import Column, ForeignKey, Integer, String, DateTime, UniqueConstraint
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
    """One row per Wits course code, filled from courses.json."""
    __tablename__ = "courses"

    course_code  = Column(String(12), primary_key=True)
    course_title = Column(String(255), nullable=False)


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

class Enrollment(Base):
    """One row per course a student has added to their dashboard."""
    __tablename__ = "enrollments"

    id = Column(Integer, primary_key=True)

    student_number = Column(
        String(7),
        ForeignKey("students.student_number", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    course_code = Column(
        String(12),
        ForeignKey("courses.course_code", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    current_mark = Column(Integer, nullable=True)
    target_mark  = Column(Integer, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint("student_number", "course_code", name="uq_enrollment_student_course"),
    )

class Assessment(Base):
    """A test or assignment added to a specific course enrollment."""
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True)
    enrollment_id = Column(
        Integer,
        ForeignKey("enrollments.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    name = Column(String(100), nullable=False)
    weight = Column(Integer, nullable=False)
    mark = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class CourseEvent(Base):
    """A test, exam, or deadline for a specific course enrollment."""
    __tablename__ = "course_events"

    id = Column(Integer, primary_key=True)
    enrollment_id = Column(
        Integer,
        ForeignKey("enrollments.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    event_type = Column(String(20), nullable=False) 
    title = Column(String(100), nullable=False)
    event_date = Column(DateTime(timezone=False), nullable=False) 
    event_time = Column(String(20), nullable=True)     # <--- NEW
    description = Column(String, nullable=True)        # <--- NEW
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)