"""Pydantic v2 request and response schemas for AttendFlow APIs."""

from __future__ import annotations

from datetime import date as DateType, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models import AttendanceStatus, StudentStatus, UserRole


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
    role: Optional[UserRole] = None
    remember_me: bool = False


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: UserRole
    is_active: bool
    student_id: Optional[str] = None
    teacher_code: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


# ---------------------------------------------------------------------------
# Teachers & Classes
# ---------------------------------------------------------------------------
class TeacherCreate(BaseModel):
    teacher_code: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=150)
    title: str = Field(default="Assistant Professor", min_length=2, max_length=100)
    department: str = Field(min_length=2, max_length=100)
    email: EmailStr
    office: Optional[str] = Field(default="TBD", max_length=100)


class TeacherOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    teacher_code: str
    name: str
    title: str
    department: str
    email: EmailStr
    office: Optional[str] = None
    classes_count: int = 0


class ClassOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    class_code: str
    code: str
    name: str
    department: str
    year: str
    semester: Optional[str] = None
    room: Optional[str] = None
    time_slot: Optional[str] = None
    teacher_code: Optional[str] = None
    teacher_name: Optional[str] = None


# ---------------------------------------------------------------------------
# Students
# ---------------------------------------------------------------------------
class StudentCreate(BaseModel):
    student_id: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    department: str = Field(min_length=2, max_length=100)
    year: str = Field(min_length=2, max_length=30)
    semester: Optional[str] = Field(default=None, max_length=30)
    roll_no: Optional[str] = Field(default=None, max_length=50)
    mentor: Optional[str] = Field(default=None, max_length=150)
    status: StudentStatus = StudentStatus.ACTIVE
    avatar_theme: str = Field(default="avatar-royal", max_length=40)


class StudentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    department: Optional[str] = Field(default=None, min_length=2, max_length=100)
    year: Optional[str] = Field(default=None, min_length=2, max_length=30)
    semester: Optional[str] = Field(default=None, max_length=30)
    roll_no: Optional[str] = Field(default=None, max_length=50)
    mentor: Optional[str] = Field(default=None, max_length=150)
    status: Optional[StudentStatus] = None
    avatar_theme: Optional[str] = Field(default=None, max_length=40)


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: str
    name: str
    email: EmailStr
    department: str
    year: str
    semester: str
    roll_no: str
    mentor: Optional[str] = None
    status: StudentStatus
    avatar_theme: str
    attendance_rate: float = 0.0
    present_days: int = 0
    absent_days: int = 0
    leave_days: int = 0
    total_sessions: int = 0
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Attendance
# ---------------------------------------------------------------------------
class AttendanceRecordInput(BaseModel):
    student_id: str = Field(min_length=1, max_length=50)
    status: AttendanceStatus
    remark: Optional[str] = Field(default="", max_length=255)


class AttendanceSessionCreate(BaseModel):
    class_id: str = Field(min_length=1, max_length=50)
    date: DateType
    records: list[AttendanceRecordInput] = Field(min_length=1)


class AttendanceCounts(BaseModel):
    present: int = 0
    absent: int = 0
    leave: int = 0
    total: int = 0


class AttendanceRecordOut(BaseModel):
    id: int
    student_id: str
    student_name: str
    roll_no: str
    status: AttendanceStatus
    remark: str


class AttendanceSessionOut(BaseModel):
    id: int
    class_id: str
    class_code: str
    class_name: str
    department: str
    date: DateType
    marked_by: Optional[str] = None
    submitted_at: datetime
    updated_at: datetime
    counts: AttendanceCounts
    records: list[AttendanceRecordOut] = Field(default_factory=list)


class AttendanceSessionSummaryOut(BaseModel):
    id: int
    class_id: str
    class_code: str
    class_name: str
    department: str
    date: DateType
    marked_by: Optional[str] = None
    submitted_at: datetime
    updated_at: datetime
    counts: AttendanceCounts


class StudentHistoryItem(BaseModel):
    date: DateType
    day: str
    code: str
    class_id: str
    name: str
    faculty: Optional[str] = None
    slot: Optional[str] = None
    status: AttendanceStatus
    remark: str


class SubjectBreakdownItem(BaseModel):
    class_id: str
    code: str
    name: str
    attended: int
    absent: int
    leave: int
    total: int
    percentage: float


class MonthlyChartPoint(BaseModel):
    label: str
    month: str
    present: int
    absent: int
    leave: int


class StudentAttendanceReportOut(BaseModel):
    student: StudentOut
    minimum_threshold: float = 75.0
    monthly: list[MonthlyChartPoint]
    subjects: list[SubjectBreakdownItem]
    history: list[StudentHistoryItem]


class DepartmentSummaryItem(BaseModel):
    name: str
    students: int
    present: int
    absent: int
    leave: int
    rate: float


class AttendanceOverviewOut(BaseModel):
    date: Optional[DateType] = None
    total_students: int
    total_teachers: int
    total_classes: int
    sessions_on_date: int
    present_on_date: int
    absent_on_date: int
    leave_on_date: int
    attendance_rate: float
    at_risk_students: int
    department_summary: list[DepartmentSummaryItem]
    recent_sessions: list[AttendanceSessionSummaryOut]
