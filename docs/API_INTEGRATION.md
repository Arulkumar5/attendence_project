# AttendFlow — Backend API Integration Guide

This document defines the REST API contract expected by the AttendFlow vanilla JavaScript frontend when connecting to the planned **Python Flask + PostgreSQL** backend.

> **Important Security Note:**
> Client-side validation and role checks in the frontend exist strictly for user experience. All authentication, session validation, role-based access control (RBAC), input sanitization, and audit logging **must** be enforced on the Flask backend. Never expose PostgreSQL credentials or server secrets to the browser.

---

## 1. Frontend Configuration

Open [`js/config.js`](../js/config.js) to switch from the development mock adapter to the live Flask API:

```js
API_BASE_URL: 'http://localhost:5000/api/v1',
USE_MOCK_API: false,
REQUEST_TIMEOUT_MS: 12000,
FETCH_CREDENTIALS: 'include' // Set to 'include' if using HttpOnly session cookies
```

You can also override these before `js/config.js` loads via:

```html
<script>
  window.ATTENDFLOW_API_BASE_URL = 'http://localhost:5000/api/v1';
  window.ATTENDFLOW_USE_MOCK_API = false;
</script>
```

### CORS Requirements (Flask-CORS)
If the frontend and backend run on different origins during local development:

- Allow the frontend origin explicitly (e.g., `http://127.0.0.1:4173` or `http://localhost:5500`).
- Allow headers: `Content-Type`, `Authorization`, `Accept`.
- Allow methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`.
- Set `supports_credentials=True` if using HttpOnly cookies.

---

## 2. Authentication & Error Format

### Authorization Header
For JWT / token-based authentication, the frontend sends:

```http
Authorization: Bearer <access_token>
Accept: application/json
Content-Type: application/json
```

> **Production recommendation:** Prefer `HttpOnly`, `Secure`, `SameSite=Lax` cookies for session storage instead of exposing long-lived tokens to `localStorage`/`sessionStorage`.

### Standard Error Response Schema
For any `4xx`/`5xx` HTTP response, return JSON in this format:

```json
{
  "error": "Human-readable error message",
  "code": "DUPLICATE_ID",
  "details": {
    "field": "id"
  }
}
```

| HTTP Status | Frontend Handling |
|---|---|
| `400` / `422` | Shows inline validation message and toast |
| `401` | Clears session and redirects to `index.html?reason=expired` (except on login request) |
| `403` | Shows permission denied error notification |
| `404` | Shows not-found state/message |
| `409` | Shows conflict message (e.g., duplicate Student/Faculty ID) |
| `408` / timeout | Request aborted after `REQUEST_TIMEOUT_MS` with retryable error |
| `500`–`503` | Shows generic server unavailable error without exposing stack traces |

---

## 3. Endpoint Specifications

Base URL: `/api/v1`

### 3.1 Authentication

#### `POST /auth/login`
- **Auth:** Public
- **Request Body:**
```json
{
  "email": "admin@attendflow.edu",
  "password": "user-supplied-password",
  "role": "admin",
  "remember_me": true
}
```
- **Response `200 OK`:**
```json
{
  "access_token": "<jwt-or-session-token>",
  "expires_at": 1798675200000,
  "user": {
    "id": "ADM-0001",
    "name": "Sarah Jenkins",
    "email": "admin@attendflow.edu",
    "role": "admin",
    "roleTitle": "System Admin",
    "home": "admin-dashboard.html"
  }
}
```
- **Errors:** `401` Invalid credentials, `403` Role mismatch.

#### `POST /auth/logout`
- **Auth:** Authenticated
- **Response `200 OK`:** `{ "message": "Signed out" }`

#### `POST /auth/forgot-password`
- **Auth:** Public
- **Request Body:** `{ "email": "name@college.edu" }`
- **Response `200 OK`:** `{ "message": "If an account exists, reset instructions have been sent." }`

---

### 3.2 Admin Dashboard & Notifications

#### `GET /dashboard/admin`
- **Auth:** `admin`
- **Response `200 OK`:**
```json
{
  "stats": {
    "totalStudents": 2480,
    "directoryCount": 16,
    "departmentsCount": 6,
    "totalTeachers": 142,
    "activeTeachersToday": 138,
    "teachersOnLeave": 4,
    "scheduledSessionsToday": 142,
    "loggedSessionsToday": 138,
    "presentToday": 2218,
    "absentToday": 262,
    "approvedLeavesToday": 52,
    "unexcusedAbsentToday": 210,
    "attendanceRate": 89.4,
    "absentRate": 10.6,
    "atRiskCount": 3
  },
  "weeklyTrend": [
    { "label": "Mon", "present": 2248, "absent": 184, "leave": 48 }
  ],
  "monthlyTrend": [
    { "label": "Jul", "present": 2180, "absent": 240, "leave": 60 }
  ],
  "departments": [
    { "name": "Computer Science", "students": 624, "rate": 92.4, "trend": "+1.8%" }
  ],
  "activities": [
    {
      "id": "act-1",
      "actor": "Dr. Elena Rostova",
      "action": "submitted attendance for",
      "target": "CS-301 Data Structures",
      "timestamp": "12 mins ago",
      "status": "submitted",
      "meta": "54 Present · 4 Absent · 2 Leave"
    }
  ]
}
```

#### `POST /notifications/low-attendance`
- **Auth:** `admin`
- **Response `200 OK`:**
```json
{
  "notifiedCount": 3,
  "students": [
    { "id": "STU-2026-003", "name": "Rohan Verma", "rate": 71.1 }
  ]
}
```

---

### 3.3 Students Management

#### `GET /students`
- **Auth:** `admin`, `teacher` (read-only recommended)
- **Query Params:** `search`, `department`, `year`, `status`
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "STU-2026-001",
      "name": "Aarav Sharma",
      "email": "aarav.sharma@college.edu",
      "department": "Computer Science",
      "year": "3rd Year",
      "semester": "Sem 6",
      "rollNo": "CS301-01",
      "mentor": "Dr. Elena Rostova",
      "attendanceRate": 91.2,
      "presentDays": 104,
      "absentDays": 7,
      "leaveDays": 3,
      "status": "Active",
      "avatarTheme": "avatar-royal"
    }
  ],
  "total": 16,
  "allTotal": 16,
  "summary": {
    "total": 16,
    "active": 12,
    "atRisk": 3,
    "avgRate": 86.6
  }
}
```

