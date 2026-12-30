"""Shared lookup and attendance-aggregation helpers."""

from __future__ import annotations

from collections import defaultdict
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    AttendanceRecord,
    AttendanceStatus,
    SchoolClass,
    Student,
)
from app.schemas import AttendanceCounts, StudentOut


def find_student_by_ref(db: Session, student_ref: str) -> Student | None:
    """Resolve a student by business ID (e.g. STU-2026-001) or numeric PK."""
    ref = student_ref.strip()
    student = db.scalar(
        select(Student).where(func.lower(Student.student_id) == ref.lower())
    )
    if student is not None:
        return student
    if ref.isdigit():
        return db.get(Student, int(ref))
    return None


def find_class_by_ref(db: Session, class_ref: str) -> SchoolClass | None:
    """Resolve a class by class_code (cls-cs301), course code (CS-301), or numeric PK."""
    ref = class_ref.strip()
    school_class = db.scalar(
        select(SchoolClass).where(
            (func.lower(SchoolClass.class_code) == ref.lower())
            | (func.lower(SchoolClass.code) == ref.lower())
        )
    )
    if school_class is not None:
        return school_class
    if ref.isdigit():
        return db.get(SchoolClass, int(ref))
    return None


def compute_counts(records: list[AttendanceRecord]) -> AttendanceCounts:
    present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT.value)
    absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT.value)
    leave = sum(1 for r in records if r.status == AttendanceStatus.LEAVE.value)
    return AttendanceCounts(
        present=present,
        absent=absent,
        leave=leave,
        total=present + absent + leave,
    )


def get_student_stats_map(
    db: Session, student_pk_ids: list[int] | None = None
) -> dict[int, AttendanceCounts]:
    """Compute present/absent/leave counts per student in a single grouped query."""
    stmt = select(
        AttendanceRecord.student_id,
        AttendanceRecord.status,
        func.count(AttendanceRecord.id),
    ).group_by(AttendanceRecord.student_id, AttendanceRecord.status)

    if student_pk_ids is not None:
        if not student_pk_ids:
            return {}
        stmt = stmt.where(AttendanceRecord.student_id.in_(student_pk_ids))

    raw: dict[int, dict[str, int]] = defaultdict(dict)
    for student_pk, status_val, cnt in db.execute(stmt).all():
        raw[student_pk][status_val] = int(cnt)

    result: dict[int, AttendanceCounts] = {}
    for student_pk, status_counts in raw.items():
        present = status_counts.get(AttendanceStatus.PRESENT.value, 0)
        absent = status_counts.get(AttendanceStatus.ABSENT.value, 0)
        leave = status_counts.get(AttendanceStatus.LEAVE.value, 0)
        result[student_pk] = AttendanceCounts(
            present=present,
            absent=absent,
            leave=leave,
            total=present + absent + leave,
        )
    return result


def build_student_out(student: Student, counts: AttendanceCounts | None = None) -> StudentOut:
    c = counts or AttendanceCounts()
    rate = round((c.present / c.total) * 100.0, 1) if c.total > 0 else 0.0
    return StudentOut(
        id=student.id,
        student_id=student.student_id,
        name=student.name,
        email=student.email,
        department=student.department,
        year=student.year,
        semester=student.semester,
        roll_no=student.roll_no,
        mentor=student.mentor,
        status=student.status,
        avatar_theme=student.avatar_theme,
        attendance_rate=rate,
        present_days=c.present,
        absent_days=c.absent,
        leave_days=c.leave,
        total_sessions=c.total,
        created_at=student.created_at,
        updated_at=student.updated_at,
    )
