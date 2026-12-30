/* ==========================================================================
   AttendFlow — Student Management Domain Module
   Centralizes listing, filtering, pagination, CRUD validation & CSV export.
   ========================================================================== */

(function (window) {
  'use strict';

  var Api = window.AttendFlow.api;
  var Validation = window.AttendFlow.validation;
  var Utils = window.AttendFlow.utils;

  function list(filters) {
    return Api.fetchStudents(filters || {});
  }

  function create(payload, existingIds) {
    var check = Validation.validateStudentPayload(payload, { existingIds: existingIds, isEdit: false });
    if (!check.valid) {
      var err = new Error(check.firstError);
      err.validationErrors = check.errors;
      return Promise.reject(err);
    }
    return Api.createStudent({
      id: String(payload.id).trim().toUpperCase(),
      name: String(payload.name).trim(),
      email: String(payload.email || '').trim(),
      department: payload.department,
      year: payload.year,
      rollNo: String(payload.rollNo || '').trim(),
      status: payload.status || 'Active'
    });
  }

  function update(studentId, payload) {
    var check = Validation.validateStudentPayload(payload, { isEdit: true, currentId: studentId });
    if (!check.valid) {
      var err = new Error(check.firstError);
      err.validationErrors = check.errors;
      return Promise.reject(err);
    }
    return Api.updateStudent(studentId, {
      name: String(payload.name).trim(),
      email: String(payload.email || '').trim(),
      department: payload.department,
      year: payload.year,
      rollNo: String(payload.rollNo || '').trim(),
      mentor: String(payload.mentor || '').trim(),
      status: payload.status
    });
  }

  function remove(studentId) {
    return Api.deleteStudent(studentId);
  }

  function cycleStatus(student) {
    var nextStatus = student.status === 'Active' ? 'On Leave' : student.status === 'On Leave' ? 'At Risk' : 'Active';
    return Api.updateStudent(student.id, { status: nextStatus });
  }

  function exportToCsv(students) {
    var headers = ['Student ID', 'Name', 'Email', 'Department', 'Year', 'Semester', 'Roll No', 'Mentor', 'Attendance %', 'Present Days', 'Absent Days', 'Leave Days', 'Status'];
    var rows = (students || []).map(function (s) {
      return [
        s.id, s.name, s.email, s.department, s.year, s.semester,
        s.rollNo, s.mentor, s.attendanceRate.toFixed(1),
        s.presentDays, s.absentDays, s.leaveDays, s.status
      ];
    });
    Utils.downloadCsv('attendflow-students-' + Utils.getTodayISO() + '.csv', headers, rows);
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.students = {
    list: list,
    create: create,
    update: update,
    remove: remove,
    cycleStatus: cycleStatus,
    exportToCsv: exportToCsv
  };
})(window);
