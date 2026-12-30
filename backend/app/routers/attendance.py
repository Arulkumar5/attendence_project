"""Attendance submission, retrieval, and analytics endpoints."""

from __future__ import annotations

from collections import defaultdict
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.database import get_db
from app.models import (
    AttendanceRecord,
    AttendanceSession,
    AttendanceStatus,
    SchoolClass,
    Student,
    Teacher,
    User,
    UserRole,
)
from app.schemas import (
    AttendanceCounts,
    AttendanceOverviewOut,
    AttendanceRecordOut,
    AttendanceSessionCreate,
    AttendanceSessionOut,
    AttendanceSessionSummaryOut,
    DepartmentSummaryItem,
    MonthlyChartPoint,
    StudentAttendanceReportOut,
    StudentHistoryItem,
    SubjectBreakdownItem,
)
from app.security import get_current_user, require_roles
from app.services import (
    build_student_out,
    compute_counts,
    find_class_by_ref,
    find_student_by_ref,
    get_student_stats_map,
)

router = APIRouter(prefix="/attendance", tags=["Attendance"])


def _build_session_summary(session: AttendanceSession) -> AttendanceSessionSummaryOut:
    return AttendanceSessionSummaryOut(
        id=session.id,
        class_id=session.school_class.class_code,
        class_code=session.school_class.code,
        class_name=session.school_class.name,
        department=session.school_class.department,
        date=session.session_date,
        marked_by=session.marked_by.name if session.marked_by else None,
        submitted_at=session.submitted_at,
        updated_at=session.updated_at,
        counts=compute_counts(session.records),
    )


def _build_session_out(session: AttendanceSession) -> AttendanceSessionOut:
    records_out = [
        AttendanceRecordOut(
            id=r.id,
            student_id=r.student.student_id,
            student_name=r.student.name,
            roll_no=r.student.roll_no,
            status=r.status,
            remark=r.remark,
        )
        for r in sorted(session.records, key=lambda rec: rec.student.roll_no)
    ]
    return AttendanceSessionOut(
        id=session.id,
        class_id=session.school_class.class_code,
        class_code=session.school_class.code,
        class_name=session.school_class.name,
        department=session.school_class.department,
        date=session.session_date,
        marked_by=session.marked_by.name if session.marked_by else None,
        submitted_at=session.submitted_at,
        updated_at=session.updated_at,
        counts=compute_counts(session.records),
        records=records_out,
    )


def _build_student_report(
    db: Session,
    student: Student,
    status_filter: str | None = None,
) -> StudentAttendanceReportOut:
    all_records = list(
        db.scalars(
            select(AttendanceRecord)
            .options(
                joinedload(AttendanceRecord.session)
                .joinedload(AttendanceSession.school_class)
                .joinedload(SchoolClass.teacher)
            )
            .where(AttendanceRecord.student_id == student.id)
        ).all()
    )
    all_records.sort(key=lambda r: (r.session.session_date, r.id), reverse=True)

    counts = compute_counts(all_records)
    student_out = build_student_out(student, counts)

    monthly_buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"present": 0, "absent": 0, "leave": 0}
    )
    subject_buckets: dict[int, dict] = {}

    for rec in all_records:
        sess = rec.session
        month_key = sess.session_date.strftime("%Y-%m")
        monthly_buckets[month_key][rec.status] += 1

        cls = sess.school_class
        if cls.id not in subject_buckets:
            subject_buckets[cls.id] = {
                "class_id": cls.class_code,
                "code": cls.code,
                "name": cls.name,
                "present": 0,
                "absent": 0,
                "leave": 0,
            }
        subject_buckets[cls.id][rec.status] += 1

    monthly: list[MonthlyChartPoint] = []
    for month_key in sorted(monthly_buckets.keys()):
        b = monthly_buckets[month_key]
        label = date.fromisoformat(f"{month_key}-01").strftime("%b")
        monthly.append(
            MonthlyChartPoint(
                label=label,
                month=month_key,
                present=b["present"],
                absent=b["absent"],
                leave=b["leave"],
            )
        )

    subjects: list[SubjectBreakdownItem] = []
    for entry in sorted(subject_buckets.values(), key=lambda x: x["code"]):
        total = entry["present"] + entry["absent"] + entry["leave"]
        pct = round((entry["present"] / total) * 100.0, 1) if total > 0 else 0.0
        subjects.append(
            SubjectBreakdownItem(
                class_id=entry["class_id"],
                code=entry["code"],
                name=entry["name"],
                attended=entry["present"],
                absent=entry["absent"],
                leave=entry["leave"],
                total=total,
                percentage=pct,
            )
        )

    normalized_filter = status_filter.strip().lower() if status_filter else "all"
    filtered = (
        all_records
        if normalized_filter in {"", "all"}
        else [r for r in all_records if r.status == normalized_filter]
    )

    history = [
        StudentHistoryItem(
            date=r.session.session_date,
            day=r.session.session_date.strftime("%a"),
            code=r.session.school_class.code,
            class_id=r.session.school_class.class_code,
            name=r.session.school_class.name,
            faculty=(
                r.session.school_class.teacher.name
                if r.session.school_class.teacher
                else None
            ),
            slot=r.session.school_class.time_slot,
            status=r.status,
            remark=r.remark,
        )
        for r in filtered
    ]

    return StudentAttendanceReportOut(
        student=student_out,
        monthly=monthly,
        subjects=subjects,
        history=history,
    )


