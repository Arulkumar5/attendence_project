/* ==========================================================================
   AttendFlow — Student Management Controller (pages/student-management.html)
   Complete CRUD: Listing, Add (validated), Edit Modal, Delete Confirmation
   Modal, Status Cycle, Debounced Search, Multi-Filters, Pagination & CSV Export.
   ========================================================================== */

(function (window) {
  'use strict';

  function init() {
    var Shell = window.AttendFlow.shell;
    if (!Shell.renderAppShell('student-management')) return;

    var Students = window.AttendFlow.students;
    var UI = window.AttendFlow.ui;
    var Notify = window.AttendFlow.notifications;
    var Utils = window.AttendFlow.utils;
    var Validation = window.AttendFlow.validation;
    var Icons = window.AttendIcons;
    var Config = window.AttendFlowConfig;
    var esc = Utils.escapeHtml;

    var urlParams = new URLSearchParams(window.location.search);
    var searchVal = urlParams.get('q') || '';
    var deptFilter = 'All';
    var yearFilter = 'All';
    var statusFilter = 'All';
    var addDept = 'Computer Science';
    var addYear = '1st Year';
    var currentPage = 1;
    var pageSize = Config.STUDENTS_PAGE_SIZE || 8;

    var filteredStudents = [];
    var allStudentsCache = [];
    var pendingDeleteId = null;
    var editingStudentId = null;

    var idInput = document.getElementById('add-student-id');
    var nameInput = document.getElementById('add-student-name');
    var emailInput = document.getElementById('add-student-email');
    var formError = document.getElementById('add-form-error');
    var formErrorText = document.getElementById('add-form-error-text');
    var formSuccess = document.getElementById('add-form-success');
    var formSuccessText = document.getElementById('add-form-success-text');
    var addSubmitBtn = document.getElementById('add-student-submit-btn');
    var searchInput = document.getElementById('dir-search-input');
    var clearFiltersBtn = document.getElementById('clear-filters-btn');
    var tbody = document.getElementById('student-records-body');
    var paginationEl = document.getElementById('student-pagination-bar');

    searchInput.value = searchVal;

    UI.initCustomSelect(document.getElementById('select-add-dept'), function (v) { addDept = v; });
    UI.initCustomSelect(document.getElementById('select-add-year'), function (v) { addYear = v; });
    UI.initCustomSelect(document.getElementById('select-filter-dept'), function (v) { deptFilter = v; currentPage = 1; loadAndRender(); });
    UI.initCustomSelect(document.getElementById('select-filter-year'), function (v) { yearFilter = v; currentPage = 1; loadAndRender(); });
    UI.initCustomSelect(document.getElementById('select-filter-status'), function (v) { statusFilter = v; currentPage = 1; loadAndRender(); });

    function suggestNextId(totalCount) {
      var n = totalCount + 1;
      var ids = allStudentsCache.map(function (s) { return s.id.toUpperCase(); });
      var candidate = 'STU-2026-' + String(n).padStart(3, '0');
      while (ids.indexOf(candidate) !== -1) {
        n++;
        candidate = 'STU-2026-' + String(n).padStart(3, '0');
      }
      return candidate;
    }

    function statusBadge(st) {
      if (st === 'Active') return UI.badgeHtml('Active', 'success', true, 'sm');
      if (st === 'At Risk') return UI.badgeHtml('At Risk', 'danger', true, 'sm');
      return UI.badgeHtml('On Leave', 'warning', true, 'sm');
    }

    function updateKPIs(summary) {
      document.getElementById('dir-kpi-total').textContent = String(summary.total);
      document.getElementById('dir-kpi-active').textContent = summary.active + ' Active';
      document.getElementById('dir-kpi-avg').textContent = Number(summary.avgRate).toFixed(1) + '%';
      document.getElementById('dir-kpi-risk').textContent = String(summary.atRisk);
      var riskDelta = document.getElementById('dir-kpi-risk-delta');
      riskDelta.textContent = summary.atRisk > 0 ? 'Needs review' : 'Clear';
      riskDelta.className = 'stat-delta ' + (summary.atRisk > 0 ? 'negative' : 'positive');
      Shell.refreshShellMeta();
    }

    function renderRows() {
      var hasFilters = Boolean(searchVal.trim() || deptFilter !== 'All' || yearFilter !== 'All' || statusFilter !== 'All');
      clearFiltersBtn.classList.toggle('hidden', !hasFilters);

      var totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;

      var start = (currentPage - 1) * pageSize;
      var pageItems = filteredStudents.slice(start, start + pageSize);

      document.getElementById('dir-showing-text').innerHTML =
        'Showing <strong style="color:var(--slate-900)">' + filteredStudents.length + '</strong> of ' + allStudentsCache.length + ' students';

      if (!filteredStudents.length) {
        tbody.innerHTML = '<tr><td colspan="7">' +
          UI.emptyStateHtml(
            'No matching students found',
            'Try adjusting your search keywords or clearing active filters.',
            'users'
          ) + '</td></tr>';
        UI.renderPagination(paginationEl, 1, 0, pageSize, function () {});
        return;
      }

      tbody.innerHTML = pageItems.map(function (s) {
        var fillCls = s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD ? ' rose' : '';
        var sid = esc(s.id);
        return (
          '<tr>' +
            '<td style="white-space:nowrap"><span class="id-pill">' + sid + '</span></td>' +
            '<td><div class="flex items-center gap-3">' + UI.avatarHtml(s.name, 'md', s.avatarTheme) + '<div style="min-width:0"><p class="truncate" style="font-size:13.5px;font-weight:600;color:var(--slate-900)">' + esc(s.name) + '</p><p class="truncate" style="font-size:11.5px;color:var(--slate-600)">' + esc(s.email) + '</p></div></div></td>' +
            '<td style="white-space:nowrap;font-weight:500">' + esc(s.department) + '</td>' +
            '<td style="white-space:nowrap"><span style="font-weight:500;color:var(--slate-700)">' + esc(s.year) + '</span><span style="display:block;font-size:10.5px;color:var(--slate-500)">' + esc(s.semester) + '</span></td>' +
            '<td><div style="width:112px"><div class="flex items-center justify-between tabular-nums" style="font-size:11.5px;margin-bottom:4px"><strong style="color:var(--slate-900)">' + s.attendanceRate.toFixed(1) + '%</strong><span style="color:var(--slate-500)">' + s.presentDays + 'd</span></div><div class="progress-track sm"><div class="progress-fill' + fillCls + '" style="width:' + Utils.clamp(s.attendanceRate, 0, 100) + '%"></div></div></div></td>' +
            '<td>' + statusBadge(s.status) + '</td>' +
            '<td><div class="flex items-center justify-end gap-1">' +
              '<button type="button" class="icon-btn icon-btn-ghost royal" data-view="' + sid + '" aria-label="View profile for ' + esc(s.name) + '" title="View profile">' + Icons.svg('eye', 16) + '</button>' +
              '<button type="button" class="icon-btn icon-btn-ghost royal" data-edit="' + sid + '" aria-label="Edit ' + esc(s.name) + '" title="Edit record">' + Icons.svg('clipboard-check', 15) + '</button>' +
              '<button type="button" class="icon-btn icon-btn-ghost warning" data-cycle="' + sid + '" aria-label="Cycle status for ' + esc(s.name) + '" title="Cycle status">' + Icons.svg('refresh-cw', 15) + '</button>' +
              '<button type="button" class="icon-btn icon-btn-ghost danger" data-del="' + sid + '" aria-label="Delete ' + esc(s.name) + '" title="Delete record">' + Icons.svg('trash', 15) + '</button>' +
            '</div></td>' +
          '</tr>'
        );
      }).join('');

      UI.renderPagination(paginationEl, currentPage, filteredStudents.length, pageSize, function (nextPage) {
        currentPage = nextPage;
        renderRows();
      });

      tbody.querySelectorAll('[data-view]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = allStudentsCache.find(function (x) { return x.id === btn.dataset.view; });
          if (s) openInspectModal(s);
        });
      });

      tbody.querySelectorAll('[data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = allStudentsCache.find(function (x) { return x.id === btn.dataset.edit; });
          if (s) openEditModal(s);
        });
      });

      tbody.querySelectorAll('[data-cycle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = allStudentsCache.find(function (x) { return x.id === btn.dataset.cycle; });
          if (!s) return;
          btn.disabled = true;
          Students.cycleStatus(s).then(function (res) {
            Notify.info('Status updated', s.name + ' marked as ' + res.student.status + '.');
            loadAndRender();
          }).catch(function (err) {
            btn.disabled = false;
            Notify.error('Status update failed', err.message);
          });
        });
      });

      tbody.querySelectorAll('[data-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = allStudentsCache.find(function (x) { return x.id === btn.dataset.del; });
          if (s) openDeleteModal(s);
        });
      });
    }

    function loadAndRender(resetIdSuggestion) {
      tbody.innerHTML = '<tr><td colspan="7">' + UI.loadingStateHtml('Loading student records...') + '</td></tr>';
      return Promise.all([
        Students.list({}),
        Students.list({
          search: searchVal,
          department: deptFilter,
          year: yearFilter,
          status: statusFilter
        })
      ]).then(function (results) {
        allStudentsCache = results[0].items || [];
        filteredStudents = results[1].items || [];
        updateKPIs(results[0].summary);
        if (resetIdSuggestion) {
          idInput.value = suggestNextId(allStudentsCache.length);
        }
        renderRows();
      }).catch(function (err) {
        tbody.innerHTML = '<tr><td colspan="7">' + UI.emptyStateHtml('Could not load students', err.message, 'alert-triangle') + '</td></tr>';
        Notify.error('Failed to load student directory', err.message);
      });
    }

    /* Inspect modal */
    function openInspectModal(s) {
      document.getElementById('inspect-title').textContent = s.name;
      document.getElementById('inspect-subtitle').textContent = s.id + ' · ' + s.department;
      document.getElementById('inspect-body').innerHTML =
        '<div class="flex items-center gap-3" style="padding:14px;border-radius:12px;background:var(--slate-50);border:1px solid var(--slate-200);margin-bottom:16px">' +
          UI.avatarHtml(s.name, 'lg', s.avatarTheme) +
          '<div><p style="font-size:14px;font-weight:600;color:var(--slate-900)">' + esc(s.name) + '</p><p style="font-size:12px;color:var(--slate-600);margin-bottom:6px">' + esc(s.email) + '</p>' + statusBadge(s.status) + '</div>' +
        '</div>' +
        '<div class="grid-2" style="gap:10px;margin-bottom:14px;font-size:12px">' +
          '<div style="padding:12px;border:1px solid var(--slate-200);border-radius:11px"><span style="color:var(--slate-500)">Roll No</span><p class="font-mono" style="font-weight:600;color:var(--slate-900);margin-top:3px">' + esc(s.rollNo) + '</p></div>' +
          '<div style="padding:12px;border:1px solid var(--slate-200);border-radius:11px"><span style="color:var(--slate-500)">Academic Year</span><p style="font-weight:600;color:var(--slate-900);margin-top:3px">' + esc(s.year) + ' · ' + esc(s.semester) + '</p></div>' +
          '<div style="padding:12px;border:1px solid var(--slate-200);border-radius:11px"><span style="color:var(--slate-500)">Mentor</span><p style="font-weight:600;color:var(--slate-900);margin-top:3px">' + esc(s.mentor) + '</p></div>' +
          '<div style="padding:12px;border:1px solid var(--slate-200);border-radius:11px"><span style="color:var(--slate-500)">Attendance</span><p class="tabular-nums" style="font-weight:700;color:var(--royal-700);margin-top:3px">' + s.attendanceRate.toFixed(1) + '%</p></div>' +
        '</div>' +
        '<div class="kpi-grid-3" style="gap:10px;text-align:center">' +
          '<div class="mini-metric emerald"><div class="mini-metric-val">' + s.presentDays + '</div><div class="mini-metric-label">Present</div></div>' +
          '<div class="mini-metric" style="background:var(--rose-50);border-color:var(--rose-200)"><div class="mini-metric-val" style="color:var(--rose-800)">' + s.absentDays + '</div><div class="mini-metric-label" style="color:var(--rose-800)">Absent</div></div>' +
          '<div class="mini-metric" style="background:var(--amber-50);border-color:var(--amber-200)"><div class="mini-metric-val" style="color:var(--amber-800)">' + s.leaveDays + '</div><div class="mini-metric-label" style="color:var(--amber-800)">Leave</div></div>' +
        '</div>';
      UI.openModal('inspect-student-modal');
    }

    /* Edit modal */
    var editErrEl = document.getElementById('edit-form-error');
    var editForm = document.getElementById('edit-student-form');
    var editSaveBtn = document.getElementById('edit-save-btn');

    function openEditModal(s) {
      editingStudentId = s.id;
      document.getElementById('edit-student-id-display').textContent = s.id;
      document.getElementById('edit-student-name').value = s.name;
      document.getElementById('edit-student-email').value = s.email;
      document.getElementById('edit-student-roll').value = s.rollNo;
      document.getElementById('edit-student-dept').value = s.department;
      document.getElementById('edit-student-year').value = s.year;
      document.getElementById('edit-student-status').value = s.status;
      document.getElementById('edit-student-mentor').value = s.mentor;
      if (editErrEl) editErrEl.classList.add('hidden');
      UI.openModal('edit-student-modal');
    }

    if (editForm) {
      editForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!editingStudentId) return;
        editErrEl.classList.add('hidden');
        var payload = {
          name: document.getElementById('edit-student-name').value,
          email: document.getElementById('edit-student-email').value,
          rollNo: document.getElementById('edit-student-roll').value,
          department: document.getElementById('edit-student-dept').value,
          year: document.getElementById('edit-student-year').value,
          status: document.getElementById('edit-student-status').value,
          mentor: document.getElementById('edit-student-mentor').value
        };
        editSaveBtn.disabled = true;
        editSaveBtn.textContent = 'Saving...';
        Students.update(editingStudentId, payload).then(function (res) {
          UI.closeModal('edit-student-modal');
          Notify.success('Student updated', res.student.name + ' (' + res.student.id + ') saved.');
          loadAndRender(false);
        }).catch(function (err) {
          editErrEl.textContent = err.message;
          editErrEl.classList.remove('hidden');
          Notify.error('Update failed', err.message);
        }).finally(function () {
          editSaveBtn.disabled = false;
          editSaveBtn.textContent = 'Save Changes';
        });
      });
    }

    /* Delete confirmation modal */
    var confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    function openDeleteModal(s) {
      pendingDeleteId = s.id;
      document.getElementById('delete-student-name').textContent = s.name;
      document.getElementById('delete-student-id').textContent = s.id + ' · ' + s.department;
      UI.openModal('delete-student-modal');
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', function () {
        if (!pendingDeleteId) return;
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.textContent = 'Removing...';
        Students.remove(pendingDeleteId).then(function (res) {
          UI.closeModal('delete-student-modal');
          Notify.warning('Student removed', res.student.name + ' removed from records.');
          pendingDeleteId = null;
          loadAndRender(true);
        }).catch(function (err) {
          Notify.error('Delete failed', err.message);
        }).finally(function () {
          confirmDeleteBtn.disabled = false;
          confirmDeleteBtn.textContent = 'Delete Record';
        });
      });
    }

    /* Search & Filter Controls */
    searchInput.addEventListener('input', Utils.debounce(function (e) {
      searchVal = e.target.value;
      currentPage = 1;
      loadAndRender(false);
    }, Config.SEARCH_DEBOUNCE_MS));

    clearFiltersBtn.addEventListener('click', function () {
      searchVal = '';
      searchInput.value = '';
      deptFilter = 'All';
      yearFilter = 'All';
      statusFilter = 'All';
      currentPage = 1;
      UI.setCustomSelectValue('select-filter-dept', 'All', 'All Departments');
      UI.setCustomSelectValue('select-filter-year', 'All', 'All Years');
      UI.setCustomSelectValue('select-filter-status', 'All', 'All Statuses');
      loadAndRender(false);
    });

    document.getElementById('export-csv-btn').addEventListener('click', function () {
      if (!filteredStudents.length) {
        Notify.warning('Nothing to export', 'No student records match the current filters.');
        return;
      }
      Students.exportToCsv(filteredStudents);
      Notify.success('CSV exported', 'Downloaded ' + filteredStudents.length + ' student record(s).');
    });

    document.getElementById('reset-form-btn').addEventListener('click', function () {
      nameInput.value = '';
      emailInput.value = '';
      idInput.value = suggestNextId(allStudentsCache.length);
      formError.classList.add('hidden');
      formSuccess.classList.add('hidden');
      Validation.setFieldError(idInput, null, '');
      Validation.setFieldError(nameInput, null, '');
      Validation.setFieldError(emailInput, null, '');
    });

    /* Add student form */
    document.getElementById('add-student-form').addEventListener('submit', function (e) {
      e.preventDefault();
      formError.classList.add('hidden');
      formSuccess.classList.add('hidden');
      Validation.setFieldError(idInput, null, '');
      Validation.setFieldError(nameInput, null, '');
      Validation.setFieldError(emailInput, null, '');

      var payload = {
        id: idInput.value.trim().toUpperCase(),
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        department: addDept,
        year: addYear
      };

      if (addSubmitBtn) {
        addSubmitBtn.disabled = true;
        addSubmitBtn.textContent = 'Adding...';
      }

      Students.create(payload, allStudentsCache.map(function (s) { return s.id; }))
        .then(function (res) {
          var s = res.student;
          formSuccessText.textContent = s.name + ' (' + s.id + ') was successfully added to ' + s.department + (Config.USE_MOCK_API ? ' (mock state).' : '.');
          formSuccess.classList.remove('hidden');
          nameInput.value = '';
          emailInput.value = '';
          currentPage = 1;
          Notify.success('Student record added', s.name + ' enrolled in ' + s.department + '.');
          return loadAndRender(true);
        })
        .catch(function (err) {
          if (err.validationErrors) {
            if (err.validationErrors.id) Validation.setFieldError(idInput, null, err.validationErrors.id);
            if (err.validationErrors.name) Validation.setFieldError(nameInput, null, err.validationErrors.name);
            if (err.validationErrors.email) Validation.setFieldError(emailInput, null, err.validationErrors.email);
          }
          formErrorText.textContent = err.message;
          formError.classList.remove('hidden');
          Notify.error('Could not add student', err.message);
        })
        .finally(function () {
          if (addSubmitBtn) {
            addSubmitBtn.disabled = false;
            addSubmitBtn.textContent = '+ Add Student Record';
          }
        });
    });

    loadAndRender(true);
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages['student-management'] = init;
})(window);
