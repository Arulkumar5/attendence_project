/* ==========================================================================
   AttendFlow — Development Mock Data Adapter
   --------------------------------------------------------------------------
   CLEARLY SEPARATED FROM PRODUCTION API LOGIC.
   Active ONLY when `window.AttendFlowConfig.USE_MOCK_API === true`.
   Simulated responses are flagged with `mockMode: true` and must never be
   presented as real backend authentication or PostgreSQL persistence.
   ========================================================================== */

(function (window) {
  'use strict';

  var Storage = window.AttendFlow.storage;
  var Data = window.AttendData;
  var Utils = window.AttendFlow.utils;
  var Config = window.AttendFlowConfig;

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function mockDelay(result, ms) {
    return new Promise(function (resolve) {
      window.setTimeout(function () {
        resolve(result);
      }, typeof ms === 'number' ? ms : 140);
    });
  }

  function mockError(status, code, message) {
    var err = new Error(message);
    err.name = 'ApiError';
    err.status = status;
    err.code = code;
    err.isMock = true;
    return Promise.reject(err);
  }

  function recalcDashboardStats(state) {
    var base = Data.ADMIN_STATS_BASE;
    var extra = state.students.length - Data.INITIAL_STUDENTS.length;
    var totalStudents = base.totalStudentsCampus + extra;
    var presentToday = base.presentToday + Math.max(0, extra);
    var absentToday = Math.max(0, base.absentToday);
    var attendanceRate = totalStudents > 0 ? Number(((presentToday / totalStudents) * 100).toFixed(1)) : 0;
    var atRiskCount = state.students.filter(function (s) { return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD; }).length;
    var extraTeachers = state.teachers.length - Data.INITIAL_TEACHERS.length;
    var totalTeachers = base.totalTeachers + extraTeachers;
    var activeTeachers = base.activeTeachersToday + Math.max(0, extraTeachers);
    var onLeaveTeachers = state.teachers.filter(function (t) { return t.status === 'On Leave'; }).length;

    return {
      totalStudents: totalStudents,
      directoryCount: state.students.length,
      departmentsCount: Data.DEPARTMENTS.length,
      totalTeachers: totalTeachers,
      activeTeachersToday: activeTeachers,
      teachersOnLeave: Math.max(base.teachersOnLeave, onLeaveTeachers),
      scheduledSessionsToday: base.scheduledSessionsToday,
      loggedSessionsToday: Math.min(base.scheduledSessionsToday, base.loggedSessionsToday + state.submissions.length),
      presentToday: presentToday,
      absentToday: absentToday,
      approvedLeavesToday: base.approvedLeavesToday,
      unexcusedAbsentToday: base.unexcusedAbsentToday,
      attendanceRate: attendanceRate,
      absentRate: totalStudents > 0 ? Number(((absentToday / totalStudents) * 100).toFixed(1)) : 0,
      atRiskCount: atRiskCount
    };
  }

  var MockAdapter = {
    login: function (payload) {
      var email = String(payload.email || '').trim().toLowerCase();
      var role = String(payload.role || 'admin').toLowerCase();
      var password = String(payload.password || '');

      if (!email || password.length < 6) {
        return mockError(401, 'INVALID_CREDENTIALS', 'Please enter a valid email and a password of at least 6 characters.');
      }

      var roleObj = Data.ROLES.find(function (r) { return r.id === role; });
      if (!roleObj) {
        return mockError(400, 'INVALID_ROLE', 'Unsupported role selected.');
      }

      var ttl = payload.remember_me ? Config.REMEMBER_SESSION_DURATION_MS : Config.SESSION_DURATION_MS;
      var user = {
        id: role === 'student' ? roleObj.studentId : (role === 'teacher' ? Data.TEACHER.id : 'ADM-0001'),
        name: email === roleObj.email.toLowerCase() ? roleObj.userName : email.split('@')[0].replace(/[._\-]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }),
        email: email,
        role: role,
        roleTitle: roleObj.roleTitle,
        home: roleObj.home
      };

      return mockDelay({
        mockMode: true,
        access_token: 'mock-dev-session-not-for-production',
        expires_at: Date.now() + ttl,
        user: user,
        message: 'Development mock session started. No backend authentication was performed.'
      }, 280);
    },

    logout: function () {
      return mockDelay({ mockMode: true, message: 'Mock session ended.' }, 60);
    },

    requestPasswordReset: function (email) {
      if (!email || String(email).indexOf('@') === -1) {
        return mockError(400, 'INVALID_EMAIL', 'Enter a valid institutional email address.');
      }
      return mockDelay({
        mockMode: true,
        email: String(email).trim(),
        message: 'Password reset flow simulated (mock mode — connect Flask mail service for real emails).'
      }, 200);
    },

    getAdminDashboard: function () {
      var state = Storage.loadState();
      return mockDelay({
        mockMode: true,
        stats: recalcDashboardStats(state),
        weeklyTrend: clone(Data.ADMIN_WEEKLY_DATA),
        monthlyTrend: clone(Data.ADMIN_MONTHLY_DATA),
        departments: clone(Data.DEPARTMENT_SUMMARY),
        activities: clone(state.activities.slice(0, 8))
      });
    },

    dispatchLowAttendanceAlerts: function () {
      var state = Storage.loadState();
      var atRisk = state.students.filter(function (s) { return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD; });
      if (atRisk.length > 0) {
        state.activities.unshift({
          id: 'act-' + Date.now(),
          actor: 'AttendFlow Alert',
          action: 'flagged low attendance for',
          target: atRisk.length + ' student' + (atRisk.length > 1 ? 's' : '') + ' below ' + Config.MIN_ATTENDANCE_THRESHOLD + '%',
          timestamp: 'Just now',
          status: 'alert',
          meta: 'Reminder notice simulated for: ' + atRisk.slice(0, 3).map(function (s) { return s.name; }).join(', ')
        });
        Storage.saveState(state);
      }
      return mockDelay({
        mockMode: true,
        notifiedCount: atRisk.length,
        students: atRisk.map(function (s) { return { id: s.id, name: s.name, rate: s.attendanceRate }; })
      });
    },

    getTeachers: function (filters) {
      var state = Storage.loadState();
      var q = String((filters && filters.search) || '').trim().toLowerCase();
      var list = state.teachers.filter(function (t) {
        return !q ||
          t.name.toLowerCase().indexOf(q) !== -1 ||
          t.id.toLowerCase().indexOf(q) !== -1 ||
          t.department.toLowerCase().indexOf(q) !== -1 ||
          t.email.toLowerCase().indexOf(q) !== -1;
      });
      return mockDelay({ mockMode: true, teachers: clone(list), total: state.teachers.length }, 80);
    },

    createTeacher: function (payload) {
      var state = Storage.loadState();
      var id = String(payload.id || '').trim().toUpperCase();
      if (state.teachers.some(function (t) { return t.id.toUpperCase() === id; })) {
        return mockError(409, 'DUPLICATE_ID', 'Faculty ID "' + id + '" already exists.');
      }
      var teacher = {
        id: id,
        name: String(payload.name || '').trim(),
        title: String(payload.title || 'Assistant Professor').trim(),
        department: String(payload.department || 'Computer Science').trim(),
        email: String(payload.email || '').trim(),
        office: String(payload.office || 'TBD').trim(),
        assignedClasses: Utils.safeNumber(payload.assignedClasses, 2),
        status: payload.status || 'Active',
        avatarTheme: 'avatar-indigo'
      };
      state.teachers.unshift(teacher);
      state.activities.unshift({
        id: 'act-' + Date.now(),
        actor: 'Admin Office',
        action: 'added faculty member',
        target: teacher.name + ' (' + teacher.id + ')',
        timestamp: 'Just now',
        status: 'added',
        meta: teacher.department + ' · ' + teacher.title
      });
      Storage.saveState(state);
      return mockDelay({ mockMode: true, teacher: clone(teacher) }, 120);
    },

    getStudents: function (filters) {
      var state = Storage.loadState();
      var f = filters || {};
      var q = String(f.search || '').trim().toLowerCase();
      var dept = f.department && f.department !== 'All' ? f.department : null;
      var year = f.year && f.year !== 'All' ? f.year : null;
      var status = f.status && f.status !== 'All' ? f.status : null;

      var filtered = state.students.filter(function (s) {
        var mQ = !q ||
          s.id.toLowerCase().indexOf(q) !== -1 ||
          s.name.toLowerCase().indexOf(q) !== -1 ||
          s.email.toLowerCase().indexOf(q) !== -1 ||
          String(s.rollNo || '').toLowerCase().indexOf(q) !== -1;
        var mD = !dept || s.department === dept;
        var mY = !year || s.year === year;
        var mS = !status || s.status === status;
        return mQ && mD && mY && mS;
      });

      return mockDelay({
        mockMode: true,
        items: clone(filtered),
        total: filtered.length,
        allTotal: state.students.length,
        summary: {
          total: state.students.length,
          active: state.students.filter(function (s) { return s.status === 'Active'; }).length,
          atRisk: state.students.filter(function (s) { return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD; }).length,
          avgRate: state.students.length
            ? Number((state.students.reduce(function (a, b) { return a + b.attendanceRate; }, 0) / state.students.length).toFixed(1))
            : 0
        }
      }, 60);
    },

    createStudent: function (student) {
      var state = Storage.loadState();
      var id = String(student.id || '').trim().toUpperCase();
      if (state.students.some(function (s) { return s.id.toUpperCase() === id; })) {
        return mockError(409, 'DUPLICATE_ID', 'Student ID "' + id + '" already exists in records.');
      }
      var yrNum = parseInt(student.year, 10) || 1;
      var record = {
        id: id,
        name: String(student.name || '').trim(),
        email: String(student.email || '').trim() || String(student.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '.') + '@college.edu',
        department: student.department,
        year: student.year,
        semester: 'Sem ' + (yrNum * 2),
        rollNo: String(student.rollNo || '').trim() || student.department.slice(0, 2).toUpperCase() + yrNum + '0-' + String(state.students.length + 1).padStart(2, '0'),
        mentor: student.mentor || 'Dr. Elena Rostova',
        attendanceRate: 100.0,
        presentDays: 1,
        absentDays: 0,
        leaveDays: 0,
        status: student.status || 'Active',
        avatarTheme: 'avatar-royal'
      };
      state.students.unshift(record);
      state.activities.unshift({
        id: 'act-' + Date.now(),
        actor: 'Admin Office',
        action: 'enrolled new student',
        target: record.name + ' (' + record.id + ')',
        timestamp: 'Just now',
        status: 'added',
        meta: record.department + ' · ' + record.year
      });
      Storage.saveState(state);
      return mockDelay({ mockMode: true, student: clone(record) }, 140);
    },

    updateStudent: function (studentId, patch) {
      var state = Storage.loadState();
      var idx = state.students.findIndex(function (s) { return s.id === studentId; });
      if (idx === -1) {
        return mockError(404, 'NOT_FOUND', 'Student record not found.');
      }
      var current = state.students[idx];
      var updated = Object.assign({}, current, {
        name: patch.name !== undefined ? String(patch.name).trim() : current.name,
        email: patch.email !== undefined ? String(patch.email).trim() : current.email,
        department: patch.department !== undefined ? patch.department : current.department,
        year: patch.year !== undefined ? patch.year : current.year,
        semester: patch.year !== undefined ? ('Sem ' + ((parseInt(patch.year, 10) || 1) * 2)) : current.semester,
        rollNo: patch.rollNo !== undefined ? String(patch.rollNo).trim() : current.rollNo,
        mentor: patch.mentor !== undefined ? String(patch.mentor).trim() : current.mentor,
        status: patch.status !== undefined ? patch.status : current.status
      });
      state.students[idx] = updated;
      state.activities.unshift({
        id: 'act-' + Date.now(),
        actor: 'Admin Office',
        action: 'updated student record',
        target: updated.name + ' (' + updated.id + ')',
        timestamp: 'Just now',
        status: 'completed',
        meta: updated.department + ' · ' + updated.year + ' · ' + updated.status
      });
      Storage.saveState(state);
      return mockDelay({ mockMode: true, student: clone(updated) }, 120);
    },

    deleteStudent: function (studentId) {
      var state = Storage.loadState();
      var target = state.students.find(function (s) { return s.id === studentId; });
      if (!target) {
        return mockError(404, 'NOT_FOUND', 'Student record not found.');
      }
      state.students = state.students.filter(function (s) { return s.id !== studentId; });
      state.activities.unshift({
        id: 'act-' + Date.now(),
        actor: 'Admin Office',
        action: 'removed student record',
        target: target.name + ' (' + target.id + ')',
        timestamp: 'Just now',
        status: 'alert',
        meta: target.department + ' · ' + target.year
      });
      Storage.saveState(state);
      return mockDelay({ mockMode: true, deletedId: studentId, student: clone(target) }, 120);
    },

    getTeacherOverview: function () {
      var state = Storage.loadState();
      return mockDelay({
        mockMode: true,
        teacher: clone(Data.TEACHER),
        classes: clone(Data.TEACHER_CLASSES),
        submissions: clone(state.submissions)
      }, 60);
    },

    submitAttendanceSession: function (payload) {
      var state = Storage.loadState();
      var cls = Data.TEACHER_CLASSES.find(function (c) { return c.id === payload.classId; }) || Data.TEACHER_CLASSES[0];
      var existingIdx = state.submissions.findIndex(function (s) {
        return s.classId === payload.classId && s.date === payload.date;
      });
      var isUpdate = existingIdx !== -1;
      var saved = {
        id: isUpdate ? state.submissions[existingIdx].id : ('ses-' + Date.now()),
        classId: payload.classId,
        classCode: cls.code,
        className: cls.name,
        date: payload.date,
        records: clone(payload.records || []),
        counts: clone(payload.counts),
        submittedAt: Utils.formatTimeNow(),
        updatedAt: new Date().toISOString()
      };

      if (isUpdate) {
        state.submissions[existingIdx] = saved;
      } else {
        state.submissions.unshift(saved);
      }

      state.activities.unshift({
        id: 'act-' + Date.now(),
        actor: Data.TEACHER.name,
        action: isUpdate ? 'updated attendance for' : 'submitted attendance for',
        target: cls.code + ' ' + cls.name,
        timestamp: 'Just now',
        status: isUpdate ? 'completed' : 'submitted',
        meta: saved.counts.present + ' Present · ' + saved.counts.absent + ' Absent · ' + saved.counts.leave + ' Leave (' + saved.date + ')'
      });
      Storage.saveState(state);

      return mockDelay({
        mockMode: true,
        isUpdate: isUpdate,
        session: clone(saved)
      }, 180);
    },

    getStudentDashboard: function (studentId) {
      var state = Storage.loadState();
      var student = state.students.find(function (s) { return s.id === studentId; }) || state.students[0];
      if (!student) {
        return mockError(404, 'NOT_FOUND', 'Student profile not found.');
      }
      var history = clone(Data.STUDENT_HISTORY);
      /* Append any recent attendance marks submitted by a teacher for this student */
      state.submissions.forEach(function (sub) {
        var rec = (sub.records || []).find(function (r) { return r.student_id === student.id; });
        if (rec) {
          var existing = history.findIndex(function (h) { return h.isoDate === sub.date && h.code === sub.classCode; });
          var entry = {
            isoDate: sub.date,
            date: Utils.formatDisplayDate(sub.date),
            day: Utils.formatShortWeekday(sub.date),
            code: sub.classCode,
            name: sub.className,
            faculty: Data.TEACHER.name,
            slot: (Data.TEACHER_CLASSES.find(function (c) { return c.id === sub.classId; }) || {}).timeSlot || 'Scheduled Slot',
            status: rec.status,
            remark: rec.remark || ''
          };
          if (existing !== -1) history[existing] = entry;
          else history.unshift(entry);
        }
      });

      return mockDelay({
        mockMode: true,
        student: clone(student),
        monthlyChart: clone(Data.STUDENT_MONTHLY_CHART),
        subjects: clone(Data.STUDENT_SUBJECTS),
        history: history
      }, 80);
    }
  };

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.mockAdapter = MockAdapter;
})(window);
