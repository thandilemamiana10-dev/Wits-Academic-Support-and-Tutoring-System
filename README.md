# Wits-Academic-Support-and-Tutoring-System
Wits Academic Support and Tutoring System: peer tutoring and academic tracking for Wits students.

# Wits Academic Support and Tutoring System (WASTS)

WASTS is a comprehensive web application designed for Wits University students to track their academic progress, calculate required exam marks, and manage their course deadlines. 

## Features Built So Far

### 🔐 Authentication & Security
- **Student Registration:** Secure signup restricted to `@wits.ac.za` email addresses and valid 7-digit student numbers.
- **Secure Login:** JWT-based authentication using Argon2 password hashing.
- **Password Reset:** A complete 3-step password reset flow (Request Code -> Verify 6-digit Code -> Set New Password) with secure email verification.
- **Sign Out:** Fully functional session clearing with a custom confirmation modal.

### 📚 Course Management
- **Course Search:** Live search of over 5,000 Wits courses directly from the PostgreSQL database (filterable by year level, with duplicate prevention).
- **Dashboard & Enrolled Courses:** A clean, responsive UI to view all currently enrolled courses.
- **Add/Remove Courses:** Seamlessly enroll or unenroll from courses.

### 📊 Academic Tracking & Calculator
- **Marks Calculator:** Add assessments (tests/assignments) with their respective weights and marks.
- **Target Tracking:** Set a target mark for the course. The calculator automatically computes what you need in the final exam.
- **Current Mark Calculation:** Automatically calculates your current average based on completed assessments.
- **Read-Only Lock:** A secure "Edit / Save & Lock" feature so students don't accidentally change their marks after saving.

### 📅 Event Tracking (Deadlines, Tests, Exams)
- **Custom Date Modal:** A beautiful, native-feeling popup to add test dates, exam dates, and assignment deadlines (includes Title, Date, Time, and Description).
- **Live Countdowns:** Automatically calculates and displays how many days are left until an event, with color-coded urgency (Red for Today/Tomorrow, Orange for < 7 days, Blue for future dates).
- **Past-Date Restriction:** The date picker prevents users from entering dates in the past.

## Tech Stack

### Backend
- **Framework:** FastAPI (Python 3.12)
- **Database:** PostgreSQL (via SQLAlchemy ORM)
- **Security:** PyJWT (JSON Web Tokens), Argon2 (Password Hashing)
- **Email:** SMTP (with dev-mode console fallback for reset codes)

### Frontend
- **HTML5 / Vanilla JavaScript (ES6 Modules)**
- **CSS3** (Custom properties, Flexbox, CSS Grid, responsive design)
- **Fonts:** Bricolage Grotesque & Source Sans 3 (Google Fonts)
- **Design:** Neo-brutalist UI with custom gold offset shadows and high-contrast blue/gold branding.

## Database Schema (Current)

- `students`: Stores user profile data and hashed passwords.
- `courses`: Contains the master list of 5,000+ Wits courses.
- `enrollments`: Links students to their enrolled courses and stores `current_mark` and `target_mark`.
- `assessments`: Stores individual test/assignment weights and marks linked to an enrollment.
- `course_events`: Stores test dates, exam dates, and deadlines linked to an enrollment.
- `password_resets`: Manages secure reset codes.

## Project Structure

```text
├── backend/
│   ├── database.py       # DB connection and session management
│   ├── main.py           # FastAPI app initialization and CORS
│   ├── models.py         # SQLAlchemy database models
│   ├── schemas.py        # Pydantic validation schemas
│   ├── security.py       # JWT and password hashing logic
│   ├── mailer.py         # Email sending logic
│   ├── routers/
│   │   ├── auth.py       # Authentication endpoints
│   │   └── courses.py    # Course, marks, and event endpoints
│   └── requirements.txt
└── frontend/
    ├── css/              # Modular CSS files (dashboard, course, login, etc.)
    ├── html/             # HTML templates (dashboard, enrolled_courses, course.html)
    └── js/               # ES6 Modules for API interaction and UI logic

1. Backend Setup

cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
