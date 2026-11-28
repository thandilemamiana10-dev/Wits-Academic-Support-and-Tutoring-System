
from sqlalchemy import Column, Integer, String, DateTime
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
