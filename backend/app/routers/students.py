"""Student CRUD endpoints matching js/data.js and student-management.html."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Student, User, UserRole
from app.schemas import StudentCreate, StudentOut, StudentUpdate
from app.security import get_current_user, require_roles
from app.services import build_student_out, find_student_by_ref, get_student_stats_map

router = APIRouter(prefix="/students", tags=["Students"])


def _derive_year_number(year_label: str) -> int:
    match = re.search(r"\d+", year_label)
    return int(match.group(0)) if match else 1


def _generate_email(name: str, student_id: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", ".", name.strip().lower()).strip(".")
    if not slug:
        slug = re.sub(r"[^a-z0-9]+", "", student_id.lower())
    return f"{slug}@college.edu"


def _generate_roll_no(db: Session, department: str, year_label: str) -> str:
    dept_prefix = re.sub(r"[^A-Za-z]", "", department)[:2].upper() or "ST"
    yr = _derive_year_number(year_label)
    count = db.scalar(select(func.count(Student.id))) or 0
    seq = count + 1
    while True:
        candidate = f"{dept_prefix}{yr}0-{seq:02d}"
        exists = db.scalar(
            select(Student.id).where(func.lower(Student.roll_no) == candidate.lower())
        )
        if exists is None:
            return candidate
        seq += 1


@router.get("", response_model=list[StudentOut])
def list_students(
    search: str | None = Query(default=None, description="Search by ID, name, email, or roll no"),
    department: str | None = Query(default=None),
    year: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> list[StudentOut]:
    stmt = select(Student)

    if search and search.strip():
        pattern = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Student.student_id).like(pattern),
                func.lower(Student.name).like(pattern),
                func.lower(Student.email).like(pattern),
                func.lower(Student.roll_no).like(pattern),
            )
        )

    if department and department.strip() and department.strip().lower() != "all":
        stmt = stmt.where(func.lower(Student.department) == department.strip().lower())

    if year and year.strip() and year.strip().lower() != "all":
        stmt = stmt.where(func.lower(Student.year) == year.strip().lower())

    if status_filter and status_filter.strip() and status_filter.strip().lower() != "all":
        stmt = stmt.where(func.lower(Student.status) == status_filter.strip().lower())

    stmt = stmt.order_by(Student.id.desc()).offset(skip).limit(limit)
    students = list(db.scalars(stmt).all())
    stats_map = get_student_stats_map(db, [s.id for s in students])
    return [build_student_out(s, stats_map.get(s.id)) for s in students]


@router.get("/{student_ref}", response_model=StudentOut)
def get_student(
    student_ref: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentOut:
    student = find_student_by_ref(db, student_ref)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{student_ref}' not found.",
        )

    if current_user.role == UserRole.STUDENT.value and student.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only view their own profile.",
        )

    stats_map = get_student_stats_map(db, [student.id])
    return build_student_out(student, stats_map.get(student.id))


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value)),
) -> StudentOut:
    student_id = payload.student_id.strip().upper()
    if db.scalar(select(Student.id).where(func.lower(Student.student_id) == student_id.lower())):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Student ID '{student_id}' already exists.",
        )

    email = (
        payload.email.strip().lower()
        if payload.email
        else _generate_email(payload.name, student_id)
    )
    if db.scalar(select(Student.id).where(func.lower(Student.email) == email.lower())):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Email '{email}' is already assigned to another student.",
        )

    yr_num = _derive_year_number(payload.year)
    semester = payload.semester.strip() if payload.semester else f"Sem {yr_num * 2}"
    roll_no = (
        payload.roll_no.strip().upper()
        if payload.roll_no
        else _generate_roll_no(db, payload.department, payload.year)
    )
    if db.scalar(select(Student.id).where(func.lower(Student.roll_no) == roll_no.lower())):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Roll number '{roll_no}' already exists.",
        )

    student = Student(
        student_id=student_id,
        name=payload.name.strip(),
        email=email,
        department=payload.department.strip(),
        year=payload.year.strip(),
        semester=semester,
        roll_no=roll_no,
        mentor=payload.mentor.strip() if payload.mentor else None,
        status=payload.status.value,
        avatar_theme=payload.avatar_theme.strip() or "avatar-royal",
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return build_student_out(student)


def _apply_student_update(student: Student, payload: StudentUpdate, db: Session) -> Student:
    data = payload.model_dump(exclude_unset=True)

    if "email" in data and data["email"] is not None:
        email = data["email"].strip().lower()
        existing = db.scalar(
            select(Student.id).where(
                func.lower(Student.email) == email,
                Student.id != student.id,
            )
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email '{email}' is already assigned to another student.",
            )
        student.email = email

    if "roll_no" in data and data["roll_no"] is not None:
        roll_no = data["roll_no"].strip().upper()
        existing = db.scalar(
            select(Student.id).where(
                func.lower(Student.roll_no) == roll_no.lower(),
                Student.id != student.id,
            )
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Roll number '{roll_no}' already exists.",
            )
        student.roll_no = roll_no

    for field in ("name", "department", "year", "semester", "mentor", "avatar_theme"):
        if field in data and data[field] is not None:
            setattr(student, field, data[field].strip())

    if "status" in data and data["status"] is not None:
        student.status = data["status"].value

    db.commit()
    db.refresh(student)
    return student


@router.put("/{student_ref}", response_model=StudentOut)
@router.patch("/{student_ref}", response_model=StudentOut)
def update_student(
    student_ref: str,
    payload: StudentUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value)),
) -> StudentOut:
    student = find_student_by_ref(db, student_ref)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{student_ref}' not found.",
        )

    student = _apply_student_update(student, payload, db)
    stats_map = get_student_stats_map(db, [student.id])
    return build_student_out(student, stats_map.get(student.id))


@router.delete("/{student_ref}", status_code=status.HTTP_204_NO_CONTENT)
def delete_student(
    student_ref: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value)),
) -> Response:
    student = find_student_by_ref(db, student_ref)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{student_ref}' not found.",
        )

    db.delete(student)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