@router.post("/sessions", response_model=AttendanceSessionOut, status_code=status.HTTP_201_CREATED)
def submit_attendance_session(
    payload: AttendanceSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> AttendanceSessionOut:
    school_class = find_class_by_ref(db, payload.class_id)
    if school_class is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class '{payload.class_id}' not found.",
        )

    # Validate student references and ensure no duplicate student entries in the same submission.
    resolved_students: dict[int, tuple[Student, AttendanceStatus, str]] = {}
    for item in payload.records:
        student = find_student_by_ref(db, item.student_id)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Student '{item.student_id}' not found.",
            )
        if student.id in resolved_students:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Duplicate attendance entry for student '{student.student_id}'.",
            )
        resolved_students[student.id] = (student, item.status, (item.remark or "").strip())

    # Upsert session for (class_id, session_date) so teachers can re-submit to update records.
    session = db.scalar(
        select(AttendanceSession)
        .options(selectinload(AttendanceSession.records))
        .where(
            AttendanceSession.class_id == school_class.id,
            AttendanceSession.session_date == payload.date,
        )
    )
    if session is None:
        session = AttendanceSession(
            class_id=school_class.id,
            session_date=payload.date,
            marked_by_user_id=current_user.id,
        )
        db.add(session)
        db.flush()
    else:
        session.marked_by_user_id = current_user.id

    existing_by_student = {r.student_id: r for r in session.records}
    for student_pk, (_student, att_status, remark) in resolved_students.items():
        if student_pk in existing_by_student:
            existing_by_student[student_pk].status = att_status.value
            existing_by_student[student_pk].remark = remark
        else:
            db.add(
                AttendanceRecord(
                    session_id=session.id,
                    student_id=student_pk,
                    status=att_status.value,
                    remark=remark,
                )
            )

    db.commit()
    session_id = session.id
    db.expire_all()

    refreshed = db.scalar(
        select(AttendanceSession)
        .options(
            joinedload(AttendanceSession.school_class),
            joinedload(AttendanceSession.marked_by),
            selectinload(AttendanceSession.records).joinedload(AttendanceRecord.student),
        )
        .where(AttendanceSession.id == session_id)
    )
    return _build_session_out(refreshed)


