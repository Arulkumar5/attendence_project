/* ==========================================================================
   AttendFlow — Student Dashboard Controller (pages/student-dashboard.html)
   Strictly read-only personal attendance portal with data-driven profile,
   radial gauge, monthly chart, subject breakdown, and status/subject/date
   filtering + real CSV summary download.
   ========================================================================== */

(function (window) {
  'use strict';

  function init() {
    var Shell = window.AttendFlow.shell;
    if (!Shell.renderAppShell('student-dashboard')) return;

    var Api = window.AttendFlow.api;
    var Auth = window.AttendFlow.auth;
    var Attendance = window.AttendFlow.attendance;
    var UI = window.AttendFlow.ui;
    var Notify = window.AttendFlow.notifications;
    var Utils = window.AttendFlow.utils;
    var Icons = window.AttendIcons;
    var Config = window.AttendFlowConfig;
    var esc = Utils.escapeHtml;

    var user = Auth.getCurrentUser();
    var studentProfile = null;
    var subjects = [];
    var history = [];

    var statusFilter = 'all';
    var subjectFilter = 'All';
    var dateFilter = '';

    var subjectSelect = document.getElementById('student-history-subject');
    var dateInput = document.getElementById('student-history-date');
    var clearBtn = document.getElementById('student-clear-filters-btn');
    var historyBody = document.getElementById('student-history-body');

    function renderProfile(p) {
      var totalDays = Utils.safeNumber(p.presentDays) + Utils.safeNumber(p.absentDays) + Utils.safeNumber(p.leaveDays);
      var presentPct = totalDays > 0 ? ((p.presentDays / totalDays) * 100).toFixed(1) : '0.0';
      var absentPct = totalDays > 0 ? ((p.absentDays / totalDays) * 100).toFixed(1) : '0.0';
      var leavePct = totalDays > 0 ? ((p.leaveDays / totalDays) * 100).toFixed(1) : '0.0';
      var minReq = Config.MIN_ATTENDANCE_THRESHOLD;
      var margin = Utils.calculateAttendanceMargin(p.presentDays, totalDays, minReq);
      var isGood = p.attendanceRate >= minReq;

      document.getElementById('student-avatar').textContent = Utils.getInitials(p.name);
      document.getElementById('student-name').textContent = p.name;
      document.getElementById('student-standing-badge').outerHTML = UI.badgeHtml(
        isGood ? 'Good Standing' : 'Below ' + minReq + '%',
        isGood ? 'success' : 'danger',
        true,
        'sm'
      ).replace('<span ', '<span id="student-standing-badge" ');

      document.getElementById('student-meta-dept').textContent = p.department + ' · ' + p.year + ' (' + p.semester + ')';
      document.getElementById('student-meta-id').textContent = p.id;
      document.getElementById('student-meta-email').textContent = p.email;
      document.getElementById('student-meta-mentor').textContent = 'Mentor: ' + p.mentor;

      document.getElementById('student-present-val').textContent = String(p.presentDays);
      document.getElementById('student-present-pct').textContent = presentPct + '%';
      document.getElementById('student-total-sub').textContent = 'Out of ' + totalDays + ' total sessions';

      document.getElementById('student-absent-val').textContent = String(p.absentDays);
      document.getElementById('student-absent-pct').textContent = absentPct + '%';

      document.getElementById('student-leave-val').textContent = String(p.leaveDays);
      document.getElementById('student-leave-pct').textContent = leavePct + '%';

      /* Radial SVG gauge */
      var r = 56, circ = 2 * Math.PI * r;
      var rate = Utils.clamp(p.attendanceRate, 0, 100);
      var offset = circ - (rate / 100) * circ;
      var arc = document.getElementById('student-gauge-arc');
      arc.setAttribute('stroke-dasharray', String(circ));
      arc.setAttribute('stroke-dashoffset', String(offset));
      document.getElementById('student-gauge-val').textContent = rate.toFixed(1) + '%';

      var statusEl = document.getElementById('student-gauge-status');
      statusEl.textContent = isGood ? 'On Track' : 'Needs Attention';
      statusEl.style.color = isGood ? 'var(--emerald-700)' : 'var(--rose-700)';

      var tipEl = document.getElementById('student-gauge-alert');
      var diff = Math.abs(rate - minReq).toFixed(1);
      if (isGood) {
        tipEl.className = 'alert alert-success w-full';
        tipEl.innerHTML = Icons.svg('shield-check', 16) +
          '<p style="font-size:12px"><strong>+' + esc(diff) + '% above requirement.</strong> You are eligible for semester finals and can safely take up to <strong>' + margin.classesCount + ' leave ' + (margin.classesCount === 1 ? 'session' : 'sessions') + '</strong>.</p>';
      } else {
        tipEl.className = 'alert alert-error w-full';
        tipEl.innerHTML = Icons.svg('alert-triangle', 16) +
          '<p style="font-size:12px"><strong>' + esc(diff) + '% below requirement.</strong> Attend the next <strong>' + margin.classesCount + ' consecutive sessions</strong> to reach ' + minReq + '%.</p>';
      }
    }

    function renderSubjects(list) {
      var badge = document.getElementById('student-subjects-badge');
      if (badge) badge.textContent = list.length + ' Subjects';
      var container = document.getElementById('student-subjects-list');
      if (!list.length) {
        container.innerHTML = UI.emptyStateHtml('No enrolled subjects', 'Subject-wise breakdown will appear once courses are assigned.', 'book-open');
        return;
      }
      container.innerHTML = list.map(function (sub) {
        var pct = Utils.clamp(sub.percentage, 0, 100);
        var fillCls = pct < Config.MIN_ATTENDANCE_THRESHOLD ? ' rose' : (pct < 85 ? ' amber' : '');
        return (
          '<div class="dept-row">' +
            '<div class="dept-row-head">' +
              '<div class="truncate"><span class="font-mono" style="font-weight:600;color:var(--royal-700);margin-right:6px">' + esc(sub.code) + '</span><span style="font-weight:500;color:var(--slate-800)">' + esc(sub.name) + '</span></div>' +
              '<span class="tabular-nums" style="color:var(--slate-600);flex-shrink:0">' + Utils.safeNumber(sub.attended) + '/' + Utils.safeNumber(sub.total) + ' · <strong style="color:var(--slate-900)">' + pct.toFixed(1) + '%</strong></span>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill' + fillCls + '" style="width:' + pct + '%"></div></div>' +
          '</div>'
        );
      }).join('');

      if (subjectSelect) {
        var opts = '<option value="All">All Subjects</option>' + list.map(function (sub) {
          return '<option value="' + esc(sub.code) + '">' + esc(sub.code) + ' · ' + esc(sub.name) + '</option>';
        }).join('');
        subjectSelect.innerHTML = opts;
      }
    }

    function getFilteredHistory() {
      return history.filter(function (item) {
        var matchStatus = statusFilter === 'all' || item.status === statusFilter;
        var matchSubject = subjectFilter === 'All' || item.code === subjectFilter;
        var matchDate = !dateFilter || item.isoDate === dateFilter;
        return matchStatus && matchSubject && matchDate;
      });
    }

    function renderHistory() {
      var list = getFilteredHistory();
      var hasFilter = statusFilter !== 'all' || subjectFilter !== 'All' || Boolean(dateFilter);
      if (clearBtn) clearBtn.classList.toggle('hidden', !hasFilter);

      if (!list.length) {
        historyBody.innerHTML = '<tr><td colspan="6">' + UI.emptyStateHtml('No matching attendance records', 'Try changing the status, subject, or date filters.', 'calendar') + '</td></tr>';
        return;
      }

      historyBody.innerHTML = list.map(function (item) {
        var b = item.status === 'present'
          ? UI.badgeHtml('Present', 'success', true, 'sm')
          : item.status === 'absent'
            ? UI.badgeHtml('Absent', 'danger', true, 'sm')
            : UI.badgeHtml('Leave', 'warning', true, 'sm');
        return (
          '<tr>' +
            '<td style="white-space:nowrap"><div class="flex items-center gap-2" style="font-size:12px">' + Icons.svg('calendar', 14) + '<strong style="color:var(--slate-900)">' + esc(item.date) + '</strong><span style="color:var(--slate-500)">(' + esc(item.day) + ')</span></div></td>' +
            '<td><p style="font-weight:600;color:var(--slate-900)">' + esc(item.name) + '</p><p class="font-mono" style="font-size:11px;color:var(--royal-700)">' + esc(item.code) + '</p></td>' +
            '<td style="white-space:nowrap">' + esc(item.faculty) + '</td>' +
            '<td class="tabular-nums" style="white-space:nowrap;color:var(--slate-600)">' + esc(item.slot) + '</td>' +
            '<td>' + b + '</td>' +
            '<td style="color:var(--slate-600)">' + (item.remark ? esc(item.remark) : '<span style="color:var(--slate-400)">—</span>') + '</td>' +
          '</tr>'
        );
      }).join('');
    }

    document.querySelectorAll('[data-history-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        statusFilter = btn.dataset.historyFilter;
        document.querySelectorAll('[data-history-filter]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderHistory();
      });
    });

    if (subjectSelect) {
      subjectSelect.addEventListener('change', function () {
        subjectFilter = subjectSelect.value;
        renderHistory();
      });
    }
    if (dateInput) {
      dateInput.addEventListener('change', function () {
        dateFilter = dateInput.value;
        renderHistory();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        statusFilter = 'all';
        subjectFilter = 'All';
        dateFilter = '';
        if (subjectSelect) subjectSelect.value = 'All';
        if (dateInput) dateInput.value = '';
        document.querySelectorAll('[data-history-filter]').forEach(function (b) {
          var active = b.dataset.historyFilter === 'all';
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderHistory();
      });
    }

    document.getElementById('student-download-btn').addEventListener('click', function () {
      if (!studentProfile) return;
      Attendance.exportHistoryCsv(studentProfile.name, studentProfile.id, getFilteredHistory());
      Notify.success('Attendance summary downloaded', 'Saved filtered history as CSV.');
    });

    /* Load data */
    historyBody.innerHTML = '<tr><td colspan="6">' + UI.loadingStateHtml('Loading attendance history...') + '</td></tr>';
    var studentId = (user && user.role === 'student' && user.id) ? user.id : 'STU-2026-001';

    Api.getStudentDashboard(studentId).then(function (data) {
      studentProfile = data.student;
      subjects = data.subjects || [];
      history = data.history || [];
      renderProfile(studentProfile);
      UI.renderBarChart(
        document.getElementById('student-monthly-chart'),
        data.monthlyChart || [],
        document.getElementById('student-chart-tooltip'),
        { height: 245, padL: 34 }
      );
      renderSubjects(subjects);
      renderHistory();
    }).catch(function (err) {
      historyBody.innerHTML = '<tr><td colspan="6">' + UI.emptyStateHtml('Could not load student data', err.message, 'alert-triangle') + '</td></tr>';
      Notify.error('Failed to load dashboard', err.message);
    });
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages['student-dashboard'] = init;
})(window);
