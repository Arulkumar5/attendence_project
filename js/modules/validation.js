/* ==========================================================================
   AttendFlow — Reusable Form Validation Module
   ========================================================================== */

(function (window) {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var STUDENT_ID_RE = /^[A-Z0-9][A-Z0-9\-_]{2,23}$/i;
  var TEACHER_ID_RE = /^[A-Z0-9][A-Z0-9\-_]{2,23}$/i;

  function isValidEmail(email) {
    return EMAIL_RE.test(String(email || '').trim());
  }

  function validateLoginForm(email, password) {
    var errors = {};
    var e = String(email || '').trim();
    var p = String(password || '');

    if (!e || !isValidEmail(e)) {
      errors.email = 'Please enter a valid institutional email address.';
    }
    if (!p || p.length < 6) {
      errors.password = 'Password must be at least 6 characters long.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateStudentPayload(data, options) {
    var opts = options || {};
    var existingIds = (opts.existingIds || []).map(function (id) { return String(id).toUpperCase(); });
    var currentId = opts.currentId ? String(opts.currentId).toUpperCase() : null;
    var errors = {};

    var id = String(data.id || '').trim().toUpperCase();
    var name = String(data.name || '').trim();
    var email = String(data.email || '').trim();
    var department = String(data.department || '').trim();
    var year = String(data.year || '').trim();

    if (!opts.isEdit) {
      if (!id) {
        errors.id = 'Student ID is required.';
      } else if (!STUDENT_ID_RE.test(id)) {
        errors.id = 'Student ID must be 3–24 letters, numbers, dashes, or underscores.';
      } else if (existingIds.indexOf(id) !== -1 && id !== currentId) {
        errors.id = 'Student ID "' + id + '" already exists in records.';
      }
    }

    if (name.length < 2) {
      errors.name = 'Please enter a valid full name (at least 2 characters).';
    } else if (name.length > 80) {
      errors.name = 'Student name must be 80 characters or fewer.';
    }

    if (email && !isValidEmail(email)) {
      errors.email = 'Please enter a valid email address (or leave blank to auto-generate).';
    }

    if (!department) {
      errors.department = 'Please select a department.';
    }

    if (!year) {
      errors.year = 'Please select an academic year.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      firstError: errors[Object.keys(errors)[0]] || ''
    };
  }

  function validateTeacherPayload(data, existingIds) {
    var errors = {};
    var id = String(data.id || '').trim().toUpperCase();
    var name = String(data.name || '').trim();
    var email = String(data.email || '').trim();
    var department = String(data.department || '').trim();
    var ids = (existingIds || []).map(function (x) { return String(x).toUpperCase(); });

    if (!id || !TEACHER_ID_RE.test(id)) {
      errors.id = 'Faculty ID must be 3–24 letters, numbers, dashes, or underscores.';
    } else if (ids.indexOf(id) !== -1) {
      errors.id = 'Faculty ID "' + id + '" already exists.';
    }
    if (name.length < 2) {
      errors.name = 'Please enter faculty full name.';
    }
    if (!email || !isValidEmail(email)) {
      errors.email = 'Please enter a valid institutional email address.';
    }
    if (!department) {
      errors.department = 'Please select a department.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      firstError: errors[Object.keys(errors)[0]] || ''
    };
  }

  function validateForgotEmail(email) {
    var e = String(email || '').trim();
    if (!e || !isValidEmail(e)) {
      return { valid: false, message: 'Enter a valid institutional email address to receive a reset link.' };
    }
    return { valid: true, message: '' };
  }

  function setFieldError(inputEl, errorEl, message) {
    if (inputEl) {
      if (message) {
        inputEl.classList.add('is-error');
        inputEl.setAttribute('aria-invalid', 'true');
      } else {
        inputEl.classList.remove('is-error');
        inputEl.removeAttribute('aria-invalid');
      }
    }
    if (errorEl) {
      if (message) {
        errorEl.textContent = message;
        errorEl.classList.remove('hidden');
      } else {
        errorEl.classList.add('hidden');
      }
    }
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.validation = {
    isValidEmail: isValidEmail,
    validateLoginForm: validateLoginForm,
    validateStudentPayload: validateStudentPayload,
    validateTeacherPayload: validateTeacherPayload,
    validateForgotEmail: validateForgotEmail,
    setFieldError: setFieldError
  };
})(window);