#### `POST /students`
- **Auth:** `admin`
- **Request Body:**
```json
{
  "id": "STU-2026-017",
  "name": "Riya Nair",
  "email": "riya.nair@college.edu",
  "department": "Computer Science",
  "year": "1st Year",
  "rollNo": "CS10-17",
  "status": "Active"
}
```
- **Response `201 Created`:** `{ "student": { ... } }`
- **Errors:** `409 Conflict` for duplicate `id`.

#### `PATCH /students/<student_id>`
- **Auth:** `admin`
- **Request Body:** Partial student object (`name`, `email`, `department`, `year`, `rollNo`, `mentor`, `status`).
- **Response `200 OK`:** `{ "student": { ... } }`

#### `DELETE /students/<student_id>`
- **Auth:** `admin`
- **Response `200 OK`:** `{ "deletedId": "STU-2026-017", "student": { ... } }`

#### `GET /students/export` *(optional server-side CSV export)*
- **Auth:** `admin`
- **Response:** `text/csv` attachment. *(The frontend currently performs formula-safe client-side CSV export automatically.)*

---

### 3.4 Teachers Directory

#### `GET /teachers`
- **Auth:** `admin`
- **Query Params:** `search`
- **Response `200 OK`:**
```json
{
  "teachers": [
    {
      "id": "FAC-1042",
      "name": "Dr. Elena Rostova",
      "title": "Associate Professor",
      "department": "Computer Science",
      "email": "elena.rostova@attendflow.edu",
      "office": "Block C · Room 314",
      "assignedClasses": 4,
      "status": "Active"
    }
  ],
  "total": 7
}
```

#### `POST /teachers`
- **Auth:** `admin`
- **Request Body:** `{ "id": "FAC-1080", "name": "...", "email": "...", "department": "..." }`
- **Response `201 Created`:** `{ "teacher": { ... } }`

---

### 3.5 Teacher Dashboard & Attendance Sessions

