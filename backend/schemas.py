import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

# Only emails from this domain (or its subdomains, like students.wits.ac.za) are accepted.
# Change this while testing if you need to use another email address.
ALLOWED_EMAIL_DOMAIN = "wits.ac.za"

# Letters only, with single spaces, hyphens or apostrophes between parts.
# Works for "Thandile", "Mary Ann", "Mamiana-Nkosi" and "O'Neil".
NAME_PATTERN = re.compile(r"^[^\W\d_]+(?:[ '\-][^\W\d_]+)*$")


class StudentRegister(BaseModel):
    student_number: str
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    contact_number: str
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("student_number", "first_name", "last_name", "contact_number", "email", mode="before")
    @classmethod
    def trim_spaces(cls, value):
        # Remove spaces at the start and end of these fields BEFORE they are checked.
        # The password is left alone on purpose: spaces can be part of a password.
        return value.strip() if isinstance(value, str) else value

    @field_validator("student_number")
    @classmethod
    def check_student_number(cls, value: str) -> str:
        # Exactly 7 digits. This matches the String(7) column in models.py.
        if not re.fullmatch(r"[0-9]{7}", value):
            raise ValueError("Student number must be exactly 7 digits")
        return value

    @field_validator("first_name", "last_name")
    @classmethod
    def check_name(cls, value: str) -> str:
        if not NAME_PATTERN.fullmatch(value):
            raise ValueError("Names can only contain letters, spaces, hyphens and apostrophes")
        return value

    @field_validator("contact_number")
    @classmethod
    def check_contact_number(cls, value: str) -> str:
        # Accept 0821234567 or +27821234567 (spaces and dashes are allowed),
        # and always store it in the 0821234567 form, which is 10 digits.
        digits = re.sub(r"[\s\-()]", "", value)
        if re.fullmatch(r"0[0-9]{9}", digits):
            return digits
        if re.fullmatch(r"\+27[0-9]{9}", digits):
            return "0" + digits[3:]
        raise ValueError("Enter a South African number, like 0821234567")

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        email = value.lower()          # store every email in lowercase
        domain = email.split("@")[1]
        if domain != ALLOWED_EMAIL_DOMAIN and not domain.endswith("." + ALLOWED_EMAIL_DOMAIN):
            raise ValueError("Use your Wits email address (it ends with " + ALLOWED_EMAIL_DOMAIN + ")")
        return email


class StudentResponse(BaseModel):
    # Lets FastAPI build this from a database Student object
    model_config = ConfigDict(from_attributes=True)

    student_number: str
    first_name: str
    last_name: str
    contact_number: str
    email: EmailStr


class StudentLogin(BaseModel):
    # The limits stop someone sending a huge password just to slow the server down
    student_number: str = Field(min_length=1, max_length=20)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("student_number", mode="before")
    @classmethod
    def trim_student_number(cls, value):
        return value.strip() if isinstance(value, str) else value


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    student: StudentResponse


class ForgotPasswordRequest(BaseModel):
    student_number: str

    @field_validator("student_number", mode="before")
    @classmethod
    def trim_student_number(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("student_number")
    @classmethod
    def check_student_number(cls, value: str) -> str:
        if not re.fullmatch(r"[0-9]{7}", value):
            raise ValueError("Student number must be exactly 7 digits")
        return value


class MessageResponse(BaseModel):
    message: str


class VerifyResetCodeRequest(BaseModel):
    student_number: str
    code: str

    @field_validator("student_number", "code", mode="before")
    @classmethod
    def trim_spaces(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("student_number")
    @classmethod
    def check_student_number(cls, value: str) -> str:
        if not re.fullmatch(r"[0-9]{7}", value):
            raise ValueError("Student number must be exactly 7 digits")
        return value

    @field_validator("code")
    @classmethod
    def check_code(cls, value: str) -> str:
        if not re.fullmatch(r"[0-9]{6}", value):
            raise ValueError("The code must be exactly 6 digits")
        return value


class ResetTokenResponse(BaseModel):
    reset_token: str
    expires_in_minutes: int


class ResetPasswordRequest(BaseModel):
    reset_token: str = Field(min_length=1, max_length=2000)
    new_password: str = Field(min_length=8, max_length=128)

class EnrollmentCreate(BaseModel):
    course_code: str = Field(min_length=1, max_length=12)

    @field_validator("course_code", mode="before")
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value


class EnrollmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_code: str
    current_mark: int | None = None
    target_mark: int | None = None


class EnrollmentWithCourse(EnrollmentResponse):
    course_title: str