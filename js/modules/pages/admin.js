/* ==========================================================================
   AttendFlow — Admin Dashboard Controller (pages/admin-dashboard.html)
   Data-driven KPIs, attendance overview charts, department breakdown,
   activity feed, low-attendance alerts, CSV export & teacher directory modal.
   ========================================================================== */

(function (window) {
  'use strict';

  function init() {
    var Shell = window.AttendFlow.shell;
    if (!Shell.renderAppShell('admin-dashboard')) return;

    var Api = window.AttendFlow.api;
    var Auth = window.AttendFlow.auth;
    var UI = window.AttendFlow.ui;
    var Notify = window.AttendFlow.notifications;
    var Utils = window.AttendFlow.utils;
    var Validation = window.AttendFlow.validation;
    var Icons = window.AttendIcons;
    var Storage = window.AttendFlow.storage;
    var Config = window.AttendFlowConfig;
    var esc = Utils.escapeHtml;

    var user = Auth.getCurrentUser();
    var dashboardData = null;
    var currentRange = 'weekly';
    var currentType = 'area';
    var teachersCache = [];

    var chartEl = document.getElementById('admin-overview-chart');
    var tooltipEl = document.getElementById('admin-chart-tooltip');

    function setGreeting() {
      var titleEl = document.getElementById('admin-greeting-title');
      if (titleEl) {
        var name = (user && user.name) || 'Administrator';
        titleEl.textContent = Utils.getGreetingByHour() + ', ' + name;
      }
    }

    function drawChart() {
      if (!dashboardData) return;
      var dataset = currentRange === 'weekly' ? dashboardData.weeklyTrend : dashboardData.monthlyTrend;
      if (currentType === 'area') UI.renderAreaChart(chartEl, dataset, tooltipEl);
      else UI.renderBarChart(chartEl, dataset, tooltipEl);
    }

    function renderStats(stats) {
      document.getElementById('admin-hero-rate').textContent = 'Campus Attendance Rate: ' + stats.attendanceRate + '%';
      document.getElementById('admin-hero-sessions').textContent = String(stats.loggedSessionsToday);
      document.getElementById('admin-hero-scheduled').textContent = String(stats.scheduledSessionsToday);
      document.getElementById('admin-hero-risk').textContent = String(stats.atRiskCount);

      document.getElementById('kpi-total-students').textContent = Utils.safeNumber(stats.totalStudents).toLocaleString();
      document.getElementById('kpi-students-sub').textContent = 'Across ' + stats.departmentsCount + ' departments · ' + stats.directoryCount + ' in active directory';

      document.getElementById('kpi-total-teachers').textContent = Utils.safeNumber(stats.totalTeachers).toLocaleString();
      document.getElementById('kpi-teachers-sub').textContent = stats.activeTeachersToday + ' active today · ' + stats.teachersOnLeave + ' on planned leave';

      document.getElementById('kpi-present-today').textContent = Utils.safeNumber(stats.presentToday).toLocaleString();
      document.getElementById('kpi-present-delta').textContent = stats.attendanceRate + '%';

      document.getElementById('kpi-absent-today').textContent = Utils.safeNumber(stats.absentToday).toLocaleString();
      document.getElementById('kpi-absent-delta').textContent = stats.absentRate + '%';
      document.getElementById('kpi-absent-sub').textContent = stats.approvedLeavesToday + ' approved leaves · ' + stats.unexcusedAbsentToday + ' unexcused';

      document.getElementById('quick-notify-sub').textContent = stats.atRiskCount + ' below ' + Config.MIN_ATTENDANCE_THRESHOLD + '%';
    }

    function renderDepartments(departments) {
      var deptWrap = document.getElementById('dept-breakdown-list');
      var badge = document.getElementById('dept-count-badge');
      if (badge) badge.textContent = departments.length + ' Depts';
      if (!departments.length) {
        deptWrap.innerHTML = UI.emptyStateHtml('No department data', 'Department statistics will appear once classes are logged.', 'bar-chart');
        return;
      }
      deptWrap.innerHTML = departments.map(function (dept) {
        var rate = Utils.clamp(dept.rate, 0, 100);
        var isLow = rate < 85;
        var trendStr = String(dept.trend || '0%');
        var isPos = trendStr.charAt(0) === '+';
        return (
          '<div class="dept-row">' +
            '<div class="dept-row-head">' +
              '<div class="truncate"><strong style="color:var(--slate-800)">' + esc(dept.name) + '</strong> <span style="color:var(--slate-500)">(' + Utils.safeNumber(dept.students) + ')</span></div>' +
              '<div class="flex items-center gap-2 tabular-nums" style="flex-shrink:0">' +
                '<span style="font-size:11px;font-weight:600;color:' + (isPos ? 'var(--emerald-700)' : 'var(--rose-700)') + '">' + esc(trendStr) + '</span>' +
                '<strong style="color:var(--slate-900);width:42px;text-align:right">' + rate + '%</strong>' +
              '</div>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill' + (isLow ? ' amber' : '') + '" style="width:' + rate + '%"></div></div>' +
          '</div>'
        );
      }).join('');
    }

    function renderActivities(activities) {
      var metaMap = {
        submitted: { icon: 'check-circle', variant: 'success', label: 'Submitted', bg: 'var(--emerald-50)', color: 'var(--emerald-700)', border: 'var(--emerald-200)' },
        completed: { icon: 'clock', variant: 'royal', label: 'Updated', bg: 'var(--royal-50)', color: 'var(--royal-700)', border: 'var(--royal-200)' },
        added: { icon: 'user-plus', variant: 'indigo', label: 'Enrolled', bg: 'var(--indigo-50)', color: 'var(--indigo-700)', border: 'var(--indigo-200)' },
        alert: { icon: 'bell-ring', variant: 'warning', label: 'Alert', bg: 'var(--amber-50)', color: 'var(--amber-700)', border: 'var(--amber-200)' }
      };
      var container = document.getElementById('admin-activity-list');
      if (!activities.length) {
        container.innerHTML = UI.emptyStateHtml('No recent activity', 'Attendance submissions and student updates will appear here.', 'clock');
        return;
      }
      container.innerHTML = activities.slice(0, 6).map(function (act) {
        var m = metaMap[act.status] || metaMap.completed;
        return (
          '<div class="activity-item">' +
            '<div class="flex items-start gap-3" style="min-width:0">' +
              '<div class="activity-avatar-wrap">' +
                UI.avatarHtml(act.actor, 'md', 'avatar-royal') +
                '<span class="activity-mini-badge" style="background:' + m.bg + ';color:' + m.color + ';border-color:' + m.border + '">' + Icons.svg(m.icon, 10) + '</span>' +
              '</div>' +
              '<div style="min-width:0">' +
                '<p style="font-size:13px;color:var(--slate-700);line-height:1.4"><strong>' + esc(act.actor) + '</strong> ' + esc(act.action) + ' <strong style="color:var(--royal-700)">' + esc(act.target) + '</strong></p>' +
                '<p style="font-size:12px;color:var(--slate-600);margin-top:2px">' + esc(act.meta) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="flex items-center gap-3" style="flex-shrink:0">' +
              UI.badgeHtml(m.label, m.variant, true, 'sm') +
              '<span class="tabular-nums" style="font-size:11.5px;color:var(--slate-500);min-width:74px;text-align:right">' + esc(act.timestamp) + '</span>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    function loadDashboard() {
      setGreeting();
      chartEl.innerHTML = UI.loadingStateHtml('Loading attendance trends...');
      Api.getAdminDashboard().then(function (data) {
        dashboardData = data;
        renderStats(data.stats);
        drawChart();
        renderDepartments(data.departments || []);
        renderActivities(data.activities || []);
        Shell.refreshShellMeta();
      }).catch(function (err) {
        chartEl.innerHTML = UI.emptyStateHtml('Could not load dashboard', err.message || 'Check backend API connectivity.', 'alert-triangle');
        Notify.error('Failed to load dashboard', err.message);
      });
    }

    /* Chart toggles */
    document.querySelectorAll('[data-chart-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentType = btn.dataset.chartType;
        document.querySelectorAll('[data-chart-type]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        drawChart();
      });
    });
    document.querySelectorAll('[data-chart-range]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentRange = btn.dataset.chartRange;
        document.querySelectorAll('[data-chart-range]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        drawChart();
      });
    });

    /* Real CSV exports */
    function exportReportCsv() {
      if (!dashboardData) return;
      var dataset = currentRange === 'weekly' ? dashboardData.weeklyTrend : dashboardData.monthlyTrend;
      var headers = ['Period', 'Present', 'Absent', 'Approved Leave', 'Total', 'Attendance %'];
      var rows = dataset.map(function (d) {
        var total = Utils.safeNumber(d.present) + Utils.safeNumber(d.absent) + Utils.safeNumber(d.leave);
        var pct = total > 0 ? ((d.present / total) * 100).toFixed(1) : '0.0';
        return [d.label, d.present, d.absent, d.leave, total, pct];
      });
      Utils.downloadCsv('attendflow-overview-' + currentRange + '-' + Utils.getTodayISO() + '.csv', headers, rows);
      Notify.success('Attendance report downloaded', 'Exported ' + currentRange + ' overview as CSV.');
    }

    function exportActivityCsv() {
      if (!dashboardData) return;
      var headers = ['Actor', 'Action', 'Target', 'Details', 'Status', 'Timestamp'];
      var rows = (dashboardData.activities || []).map(function (a) {
        return [a.actor, a.action, a.target, a.meta, a.status, a.timestamp];
      });
      Utils.downloadCsv('attendflow-activity-log-' + Utils.getTodayISO() + '.csv', headers, rows);
      Notify.success('Activity log downloaded', 'Exported ' + rows.length + ' recent events as CSV.');
    }

    document.getElementById('quick-export-btn').addEventListener('click', exportReportCsv);
    document.getElementById('export-log-btn').addEventListener('click', exportActivityCsv);

    /* Notify low attendance */
    var notifyBtn = document.getElementById('quick-notify-btn');
    notifyBtn.addEventListener('click', function () {
      notifyBtn.disabled = true;
      Api.dispatchLowAttendanceAlerts().then(function (res) {
        notifyBtn.disabled = false;
        var count = res.notifiedCount || 0;
        if (count === 0) {
          Notify.success('All students on track', 'No students are currently below ' + Config.MIN_ATTENDANCE_THRESHOLD + '%.');
        } else {
          Notify.warning(
            (Config.USE_MOCK_API ? 'Alert notice simulated' : 'Alerts dispatched'),
            count + ' student' + (count > 1 ? 's' : '') + ' flagged below ' + Config.MIN_ATTENDANCE_THRESHOLD + '% attendance.'
          );
          loadDashboard();
        }
      }).catch(function (err) {
        notifyBtn.disabled = false;
        Notify.error('Failed to send alerts', err.message);
      });
    });

    /* Teacher Directory Modal (keeps existing dashboard design untouched) */
    var teacherCardBtn = document.getElementById('open-teachers-modal-btn');
    var teacherSearch = document.getElementById('teacher-dir-search');
    var teacherListEl = document.getElementById('teacher-dir-list');
    var addTeacherForm = document.getElementById('add-teacher-form');
    var addTeacherErr = document.getElementById('add-teacher-error');

    function renderTeachersList(list) {
      if (!teacherListEl) return;
      if (!list.length) {
        teacherListEl.innerHTML = UI.emptyStateHtml('No faculty matched', 'Try a different name, department, or ID.', 'users');
        return;
      }
      teacherListEl.innerHTML = list.map(function (t) {
        var variant = t.status === 'Active' ? 'success' : 'warning';
        return (
          '<div class="activity-item" style="margin:0;padding:12px 10px">' +
            '<div class="flex items-center gap-3" style="min-width:0">' +
              UI.avatarHtml(t.name, 'md', t.avatarTheme || 'avatar-indigo') +
              '<div style="min-width:0">' +
                '<p class="truncate" style="font-size:13px;font-weight:600;color:var(--slate-900)">' + esc(t.name) + ' <span class="font-mono" style="font-size:11px;color:var(--royal-700);font-weight:600">' + esc(t.id) + '</span></p>' +
                '<p class="truncate" style="font-size:11.5px;color:var(--slate-600)">' + esc(t.department) + ' · ' + esc(t.email) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="flex items-center gap-2" style="flex-shrink:0">' +
              UI.badgeHtml(t.status, variant, true, 'sm') +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    function loadTeachers(query) {
      if (!teacherListEl) return;
      teacherListEl.innerHTML = UI.loadingStateHtml('Loading faculty directory...');
      Api.getTeachers({ search: query || '' }).then(function (res) {
        teachersCache = res.teachers || [];
        renderTeachersList(teachersCache);
      }).catch(function (err) {
        teacherListEl.innerHTML = UI.emptyStateHtml('Could not load teachers', err.message, 'alert-triangle');
      });
    }

    if (teacherCardBtn) {
      teacherCardBtn.addEventListener('click', function () {
        if (teacherSearch) teacherSearch.value = '';
        if (addTeacherErr) addTeacherErr.classList.add('hidden');
        UI.openModal('teachers-modal');
        loadTeachers('');
      });
    }
    if (teacherSearch) {
      teacherSearch.addEventListener('input', Utils.debounce(function (e) {
        loadTeachers(e.target.value);
      }, Config.SEARCH_DEBOUNCE_MS));
    }
    if (addTeacherForm) {
      addTeacherForm.addEventListener('submit', function (e) {
        e.preventDefault();
        addTeacherErr.classList.add('hidden');
        var idEl = document.getElementById('new-teacher-id');
        var nameEl = document.getElementById('new-teacher-name');
        var emailEl = document.getElementById('new-teacher-email');
        var deptEl = document.getElementById('new-teacher-dept');
        var state = Storage.loadState();
        var payload = {
          id: idEl.value.trim().toUpperCase(),
          name: nameEl.value.trim(),
          email: emailEl.value.trim(),
          department: deptEl.value
        };
        var check = Validation.validateTeacherPayload(payload, state.teachers.map(function (t) { return t.id; }));
        if (!check.valid) {
          addTeacherErr.textContent = check.firstError;
          addTeacherErr.classList.remove('hidden');
          Notify.error('Validation error', check.firstError);
          return;
        }
        var submitBtn = addTeacherForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        Api.createTeacher(payload).then(function () {
          if (submitBtn) submitBtn.disabled = false;
          idEl.value = ''; nameEl.value = ''; emailEl.value = '';
          Notify.success('Faculty added', payload.name + ' added to ' + payload.department + '.');
          loadTeachers(teacherSearch ? teacherSearch.value : '');
          loadDashboard();
        }).catch(function (err) {
          if (submitBtn) submitBtn.disabled = false;
          addTeacherErr.textContent = err.message;
          addTeacherErr.classList.remove('hidden');
          Notify.error('Could not add faculty', err.message);
        });
      });
    }

    loadDashboard();
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages['admin-dashboard'] = init;
})(window);
