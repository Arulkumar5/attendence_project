/* ==========================================================================
   AttendFlow — Teacher Dashboard Controller (pages/teacher-dashboard.html)
   Class & date selection, student roll call, remarks persistence,
   duplicate-submission protection, confirmation modal & attendance history.
   ========================================================================== */

(function (window) {
  'use strict';

  function init() {
    var Shell = window.AttendFlow.shell;
    if (!Shell.renderAppShell('teacher-dashboard')) return;

    var Api = window.AttendFlow.api;
    var Attendance = window.AttendFlow.attendance;
    var Storage = window.AttendFlow.storage;
    var UI = window.AttendFlow.ui;
    var Notify = window.AttendFlow.notifications;
    var Utils = window.AttendFlow.utils;
    var Icons = window.AttendIcons;
    var Config = window.AttendFlowConfig;
    var esc = Utils.escapeHtml;

    var teacher = null;
    var classes = [];
    var students = [];
    var submissions = [];
    var selectedClassId = '';
    var selectedDate = Utils.getTodayISO();
    var searchTerm = '';
    var sheets = {};
    var remarks = {};
    var isSubmitting = false;

    var dateInput = document.getElementById('session-date-input');
    dateInput.value = selectedDate;

    function getClass() {
      return classes.find(function (c) { return c.id === selectedClassId; }) || classes[0];
    }

    function getFullRoster() {
      var cls = getClass();
      if (!cls) return [];
      var byDept = students.filter(function (s) { return s.department === cls.department; });
      return byDept.length >= 4 ? byDept : students.slice(0, 8);
    }

    function sheetKey() { return selectedClassId + '__' + selectedDate; }

    function findSavedSession(classId, date) {
      return submissions.find(function (sub) { return sub.classId === classId && sub.date === date; });
    }

    /* Hydrate unsaved sheet from a previously submitted session so editing preserves marks & remarks */
    function hydrateSheetFromSaved(classId, date) {
      var key = classId + '__' + date;
      if (sheets[key]) return;
      var saved = findSavedSession(classId, date);
      if (saved && Array.isArray(saved.records) && saved.records.length) {
        var stMap = {};
        var rmMap = {};
        saved.records.forEach(function (r) {
          stMap[r.student_id] = r.status;
          if (r.remark) rmMap[r.student_id] = r.remark;
        });
        sheets[key] = stMap;
        remarks[key] = rmMap;
      }
    }

    function renderProfile() {
      if (!teacher) return;
      var avatarEl = document.getElementById('teacher-profile-avatar');
      if (avatarEl) avatarEl.textContent = Utils.getInitials(teacher.name);
      document.getElementById('teacher-profile-name').textContent = teacher.name;
      document.getElementById('teacher-profile-id').textContent = teacher.id;
      document.getElementById('teacher-profile-role').textContent = teacher.title + ' · ' + teacher.department;
      document.getElementById('teacher-profile-office').textContent = teacher.office;
      document.getElementById('teacher-profile-email').textContent = teacher.email;
      document.getElementById('teacher-classes-metric').textContent = String(classes.length);
      document.getElementById('teacher-avg-metric').textContent = teacher.avgClassRate + '%';
    }

    function renderClasses() {
      var grid = document.getElementById('teacher-class-grid');
      grid.innerHTML = classes.map(function (cls) {
        var active = cls.id === selectedClassId;
        var saved = Boolean(findSavedSession(cls.id, selectedDate));
        return (
          '<button type="button" class="course-card' + (active ? ' active' : '') + '" data-class-id="' + esc(cls.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<span class="course-code-pill">' + Icons.svg('book-open', 12) + esc(cls.code) + '</span>' +
              (saved ? UI.badgeHtml('Submitted', 'success', true, 'sm') : '<span style="font-size:11px;color:var(--slate-600);font-weight:500">' + esc(cls.room) + '</span>') +
            '</div>' +
            '<p class="truncate" style="font-size:13.5px;font-weight:600;color:var(--slate-900);margin-top:8px">' + esc(cls.name) + '</p>' +
            '<p class="flex items-center gap-2" style="font-size:11.5px;color:var(--slate-600);margin-top:3px">' + Icons.svg('clock', 12) + '<span>' + esc(cls.timeSlot) + '</span></p>' +
          '</button>'
        );
      }).join('');

      grid.querySelectorAll('[data-class-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedClassId = btn.dataset.classId;
          hydrateSheetFromSaved(selectedClassId, selectedDate);
          renderAll();
        });
      });
    }

    function renderCounts() {
      var full = getFullRoster();
      var map = sheets[sheetKey()] || {};
      var c = Attendance.computeCounts(full, map);
      var pct = c.total ? Math.round(((c.total - c.unmarked) / c.total) * 100) : 0;

      document.getElementById('teacher-submitted-metric').textContent = Math.min(2 + submissions.length, classes.length) + '/' + classes.length;
      document.getElementById('marking-pct').textContent = pct + '%';
      document.getElementById('marking-progress-bar').style.width = pct + '%';
      document.getElementById('cnt-present').textContent = String(c.present);
      document.getElementById('cnt-absent').textContent = String(c.absent);
      document.getElementById('cnt-leave').textContent = String(c.leave);
      document.getElementById('roster-summary-text').textContent = c.present + ' Present · ' + c.absent + ' Absent · ' + c.leave + ' Leave';

      var readyEl = document.getElementById('roster-ready-badge');
      readyEl.innerHTML = c.unmarked > 0
        ? UI.badgeHtml(c.unmarked + ' student' + (c.unmarked > 1 ? 's' : '') + ' remaining', 'warning', true)
        : UI.badgeHtml('Ready to submit', 'success', true);

      var savedRec = findSavedSession(selectedClassId, selectedDate);
      var savedBanner = document.getElementById('saved-session-banner');
      var submitBtn = document.getElementById('submit-attendance-btn');
      if (savedRec) {
        savedBanner.classList.remove('hidden');
        document.getElementById('saved-session-time').textContent = savedRec.submittedAt;
        if (submitBtn) submitBtn.textContent = 'Update Attendance';
      } else {
        savedBanner.classList.add('hidden');
        if (submitBtn) submitBtn.textContent = 'Submit Attendance';
      }
    }

    function renderRoster() {
      var cls = getClass();
      if (!cls) return;
      var full = getFullRoster();
      document.getElementById('roster-title').textContent = cls.code + ' · ' + cls.name;
      document.getElementById('roster-subtitle').textContent = selectedDate + ' · ' + cls.timeSlot + ' · ' + full.length + ' students enrolled';

      var q = searchTerm.trim().toLowerCase();
      var list = q ? full.filter(function (s) {
        return s.name.toLowerCase().indexOf(q) !== -1 ||
          s.id.toLowerCase().indexOf(q) !== -1 ||
          String(s.rollNo || '').toLowerCase().indexOf(q) !== -1;
      }) : full;

      var tbody = document.getElementById('teacher-roster-body');
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="5">' + UI.emptyStateHtml('No matching students', 'Adjust your filter or clear search to see the full roster.', 'search') + '</td></tr>';
        return;
      }

      var map = sheets[sheetKey()] || {};
      var rMap = remarks[sheetKey()] || {};

      tbody.innerHTML = list.map(function (s) {
        var st = map[s.id];
        var rowCls = st === 'absent' ? 'row-absent' : st === 'leave' ? 'row-leave' : '';
        var pctVar = s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD ? 'danger' : s.attendanceRate >= 90 ? 'success' : 'royal';
        var ph = st === 'leave' ? 'e.g. Medical leave' : st === 'absent' ? 'e.g. Uninformed' : 'Add remark...';
        var sid = esc(s.id);
        return (
          '<tr class="' + rowCls + '">' +
            '<td><div class="flex items-center gap-3">' + UI.avatarHtml(s.name, 'md', s.avatarTheme) + '<div><p style="font-size:13.5px;font-weight:600;color:var(--slate-900)">' + esc(s.name) + '</p><p style="font-size:11.5px;color:var(--slate-600)">' + sid + '</p></div></div></td>' +
            '<td class="font-mono" style="font-size:12px;color:var(--slate-700);white-space:nowrap">' + esc(s.rollNo) + '</td>' +
            '<td>' + UI.badgeHtml(s.attendanceRate.toFixed(1) + '%', pctVar, false, 'sm') + '</td>' +
            '<td><div class="attendance-toggles" role="group" aria-label="Attendance status for ' + esc(s.name) + '">' +
              '<button type="button" class="att-btn present' + (st === 'present' ? ' active' : '') + '" aria-pressed="' + (st === 'present' ? 'true' : 'false') + '" data-mark="' + sid + '" data-status="present">' + Icons.svg('check', 14) + 'Present</button>' +
              '<button type="button" class="att-btn absent' + (st === 'absent' ? ' active' : '') + '" aria-pressed="' + (st === 'absent' ? 'true' : 'false') + '" data-mark="' + sid + '" data-status="absent">' + Icons.svg('x', 14) + 'Absent</button>' +
              '<button type="button" class="att-btn leave' + (st === 'leave' ? ' active' : '') + '" aria-pressed="' + (st === 'leave' ? 'true' : 'false') + '" data-mark="' + sid + '" data-status="leave">' + Icons.svg('clock', 14) + 'Leave</button>' +
            '</div></td>' +
            '<td><input type="text" class="input compact" style="min-width:155px;max-width:220px;height:36px;font-size:12px" data-remark="' + sid + '" value="' + esc(rMap[s.id] || '') + '" placeholder="' + esc(ph) + '" maxlength="120" aria-label="Remark for ' + esc(s.name) + '"></td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-mark]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = sheetKey();
          if (!sheets[key]) sheets[key] = {};
          sheets[key][btn.dataset.mark] = btn.dataset.status;
          renderRoster();
          renderCounts();
        });
      });

      tbody.querySelectorAll('[data-remark]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var key = sheetKey();
          if (!remarks[key]) remarks[key] = {};
          remarks[key][inp.dataset.remark] = inp.value;
        });
      });
    }

    function renderHistory() {
      var tbody = document.getElementById('teacher-history-body');
      if (!tbody) return;
      if (!submissions.length) {
        tbody.innerHTML = '<tr><td colspan="6">' + UI.emptyStateHtml('No submitted sessions yet', 'Sessions you submit today will appear here for quick review or editing.', 'clipboard-check') + '</td></tr>';
        return;
      }
      tbody.innerHTML = submissions.map(function (sub) {
        return (
          '<tr>' +
            '<td style="white-space:nowrap;font-weight:600;color:var(--slate-900)">' + esc(Utils.formatDisplayDate(sub.date)) + '</td>' +
            '<td><span class="id-pill">' + esc(sub.classCode) + '</span> <span style="margin-left:6px;font-weight:500;color:var(--slate-800)">' + esc(sub.className) + '</span></td>' +
            '<td class="tabular-nums" style="color:var(--emerald-800);font-weight:600">' + Utils.safeNumber(sub.counts.present) + '</td>' +
            '<td class="tabular-nums" style="color:var(--rose-800);font-weight:600">' + Utils.safeNumber(sub.counts.absent) + '</td>' +
            '<td class="tabular-nums" style="color:var(--amber-800);font-weight:600">' + Utils.safeNumber(sub.counts.leave) + '</td>' +
            '<td style="text-align:right;white-space:nowrap"><button type="button" class="btn btn-soft btn-xs" data-load-session="' + esc(sub.classId) + '" data-load-date="' + esc(sub.date) + '">Load &amp; Edit</button></td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-load-session]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedClassId = btn.dataset.loadSession;
          selectedDate = btn.dataset.loadDate;
          dateInput.value = selectedDate;
          hydrateSheetFromSaved(selectedClassId, selectedDate);
          renderAll();
          document.getElementById('roster-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
          Notify.info('Session loaded for editing', selectedDate + ' attendance restored.');
        });
      });
    }

    function renderAll() {
      renderClasses();
      renderRoster();
      renderCounts();
      renderHistory();
    }

    function stepDate(delta) {
      selectedDate = Utils.stepISODate(selectedDate, delta);
      dateInput.value = selectedDate;
      hydrateSheetFromSaved(selectedClassId, selectedDate);
      renderAll();
    }

    document.getElementById('date-prev-btn').addEventListener('click', function () { stepDate(-1); });
    document.getElementById('date-next-btn').addEventListener('click', function () { stepDate(1); });
    dateInput.addEventListener('change', function () {
      if (dateInput.value) {
        selectedDate = dateInput.value;
        hydrateSheetFromSaved(selectedClassId, selectedDate);
        renderAll();
      }
    });

    document.getElementById('roster-search-input').addEventListener('input', Utils.debounce(function (e) {
      searchTerm = e.target.value;
      renderRoster();
    }, Config.SEARCH_DEBOUNCE_MS));

    document.getElementById('mark-all-present-btn').addEventListener('click', function () {
      var roster = getFullRoster();
      var next = {};
      roster.forEach(function (s) { next[s.id] = 'present'; });
      sheets[sheetKey()] = next;
      renderAll();
      Notify.info('All students marked Present', 'Updated ' + roster.length + ' students in ' + getClass().code + '.');
    });

    document.getElementById('clear-sheet-btn').addEventListener('click', function () {
      delete sheets[sheetKey()];
      delete remarks[sheetKey()];
      renderAll();
      Notify.warning('Attendance sheet cleared', 'Mark each student before submitting.');
    });

    document.getElementById('submit-attendance-btn').addEventListener('click', function () {
      if (isSubmitting) return;
      var full = getFullRoster();
      var c = Attendance.computeCounts(full, sheets[sheetKey()] || {});
      if (c.unmarked > 0) {
        Notify.error(c.unmarked + ' student' + (c.unmarked > 1 ? 's' : '') + ' unmarked', 'Mark Present, Absent, or Leave for everyone first.');
        return;
      }
      var cls = getClass();
      var isUpdate = Boolean(findSavedSession(selectedClassId, selectedDate));
      document.getElementById('confirm-modal-title').textContent = isUpdate ? 'Update attendance record' : 'Confirm attendance submission';
      document.getElementById('confirm-modal-subtitle').textContent = cls.code + ' — ' + cls.name + ' · ' + selectedDate;
      document.getElementById('confirm-present').textContent = String(c.present);
      document.getElementById('confirm-absent').textContent = String(c.absent);
      document.getElementById('confirm-leave').textContent = String(c.leave);
      document.getElementById('confirm-save-btn').textContent = isUpdate ? 'Confirm & Update' : 'Confirm & Save';
      UI.openModal('confirm-submit-modal');
    });

    document.getElementById('confirm-save-btn').addEventListener('click', function () {
      if (isSubmitting) return;
      var saveBtn = document.getElementById('confirm-save-btn');
      var cls = getClass();
      var full = getFullRoster();

      isSubmitting = true;
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      Attendance.submitSession(selectedClassId, selectedDate, full, sheets[sheetKey()] || {}, remarks[sheetKey()] || {})
        .then(function (res) {
          var saved = res.session;
          submissions = [saved].concat(submissions.filter(function (s) {
            return !(s.classId === saved.classId && s.date === saved.date);
          }));
          UI.closeModal('confirm-submit-modal');
          renderAll();
          Shell.refreshShellMeta();
          Notify.success(
            res.isUpdate ? 'Attendance updated for ' + cls.code : 'Attendance saved for ' + cls.code,
            saved.counts.present + ' Present, ' + saved.counts.absent + ' Absent, ' + saved.counts.leave + ' Leave recorded' + (Config.USE_MOCK_API ? ' (mock mode).' : '.')
          );
        })
        .catch(function (err) {
          Notify.error('Submission failed', err.message);
        })
        .finally(function () {
          isSubmitting = false;
          saveBtn.disabled = false;
          saveBtn.textContent = 'Confirm & Save';
        });
    });

    /* Initial Load */
    var tbody = document.getElementById('teacher-roster-body');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5">' + UI.loadingStateHtml('Loading class roster...') + '</td></tr>';

    Promise.all([
      Api.getTeacherOverview(),
      Api.fetchStudents({})
    ]).then(function (results) {
      var overview = results[0];
      var studentRes = results[1];
      teacher = overview.teacher;
      classes = overview.classes || [];
      submissions = overview.submissions || [];
      students = studentRes.items || Storage.loadState().students;
      if (classes.length) {
        selectedClassId = classes[0].id;
        hydrateSheetFromSaved(selectedClassId, selectedDate);
        /* Seed default marks for the initial CS-301 view in mock mode if not yet saved */
        if (Config.USE_MOCK_API && !sheets[sheetKey()]) {
          var seed = {};
          getFullRoster().forEach(function (s, idx) {
            if (idx === 2) seed[s.id] = 'absent';
            else if (idx === 4) seed[s.id] = 'leave';
            else seed[s.id] = 'present';
          });
          sheets[sheetKey()] = seed;
        }
      }
      renderProfile();
      renderAll();
    }).catch(function (err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="5">' + UI.emptyStateHtml('Could not load classes', err.message, 'alert-triangle') + '</td></tr>';
      Notify.error('Failed to load teacher dashboard', err.message);
    });
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages['teacher-dashboard'] = init;
})(window);
