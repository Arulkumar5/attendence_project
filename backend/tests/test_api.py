"""Automated integration tests for the AttendFlow FastAPI backend.

Uses an isolated temporary SQLite database so tests run reliably without
requiring an external PostgreSQL server.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_DIR = tempfile.TemporaryDirectory()
TEST_DB_PATH = Path(TEST_DB_DIR.name) / "test_attendflow.db"
TEST_PASSWORD = "TestPassword@2026"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SECRET_KEY"] = "test-only-secret-key-for-automated-pytest-suite-123456"
os.environ["AUTO_CREATE_TABLES"] = "true"
os.environ["SEED_DEMO_PASSWORD"] = TEST_PASSWORD

from app.config import get_settings  # noqa: E402
from app.database import Base, get_engine, get_session_factory  # noqa: E402
from app.main import app  # noqa: E402
from seed import run_seed  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def setup_test_database():
    get_settings.cache_clear()
    get_engine.cache_clear()
    get_session_factory.cache_clear()
    engine = get_engine()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    run_seed()
    # Running seed twice confirms idempotency.
    run_seed()
    yield
    engine.dispose()


@pytest.fixture(scope="module")
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


def _login(client: TestClient, email: str, role: str | None = None, password: str = TEST_PASSWORD):
    payload: dict = {"email": email, "password": password}
    if role is not None:
        payload["role"] = role
    return client.post("/api/v1/auth/login", json=payload)


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_check(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "service": "attendflow-api"}


def test_login_all_roles_and_me(client: TestClient):
    for email, role, expected_extra in [
        ("admin@attendflow.edu", "admin", None),
        ("elena.rostova@attendflow.edu", "teacher", "FAC-1042"),
        ("aarav.sharma@college.edu", "student", "STU-2026-001"),
    ]:
        res = _login(client, email, role=role)
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["token_type"] == "bearer"
        assert data["user"]["role"] == role
        assert data["user"]["email"] == email

        me_res = client.get("/api/v1/auth/me", headers=_auth_header(data["access_token"]))
        assert me_res.status_code == 200
        me = me_res.json()
        if role == "teacher":
            assert me["teacher_code"] == expected_extra
        elif role == "student":
            assert me["student_id"] == expected_extra


def test_login_errors_and_unauthorized_access(client: TestClient):
    # Wrong password
    bad_pw = _login(client, "admin@attendflow.edu", role="admin", password="wrong-password")
    assert bad_pw.status_code == 401

    # Role mismatch
    mismatch = _login(client, "admin@attendflow.edu", role="student")
    assert mismatch.status_code == 403

    # Missing token
    no_auth = client.get("/api/v1/students")
    assert no_auth.status_code == 401

    # Invalid token
    bad_token = client.get("/api/v1/students", headers=_auth_header("not.a.real.jwt"))
    assert bad_token.status_code == 401


def test_student_crud_and_filtering(client: TestClient):
    admin_token = _login(client, "admin@attendflow.edu", "admin").json()["access_token"]
    headers = _auth_header(admin_token)

    # List seeded students
    list_res = client.get("/api/v1/students", headers=headers)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 16

    # Filter by department and search
    filtered = client.get(
        "/api/v1/students",
        params={"department": "Computer Science", "search": "aarav"},
        headers=headers,
    )
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["student_id"] == "STU-2026-001"

    # Create a new student (with auto-generated email, semester, roll_no)
    create_res = client.post(
        "/api/v1/students",
        json={
            "student_id": "STU-2026-099",
            "name": "Riya Nair",
            "department": "Computer Science",
            "year": "2nd Year",
        },
        headers=headers,
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    assert created["student_id"] == "STU-2026-099"
    assert created["email"] == "riya.nair@college.edu"
    assert created["semester"] == "Sem 4"
    assert created["status"] == "Active"

    # Duplicate student_id -> 409 Conflict
    dup_res = client.post(
        "/api/v1/students",
        json={
            "student_id": "STU-2026-099",
            "name": "Duplicate Student",
            "department": "Computer Science",
            "year": "2nd Year",
        },
        headers=headers,
    )
    assert dup_res.status_code == 409

    # Get single student
    get_res = client.get("/api/v1/students/STU-2026-099", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["name"] == "Riya Nair"

    # Update student via PATCH
    patch_res = client.patch(
        "/api/v1/students/STU-2026-099",
        json={"status": "On Leave", "mentor": "Dr. Elena Rostova"},
        headers=headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "On Leave"
    assert patch_res.json()["mentor"] == "Dr. Elena Rostova"

    # Update student via PUT
    put_res = client.put(
        "/api/v1/students/STU-2026-099",
        json={"status": "Active"},
        headers=headers,
    )
    assert put_res.status_code == 200
    assert put_res.json()["status"] == "Active"

    # Delete student
    del_res = client.delete("/api/v1/students/STU-2026-099", headers=headers)
    assert del_res.status_code == 204
    missing_res = client.get("/api/v1/students/STU-2026-099", headers=headers)
    assert missing_res.status_code == 404


def test_rbac_enforcement_for_student_and_teacher(client: TestClient):
    teacher_token = _login(client, "elena.rostova@attendflow.edu", "teacher").json()["access_token"]
    student_token = _login(client, "aarav.sharma@college.edu", "student").json()["access_token"]

    # Teacher can read students, but cannot create/delete students
    assert client.get("/api/v1/students", headers=_auth_header(teacher_token)).status_code == 200
    assert (
        client.post(
            "/api/v1/students",
            json={
                "student_id": "STU-2026-500",
                "name": "Unauthorized Add",
                "department": "Civil",
                "year": "1st Year",
            },
            headers=_auth_header(teacher_token),
        ).status_code
        == 403
    )

    # Student cannot list all students or view another student's profile/attendance
    assert client.get("/api/v1/students", headers=_auth_header(student_token)).status_code == 403
    assert client.get("/api/v1/students/STU-2026-002", headers=_auth_header(student_token)).status_code == 403
    assert client.get("/api/v1/attendance/students/STU-2026-002", headers=_auth_header(student_token)).status_code == 403

    # Student can view own profile and attendance
    assert client.get("/api/v1/students/STU-2026-001", headers=_auth_header(student_token)).status_code == 200
    assert client.get("/api/v1/attendance/me", headers=_auth_header(student_token)).status_code == 200

    # Student cannot submit attendance
    assert (
        client.post(
            "/api/v1/attendance/sessions",
            json={
                "class_id": "cls-cs301",
                "date": "2026-12-31",
                "records": [{"student_id": "STU-2026-001", "status": "present"}],
            },
            headers=_auth_header(student_token),
        ).status_code
        == 403
    )


def test_teachers_classes_and_roster(client: TestClient):
    teacher_token = _login(client, "elena.rostova@attendflow.edu", "teacher").json()["access_token"]
    headers = _auth_header(teacher_token)

    all_teachers = client.get("/api/v1/teachers", headers=headers)
    assert all_teachers.status_code == 200
    assert len(all_teachers.json()) == 5

    t_me = client.get("/api/v1/teachers/me", headers=headers)
    assert t_me.status_code == 200
    assert t_me.json()["teacher_code"] == "FAC-1042"
    assert t_me.json()["classes_count"] == 4

    my_classes = client.get("/api/v1/classes", params={"mine": True}, headers=headers)
    assert my_classes.status_code == 200
    assert len(my_classes.json()) == 4

    cls_by_code = client.get("/api/v1/classes/CS-301", headers=headers)
    assert cls_by_code.status_code == 200
    assert cls_by_code.json()["class_code"] == "cls-cs301"

    roster = client.get("/api/v1/classes/cls-cs301/roster", headers=headers)
    assert roster.status_code == 200
    assert len(roster.json()) >= 6
    assert all(s["department"] == "Computer Science" for s in roster.json())


def test_attendance_submission_upsert_and_retrieval(client: TestClient):
    teacher_token = _login(client, "elena.rostova@attendflow.edu", "teacher").json()["access_token"]
    admin_token = _login(client, "admin@attendflow.edu", "admin").json()["access_token"]
    student_token = _login(client, "aarav.sharma@college.edu", "student").json()["access_token"]

    t_headers = _auth_header(teacher_token)

    # Duplicate student in same request -> 400
    dup_res = client.post(
        "/api/v1/attendance/sessions",
        json={
            "class_id": "cls-cs301",
            "date": "2026-12-31",
            "records": [
                {"student_id": "STU-2026-001", "status": "present"},
                {"student_id": "STU-2026-001", "status": "absent"},
            ],
        },
        headers=t_headers,
    )
    assert dup_res.status_code == 400

    # Submit new attendance session
    submit_res = client.post(
        "/api/v1/attendance/sessions",
        json={
            "class_id": "cls-cs301",
            "date": "2026-12-31",
            "records": [
                {"student_id": "STU-2026-001", "status": "present", "remark": ""},
                {"student_id": "STU-2026-002", "status": "absent", "remark": "Sick"},
                {"student_id": "STU-2026-003", "status": "leave", "remark": "Medical leave"},
            ],
        },
        headers=t_headers,
    )
    assert submit_res.status_code == 201, submit_res.text
    sess = submit_res.json()
    assert sess["counts"] == {"present": 1, "absent": 1, "leave": 1, "total": 3}

    # Re-submit same class + date updates records instead of creating duplicates
    update_res = client.post(
        "/api/v1/attendance/sessions",
        json={
            "class_id": "cls-cs301",
            "date": "2026-12-31",
            "records": [
                {"student_id": "STU-2026-001", "status": "present", "remark": "On time"},
                {"student_id": "STU-2026-002", "status": "present", "remark": "Joined late"},
                {"student_id": "STU-2026-003", "status": "leave", "remark": "Medical leave"},
            ],
        },
        headers=t_headers,
    )
    assert update_res.status_code == 201
    updated = update_res.json()
    assert updated["id"] == sess["id"]
    assert updated["counts"] == {"present": 2, "absent": 0, "leave": 1, "total": 3}

    # Retrieve session list & single session
    list_res = client.get(
        "/api/v1/attendance/sessions",
        params={"class_id": "cls-cs301", "date": "2026-12-31"},
        headers=t_headers,
    )
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    single_res = client.get(f"/api/v1/attendance/sessions/{sess['id']}", headers=t_headers)
    assert single_res.status_code == 200
    assert len(single_res.json()["records"]) == 3

    # Student self attendance report with status filter
    me_report = client.get(
        "/api/v1/attendance/me",
        params={"status": "leave"},
        headers=_auth_header(student_token),
    )
    assert me_report.status_code == 200
    report_data = me_report.json()
    assert report_data["student"]["student_id"] == "STU-2026-001"
    assert len(report_data["subjects"]) >= 1
    assert len(report_data["monthly"]) >= 1
    assert all(h["status"] == "leave" for h in report_data["history"])

    # Admin dashboard summary
    summary_res = client.get(
        "/api/v1/attendance/summary",
        params={"date": "2026-12-31"},
        headers=_auth_header(admin_token),
    )
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_students"] == 16
    assert summary["total_teachers"] == 5
    assert summary["sessions_on_date"] == 1
    assert summary["present_on_date"] == 2
    assert summary["at_risk_students"] >= 1
    assert len(summary["department_summary"]) >= 1

    # Teacher retrieving a specific student's attendance report
    stu_report = client.get(
        "/api/v1/attendance/students/STU-2026-001",
        headers=t_headers,
    )
    assert stu_report.status_code == 200
    assert stu_report.json()["student"]["student_id"] == "STU-2026-001"

    # Invalid status query parameter -> 422
    bad_filter = client.get(
        "/api/v1/attendance/me",
        params={"status": "invalid"},
        headers=_auth_header(student_token),
    )
    assert bad_filter.status_code == 422

    # Unknown class or student -> 404
    bad_cls = client.post(
        "/api/v1/attendance/sessions",
        json={
            "class_id": "cls-unknown",
            "date": "2026-12-31",
            "records": [{"student_id": "STU-2026-001", "status": "present"}],
        },
        headers=t_headers,
    )
    assert bad_cls.status_code == 404

    bad_stu = client.post(
        "/api/v1/attendance/sessions",
        json={
            "class_id": "cls-cs301",
            "date": "2026-12-31",
            "records": [{"student_id": "STU-9999-999", "status": "present"}],
        },
        headers=t_headers,
    )
    assert bad_stu.status_code == 404
