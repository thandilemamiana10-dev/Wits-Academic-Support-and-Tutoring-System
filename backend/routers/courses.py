from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict
from datetime import date, datetime
from database import get_db
from models import Course, Enrollment, Student, Assessment,CourseEvent
from routers.auth import get_current_student
from schemas import (
    EnrollmentCreate,
    EnrollmentResponse,
    EnrollmentWithCourse,
    MessageResponse,
)

router = APIRouter(prefix="/api/courses", tags=["Courses"])

@router.get("/search", response_model=list[dict])
def search_courses(
    q: str = "",
    level: str = "",
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Search all courses by code or title, optionally filtering by year level."""
    query = db.query(Course)

    if q:
        term = f"%{q}%"
        query = query.filter(
            (Course.course_code.ilike(term)) | (Course.course_title.ilike(term))
        )

    # Filter by the 5th character of the code (the year level digit)
    if level:
        query = query.filter(Course.course_code[4:5] == level)

    courses = query.order_by(Course.course_code).limit(limit).all()

    return [
        {"code": c.course_code, "name": c.course_title}
        for c in courses
    ]

@router.get("/my", response_model=list[EnrollmentWithCourse])
def my_courses(
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Enrollment, Course)
        .join(Course, Course.course_code == Enrollment.course_code)
        .filter(Enrollment.student_number == student.student_number)
        .order_by(Enrollment.created_at.desc())
        .all()
    )
    return [
        EnrollmentWithCourse(
            id=e.id,
            course_code=e.course_code,
            course_title=c.course_title,
            current_mark=e.current_mark,
            target_mark=e.target_mark,
        )
        for e, c in rows
    ]


@router.post("/my", response_model=EnrollmentResponse, status_code=status.HTTP_201_CREATED)
def add_course(
    payload: EnrollmentCreate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    course = db.query(Course).filter(Course.course_code == payload.course_code).first()
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"field": "course_code", "message": "That course code does not exist."},
        )

    enrollment = Enrollment(
        student_number=student.student_number,
        course_code=course.course_code,
    )
    try:
        db.add(enrollment)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"field": "course_code", "message": "You have already added this course."},
        )

    db.refresh(enrollment)
    return enrollment


@router.delete("/my/{enrollment_id}", response_model=MessageResponse)
def remove_course(
    enrollment_id: int,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    enrollment = (
        db.query(Enrollment)
        .filter(
            Enrollment.id == enrollment_id,
            Enrollment.student_number == student.student_number,
        )
        .first()
    )
    if enrollment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"field": None, "message": "That course is not in your list."},
        )

    db.delete(enrollment)
    db.commit()
    return {"message": "Course removed."}

class AssessmentCreate(BaseModel):
    name: str
    weight: int
    mark: int | None = None

class AssessmentResponse(BaseModel):
    id: int
    name: str
    weight: int
    mark: int | None = None

    model_config = ConfigDict(from_attributes=True)

@router.get("/{enrollment_id}/assessments", response_model=list[AssessmentResponse])
def get_assessments(
    enrollment_id: int,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    # Verify this enrollment belongs to the student
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id, 
        Enrollment.student_number == student.student_number
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    return db.query(Assessment).filter(Assessment.enrollment_id == enrollment_id).order_by(Assessment.created_at).all()

@router.post("/{enrollment_id}/assessments", response_model=AssessmentResponse, status_code=status.HTTP_201_CREATED)
def add_assessment(
    enrollment_id: int,
    payload: AssessmentCreate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    # Verify this enrollment belongs to the student
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id, 
        Enrollment.student_number == student.student_number
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    new_assessment = Assessment(
        enrollment_id=enrollment_id,
        name=payload.name,
        weight=payload.weight,
        mark=payload.mark
    )
    db.add(new_assessment)
    db.commit()
    db.refresh(new_assessment)
    return new_assessment

class AssessmentUpdate(BaseModel):
    name: str
    weight: int
    mark: int | None = None

@router.put("/assessments/{assessment_id}", response_model=AssessmentResponse)
def update_assessment(
    assessment_id: int,
    payload: AssessmentUpdate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    # Verify the assessment belongs to this student
    assessment = db.query(Assessment).join(Enrollment).filter(
        Assessment.id == assessment_id,
        Enrollment.student_number == student.student_number
    ).first()
    
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    assessment.name = payload.name
    assessment.weight = payload.weight
    assessment.mark = payload.mark
    db.commit()
    db.refresh(assessment)
    return assessment

@router.delete("/assessments/{assessment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_assessment(
    assessment_id: int,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    assessment = db.query(Assessment).join(Enrollment).filter(
        Assessment.id == assessment_id,
        Enrollment.student_number == student.student_number
    ).first()
    
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    db.delete(assessment)
    db.commit()

class EnrollmentMarksUpdate(BaseModel):
    current_mark: int | None = None
    target_mark: int | None = None

@router.put("/{enrollment_id}/marks", response_model=EnrollmentResponse)
def update_enrollment_marks(
    enrollment_id: int,
    payload: EnrollmentMarksUpdate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id,
        Enrollment.student_number == student.student_number
    ).first()
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    enrollment.current_mark = payload.current_mark
    enrollment.target_mark = payload.target_mark
    db.commit()
    db.refresh(enrollment)
    return enrollment

class EnrollmentMarksUpdate(BaseModel):
    current_mark: int | None = None
    target_mark: int | None = None

@router.put("/{enrollment_id}/marks", response_model=EnrollmentResponse)
def update_enrollment_marks(
    enrollment_id: int,
    payload: EnrollmentMarksUpdate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id,
        Enrollment.student_number == student.student_number
    ).first()
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    enrollment.current_mark = payload.current_mark
    enrollment.target_mark = payload.target_mark
    db.commit()
    db.refresh(enrollment)
    return enrollment

class EventCreate(BaseModel):
    event_type: str
    title: str
    event_date: date
    event_time: str | None = None      # <--- NEW
    description: str | None = None     # <--- NEW

class EventResponse(BaseModel):
    id: int
    event_type: str
    title: str
    event_date: date
    event_time: str | None = None      # <--- NEW
    description: str | None = None     # <--- NEW

    model_config = ConfigDict(from_attributes=True)

@router.get("/{enrollment_id}/events", response_model=list[EventResponse])
def get_events(
    enrollment_id: int,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id, 
        Enrollment.student_number == student.student_number
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    return db.query(CourseEvent).filter(CourseEvent.enrollment_id == enrollment_id).order_by(CourseEvent.event_date).all()

@router.post("/{enrollment_id}/events", response_model=EventResponse)
def add_event(
    enrollment_id: int,
    payload: EventCreate,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id, 
        Enrollment.student_number == student.student_number
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    new_event = CourseEvent(
        enrollment_id=enrollment_id,
        event_type=payload.event_type,
        title=payload.title,
        event_date=payload.event_date
        event_time=payload.event_time,       
        description=payload.description
    )
    db.add(new_event)
    db.commit()
    db.refresh(new_event)
    return new_event

@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    event = db.query(CourseEvent).join(Enrollment).filter(
        CourseEvent.id == event_id,
        Enrollment.student_number == student.student_number
    ).first()
    
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    db.delete(event)
    db.commit()