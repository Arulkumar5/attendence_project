"""Idempotent development seed script aligned with frontend js/data.js.

Usage:
    Set DATABASE_URL, SECRET_KEY, and SEED_DEMO_PASSWORD in backend/.env
    Then run:
        cd backend
        python seed.py
"""

from __future__ import annotations

import os
from datetime import date

from dotenv import load_dotenv
from sqlalchemy import func, select

from app.database import create_all_tables, get_session_factory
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
from app.security import hash_password

load_dotenv()

SEED_TEACHERS = [
    {
        "teacher_code": "FAC-1042",
        "name": "Dr. Elena Rostova",
        "title": "Associate Professor",
        "department": "Computer Science",
        "email": "elena.rostova@attendflow.edu",
        "office": "Block C · Room 314",
    },
    {
        "teacher_code": "FAC-1045",
        "name": "Prof. Marcus Lee",
        "title": "Assistant Professor",
        "department": "Data Science",
        "email": "marcus.lee@attendflow.edu",
        "office": "Block B · Room 208",
    },
    {
        "teacher_code": "FAC-1048",
        "name": "Dr. Priya Nair",
        "title": "Associate Professor",
        "department": "Electronics",
        "email": "priya.nair@attendflow.edu",
        "office": "Block A · Room 112",
    },
    {
        "teacher_code": "FAC-1051",
        "name": "Dr. Hana Sato",
        "title": "Assistant Professor",
        "department": "Information Tech",
        "email": "hana.sato@attendflow.edu",
        "office": "Block D · Room 405",
    },
    {
        "teacher_code": "FAC-1054",
        "name": "Prof. Adrian Hayes",
        "title": "Senior Lecturer",
        "department": "Computer Science",
        "email": "adrian.hayes@attendflow.edu",
        "office": "Block C · Room 210",
    },
]

SEED_CLASSES = [
    {
        "class_code": "cls-cs301",
        "code": "CS-301",
        "name": "Data Structures & Algorithms",
        "department": "Computer Science",
        "year": "3rd Year",
        "semester": "Sem 6",
        "room": "LH-204",
        "time_slot": "09:30 AM – 10:30 AM",
        "teacher_code": "FAC-1042",
    },
    {
        "class_code": "cls-cs402",
        "code": "CS-402",
        "name": "Applied Machine Learning",
        "department": "Data Science",
        "year": "4th Year",
        "semester": "Sem 8",
        "room": "Lab-03",
        "time_slot": "11:00 AM – 12:30 PM",
        "teacher_code": "FAC-1042",
    },
    {
        "class_code": "cls-cs204",
        "code": "CS-204",
        "name": "Database Management Systems",
        "department": "Information Tech",
        "year": "2nd Year",
        "semester": "Sem 4",
        "room": "LH-112",
        "time_slot": "02:00 PM – 03:00 PM",
        "teacher_code": "FAC-1042",
    },
    {
        "class_code": "cls-cs305",
        "code": "CS-305",
        "name": "Operating Systems Lab",
        "department": "Computer Science",
        "year": "3rd Year",
        "semester": "Sem 6",
        "room": "SysLab-01",
        "time_slot": "03:30 PM – 05:00 PM",
        "teacher_code": "FAC-1042",
    },
    {
        "class_code": "cls-cs302",
        "code": "CS-302",
        "name": "Computer Networks",
        "department": "Computer Science",
        "year": "3rd Year",
        "semester": "Sem 6",
        "room": "LH-210",
        "time_slot": "11:00 AM – 12:00 PM",
        "teacher_code": "FAC-1054",
    },
    {
        "class_code": "cls-cs304",
        "code": "CS-304",
        "name": "Software Engineering",
        "department": "Computer Science",
        "year": "3rd Year",
        "semester": "Sem 6",
        "room": "LH-108",
        "time_slot": "02:00 PM – 03:00 PM",
        "teacher_code": "FAC-1051",
    },
    {
        "class_code": "cls-cs308",
        "code": "CS-308",
        "name": "Theory of Computation",
        "department": "Computer Science",
        "year": "3rd Year",
        "semester": "Sem 6",
        "room": "LH-301",
        "time_slot": "10:00 AM – 11:00 AM",
        "teacher_code": "FAC-1045",
    },
]