#### `GET /dashboard/teacher`
- **Auth:** `teacher`, `admin`
- **Response `200 OK`:**
```json
{
  "teacher": {
    "id": "FAC-1042",
    "name": "Dr. Elena Rostova",
    "title": "Associate Professor",
    "department": "Computer Science",
    "email": "elena.rostova@attendflow.edu",
    "office": "Block C · Room 314",
    "classesToday": 4,
    "completedToday": 2,
    "avgClassRate": 91.4
  },
  "classes": [
    {
      "id": "cls-cs301",
      "code": "CS-301",
      "name": "Data Structures & Algorithms",
      "department": "Computer Science",
      "year": "3rd Year",
      "room": "LH-204",
      "timeSlot": "09:30 AM – 10:30 AM"
    }
  ],
  "submissions": [
    {
      "id": "ses-1234",
      "classId": "cls-cs301",
      "classCode": "CS-301",
      "className": "Data Structures & Algorithms",
      "date": "2026-12-30",
      "counts": { "present": 8, "absent": 1, "leave": 1, "unmarked": 0, "total": 10 },
      "records": [
        { "student_id": "STU-2026-001", "status": "present", "remark": "" }
      ],
      "submittedAt": "09:42 AM"
    }
  ]
}
```

#### `POST /attendance/sessions`
- **Auth:** `teacher`, `admin`
- **Idempotency / Duplicate Handling:** Upsert by unique constraint `(class_id, session_date)` in PostgreSQL so editing an existing session updates it cleanly without duplicate records.
- **Request Body:**
```json
{
  "class_id": "cls-cs301",
  "date": "2026-12-30",
  "records": [
    { "student_id": "STU-2026-001", "status": "present", "remark": "" },
    { "student_id": "STU-2026-003", "status": "absent", "remark": "Uninformed" }
  ]
}
```
- **Response `200 OK` / `201 Created`:**
```json
{
  "isUpdate": false,
  "session": {
    "id": "ses-1234",
    "classId": "cls-cs301",
    "classCode": "CS-301",
    "className": "Data Structures & Algorithms",
    "date": "2026-12-30",
    "counts": { "present": 9, "absent": 1, "leave": 0, "unmarked": 0, "total": 10 },
    "records": [ ... ],
    "submittedAt": "09:42 AM"
  }
}
```

---

### 3.6 Student Dashboard

#### `GET /dashboard/student/<student_id>` (or `/dashboard/student/me`)
- **Auth:** `student` (must match own ID only!) or `admin`
- **Response `200 OK`:**
```json
{
  "student": { ... },
  "monthlyChart": [
    { "label": "Jul", "present": 20, "absent": 2, "leave": 0 }
  ],
  "subjects": [
    { "code": "CS-301", "name": "Data Structures & Algorithms", "attended": 27, "total": 29, "percentage": 93.1 }
  ],
  "history": [
    {
      "isoDate": "2026-12-30",
      "date": "Dec 30, 2026",
      "day": "Wed",
      "code": "CS-301",
      "name": "Data Structures & Algorithms",
      "faculty": "Dr. Elena Rostova",
      "slot": "09:30 AM – 10:30 AM",
      "status": "present",
      "remark": ""
    }
  ]
}
```

---

## 4. Recommended PostgreSQL Schema Notes

- `users`: `id`, `email` (unique), `password_hash` (Argon2/bcrypt), `role` (`admin|teacher|student`), `full_name`, `created_at`
- `departments`: `id`, `name` (unique)
- `students`: `student_id` (PK), `user_id` (FK), `department_id` (FK), `year`, `semester`, `roll_no`, `mentor_id`, `status`
- `teachers`: `teacher_id` (PK), `user_id` (FK), `department_id` (FK), `title`, `office`, `status`
- `classes`: `id` (PK), `code`, `name`, `department_id`, `teacher_id`, `room`, `time_slot`
- `attendance_sessions`: `id` (PK), `class_id` (FK), `session_date`, `submitted_by`, `submitted_at`, **UNIQUE(`class_id`, `session_date`)**
- `attendance_records`: `id` (PK), `session_id` (FK), `student_id` (FK), `status` (`present|absent|leave`), `remark`, **UNIQUE(`session_id`, `student_id`)**
- `activity_logs`: `id` (PK), `actor`, `action`, `target`, `status`, `meta`, `created_at`
