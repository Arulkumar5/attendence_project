"""Class catalog and roster endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import SchoolClass, Student, User, UserRole
from app.schemas import ClassOut, StudentOut
from app.security import get_current_user, require_roles
from app.services import build_student_out, find_class_by_ref, get_student_stats_map

router = APIRouter(prefix="/classes", tags=["Classes"])


def _build_class_out(school_class: SchoolClass) -> ClassOut:
    return ClassOut(
        id=school_class.id,
        class_code=school_class.class_code,
        code=school_class.code,
        name=school_class.name,
        department=school_class.department,
        year=school_class.year,
        semester=school_class.semester,
        room=school_class.room,
        time_slot=school_class.time_slot,
        teacher_code=school_class.teacher.teacher_code if school_class.teacher else None,
        teacher_name=school_class.teacher.name if school_class.teacher else None,
    )


@router.get("", response_model=list[ClassOut])
def list_classes(
    department: str | None = Query(default=None),
    year: str | None = Query(default=None),
    mine: bool = Query(default=False, description="If true and user is a teacher, return assigned classes only"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ClassOut]:
    stmt = select(SchoolClass).options(joinedload(SchoolClass.teacher))

    if mine and current_user.role == UserRole.TEACHER.value and current_user.teacher_profile:
        stmt = stmt.where(SchoolClass.teacher_id == current_user.teacher_profile.id)

    if department and department.strip() and department.strip().lower() != "all":
        stmt = stmt.where(func.lower(SchoolClass.department) == department.strip().lower())

    if year and year.strip() and year.strip().lower() != "all":
        stmt = stmt.where(func.lower(SchoolClass.year) == year.strip().lower())

    stmt = stmt.order_by(SchoolClass.code)
    classes = db.scalars(stmt).all()
    return [_build_class_out(c) for c in classes]


@router.get("/{class_ref}", response_model=ClassOut)
def get_class(
    class_ref: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> ClassOut:
    school_class = find_class_by_ref(db, class_ref)
    if school_class is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class '{class_ref}' not found.",
        )
    return _build_class_out(school_class)


@router.get("/{class_ref}/roster", response_model=list[StudentOut])
def get_class_roster(
    class_ref: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> list[StudentOut]:
    school_class = find_class_by_ref(db, class_ref)
    if school_class is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class '{class_ref}' not found.",
        )

    students = list(
        db.scalars(
            select(Student)
            .where(func.lower(Student.department) == school_class.department.lower())
            .order_by(Student.roll_no)
        ).all()
    )
    stats_map = get_student_stats_map(db, [s.id for s in students])
    return [build_student_out(s, stats_map.get(s.id)) for s in students]
