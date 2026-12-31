/* ==========================================================================
   AttendFlow — Centralized Fetch API Service Layer
   Prepared for Python Flask + PostgreSQL REST backend.
   Supports GET, POST, PUT, PATCH, DELETE, timeouts, auth headers,
   network/HTTP error normalization, and optional mock adapter fallback
   when `AttendFlowConfig.USE_MOCK_API` is explicitly set to `true`.
   ========================================================================== */

(function (window) {
  'use strict';

  var Config = window.AttendFlowConfig;
  var Storage = window.AttendFlow.storage;
  var Mock = window.AttendFlow.mockAdapter;

  var STATUS_MESSAGES = {
    400: 'Invalid request payload. Please review your input and try again.',
    401: 'Your session has expired or credentials are invalid. Please sign in again.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested resource was not found.',
    409: 'A conflict occurred — this record may already exist.',
    422: 'Validation failed. Please check the highlighted fields.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'An unexpected server error occurred. Please try again later.',
    502: 'Backend server is currently unavailable.',
    503: 'Service temporarily unavailable. Please try again shortly.'
  };

  function buildUrl(path, queryParams) {
    var base = String(Config.API_BASE_URL || '/api/v1').replace(/\/+$/, '');
    var cleanPath = String(path || '').replace(/^\/+/, '');
    var url = base + '/' + cleanPath;

    if (queryParams && typeof queryParams === 'object') {
      var params = new URLSearchParams();
      Object.keys(queryParams).forEach(function (key) {
        var val = queryParams[key];
        if (val !== undefined && val !== null && val !== '' && val !== 'All') {
          params.append(key, String(val));
        }
      });
      var qs = params.toString();
      if (qs) url += '?' + qs;
    }
    return url;
  }

  function createApiError(status, message, details) {
    var err = new Error(message || STATUS_MESSAGES[status] || 'Request failed.');
    err.name = 'ApiError';
    err.status = status || 0;
    err.details = details || null;
    return err;
  }

  function parseResponseBody(response) {
    var contentType = response.headers.get('content-type') || '';
    if (response.status === 204) return Promise.resolve(null);
    if (contentType.indexOf('application/json') !== -1) {
      return response.json().catch(function () {
        throw createApiError(response.status, 'Server returned malformed JSON.');
      });
    }
    return response.text().then(function (txt) {
      return txt ? { message: txt } : null;
    });
  }

  function onUnauthorized(error) {
    if (typeof window.AttendFlow.onUnauthorized === 'function') {
      window.AttendFlow.onUnauthorized(error);
    }
  }

  /**
   * Core Fetch wrapper with timeout, auth header, status handling & JSON validation.
   */
  function request(method, path, options) {
    var opts = options || {};
    var url = buildUrl(path, opts.query);
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutMs = opts.timeoutMs || Config.REQUEST_TIMEOUT_MS || 12000;
    var timeoutId = null;

    var headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
    if (opts.body !== undefined && !(opts.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    var session = Storage.getSession();
    if (session && session.accessToken && session.accessToken !== 'mock-dev-session-not-for-production' && !opts.skipAuth) {
      headers['Authorization'] = 'Bearer ' + session.accessToken;
    }

    var fetchOpts = {
      method: method.toUpperCase(),
      headers: headers,
      credentials: opts.credentials || Config.FETCH_CREDENTIALS || 'same-origin'
    };

    if (opts.body !== undefined) {
      fetchOpts.body = opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body);
    }

    if (controller) {
      fetchOpts.signal = controller.signal;
      timeoutId = window.setTimeout(function () {
        controller.abort();
      }, timeoutMs);
    }

    return window.fetch(url, fetchOpts)
      .then(function (response) {
        if (timeoutId) window.clearTimeout(timeoutId);
        return parseResponseBody(response).then(function (data) {
          if (!response.ok) {
            var serverMsg = data && (data.error || data.message || data.detail);
            var err = createApiError(
              response.status,
              typeof serverMsg === 'string' ? serverMsg : STATUS_MESSAGES[response.status],
              data
            );
            if (response.status === 401 && !opts.skipAuthRedirect) {
              onUnauthorized(err);
            }
            throw err;
          }
          return data;
        });
      })
      .catch(function (err) {
        if (timeoutId) window.clearTimeout(timeoutId);
        if (err && err.name === 'ApiError') throw err;
        if (err && err.name === 'AbortError') {
          throw createApiError(408, 'Request timed out after ' + Math.round(timeoutMs / 1000) + ' seconds.');
        }
        throw createApiError(0, 'Unable to reach the AttendFlow server. Check your network connection or API configuration.');
      });
  }

  function mapStudent(s) {
    if (!s) return null;
    return {
      id: s.student_id || s.id,
      dbId: s.id,
      name: s.name,
      email: s.email,
      department: s.department,
      year: s.year,
      semester: s.semester || 'Sem 2',
      rollNo: s.roll_no || s.rollNo || '',
      mentor: s.mentor || 'Dr. Elena Rostova',
      attendanceRate: Number(s.attendance_rate !== undefined ? s.attendance_rate : (s.attendanceRate || 0)),
      presentDays: Number(s.present_days !== undefined ? s.present_days : (s.presentDays || 0)),
      absentDays: Number(s.absent_days !== undefined ? s.absent_days : (s.absentDays || 0)),
      leaveDays: Number(s.leave_days !== undefined ? s.leave_days : (s.leaveDays || 0)),
      status: s.status || 'Active',
      avatarTheme: s.avatar_theme || s.avatarTheme || 'avatar-royal'
    };
  }

  function mapTeacher(t) {
    if (!t) return null;
    return {
      id: t.teacher_code || t.id,
      name: t.name,
      title: t.title || 'Faculty',
      department: t.department,
      email: t.email,
      office: t.office || 'TBD',
      assignedClasses: Number(t.classes_count !== undefined ? t.classes_count : (t.assignedClasses || 0)),
      status: t.status || 'Active',
      avatarTheme: 'avatar-indigo'
    };
  }

  function mapClass(c) {
    if (!c) return null;
    return {
      id: c.class_code || c.id,
      code: c.code,
      name: c.name,
      department: c.department,
      year: c.year,
      semester: c.semester || '',
      room: c.room || 'TBD',
      timeSlot: c.time_slot || c.timeSlot || 'Scheduled Slot',
      teacherCode: c.teacher_code || null,
      teacherName: c.teacher_name || null
    };
  }

  function mapSession(s) {
    if (!s) return null;
    return {
      id: s.id,
      classId: s.class_id,
      classCode: s.class_code,
      className: s.class_name,
      department: s.department,
      date: s.date,
      markedBy: s.marked_by,
      submittedAt: s.submitted_at
        ? new Date(s.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      updatedAt: s.updated_at,
      counts: s.counts || { present: 0, absent: 0, leave: 0, total: 0 },
      records: s.records || []
    };
  }

  var ApiService = {
    get baseUrl() { return Config.API_BASE_URL; },
    get isMockMode() { return Boolean(Config.USE_MOCK_API); },

    get: function (path, query, opts) { return request('GET', path, Object.assign({}, opts, { query: query })); },
    post: function (path, body, opts) { return request('POST', path, Object.assign({}, opts, { body: body })); },
    put: function (path, body, opts) { return request('PUT', path, Object.assign({}, opts, { body: body })); },
    patch: function (path, body, opts) { return request('PATCH', path, Object.assign({}, opts, { body: body })); },
    delete: function (path, opts) { return request('DELETE', path, opts); },

    /* Domain Endpoints (automatically routed to MockAdapter in dev mock mode) */
    login: function (payload) {
      if (Config.USE_MOCK_API) return Mock.login(payload);
      return ApiService.post('auth/login', payload, { skipAuth: true, skipAuthRedirect: true });
    },

    logout: function () {
      if (Config.USE_MOCK_API) return Mock.logout();
      return Promise.resolve({ message: 'Signed out.' });
    },

    requestPasswordReset: function (email) {
      if (Config.USE_MOCK_API) return Mock.requestPasswordReset(email);
      return Promise.resolve({
        email: String(email || '').trim(),
        message: 'Please contact your campus IT administrator to reset your password.'
      });
    },

    getAdminDashboard: function () {
      if (Config.USE_MOCK_API) return Mock.getAdminDashboard();
      return Promise.all([
        ApiService.get('attendance/summary'),
        ApiService.get('students', { limit: 500 }),
        ApiService.get('teachers'),
        ApiService.get('classes')
      ]).then(function (results) {
        var overview = results[0] || {};
        var students = (results[1] || []).map(mapStudent);
        var teachers = results[2] || [];
        var classes = results[3] || [];
        var present = Number(overview.present_on_date || 0);
        var absent = Number(overview.absent_on_date || 0);
        var leave = Number(overview.leave_on_date || 0);
        var totalOnDate = present + absent + leave;
        var absentRate = totalOnDate > 0 ? Number(((absent / totalOnDate) * 100).toFixed(1)) : 0;

        var stats = {
          totalStudents: Number(overview.total_students || students.length),
          directoryCount: students.length,
          departmentsCount: (overview.department_summary || []).length || 1,
          totalTeachers: Number(overview.total_teachers || teachers.length),
          activeTeachersToday: Number(overview.total_teachers || teachers.length),
          teachersOnLeave: 0,
          scheduledSessionsToday: Number(overview.total_classes || classes.length),
          loggedSessionsToday: Number(overview.sessions_on_date || 0),
          presentToday: present,
          absentToday: absent,
          approvedLeavesToday: leave,
          unexcusedAbsentToday: absent,
          attendanceRate: Number(overview.attendance_rate || 0),
          absentRate: absentRate,
          atRiskCount: Number(overview.at_risk_students || 0)
        };

        var recent = (overview.recent_sessions || []).map(mapSession);
        var activities = recent.map(function (s) {
          return {
            id: 'ses-' + s.id,
            actor: s.markedBy || 'Faculty',
            action: 'submitted attendance for',
            target: s.classCode + ' ' + s.className,
            timestamp: s.date,
            status: 'submitted',
            meta: s.counts.present + ' Present · ' + s.counts.absent + ' Absent · ' + s.counts.leave + ' Leave'
          };
        });

        var fallbackTrend = window.AttendData ? window.AttendData.ADMIN_WEEKLY_DATA : [];
        var fallbackMonthly = window.AttendData ? window.AttendData.ADMIN_MONTHLY_DATA : [];

        return {
          stats: stats,
          weeklyTrend: fallbackTrend,
          monthlyTrend: fallbackMonthly,
          departments: overview.department_summary || [],
          activities: activities
        };
      });
    },

    dispatchLowAttendanceAlerts: function () {
      if (Config.USE_MOCK_API) return Mock.dispatchLowAttendanceAlerts();
      return ApiService.get('students', { limit: 500 }).then(function (list) {
        var atRisk = (list || []).map(mapStudent).filter(function (s) {
          return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD;
        });
        return {
          notifiedCount: atRisk.length,
          students: atRisk.map(function (s) { return { id: s.id, name: s.name, rate: s.attendanceRate }; })
        };
      });
    },

    getTeachers: function (filters) {
      if (Config.USE_MOCK_API) return Mock.getTeachers(filters);
      return ApiService.get('teachers').then(function (list) {
        var mapped = (list || []).map(mapTeacher);
        var q = String((filters && filters.search) || '').trim().toLowerCase();
        var filtered = !q ? mapped : mapped.filter(function (t) {
          return t.name.toLowerCase().indexOf(q) !== -1 ||
            t.id.toLowerCase().indexOf(q) !== -1 ||
            t.department.toLowerCase().indexOf(q) !== -1 ||
            t.email.toLowerCase().indexOf(q) !== -1;
        });
        return { teachers: filtered, total: mapped.length };
      });
    },

    createTeacher: function (teacher) {
      if (Config.USE_MOCK_API) return Mock.createTeacher(teacher);
      return ApiService.post('teachers', {
        teacher_code: teacher.id,
        name: teacher.name,
        title: teacher.title || 'Assistant Professor',
        department: teacher.department || 'Computer Science',
        email: teacher.email,
        office: teacher.office || 'TBD'
      }).then(function (t) {
        return { teacher: mapTeacher(t) };
      });
    },

    fetchStudents: function (filters) {
      if (Config.USE_MOCK_API) return Mock.getStudents(filters);
      return ApiService.get('students', Object.assign({ limit: 500 }, filters || {})).then(function (list) {
        var items = (list || []).map(mapStudent);
        var avgRate = items.length
          ? Number((items.reduce(function (a, b) { return a + b.attendanceRate; }, 0) / items.length).toFixed(1))
          : 0;
        return {
          items: items,
          total: items.length,
          allTotal: items.length,
          summary: {
            total: items.length,
            active: items.filter(function (s) { return s.status === 'Active'; }).length,
            atRisk: items.filter(function (s) { return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD; }).length,
            avgRate: avgRate
          }
        };
      });
    },

    createStudent: function (student) {
      if (Config.USE_MOCK_API) return Mock.createStudent(student);
      var payload = {
        student_id: student.id,
        name: student.name,
        department: student.department,
        year: student.year,
        status: student.status || 'Active'
      };
      if (student.email) payload.email = student.email;
      if (student.rollNo) payload.roll_no = student.rollNo;
      if (student.mentor) payload.mentor = student.mentor;
      return ApiService.post('students', payload).then(function (s) {
        return { student: mapStudent(s) };
      });
    },

    updateStudent: function (studentId, patch) {
      if (Config.USE_MOCK_API) return Mock.updateStudent(studentId, patch);
      var payload = {};
      if (patch.name !== undefined) payload.name = patch.name;
      if (patch.email !== undefined && patch.email !== '') payload.email = patch.email;
      if (patch.department !== undefined) payload.department = patch.department;
      if (patch.year !== undefined) payload.year = patch.year;
      if (patch.rollNo !== undefined && patch.rollNo !== '') payload.roll_no = patch.rollNo;
      if (patch.mentor !== undefined && patch.mentor !== '') payload.mentor = patch.mentor;
      if (patch.status !== undefined) payload.status = patch.status;
      return ApiService.patch('students/' + encodeURIComponent(studentId), payload).then(function (s) {
        return { student: mapStudent(s) };
      });
    },

    deleteStudent: function (studentId) {
      if (Config.USE_MOCK_API) return Mock.deleteStudent(studentId);
      return ApiService.delete('students/' + encodeURIComponent(studentId)).then(function () {
        return { deletedId: studentId };
      });
    },

    getTeacherOverview: function () {
      if (Config.USE_MOCK_API) return Mock.getTeacherOverview();
      var session = Storage.getSession();
      var isTeacher = session && session.user && session.user.role === 'teacher';
      var profilePromise = isTeacher
        ? ApiService.get('teachers/me')
        : ApiService.get('auth/me').then(function (u) {
            return {
              teacher_code: u.teacher_code || 'ADM-0001',
              name: u.name,
              title: 'Administrator',
              department: 'All Departments',
              email: u.email
            };
          });
      return Promise.all([
        profilePromise,
        ApiService.get('classes', { mine: isTeacher }),
        ApiService.get('attendance/sessions', { limit: 50 })
      ]).then(function (results) {
        var t = mapTeacher(results[0]);
        var classes = (results[1] || []).map(mapClass);
        var submissions = (results[2] || []).map(mapSession);
        return {
          teacher: t,
          classes: classes,
          submissions: submissions
        };
      });
    },

    submitAttendance: function (sessionPayload) {
      if (Config.USE_MOCK_API) return Mock.submitAttendanceSession(sessionPayload);
      return ApiService.post('attendance/sessions', {
        class_id: sessionPayload.classId,
        date: sessionPayload.date,
        records: sessionPayload.records
      }).then(function (s) {
        return {
          isUpdate: false,
          session: mapSession(s)
        };
      });
    },

    getStudentDashboard: function (studentId) {
      if (Config.USE_MOCK_API) return Mock.getStudentDashboard(studentId);
      var session = Storage.getSession();
      var sessionUser = session && session.user;
      var target = (!studentId || studentId === 'me') ? 'me' : studentId;
      var endpoint = (target === 'me' || (sessionUser && sessionUser.role === 'student' && sessionUser.id === target))
        ? 'attendance/me'
        : 'attendance/students/' + encodeURIComponent(target);
      return ApiService.get(endpoint).then(function (data) {
        var student = mapStudent(data.student);
        var history = (data.history || []).map(function (h) {
          return {
            isoDate: h.date,
            date: h.date,
            day: h.day,
            code: h.code,
            name: h.name,
            faculty: h.faculty || 'Faculty',
            slot: h.slot || 'Scheduled Slot',
            status: h.status,
            remark: h.remark || ''
          };
        });
        return {
          student: student,
          monthlyChart: data.monthly || [],
          subjects: data.subjects || [],
          history: history
        };
      });
    }
  };

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.api = ApiService;
  /* Backward-compatibility alias */
  window.AttendFlowAPI = ApiService;
})(window);
