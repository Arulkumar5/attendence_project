"""Teacher directory and profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Teacher, User, UserRole
from app.schemas import TeacherOut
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
