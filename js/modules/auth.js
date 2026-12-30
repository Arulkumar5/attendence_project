/* ==========================================================================
   AttendFlow — Authentication & Session Management Module
   --------------------------------------------------------------------------
   IMPORTANT SECURITY NOTE:
   Frontend route/role restrictions are for user experience only.
   Real authentication, session verification, and RBAC authorization MUST
   be enforced by the Python Flask backend on every API request.
   ========================================================================== */

(function (window) {
  'use strict';

  var Storage = window.AttendFlow.storage;
  var Api = window.AttendFlow.api;
  var Utils = window.AttendFlow.utils;
  var Data = window.AttendData;

  var PAGE_ACCESS = {
    'admin-dashboard': ['admin'],
    'teacher-dashboard': ['admin', 'teacher'],
    'student-dashboard': ['admin', 'student'],
    'student-management': ['admin'],
    'design-system': ['public'],
    'user-flow': ['public'],
    'wireframes': ['public'],
    'login': ['public']
  };

  function getRoleMeta(roleId) {
    return Data.ROLES.find(function (r) { return r.id === roleId; }) || Data.ROLES[0];
  }

  function isSessionValid(session) {
    if (!session || !session.user || !session.user.role) return false;
    if (session.expiresAt && Date.now() >= Number(session.expiresAt)) {
      return false;
    }
    return true;
  }

  function getCurrentSession() {
    var session = Storage.getSession();
    if (!session) return null;
    if (!isSessionValid(session)) {
      Storage.clearSession();
      return null;
    }
    return session;
  }

  function getCurrentUser() {
    var session = getCurrentSession();
    return session ? session.user : null;
  }

  function getRoleHomePath(roleId, fromPagesDir) {
    var meta = getRoleMeta(roleId);
    return (fromPagesDir ? '' : 'pages/') + meta.home;
  }

  function canAccessPage(pageId, roleId) {
    var allowed = PAGE_ACCESS[pageId];
    if (!allowed || allowed.indexOf('public') !== -1) return true;
    if (!roleId) return false;
    return allowed.indexOf(roleId) !== -1;
  }

  /**
   * Authenticates via Api.login (live Flask API or mock adapter).
   */
  function login(credentials) {
    return Api.login({
      email: credentials.email,
      password: credentials.password,
      role: credentials.role,
      remember_me: Boolean(credentials.rememberMe)
    }).then(function (res) {
      if (!res || !res.user || !res.user.role) {
        var err = new Error('Invalid authentication response from server.');
        err.status = 500;
        throw err;
      }
      var ttlMs = res.expires_in
        ? Number(res.expires_in) * 1000
        : (credentials.rememberMe ? window.AttendFlowConfig.REMEMBER_SESSION_DURATION_MS : window.AttendFlowConfig.SESSION_DURATION_MS);
      var roleMeta = getRoleMeta(res.user.role);
      var normalizedUser = Object.assign({}, res.user, {
        id: res.user.student_id || res.user.teacher_code || res.user.id,
        roleTitle: res.user.roleTitle || roleMeta.roleTitle,
        home: res.user.home || roleMeta.home
      });
      var session = {
        user: normalizedUser,
        accessToken: res.access_token || null,
        expiresAt: res.expires_at || (Date.now() + ttlMs),
        rememberMe: Boolean(credentials.rememberMe),
        mockMode: Boolean(res.mockMode)
      };
      Storage.saveSession(session, Boolean(credentials.rememberMe));
      return session;
    });
  }

  function logout(options) {
    var opts = options || {};
    var fromPagesDir = Boolean(opts.fromPagesDir);
    var reason = opts.reason || '';

    return Api.logout()
      .catch(function () { /* Always clear local session even if backend logout fails */ })
      .then(function () {
        Storage.clearSession();
        if (opts.toast) Storage.setPendingToast(opts.toast);
        var loginUrl = fromPagesDir ? '../index.html' : 'index.html';
        if (reason) loginUrl += '?reason=' + encodeURIComponent(reason);
        window.location.href = loginUrl;
      });
  }

  /**
   * Guard invoked before rendering workspace pages.
   * Redirects unauthenticated or expired sessions to login page,
   * and redirects unauthorized roles back to their own dashboard.
   */
  function enforcePageAccess(pageId) {
    var allowed = PAGE_ACCESS[pageId];
    if (!allowed || allowed.indexOf('public') !== -1) {
      return { allowed: true, session: getCurrentSession() };
    }

    var rawSession = Storage.getSession();
    var hasExpired = Boolean(rawSession && !isSessionValid(rawSession));
    var session = getCurrentSession();

    if (!session) {
      Storage.setPendingToast({
        type: 'warning',
        title: hasExpired ? 'Session expired' : 'Sign in required',
        description: hasExpired
          ? 'Your session has expired. Please sign in again to continue.'
          : 'Please sign in to access this workspace.'
      });
      var redirectTarget = Utils.safeRelativeUrl(pageId + '.html', 'admin-dashboard.html');
      window.location.replace('../index.html?reason=' + (hasExpired ? 'expired' : 'auth_required') + '&next=' + encodeURIComponent(redirectTarget));
      return { allowed: false, session: null };
    }

    if (!canAccessPage(pageId, session.user.role)) {
      var homeMeta = getRoleMeta(session.user.role);
      Storage.setPendingToast({
        type: 'error',
        title: 'Access restricted',
        description: homeMeta.label + ' accounts cannot open that page. Redirected to your workspace.'
      });
      window.location.replace(homeMeta.home);
      return { allowed: false, session: session };
    }

    return { allowed: true, session: session };
  }

  function switchPreviewRole(roleId) {
    var session = getCurrentSession();
    if (!session || !session.mockMode || session.user.role !== 'admin') {
      return false;
    }
    var meta = getRoleMeta(roleId);
    Storage.setPendingToast({
      type: 'info',
      title: 'Previewing ' + meta.label + ' view',
      description: 'Admin mock preview enabled. Use Sign Out to switch accounts properly.'
    });
    return true;
  }

  /* Wire global 401 handler from Fetch API layer */
  window.AttendFlow.onUnauthorized = function () {
    var inPagesDir = window.location.pathname.indexOf('/pages/') !== -1;
    if (document.body && document.body.dataset.page === 'login') return;
    logout({
      fromPagesDir: inPagesDir,
      reason: 'expired',
      toast: {
        type: 'warning',
        title: 'Session expired',
        description: 'Please sign in again to continue.'
      }
    });
  };

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.auth = {
    getRoleMeta: getRoleMeta,
    isSessionValid: isSessionValid,
    getCurrentSession: getCurrentSession,
    getCurrentUser: getCurrentUser,
    getRoleHomePath: getRoleHomePath,
    canAccessPage: canAccessPage,
    login: login,
    logout: logout,
    enforcePageAccess: enforcePageAccess,
    switchPreviewRole: switchPreviewRole
  };
})(window);
