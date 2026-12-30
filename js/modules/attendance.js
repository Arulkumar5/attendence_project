/* ==========================================================================
   AttendFlow — Attendance Domain Module
   Manages roster counts, duplicate submission protection, history & export.
   ========================================================================== */

(function (window) {
  'use strict';

  var Api = window.AttendFlow.api;
  var Utils = window.AttendFlow.utils;

  var inFlightSubmissions = {};

  function computeCounts(roster, statusMap) {
    var counts = { present: 0, absent: 0, leave: 0, unmarked: 0, total: roster.length };
    roster.forEach(function (s) {
      var st = statusMap[s.id];
      if (st === 'present') counts.present++;
      else if (st === 'absent') counts.absent++;
      else if (st === 'leave') counts.leave++;
      else counts.unmarked++;
    });
    return counts;
  }

  function buildRecordsPayload(roster, statusMap, remarkMap) {
    return roster.map(function (s) {
      return {
        student_id: s.id,
        status: statusMap[s.id] || 'absent',
        remark: String(remarkMap[s.id] || '').trim()
      };
    });
  }

  function submitSession(classId, date, roster, statusMap, remarkMap) {
    var key = classId + '__' + date;
    if (inFlightSubmissions[key]) {
      return Promise.reject(new Error('Submission already in progress for this session.'));
    }

    var counts = computeCounts(roster, statusMap);
    if (counts.unmarked > 0) {
      return Promise.reject(new Error(counts.unmarked + ' student(s) remain unmarked. Mark everyone before submitting.'));
    }

    inFlightSubmissions[key] = true;
    var payload = {
      classId: classId,
      date: date,
      counts: counts,
      records: buildRecordsPayload(roster, statusMap, remarkMap)
    };

    return Api.submitAttendance(payload).finally(function () {
      delete inFlightSubmissions[key];
    });
  }

  function exportHistoryCsv(studentName, studentId, history) {
    var headers = ['Date', 'Day', 'Subject Code', 'Subject Name', 'Faculty', 'Time Slot', 'Status', 'Remark'];
    var rows = (history || []).map(function (h) {
      return [h.date, h.day, h.code, h.name, h.faculty, h.slot, h.status, h.remark || ''];
    });
    var safeId = String(studentId || 'student').replace(/[^a-zA-Z0-9_\-]/g, '');
    Utils.downloadCsv('attendflow-history-' + safeId + '-' + Utils.getTodayISO() + '.csv', headers, rows);
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.attendance = {
    computeCounts: computeCounts,
    buildRecordsPayload: buildRecordsPayload,
    submitSession: submitSession,
    exportHistoryCsv: exportHistoryCsv
  };
})(window);
