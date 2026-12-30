/* ==========================================================================
   AttendFlow — Runtime Frontend Configuration
   --------------------------------------------------------------------------
   Configure backend integration here. Never place API secrets, private keys,
   database credentials, or hardcoded passwords in this file.
   ========================================================================== */

(function (window) {
  'use strict';

  var DEFAULT_CONFIG = {
    APP_NAME: 'AttendFlow',
    ACADEMIC_YEAR: '2026–27',
    MIN_ATTENDANCE_THRESHOLD: 75,

    /**
     * FastAPI REST API Base URL (e.g. 'http://127.0.0.1:8000/api/v1' or '/api/v1').
     * Can be overridden before this script loads via `window.ATTENDFLOW_API_BASE_URL`.
     */
    API_BASE_URL: window.ATTENDFLOW_API_BASE_URL || 'http://127.0.0.1:8000/api/v1',

    /**
     * Development Mock Data Adapter toggle.
     * - true:  Uses clearly separated client-side mock data (no backend required).
     * - false: Sends real Fetch API requests to the FastAPI + Supabase PostgreSQL backend.
     *
     * Can be overridden before this script loads via `window.ATTENDFLOW_USE_MOCK_API`.
     */
    USE_MOCK_API: typeof window.ATTENDFLOW_USE_MOCK_API === 'boolean'
      ? window.ATTENDFLOW_USE_MOCK_API
      : false,

    /** Request timeout in milliseconds */
    REQUEST_TIMEOUT_MS: 12000,

    /** Default credentials mode for Fetch API ('same-origin' or 'include') */
    FETCH_CREDENTIALS: 'same-origin',

    /** Session TTL for client-side UX expiry tracking (milliseconds) */
    SESSION_DURATION_MS: 8 * 60 * 60 * 1000,        // 8 hours standard
    REMEMBER_SESSION_DURATION_MS: 7 * 24 * 60 * 60 * 1000, // 7 days remembered

    /** Default pagination size for directory tables */
    STUDENTS_PAGE_SIZE: 8,

    /** Debounce delay (ms) for search inputs */
    SEARCH_DEBOUNCE_MS: 180
  };

  window.AttendFlowConfig = Object.freeze(DEFAULT_CONFIG);
  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.config = window.AttendFlowConfig;
})(window);
