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
      return ApiService.post('auth/logout', {}, { skipAuthRedirect: true });
    },

    requestPasswordReset: function (email) {
      if (Config.USE_MOCK_API) return Mock.requestPasswordReset(email);
      return ApiService.post('auth/forgot-password', { email: email }, { skipAuth: true, skipAuthRedirect: true });
    },

    getAdminDashboard: function () {
      if (Config.USE_MOCK_API) return Mock.getAdminDashboard();
      return ApiService.get('dashboard/admin');
    },

    dispatchLowAttendanceAlerts: function () {
      if (Config.USE_MOCK_API) return Mock.dispatchLowAttendanceAlerts();
      return ApiService.post('notifications/low-attendance', {});
    },

    getTeachers: function (filters) {
      if (Config.USE_MOCK_API) return Mock.getTeachers(filters);
      return ApiService.get('teachers', filters);
    },

    createTeacher: function (teacher) {
      if (Config.USE_MOCK_API) return Mock.createTeacher(teacher);
      return ApiService.post('teachers', teacher);
    },

    fetchStudents: function (filters) {
      if (Config.USE_MOCK_API) return Mock.getStudents(filters);
      return ApiService.get('students', filters);
    },

    createStudent: function (student) {
      if (Config.USE_MOCK_API) return Mock.createStudent(student);
      return ApiService.post('students', student);
    },

    updateStudent: function (studentId, patch) {
      if (Config.USE_MOCK_API) return Mock.updateStudent(studentId, patch);
      return ApiService.patch('students/' + encodeURIComponent(studentId), patch);
    },

    deleteStudent: function (studentId) {
      if (Config.USE_MOCK_API) return Mock.deleteStudent(studentId);
      return ApiService.delete('students/' + encodeURIComponent(studentId));
    },

    getTeacherOverview: function () {
      if (Config.USE_MOCK_API) return Mock.getTeacherOverview();
      return ApiService.get('dashboard/teacher');
    },

    submitAttendance: function (sessionPayload) {
      if (Config.USE_MOCK_API) return Mock.submitAttendanceSession(sessionPayload);
      return ApiService.post('attendance/sessions', {
        class_id: sessionPayload.classId,
        date: sessionPayload.date,
        records: sessionPayload.records
      });
    },

    getStudentDashboard: function (studentId) {
      if (Config.USE_MOCK_API) return Mock.getStudentDashboard(studentId);
      return ApiService.get('dashboard/student/' + encodeURIComponent(studentId || 'me'));
    }
  };

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.api = ApiService;
  /* Backward-compatibility alias */
  window.AttendFlowAPI = ApiService;
})(window);
