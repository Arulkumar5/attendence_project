# AttendFlow — Smart Attendance Management System (Frontend)

A clean, responsive, framework-free frontend for **AttendFlow**, built with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+)** using the **Fetch API** and native browser APIs. Designed to preserve the original AttendFlow Royal Blue & White SaaS UI/UX while preparing the codebase for seamless integration with the planned **Python Flask + PostgreSQL** backend.

> **Backend Status:** This repository currently contains the frontend application only. By default it runs with a clearly separated **development mock data adapter** (`js/modules/mock-adapter.js`). Mock sessions and records are strictly for development/demonstration and are not real production authentication or database persistence.

---

## Technology Stack

- **HTML5** (semantic landmarks, ARIA roles, accessible form labels & modals)
- **CSS3** (custom properties design system, responsive flexbox/grid layouts, `prefers-reduced-motion`)
- **Vanilla JavaScript (ES6+)** (modular classic-script architecture compatible with both HTTP servers and `file://`)
- **Fetch API** (`AbortController` timeouts, auth headers, status/network error handling)
- **Native Browser APIs** (`sessionStorage`/`localStorage`, `URLSearchParams`, `Blob`/`URL.createObjectURL` CSV export, Clipboard API)

Zero frameworks, zero bundlers, zero external runtime JS dependencies.

---

## Folder Structure

```text
attendance/
├── index.html                        # Login page (Admin / Teacher / Student)
├── README.md                         # Project documentation
├── docs/
│   └── API_INTEGRATION.md            # REST API contract for Flask + PostgreSQL backend
├── css/
│   └── style.css                     # Original design system + minimal a11y/state styles
├── js/
│   ├── config.js                     # Runtime API base URL, timeout, mock toggle & thresholds
│   ├── icons.js                      # Inline SVG icon library (sanitized)
│   ├── data.js                       # Development mock datasets (no plaintext passwords)
│   ├── main.js                       # Page boot router
│   └── modules/
│       ├── utils.js                  # HTML escaping, safe URLs, date helpers, debounce, CSV export
│       ├── notifications.js          # Accessible toast notification manager
│       ├── validation.js             # Reusable login, student, teacher & reset-email validators
│       ├── storage.js                # Session & mock state persistence helpers
│       ├── components.js             # Modal (focus trap), custom select, pagination, SVG charts
│       ├── mock-adapter.js           # Clearly separated dev mock API adapter
│       ├── api.js                    # Centralized Fetch API service layer
│       ├── auth.js                   # Login/logout, session expiry & UX role-based access guard
│       ├── students.js               # Student management domain operations & CSV export
│       ├── attendance.js             # Attendance counting, duplicate-submit guard & CSV export
│       ├── shell.js                  # Shared sidebar, mobile drawer, topbar & live notifications
│       └── pages/
│           ├── login.js              # Login page controller
│           ├── admin.js              # Admin dashboard & Teachers directory modal controller
│           ├── teacher.js            # Teacher roll-call & session history controller
│           ├── student.js            # Read-only student portal controller
│           ├── student-management.js # Full CRUD student directory controller
│           └── ux-specs.js           # Design System, User Flow & Wireframes controllers
└── pages/
    ├── admin-dashboard.html
    ├── teacher-dashboard.html
    ├── student-dashboard.html
    ├── student-management.html
    ├── design-system.html
    ├── user-flow.html
    └── wireframes.html
```

---

## Implemented Frontend Features

### Authentication (`index.html`)
- Admin, Teacher, and Student role selection with Arrow-key (`radiogroup`) navigation.
- Inline email and password validation with accessible `aria-invalid` / `aria-describedby` feedback.
- Password visibility toggle (`aria-pressed`).
- Loading state (`aria-busy`) and clean invalid-credential / network error banner.
- Remember Me session persistence toggle (`localStorage` vs `sessionStorage`) with expiration check.
- Logout flow that clears session state and calls `POST /api/v1/auth/logout` in live mode.
- UX route guard redirecting unauthenticated users to login and preventing non-privileged roles from accessing restricted pages.
- Forgot password modal wired to `POST /api/v1/auth/forgot-password` (simulated in mock mode).
- **No plaintext passwords stored or hardcoded** anywhere in the frontend.

### Admin Dashboard (`pages/admin-dashboard.html`)
- Dynamic time-of-day greeting with signed-in user's name.
- Data-driven KPIs: Total Students, Total Teachers, Present Today, Absent Today, and campus rate.
- Interactive Area/Bar chart toggle and Weekly/Monthly range toggle with hover & keyboard-focus tooltips.
- Department breakdown progress bars and real-time Recent Activity Feed.
- Teachers Directory modal (triggered from the Total Teachers KPI card) with search and quick add faculty form.
- Working CSV downloads for attendance overview reports and activity logs (formula-injection safe).
- Low-attendance alert dispatch action wired to API/mock adapter.