@router.get("/sessions", response_model=list[AttendanceSessionSummaryOut])
def list_attendance_sessions(
    class_id: str | None = Query(default=None),
    session_date: date | None = Query(default=None, alias="date"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> list[AttendanceSessionSummaryOut]:
    stmt = select(AttendanceSession).options(
        joinedload(AttendanceSession.school_class),
        joinedload(AttendanceSession.marked_by),
        selectinload(AttendanceSession.records),
    )

    if class_id and class_id.strip():
        school_class = find_class_by_ref(db, class_id)
        if school_class is None:
            return []
        stmt = stmt.where(AttendanceSession.class_id == school_class.id)

    if session_date is not None:
        stmt = stmt.where(AttendanceSession.session_date == session_date)
    if start_date is not None:
        stmt = stmt.where(AttendanceSession.session_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(AttendanceSession.session_date <= end_date)

    stmt = stmt.order_by(AttendanceSession.session_date.desc(), AttendanceSession.id.desc()).limit(limit)
    sessions = db.scalars(stmt).all()
    return [_build_session_summary(s) for s in sessions]


@router.get("/sessions/{session_id}", response_model=AttendanceSessionOut)
def get_attendance_session(
    session_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> AttendanceSessionOut:
    session = db.scalar(
        select(AttendanceSession)
        .options(
            joinedload(AttendanceSession.school_class),
            joinedload(AttendanceSession.marked_by),
            selectinload(AttendanceSession.records).joinedload(AttendanceRecord.student),
        )
        .where(AttendanceSession.id == session_id)
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Attendance session '{session_id}' not found.",
        )
    return _build_session_out(session)


@router.get("/me", response_model=StudentAttendanceReportOut)
def get_my_attendance(
    status_filter: Literal["all", "present", "absent", "leave"] = Query(default="all", alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT.value)),
) -> StudentAttendanceReportOut:
    student = db.scalar(select(Student).where(Student.user_id == current_user.id))
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not linked to this account.",
        )
    return _build_student_report(db, student, status_filter=status_filter)


@router.get("/students/{student_ref}", response_model=StudentAttendanceReportOut)
def get_student_attendance(
    student_ref: str,
    status_filter: Literal["all", "present", "absent", "leave"] = Query(default="all", alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentAttendanceReportOut:
    student = find_student_by_ref(db, student_ref)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student '{student_ref}' not found.",
        )

    if current_user.role == UserRole.STUDENT.value and student.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only view their own attendance.",
        )

    return _build_student_report(db, student, status_filter=status_filter)


@router.get("/summary", response_model=AttendanceOverviewOut)
def get_attendance_summary(
    target_date: date | None = Query(default=None, alias="date"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles(UserRole.ADMIN.value, UserRole.TEACHER.value)),
) -> AttendanceOverviewOut:
    total_students = db.scalar(select(func.count(Student.id))) or 0
    total_teachers = db.scalar(select(func.count(Teacher.id))) or 0
    total_classes = db.scalar(select(func.count(SchoolClass.id))) or 0

    resolved_date = target_date or db.scalar(select(func.max(AttendanceSession.session_date)))

    sessions_on_date = 0
    present_on_date = 0
    absent_on_date = 0
    leave_on_date = 0
    if resolved_date is not None:
        day_sessions = db.scalars(
            select(AttendanceSession)
            .options(selectinload(AttendanceSession.records))
            .where(AttendanceSession.session_date == resolved_date)
        ).all()
        sessions_on_date = len(day_sessions)
        for sess in day_sessions:
            c = compute_counts(sess.records)
            present_on_date += c.present
            absent_on_date += c.absent
            leave_on_date += c.leave

    total_day_marks = present_on_date + absent_on_date + leave_on_date
    overall_rate = (
        round((present_on_date / total_day_marks) * 100.0, 1) if total_day_marks > 0 else 0.0
    )

    students = list(db.scalars(select(Student)).all())
    stats_map = get_student_stats_map(db, [s.id for s in students])

    at_risk_students = 0
    dept_buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"students": 0, "present": 0, "absent": 0, "leave": 0}
    )
    for student in students:
        c = stats_map.get(student.id, AttendanceCounts())
        if c.total > 0 and (c.present / c.total) * 100.0 < 75.0:
            at_risk_students += 1
        bucket = dept_buckets[student.department]
        bucket["students"] += 1
        bucket["present"] += c.present
        bucket["absent"] += c.absent
        bucket["leave"] += c.leave

    department_summary = []
    for dept_name in sorted(dept_buckets.keys()):
        b = dept_buckets[dept_name]
        total = b["present"] + b["absent"] + b["leave"]
        rate = round((b["present"] / total) * 100.0, 1) if total > 0 else 0.0
        department_summary.append(
            DepartmentSummaryItem(
                name=dept_name,
                students=b["students"],
                present=b["present"],
                absent=b["absent"],
                leave=b["leave"],
                rate=rate,
            )
        )

    recent_sessions_rows = db.scalars(
        select(AttendanceSession)
        .options(
            joinedload(AttendanceSession.school_class),
            joinedload(AttendanceSession.marked_by),
            selectinload(AttendanceSession.records),
        )
        .order_by(AttendanceSession.session_date.desc(), AttendanceSession.id.desc())
        .limit(6)
    ).all()

    return AttendanceOverviewOut(
        date=resolved_date,
        total_students=int(total_students),
        total_teachers=int(total_teachers),
        total_classes=int(total_classes),
        sessions_on_date=sessions_on_date,
        present_on_date=present_on_date,
        absent_on_date=absent_on_date,
        leave_on_date=leave_on_date,
        attendance_rate=overall_rate,
        at_risk_students=at_risk_students,
        department_summary=department_summary,
        recent_sessions=[_build_session_summary(s) for s in recent_sessions_rows],
    )