SEED_STUDENTS = [
    {"student_id": "STU-2026-001", "name": "Aarav Sharma", "email": "aarav.sharma@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-royal", "roll_no": "CS301-01", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-002", "name": "Maya Patel", "email": "maya.patel@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-emerald", "roll_no": "CS301-02", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-003", "name": "Rohan Verma", "email": "rohan.verma@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "At Risk", "avatar_theme": "avatar-rose", "roll_no": "CS301-03", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-004", "name": "Sofia Chen", "email": "sofia.chen@college.edu", "department": "Data Science", "year": "4th Year", "semester": "Sem 8", "status": "Active", "avatar_theme": "avatar-indigo", "roll_no": "DS402-11", "mentor": "Prof. Marcus Lee"},
    {"student_id": "STU-2026-005", "name": "Liam O'Connor", "email": "liam.oconnor@college.edu", "department": "Electronics", "year": "2nd Year", "semester": "Sem 4", "status": "Active", "avatar_theme": "avatar-sky", "roll_no": "EC204-08", "mentor": "Dr. Priya Nair"},
    {"student_id": "STU-2026-006", "name": "Ananya Reddy", "email": "ananya.reddy@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-violet", "roll_no": "CS301-06", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-007", "name": "Kabir Mehta", "email": "kabir.mehta@college.edu", "department": "Mechanical", "year": "2nd Year", "semester": "Sem 4", "status": "At Risk", "avatar_theme": "avatar-amber", "roll_no": "ME202-19", "mentor": "Prof. David Brooks"},
    {"student_id": "STU-2026-008", "name": "Diya Kapoor", "email": "diya.kapoor@college.edu", "department": "Information Tech", "year": "1st Year", "semester": "Sem 2", "status": "Active", "avatar_theme": "avatar-royal", "roll_no": "IT101-14", "mentor": "Dr. Hana Sato"},
    {"student_id": "STU-2026-009", "name": "Noah Alvarez", "email": "noah.alvarez@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "On Leave", "avatar_theme": "avatar-sky", "roll_no": "CS301-09", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-010", "name": "Ishita Banerjee", "email": "ishita.b@college.edu", "department": "Data Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-emerald", "roll_no": "DS305-04", "mentor": "Prof. Marcus Lee"},
    {"student_id": "STU-2026-011", "name": "Ethan Brooks", "email": "ethan.brooks@college.edu", "department": "Civil", "year": "4th Year", "semester": "Sem 8", "status": "Active", "avatar_theme": "avatar-indigo", "roll_no": "CE401-22", "mentor": "Dr. Robert Kim"},
    {"student_id": "STU-2026-012", "name": "Zara Siddiqui", "email": "zara.siddiqui@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-violet", "roll_no": "CS301-12", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-013", "name": "Arjun Desai", "email": "arjun.desai@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-royal", "roll_no": "CS301-13", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-014", "name": "Chloe Martin", "email": "chloe.martin@college.edu", "department": "Electronics", "year": "1st Year", "semester": "Sem 2", "status": "At Risk", "avatar_theme": "avatar-rose", "roll_no": "EC102-07", "mentor": "Dr. Priya Nair"},
    {"student_id": "STU-2026-015", "name": "Vikram Joshi", "email": "vikram.joshi@college.edu", "department": "Computer Science", "year": "3rd Year", "semester": "Sem 6", "status": "Active", "avatar_theme": "avatar-emerald", "roll_no": "CS301-15", "mentor": "Dr. Elena Rostova"},
    {"student_id": "STU-2026-016", "name": "Neha Kulkarni", "email": "neha.k@college.edu", "department": "Information Tech", "year": "2nd Year", "semester": "Sem 4", "status": "Active", "avatar_theme": "avatar-indigo", "roll_no": "IT206-03", "mentor": "Dr. Hana Sato"},
]


def _get_or_create_user(db, *, name: str, email: str, role: str, password_hash: str) -> User:
    user = db.scalar(select(User).where(func.lower(User.email) == email.lower()))
    if user is None:
        user = User(name=name, email=email.lower(), role=role, password_hash=password_hash)
        db.add(user)
        db.flush()
    return user


def run_seed() -> None:
    demo_password = os.getenv("SEED_DEMO_PASSWORD", "").strip()
    if not demo_password or demo_password == "replace-with-demo-password":
        raise RuntimeError(
            "Set a valid SEED_DEMO_PASSWORD in backend/.env before running seed.py."
        )

    create_all_tables()
    password_hash = hash_password(demo_password)
    session_factory = get_session_factory()

    with session_factory() as db:
        # 1. Admin account
        _get_or_create_user(
            db,
            name="Sarah Jenkins",
            email="admin@attendflow.edu",
            role=UserRole.ADMIN.value,
            password_hash=password_hash,
        )

        # 2. Teacher accounts & profiles
        teacher_by_code: dict[str, Teacher] = {}
        for item in SEED_TEACHERS:
            user = _get_or_create_user(
                db,
                name=item["name"],
                email=item["email"],
                role=UserRole.TEACHER.value,
                password_hash=password_hash,
            )
            teacher = db.scalar(
                select(Teacher).where(Teacher.teacher_code == item["teacher_code"])
            )
            if teacher is None:
                teacher = Teacher(user_id=user.id, **item)
                db.add(teacher)
                db.flush()
            elif teacher.user_id is None:
                teacher.user_id = user.id
            teacher_by_code[teacher.teacher_code] = teacher

        # 3. Classes
        class_by_code: dict[str, SchoolClass] = {}
        for item in SEED_CLASSES:
            cls_row = db.scalar(
                select(SchoolClass).where(SchoolClass.class_code == item["class_code"])
            )
            if cls_row is None:
                teacher = teacher_by_code.get(item["teacher_code"])
                cls_row = SchoolClass(
                    class_code=item["class_code"],
                    code=item["code"],
                    name=item["name"],
                    department=item["department"],
                    year=item["year"],
                    semester=item["semester"],
                    room=item["room"],
                    time_slot=item["time_slot"],
                    teacher_id=teacher.id if teacher else None,
                )
                db.add(cls_row)
                db.flush()
            class_by_code[cls_row.class_code] = cls_row

        # 4. Student accounts & directory records
        student_by_id: dict[str, Student] = {}
        for item in SEED_STUDENTS:
            student = db.scalar(
                select(Student).where(Student.student_id == item["student_id"])
            )
            user = None
            if item["student_id"] == "STU-2026-001":
                user = _get_or_create_user(
                    db,
                    name=item["name"],
                    email=item["email"],
                    role=UserRole.STUDENT.value,
                    password_hash=password_hash,
                )
            if student is None:
                student = Student(
                    user_id=user.id if user else None,
                    **item,
                )
                db.add(student)
                db.flush()
            elif user is not None and student.user_id is None:
                student.user_id = user.id
            student_by_id[student.student_id] = student

        # 5. Sample attendance sessions for Computer Science roster (idempotent)
        elena = teacher_by_code["FAC-1042"].user
        cs_students = [
            s for s in student_by_id.values() if s.department == "Computer Science"
        ]
        sample_sessions = [
            ("cls-cs301", date(2026, 12, 30), {"STU-2026-003": (AttendanceStatus.ABSENT.value, "Uninformed"), "STU-2026-009": (AttendanceStatus.LEAVE.value, "Planned leave")}),
            ("cls-cs302", date(2026, 12, 29), {"STU-2026-003": (AttendanceStatus.ABSENT.value, "Unexcused absence")}),
            ("cls-cs305", date(2026, 12, 28), {"STU-2026-001": (AttendanceStatus.LEAVE.value, "Inter-college hackathon travel"), "STU-2026-003": (AttendanceStatus.ABSENT.value, "Unexcused absence")}),
            ("cls-cs308", date(2026, 12, 26), {"STU-2026-003": (AttendanceStatus.ABSENT.value, "Uninformed")}),
            ("cls-cs304", date(2026, 12, 24), {}),
        ]

        for class_code, sess_date, overrides in sample_sessions:
            cls_row = class_by_code[class_code]
            existing_sess = db.scalar(
                select(AttendanceSession).where(
                    AttendanceSession.class_id == cls_row.id,
                    AttendanceSession.session_date == sess_date,
                )
            )
            if existing_sess is not None:
                continue

            sess = AttendanceSession(
                class_id=cls_row.id,
                session_date=sess_date,
                marked_by_user_id=elena.id if elena else None,
            )
            db.add(sess)
            db.flush()

            for stu in cs_students:
                att_status, remark = overrides.get(
                    stu.student_id, (AttendanceStatus.PRESENT.value, "")
                )
                db.add(
                    AttendanceRecord(
                        session_id=sess.id,
                        student_id=stu.id,
                        status=att_status,
                        remark=remark,
                    )
                )

        db.commit()

    print("Seed completed successfully.")


if __name__ == "__main__":
    run_seed()
