/* ==========================================================================
   AttendFlow — Shared Utilities
   Safe DOM escaping, URL checks, date/greeting helpers, debounce & CSV export
   ========================================================================== */

(function (window) {
  'use strict';

  var HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
      return HTML_ESCAPE_MAP[ch];
    });
  }

  function sanitizeCssClass(cls) {
    return String(cls || '').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
  }

  function safeNumber(value, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, safeNumber(value, min)));
  }

  function safeRelativeUrl(url, fallback) {
    var s = String(url || '').trim();
    if (!s) return fallback || '#';
    if (/^(javascript|data|vbscript):/i.test(s)) return fallback || '#';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^(\.\.\/|\.\/|\/)?[a-zA-Z0-9_\-\/\.]+(\?[a-zA-Z0-9_=&%\-\.]*)?(#[a-zA-Z0-9_\-]*)?$/.test(s)) {
      return s;
    }
    return fallback || '#';
  }

  function getInitials(name) {
    var cleaned = String(name || '')
      .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s+/i, '')
      .trim()
      .split(/\s+/);
    if (!cleaned.length || !cleaned[0]) return 'AF';
    if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
    return (cleaned[0][0] + cleaned[cleaned.length - 1][0]).toUpperCase();
  }

  function getTodayISO() {
    var d = new Date();
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    var parts = String(isoDate).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return String(isoDate);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatShortWeekday(isoDate) {
    if (!isoDate) return '';
    var parts = String(isoDate).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return '';
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  }

  function stepISODate(isoDate, deltaDays) {
    var parts = String(isoDate || getTodayISO()).split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function getGreetingByHour() {
    var hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function formatTimeNow() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function debounce(fn, waitMs) {
    var timer = null;
    return function () {
      var args = arguments;
      var ctx = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        fn.apply(ctx, args);
      }, waitMs || 180);
    };
  }

  /**
   * CSV Formula-Injection Safe cell encoder (prevents Excel/Sheets =,+,-,@ execution).
   */
  function csvCell(value) {
    var str = String(value == null ? '' : value);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    if (/[",\r\n]/.test(str)) {
      str = '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function downloadCsv(filename, headers, rows) {
    var lines = [headers.map(csvCell).join(',')];
    (rows || []).forEach(function (row) {
      lines.push(row.map(csvCell).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = String(filename || 'attendflow-export.csv').replace(/[^a-zA-Z0-9_\-\.]/g, '-');
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  /**
   * Calculates how many consecutive classes a student can miss (if >= threshold)
   * or must attend (if < threshold) to stay at or reach `minPct`.
   */
  function calculateAttendanceMargin(presentDays, totalDays, minPct) {
    var p = Math.max(0, safeNumber(presentDays, 0));
    var t = Math.max(0, safeNumber(totalDays, 0));
    var target = (safeNumber(minPct, 75)) / 100;
    if (t === 0) return { isSafe: true, classesCount: 0, rate: 100 };
    var rate = (p / t) * 100;
    if (rate >= minPct) {
      var canMiss = Math.floor((p / target) - t);
      return { isSafe: true, classesCount: Math.max(0, canMiss), rate: rate };
    }
    var mustAttend = Math.ceil(((target * t) - p) / (1 - target));
    return { isSafe: false, classesCount: Math.max(1, mustAttend), rate: rate };
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.utils = {
    escapeHtml: escapeHtml,
    sanitizeCssClass: sanitizeCssClass,
    safeNumber: safeNumber,
    clamp: clamp,
    safeRelativeUrl: safeRelativeUrl,
    getInitials: getInitials,
    getTodayISO: getTodayISO,
    formatDisplayDate: formatDisplayDate,
    formatShortWeekday: formatShortWeekday,
    stepISODate: stepISODate,
    getGreetingByHour: getGreetingByHour,
    formatTimeNow: formatTimeNow,
    debounce: debounce,
    csvCell: csvCell,
    downloadCsv: downloadCsv,
    calculateAttendanceMargin: calculateAttendanceMargin
  };
})(window);
