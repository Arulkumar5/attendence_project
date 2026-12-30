/* ==========================================================================
   AttendFlow — Storage & Session Persistence Module
   Handles UI preferences, mock dev state, and auth session metadata safely.
   Never stores plaintext passwords or sensitive server secrets.
   ========================================================================== */

(function (window) {
  'use strict';

  var STATE_KEY = 'attendflow_app_state_v2';
  var SESSION_KEY = 'attendflow_session_v2';
  var PENDING_TOAST_KEY = 'attendflow_pending_toast_v1';

  function cloneArray(arr) {
    return JSON.parse(JSON.stringify(arr || []));
  }

  function createDefaultState() {
    var Data = window.AttendData;
    return {
      students: cloneArray(Data.INITIAL_STUDENTS),
      teachers: cloneArray(Data.INITIAL_TEACHERS),
      activities: cloneArray(Data.INITIAL_ACTIVITIES),
      submissions: [],
      sidebarCollapsed: false
    };
  }

  function loadState() {
    try {
      var raw = window.sessionStorage.getItem(STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students)) {
          if (!Array.isArray(parsed.teachers)) parsed.teachers = cloneArray(window.AttendData.INITIAL_TEACHERS);
          if (!Array.isArray(parsed.activities)) parsed.activities = cloneArray(window.AttendData.INITIAL_ACTIVITIES);
          if (!Array.isArray(parsed.submissions)) parsed.submissions = [];
          return parsed;
        }
      }
    } catch (e) { /* Storage unavailable */ }
    return createDefaultState();
  }

  function saveState(state) {
    try {
      window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) { /* Storage quota or disabled */ }
  }

  function resetMockState() {
    var fresh = createDefaultState();
    saveState(fresh);
    return fresh;
  }

  function saveSession(session, rememberMe) {
    clearSession();
    try {
      var payload = JSON.stringify(session);
      if (rememberMe) {
        window.localStorage.setItem(SESSION_KEY, payload);
      } else {
        window.sessionStorage.setItem(SESSION_KEY, payload);
      }
    } catch (e) { /* Ignore storage errors */ }
  }

  function getSession() {
    try {
      var raw = window.sessionStorage.getItem(SESSION_KEY) || window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var session = JSON.parse(raw);
      if (!session || typeof session !== 'object' || !session.user) return null;
      return session;
    } catch (e) {
      return null;
    }
  }

  function clearSession() {
    try { window.sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    try { window.localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }

  function setPendingToast(toast) {
    try {
      window.sessionStorage.setItem(PENDING_TOAST_KEY, JSON.stringify(toast));
    } catch (e) { /* ignore */ }
  }

  function consumePendingToast() {
    try {
      var raw = window.sessionStorage.getItem(PENDING_TOAST_KEY);
      if (!raw) return null;
      window.sessionStorage.removeItem(PENDING_TOAST_KEY);
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.storage = {
    loadState: loadState,
    saveState: saveState,
    resetMockState: resetMockState,
    saveSession: saveSession,
    getSession: getSession,
    clearSession: clearSession,
    setPendingToast: setPendingToast,
    consumePendingToast: consumePendingToast
  };
})(window);
