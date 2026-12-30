/* ==========================================================================
   AttendFlow — Sample Data & Future Flask REST API Layer
   --------------------------------------------------------------------------
   NOTE FOR BACKEND TEAM (Python + Flask + PostgreSQL):
   All data in this file is static sample data for UI/UX demonstration.
   Authentication and database persistence are NOT implemented yet.
   Replace the stub calls inside `window.AttendFlowAPI` with real fetch()
   requests once Flask endpoints are live.
   ========================================================================== */

(function (window) {
  'use strict';

  /* ------------------------------------------------------------------
     API Configuration Stub (Flask + PostgreSQL Integration)
     ------------------------------------------------------------------ */
  var API_BASE_URL = '/api/v1'; // e.g. http://localhost:5000/api/v1

  window.AttendFlowAPI = {
    baseUrl: API_BASE_URL,

    /**
     * TODO: Connect to Flask POST /api/v1/auth/login
     * Expected JSON body: { email, password, role, remember_me }
     * Expected response:  { access_token, user: { id, name, email, role } }
     */
    login: function (payload) {
      return Promise.resolve({
        demoMode: true,
        message: 'Demo mode only — no real authentication performed.',
        payload: payload
      });
    },

    /**
     * TODO: Connect to Flask GET /api/v1/students?search=&department=&year=&status=
     */
    fetchStudents: function (filters) {
      // return fetch(API_BASE_URL + '/students?' + new URLSearchParams(filters)).then(r => r.json());
      return Promise.resolve({ demoMode: true, filters: filters || {} });
    },

    /**
     * TODO: Connect to Flask POST /api/v1/students
     * Expected JSON body: { student_id, name, email, department, year }
     */
    createStudent: function (student) {
      // return fetch(API_BASE_URL + '/students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(student) });
      return Promise.resolve({ demoMode: true, student: student });
    },

    /**
     * TODO: Connect to Flask DELETE /api/v1/students/<student_id>
     */
    deleteStudent: function (studentId) {
      // return fetch(API_BASE_URL + '/students/' + encodeURIComponent(studentId), { method: 'DELETE' });
      return Promise.resolve({ demoMode: true, studentId: studentId });
    },

    /**
     * TODO: Connect to Flask POST /api/v1/attendance/sessions
     * Expected JSON body: { class_id, date, records: [{ student_id, status, remark }] }
     */
    submitAttendance: function (sessionPayload) {
      // return fetch(API_BASE_URL + '/attendance/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sessionPayload) });
      return Promise.resolve({ demoMode: true, sessionPayload: sessionPayload });
    }
  };

  /* ------------------------------------------------------------------
     Static Sample Data (Matches the React UI/UX Prototype)
     ------------------------------------------------------------------ */
  window.AttendData = {
    DEMO_PASSWORD: 'AttendFlow@2026',

    ROLES: [
      { id: 'admin', label: 'Admin', desc: 'Operations & analytics', email: 'admin@attendflow.edu', userName: 'Sarah Jenkins', roleTitle: 'System Admin', icon: 'shield-check', home: 'admin-dashboard.html' },
      { id: 'teacher', label: 'Teacher', desc: 'Mark class attendance', email: 'elena.rostova@attendflow.edu', userName: 'Dr. Elena Rostova', roleTitle: 'Faculty · CS', icon: 'clipboard-check', home: 'teacher-dashboard.html' },
      { id: 'student', label: 'Student', desc: 'Track personal record', email: 'aarav.sharma@college.edu', userName: 'Aarav Sharma', roleTitle: 'CS · 3rd Year', icon: 'graduation-cap', home: 'student-dashboard.html' }
    ],

    DEPARTMENTS: [
      'Computer Science',
      'Electronics',
      'Mechanical',
      'Civil',
      'Data Science',
      'Information Tech'
    ],

    ACADEMIC_YEARS: ['1st Year', '2nd Year', '3rd Year', '4th Year'],

    TEACHER: {
      id: 'FAC-1042',
      name: 'Dr. Elena Rostova',
      title: 'Associate Professor',
      department: 'Computer Science',
      email: 'elena.rostova@attendflow.edu',
      office: 'Block C · Room 314',
      classesToday: 4,
      completedToday: 2,
      avgClassRate: 91.4
    },

    TEACHER_CLASSES: [
      { id: 'cls-cs301', code: 'CS-301', name: 'Data Structures & Algorithms', department: 'Computer Science', year: '3rd Year', room: 'LH-204', timeSlot: '09:30 AM – 10:30 AM' },
      { id: 'cls-cs402', code: 'CS-402', name: 'Applied Machine Learning', department: 'Data Science', year: '4th Year', room: 'Lab-03', timeSlot: '11:00 AM – 12:30 PM' },
      { id: 'cls-cs204', code: 'CS-204', name: 'Database Management Systems', department: 'Information Tech', year: '2nd Year', room: 'LH-112', timeSlot: '02:00 PM – 03:00 PM' },
      { id: 'cls-cs305', code: 'CS-305', name: 'Operating Systems Lab', department: 'Computer Science', year: '3rd Year', room: 'SysLab-01', timeSlot: '03:30 PM – 05:00 PM' }
    ],

    INITIAL_STUDENTS: [
      { id: 'STU-2026-001', name: 'Aarav Sharma', email: 'aarav.sharma@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 91.2, presentDays: 104, absentDays: 7, leaveDays: 3, status: 'Active', avatarTheme: 'avatar-royal', rollNo: 'CS301-01', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-002', name: 'Maya Patel', email: 'maya.patel@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 96.5, presentDays: 110, absentDays: 2, leaveDays: 2, status: 'Active', avatarTheme: 'avatar-emerald', rollNo: 'CS301-02', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-003', name: 'Rohan Verma', email: 'rohan.verma@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 71.1, presentDays: 81, absentDays: 27, leaveDays: 6, status: 'At Risk', avatarTheme: 'avatar-rose', rollNo: 'CS301-03', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-004', name: 'Sofia Chen', email: 'sofia.chen@college.edu', department: 'Data Science', year: '4th Year', semester: 'Sem 8', attendanceRate: 94.7, presentDays: 108, absentDays: 4, leaveDays: 2, status: 'Active', avatarTheme: 'avatar-indigo', rollNo: 'DS402-11', mentor: 'Prof. Marcus Lee' },
      { id: 'STU-2026-005', name: "Liam O'Connor", email: 'liam.oconnor@college.edu', department: 'Electronics', year: '2nd Year', semester: 'Sem 4', attendanceRate: 83.3, presentDays: 95, absentDays: 15, leaveDays: 4, status: 'Active', avatarTheme: 'avatar-sky', rollNo: 'EC204-08', mentor: 'Dr. Priya Nair' },
      { id: 'STU-2026-006', name: 'Ananya Reddy', email: 'ananya.reddy@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 89.5, presentDays: 102, absentDays: 8, leaveDays: 4, status: 'Active', avatarTheme: 'avatar-violet', rollNo: 'CS301-06', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-007', name: 'Kabir Mehta', email: 'kabir.mehta@college.edu', department: 'Mechanical', year: '2nd Year', semester: 'Sem 4', attendanceRate: 68.4, presentDays: 78, absentDays: 30, leaveDays: 6, status: 'At Risk', avatarTheme: 'avatar-amber', rollNo: 'ME202-19', mentor: 'Prof. David Brooks' },
      { id: 'STU-2026-008', name: 'Diya Kapoor', email: 'diya.kapoor@college.edu', department: 'Information Tech', year: '1st Year', semester: 'Sem 2', attendanceRate: 92.1, presentDays: 105, absentDays: 6, leaveDays: 3, status: 'Active', avatarTheme: 'avatar-royal', rollNo: 'IT101-14', mentor: 'Dr. Hana Sato' },
      { id: 'STU-2026-009', name: 'Noah Alvarez', email: 'noah.alvarez@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 86.0, presentDays: 98, absentDays: 11, leaveDays: 5, status: 'On Leave', avatarTheme: 'avatar-sky', rollNo: 'CS301-09', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-010', name: 'Ishita Banerjee', email: 'ishita.b@college.edu', department: 'Data Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 95.6, presentDays: 109, absentDays: 3, leaveDays: 2, status: 'Active', avatarTheme: 'avatar-emerald', rollNo: 'DS305-04', mentor: 'Prof. Marcus Lee' },
      { id: 'STU-2026-011', name: 'Ethan Brooks', email: 'ethan.brooks@college.edu', department: 'Civil', year: '4th Year', semester: 'Sem 8', attendanceRate: 78.9, presentDays: 90, absentDays: 19, leaveDays: 5, status: 'Active', avatarTheme: 'avatar-indigo', rollNo: 'CE401-22', mentor: 'Dr. Robert Kim' },
      { id: 'STU-2026-012', name: 'Zara Siddiqui', email: 'zara.siddiqui@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 93.0, presentDays: 106, absentDays: 5, leaveDays: 3, status: 'Active', avatarTheme: 'avatar-violet', rollNo: 'CS301-12', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-013', name: 'Arjun Desai', email: 'arjun.desai@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 88.6, presentDays: 101, absentDays: 10, leaveDays: 3, status: 'Active', avatarTheme: 'avatar-royal', rollNo: 'CS301-13', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-014', name: 'Chloe Martin', email: 'chloe.martin@college.edu', department: 'Electronics', year: '1st Year', semester: 'Sem 2', attendanceRate: 73.7, presentDays: 84, absentDays: 24, leaveDays: 6, status: 'At Risk', avatarTheme: 'avatar-rose', rollNo: 'EC102-07', mentor: 'Dr. Priya Nair' },
      { id: 'STU-2026-015', name: 'Vikram Joshi', email: 'vikram.joshi@college.edu', department: 'Computer Science', year: '3rd Year', semester: 'Sem 6', attendanceRate: 90.4, presentDays: 103, absentDays: 8, leaveDays: 3, status: 'Active', avatarTheme: 'avatar-emerald', rollNo: 'CS301-15', mentor: 'Dr. Elena Rostova' },
      { id: 'STU-2026-016', name: 'Neha Kulkarni', email: 'neha.k@college.edu', department: 'Information Tech', year: '2nd Year', semester: 'Sem 4', attendanceRate: 97.4, presentDays: 111, absentDays: 2, leaveDays: 1, status: 'Active', avatarTheme: 'avatar-indigo', rollNo: 'IT206-03', mentor: 'Dr. Hana Sato' }
    ],

    ADMIN_WEEKLY_DATA: [
      { label: 'Mon', present: 2248, absent: 184, leave: 48 },
      { label: 'Tue', present: 2292, absent: 142, leave: 46 },
      { label: 'Wed', present: 2218, absent: 210, leave: 52 },
      { label: 'Thu', present: 2305, absent: 136, leave: 39 },
      { label: 'Fri', present: 2170, absent: 248, leave: 62 },
      { label: 'Sat', present: 1960, absent: 312, leave: 44 }
    ],

    ADMIN_MONTHLY_DATA: [
      { label: 'Jul', present: 2180, absent: 240, leave: 60 },
      { label: 'Aug', present: 2235, absent: 196, leave: 49 },
      { label: 'Sep', present: 2274, absent: 162, leave: 44 },
      { label: 'Oct', present: 2195, absent: 228, leave: 57 },
      { label: 'Nov', present: 2260, absent: 170, leave: 50 },
      { label: 'Dec', present: 2218, absent: 204, leave: 58 }
    ],

    DEPARTMENT_SUMMARY: [
      { name: 'Computer Science', students: 624, rate: 92.4, trend: '+1.8%' },
      { name: 'Data Science', students: 380, rate: 94.1, trend: '+2.3%' },
      { name: 'Information Tech', students: 412, rate: 90.8, trend: '+0.9%' },
      { name: 'Electronics', students: 458, rate: 86.2, trend: '-1.2%' },
      { name: 'Mechanical', students: 344, rate: 82.9, trend: '-2.1%' },
      { name: 'Civil', students: 262, rate: 85.4, trend: '+0.5%' }
    ],

    INITIAL_ACTIVITIES: [
      { id: 'act-1', actor: 'Dr. Elena Rostova', action: 'submitted attendance for', target: 'CS-301 Data Structures', timestamp: '12 mins ago', status: 'submitted', meta: '54 Present · 4 Absent · 2 Leave' },
      { id: 'act-2', actor: 'Prof. Marcus Lee', action: 'updated leave remark in', target: 'DS-402 Applied ML', timestamp: '38 mins ago', status: 'completed', meta: 'Approved medical leave for 1 student' },
      { id: 'act-3', actor: 'Admin Office', action: 'enrolled new student', target: 'Neha Kulkarni (IT-206)', timestamp: '1 hour ago', status: 'added', meta: 'Assigned to Information Tech · 2nd Year' },
      { id: 'act-4', actor: 'AttendFlow Alert', action: 'flagged low attendance for', target: '3 students below 75%', timestamp: '2 hours ago', status: 'alert', meta: 'Automated threshold notice dispatched' },
      { id: 'act-5', actor: 'Dr. Priya Nair', action: 'submitted attendance for', target: 'EC-204 Digital Circuits', timestamp: '3 hours ago', status: 'submitted', meta: '48 Present · 7 Absent · 1 Leave' }
    ],

    STUDENT_MONTHLY_CHART: [
      { label: 'Jul', present: 20, absent: 2, leave: 0 },
      { label: 'Aug', present: 21, absent: 1, leave: 1 },
      { label: 'Sep', present: 19, absent: 1, leave: 1 },
      { label: 'Oct', present: 18, absent: 2, leave: 0 },
      { label: 'Nov', present: 16, absent: 1, leave: 1 },
      { label: 'Dec', present: 10, absent: 0, leave: 0 }
    ],

    STUDENT_SUBJECTS: [
      { code: 'CS-301', name: 'Data Structures & Algorithms', attended: 27, total: 29, percentage: 93.1 },
      { code: 'CS-302', name: 'Computer Networks', attended: 22, total: 25, percentage: 88.0 },
      { code: 'CS-304', name: 'Software Engineering', attended: 20, total: 21, percentage: 95.2 },
      { code: 'CS-305', name: 'Operating Systems Lab', attended: 18, total: 20, percentage: 90.0 },
      { code: 'CS-308', name: 'Theory of Computation', attended: 17, total: 19, percentage: 89.5 }
    ],

    STUDENT_HISTORY: [
      { date: 'Dec 30, 2026', day: 'Wed', code: 'CS-301', name: 'Data Structures & Algorithms', faculty: 'Dr. Elena Rostova', slot: '09:30 AM – 10:30 AM', status: 'present', remark: '' },
      { date: 'Dec 29, 2026', day: 'Tue', code: 'CS-302', name: 'Computer Networks', faculty: 'Prof. Adrian Hayes', slot: '11:00 AM – 12:00 PM', status: 'present', remark: '' },
      { date: 'Dec 28, 2026', day: 'Mon', code: 'CS-305', name: 'Operating Systems Lab', faculty: 'Dr. Elena Rostova', slot: '03:30 PM – 05:00 PM', status: 'leave', remark: 'Inter-college hackathon travel' },
      { date: 'Dec 26, 2026', day: 'Sat', code: 'CS-308', name: 'Theory of Computation', faculty: 'Prof. Marcus Lee', slot: '10:00 AM – 11:00 AM', status: 'present', remark: '' },
      { date: 'Dec 24, 2026', day: 'Thu', code: 'CS-304', name: 'Software Engineering', faculty: 'Dr. Hana Sato', slot: '02:00 PM – 03:00 PM', status: 'present', remark: '' },
      { date: 'Dec 22, 2026', day: 'Tue', code: 'CS-302', name: 'Computer Networks', faculty: 'Prof. Adrian Hayes', slot: '11:00 AM – 12:00 PM', status: 'absent', remark: 'Unexcused absence' },
      { date: 'Dec 21, 2026', day: 'Mon', code: 'CS-301', name: 'Data Structures & Algorithms', faculty: 'Dr. Elena Rostova', slot: '09:30 AM – 10:30 AM', status: 'present', remark: '' },
      { date: 'Dec 19, 2026', day: 'Sat', code: 'CS-305', name: 'Operating Systems Lab', faculty: 'Dr. Elena Rostova', slot: '03:30 PM – 05:00 PM', status: 'present', remark: '' },
      { date: 'Dec 17, 2026', day: 'Thu', code: 'CS-308', name: 'Theory of Computation', faculty: 'Prof. Marcus Lee', slot: '10:00 AM – 11:00 AM', status: 'absent', remark: 'Health checkup' },
      { date: 'Dec 16, 2026', day: 'Wed', code: 'CS-304', name: 'Software Engineering', faculty: 'Dr. Hana Sato', slot: '02:00 PM – 03:00 PM', status: 'present', remark: '' }
    ]
  };
})(window);