### Teacher Dashboard (`pages/teacher-dashboard.html`)
- Data-driven faculty profile banner and live session progress metrics.
- Assigned class/course cards with live Submitted status badges.
- Lecture date picker with previous/next day stepper.
- Live marking progress bar and Present / Absent / Leave counters.
- Searchable student roster with P/A/L toggles, remarks, Mark All Present, and Clear controls.
- Duplicate-submission lock during requests, confirmation modal, and session update detection.
- Submitted Attendance History panel allowing teachers to reload and edit previously saved sessions (preserving statuses and remarks).

### Student Dashboard (`pages/student-dashboard.html`)
- Data-driven student profile, standing badge, and P/A/L stat cards.
- Dynamic radial SVG attendance gauge with safe-leave margin or consecutive-classes-needed calculator against the 75% threshold.
- Monthly bar chart and subject-wise progress breakdown.
- Attendance history table with **status**, **subject**, and **date** filters plus formula-safe CSV summary download.
- Strictly **read-only** — students cannot modify attendance records.

### Student Management (`pages/student-management.html`)
- Summary KPIs synced across the app and sidebar badge.
- Validated Add Student inline form (ID format & uniqueness, name length, optional email validation).
- Debounced search + Department, Year, and Status filters + Clear Filters control.
- Pagination controls (8 records per page by default).
- Row actions: Inspect Profile modal, **Edit Student modal**, Status Cycle, and **Delete Student with confirmation modal**.
- Real CSV export of currently filtered records.

### UX Deliverables
- Interactive Design System (`pages/design-system.html`), Role User Flows (`pages/user-flow.html`), and Low-Fidelity Wireframes (`pages/wireframes.html`) remain publicly accessible.

---

## Local Development Instructions

Because this project uses pure HTML5/CSS3/JS, you can run it with any static server:

```bash
# Option 1: Node.js (npx)
npx serve .

# Option 2: Python 3
python -m http.server 8080

# Option 3: VS Code Live Server extension
# Right-click index.html -> "Open with Live Server"
```

Then open `http://localhost:8080` (or the port printed by your server).

---

## Mock Mode vs. Flask Backend Integration

Configured in [`js/config.js`](js/config.js):

| Setting | Default | Description |
|---|---|---|
| `USE_MOCK_API` | `true` | Uses `js/modules/mock-adapter.js` for standalone frontend dev |
| `API_BASE_URL` | `'/api/v1'` | Base URL of the Python Flask REST API (e.g. `'http://localhost:5000/api/v1'`) |
| `REQUEST_TIMEOUT_MS` | `12000` | Fetch API timeout via `AbortController` |
| `FETCH_CREDENTIALS` | `'same-origin'` | Change to `'include'` for cross-origin HttpOnly session cookies |

In **mock dev mode**, click any role card on `index.html` to auto-fill a sample institutional email, then enter **any password with 6+ characters** to enter that role's dashboard.

To connect the **Python Flask + PostgreSQL** backend, set `USE_MOCK_API: false` and `API_BASE_URL` in `js/config.js`, and implement the endpoints documented in [`docs/API_INTEGRATION.md`](docs/API_INTEGRATION.md).

---

## Testing Checklist

1. **Syntax check (all JS files):** `node --check <file>`
2. **Local link check:** Confirm all HTML `src`/`href` paths resolve with 0 broken links.
3. **Interactive verification:**
   - Login validation, password toggle, forgot password modal, role selection, and logout.
   - Unauthenticated redirect and Student role restriction on Admin/Teacher pages.
   - Admin KPIs, chart toggles, Teachers modal, low-attendance alert, CSV export.
   - Teacher class/date switching, status marking, confirmation modal, duplicate-submit guard, history reload & edit.
   - Student read-only view, gauge calculation, status/subject/date filters, CSV download.
   - Student Management pagination, search, filters, Add validation, Edit modal, Delete confirmation modal, CSV export.
   - Responsive mobile viewport (`375px`) with slide-over navigation drawer and zero horizontal overflow.

---

## Known Limitations

- **No live backend yet:** Authentication, password reset emails, low-attendance alert delivery, and PostgreSQL persistence require the Flask backend (`USE_MOCK_API: false`).
- **Mock state scope:** Development mock state persists in `sessionStorage` per browser tab (resetting on tab close) and is not shared across browsers or devices.
- **External fonts:** Google Fonts (`Inter`, `Plus Jakarta Sans`) fall back gracefully to system sans-serif fonts when offline.
- **Frontend authorization disclaimer:** Route restrictions in `js/modules/auth.js` are for UX only; real RBAC must be enforced server-side in Flask.
