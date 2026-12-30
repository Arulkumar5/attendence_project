"""Teacher directory and profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Teacher, User, UserRole
from app.schemas import TeacherCreate, TeacherOut
from app.security import require_roles

router = APIRouter(prefix="/teachers", tags=["Teachers"])


def _build_teacher_out(teacher: Teacher) -> TeacherOut:
    return TeacherOut(
        id=teacher.id,
        teacher_code=teacher.teacher_code,
        name=teacher.name,
        title=teacher.title,
        department=teacher.department,
        email=teacher.email,
        office=teacher.office,
        classes_count=len(teacher.classes),
    )


@router.get("", response_model=list[TeacherOut])
def list_teachers(
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> list[TeacherOut]:
    teachers = db.scalars(
        select(Teacher).options(selectinload(Teacher.classes)).order_by(Teacher.name)
    ).all()
    return [_build_teacher_out(t) for t in teachers]


@router.get("/me", response_model=TeacherOut)
def get_my_teacher_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.TEACHER.value)),
) -> TeacherOut:
    teacher = db.scalar(
        select(Teacher)
        .options(selectinload(Teacher.classes))
        .where(Teacher.user_id == current_user.id)
    )
    if teacher is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher profile not linked to this account.",
        )
    return _build_teacher_out(teacher)


@router.post("", response_model=TeacherOut, status_code=status.HTTP_201_CREATED)
def create_teacher(
    payload: TeacherCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value)),
) -> TeacherOut:
    code = payload.teacher_code.strip().upper()
    email = payload.email.strip().lower()

    existing = db.scalar(
        select(Teacher).where(
            (func.lower(Teacher.teacher_code) == code.lower())
            | (func.lower(Teacher.email) == email)
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A faculty member with this ID or email already exists.",
        )

    teacher = Teacher(
        teacher_code=code,
        name=payload.name.strip(),
        title=payload.title.strip(),
        department=payload.department.strip(),
        email=email,
        office=(payload.office or "TBD").strip(),
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    return _build_teacher_out(teacher)
