# AttendFlow Backend API (FastAPI + PostgreSQL)

Backend MVP for the **AttendFlow Student Attendance Management System**, built with **FastAPI**, **SQLAlchemy 2.0**, **PostgreSQL**, and **JWT authentication**.

> Existing frontend files (`index.html`, `pages/`, `css/`, `js/`) are untouched. This backend aligns with the data contracts documented in `js/data.js`, `js/script.js`, and the dashboard pages.

---

## Project Structure

```text
backend/
├── app/
│   ├── main.py              # FastAPI app, CORS, lifespan, /health
│   ├── config.py            # Environment-based settings (no hardcoded creds)
│   ├── database.py          # SQLAlchemy engine, SessionLocal, Base, get_db
│   ├── models.py            # User, Teacher, Student, SchoolClass, AttendanceSession, AttendanceRecord
│   ├── schemas.py           # Pydantic v2 request/response models
│   ├── security.py          # Argon2 password hashing, JWT helpers, RBAC dependencies
│   ├── services.py          # Lookup & attendance aggregation helpers
│   └── routers/
│       ├── auth.py          # Login & current user
│       ├── students.py      # Student CRUD + search/filtering
│       ├── teachers.py      # Teacher directory & profile
│       ├── classes.py       # Class catalog & roster
│       └── attendance.py    # Attendance submit/upsert, sessions, student report, summary
├── tests/
│   └── test_api.py          # End-to-end API tests (isolated SQLite DB)
├── seed.py                  # Idempotent demo data seeder matching js/data.js
├── requirements.txt
├── .env.example
└── README.md
```

---

## Setup Instructions

### 1. Create and activate a virtual environment (recommended)

From `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure PostgreSQL

Create a PostgreSQL database (for example, `attendflow`):

```sql
CREATE DATABASE attendflow;
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Generate a strong `SECRET_KEY`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Update `backend/.env`:
- `DATABASE_URL=postgresql+psycopg2://<user>:<password>@localhost:5432/attendflow`
- `SECRET_KEY=<generated-secret>`
- `SEED_DEMO_PASSWORD=<dev-demo-password>` (only needed when running `seed.py`)

### 4. Seed sample data (optional, for local dev)

```powershell
cd backend
python seed.py
```

Running `python seed.py` is idempotent and seeds:
- **Admin:** `admin@attendflow.edu`
- **Teacher:** `elena.rostova@attendflow.edu` (plus 4 mentor faculty profiles)
- **Student:** `aarav.sharma@college.edu` (plus all 16 directory students from `js/data.js`)
- **Classes:** `cls-cs301`, `cls-cs402`, `cls-cs204`, `cls-cs305`, `cls-cs302`, `cls-cs304`, `cls-cs308`
- **Sample attendance sessions** for Computer Science

All seeded login accounts use the password you set in `SEED_DEMO_PASSWORD`.

### 5. Run the FastAPI server

```powershell
cd backend
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI documentation:
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health check: `http://127.0.0.1:8000/health`

---

## API Endpoints

All protected routes require `Authorization: Bearer <access_token>`.

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Service health check |
| `POST` | `/api/v1/auth/login` | Public | Login with `{ email, password, role?, remember_me? }` |
| `GET` | `/api/v1/auth/me` | Any auth | Current authenticated user |
| `GET` | `/api/v1/students` | Admin, Teacher | List students (`?search=&department=&year=&status=`) |
| `POST` | `/api/v1/students` | Admin | Create a student record |
| `GET` | `/api/v1/students/{student_ref}` | Admin, Teacher, owning Student | Get student by `STU-...` ID or numeric ID |
| `PUT/PATCH` | `/api/v1/students/{student_ref}` | Admin | Update student record |
| `DELETE` | `/api/v1/students/{student_ref}` | Admin | Delete student record (cascades attendance) |
| `GET` | `/api/v1/teachers` | Admin, Teacher | List faculty profiles |
| `GET` | `/api/v1/teachers/me` | Teacher | Current teacher profile |
| `GET` | `/api/v1/classes` | Any auth | List classes (`?department=&year=&mine=true`) |
| `GET` | `/api/v1/classes/{class_ref}` | Any auth | Class details by `cls-...`, `CS-301`, or numeric ID |
| `GET` | `/api/v1/classes/{class_ref}/roster` | Admin, Teacher | Department student roster for roll call |
| `POST` | `/api/v1/attendance/sessions` | Admin, Teacher | Submit or update attendance for `(class_id, date)` |
| `GET` | `/api/v1/attendance/sessions` | Admin, Teacher | Filter attendance sessions (`?class_id=&date=&start_date=&end_date=`) |
| `GET` | `/api/v1/attendance/sessions/{session_id}` | Admin, Teacher | Get session with individual student records |
| `GET` | `/api/v1/attendance/me` | Student | Personal summary, monthly chart, subject breakdown, history (`?status=`) |
| `GET` | `/api/v1/attendance/students/{student_ref}` | Admin, Teacher, owning Student | Attendance report for a specific student |
| `GET` | `/api/v1/attendance/summary` | Admin, Teacher | Dashboard analytics overview (`?date=`) |

---

## Running Tests & Current Verification Status

> **Testing Status:** All 7 automated integration tests in `tests/test_api.py` **passed using an isolated temporary SQLite database**. **Live PostgreSQL testing (schema creation, seeding, and API requests against PostgreSQL) is still pending** and should be verified after starting PostgreSQL and configuring `backend/.env`.

```powershell
cd backend
pytest -v
```

---

## Pending Tasks / Next Steps for Team

1. **Wire frontend (`js/data.js`, `js/script.js`)** to call `http://127.0.0.1:8000/api/v1` with the JWT Bearer token instead of demo stubs.
2. **Database migrations**: Add Alembic once schema stabilizes and disable `AUTO_CREATE_TABLES` in production.
3. **CSV / PDF exports**: Implement `/api/v1/students/export` and `/api/v1/reports/export` (referenced in `js/script.js`).
4. **Password reset & user registration**: Add email-backed password reset flow and Admin endpoints to create/manage user accounts for newly added teachers and students.
5. **Explicit class enrollments**: Replace department-based class rosters (`GET /api/v1/classes/{class_ref}/roster`) with a dedicated `enrollments` join table for multi-department courses.
6. **Low-attendance notifications**: Connect the Admin "Notify Low %" action to an email/notification queue.
