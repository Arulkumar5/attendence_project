/* ==========================================================================
   AttendFlow — Page Controllers & Interactive Vanilla JS Logic
   Handles all 8 pages cleanly with zero framework dependencies
   ========================================================================== */

(function () {
  'use strict';

  var App = window.AttendApp;
  var Data = window.AttendData;
  var Icons = window.AttendIcons;
  var esc = App.escapeHtml;

  /* ------------------------------------------------------------------
     Lightweight Interactive SVG Chart Helpers (Area + Grouped Bar)
     ------------------------------------------------------------------ */
  function renderAreaChart(container, data, tooltipEl) {
    var w = 640, h = 260, padL = 44, padR = 16, padT = 16, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var maxVal = Math.max.apply(null, data.map(function (d) { return Math.max(d.present, d.absent); }));
    var yMax = Math.ceil((maxVal * 1.1) / 500) * 500 || 100;

    function xPos(i) { return padL + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2); }
    function yPos(v) { return padT + plotH - (v / yMax) * plotH; }

    var gridLines = '';
    for (var g = 0; g <= 4; g++) {
      var gyVal = Math.round((yMax / 4) * g);
      var gy = yPos(gyVal);
      gridLines += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (w - padR) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-dasharray="3 3" />';
      gridLines += '<text x="' + (padL - 8) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="11" fill="#64748b">' + gyVal + '</text>';
    }

    var pPts = data.map(function (d, i) { return xPos(i) + ',' + yPos(d.present); });
    var aPts = data.map(function (d, i) { return xPos(i) + ',' + yPos(d.absent); });

    var pArea = 'M ' + xPos(0) + ',' + (padT + plotH) + ' L ' + pPts.join(' L ') + ' L ' + xPos(data.length - 1) + ',' + (padT + plotH) + ' Z';
    var aArea = 'M ' + xPos(0) + ',' + (padT + plotH) + ' L ' + aPts.join(' L ') + ' L ' + xPos(data.length - 1) + ',' + (padT + plotH) + ' Z';

    var labels = data.map(function (d, i) {
      return '<text x="' + xPos(i) + '" y="' + (h - 10) + '" text-anchor="middle" font-size="12" fill="#475569">' + esc(d.label) + '</text>';
    }).join('');

    var hitAreas = data.map(function (d, i) {
      var x = xPos(i);
      return (
        '<g class="chart-pt" data-index="' + i + '" style="cursor:pointer">' +
          '<circle cx="' + x + '" cy="' + yPos(d.present) + '" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="2" />' +
          '<circle cx="' + x + '" cy="' + yPos(d.absent) + '" r="4" fill="#e11d48" stroke="#fff" stroke-width="2" />' +
          '<rect x="' + (x - 32) + '" y="' + padT + '" width="64" height="' + plotH + '" fill="transparent" />' +
        '</g>'
      );
    }).join('');

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Attendance overview area chart">' +
        '<defs>' +
          '<linearGradient id="afPresentGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="5%" stop-color="#1d4ed8" stop-opacity="0.22"/>' +
            '<stop offset="95%" stop-color="#1d4ed8" stop-opacity="0.01"/>' +
          '</linearGradient>' +
          '<linearGradient id="afAbsentGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="5%" stop-color="#f43f5e" stop-opacity="0.18"/>' +
            '<stop offset="95%" stop-color="#f43f5e" stop-opacity="0.01"/>' +
          '</linearGradient>' +
        '</defs>' +
        gridLines +
        '<path d="' + pArea + '" fill="url(#afPresentGrad)" />' +
        '<path d="' + aArea + '" fill="url(#afAbsentGrad)" />' +
        '<polyline fill="none" stroke="#1d4ed8" stroke-width="2.5" points="' + pPts.join(' ') + '" />' +
        '<polyline fill="none" stroke="#e11d48" stroke-width="2" points="' + aPts.join(' ') + '" />' +
        labels + hitAreas +
      '</svg>';

    bindChartTooltips(container, tooltipEl, data, function (d) {
      return (
        '<strong style="display:block;margin-bottom:4px;color:#0f172a">' + esc(d.label) + '</strong>' +
        '<div style="color:#1d4ed8">Present: <strong>' + d.present.toLocaleString() + '</strong></div>' +
        '<div style="color:#be123c">Absent: <strong>' + d.absent.toLocaleString() + '</strong></div>' +
        '<div style="color:#b45309">Leave: <strong>' + d.leave.toLocaleString() + '</strong></div>'
      );
    }, function (i) { return (xPos(i) / w) * 100; });
  }

  function renderBarChart(container, data, tooltipEl, opts) {
    var o = opts || {};
    var w = 640, h = o.height || 260, padL = o.padL || 44, padR = 16, padT = 16, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var maxVal = Math.max.apply(null, data.map(function (d) { return Math.max(d.present, d.absent, d.leave || 0); }));
    var stepUnit = maxVal > 100 ? 500 : 5;
    var yMax = Math.ceil((maxVal * 1.15) / stepUnit) * stepUnit || 10;

    function yPos(v) { return padT + plotH - (v / yMax) * plotH; }

    var gridLines = '';
    for (var g = 0; g <= 4; g++) {
      var gyVal = Math.round((yMax / 4) * g);
      var gy = yPos(gyVal);
      gridLines += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (w - padR) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-dasharray="3 3" />';
      gridLines += '<text x="' + (padL - 8) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="11" fill="#64748b">' + gyVal + '</text>';
    }

    var groupW = plotW / data.length;
    var bars = data.map(function (d, i) {
      var cx = padL + groupW * i + groupW / 2;
      var bw = Math.min(24, groupW * 0.24);
      var pH = (d.present / yMax) * plotH;
      var aH = (d.absent / yMax) * plotH;
      var lH = ((d.leave || 0) / yMax) * plotH;
      return (
        '<g class="chart-pt" data-index="' + i + '" style="cursor:pointer">' +
          '<rect x="' + (cx - bw * 1.5 - 2) + '" y="' + yPos(d.present) + '" width="' + bw + '" height="' + pH + '" rx="4" fill="#1d4ed8" />' +
          '<rect x="' + (cx - bw * 0.5) + '" y="' + yPos(d.absent) + '" width="' + bw + '" height="' + aH + '" rx="4" fill="#f43f5e" />' +
          '<rect x="' + (cx + bw * 0.5 + 2) + '" y="' + yPos(d.leave || 0) + '" width="' + bw + '" height="' + lH + '" rx="4" fill="#fbbf24" />' +
          '<rect x="' + (cx - groupW / 2) + '" y="' + padT + '" width="' + groupW + '" height="' + plotH + '" fill="transparent" />' +
        '</g>' +
        '<text x="' + cx + '" y="' + (h - 10) + '" text-anchor="middle" font-size="12" fill="#475569">' + esc(d.label) + '</text>'
      );
    }).join('');

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Attendance bar chart">' +
        gridLines + bars +
      '</svg>';

    bindChartTooltips(container, tooltipEl, data, function (d) {
      return (
        '<strong style="display:block;margin-bottom:4px;color:#0f172a">' + esc(d.label) + '</strong>' +
        '<div style="color:#1d4ed8">Present: <strong>' + d.present.toLocaleString() + '</strong></div>' +
        '<div style="color:#be123c">Absent: <strong>' + d.absent.toLocaleString() + '</strong></div>' +
        '<div style="color:#b45309">Leave: <strong>' + (d.leave || 0).toLocaleString() + '</strong></div>'
      );
    }, function (i) { return ((padL + groupW * i + groupW / 2) / w) * 100; });
  }

  function bindChartTooltips(container, tooltipEl, data, renderHtml, getLeftPct) {
    if (!tooltipEl) return;
    container.querySelectorAll('.chart-pt').forEach(function (pt) {
      pt.addEventListener('mouseenter', function () {
        var idx = Number(pt.dataset.index);
        var item = data[idx];
        if (!item) return;
        tooltipEl.innerHTML = renderHtml(item);
        tooltipEl.style.left = Math.min(88, Math.max(12, getLeftPct(idx))) + '%';
        tooltipEl.style.top = '34%';
        tooltipEl.classList.add('visible');
      });
      pt.addEventListener('mouseleave', function () {
        tooltipEl.classList.remove('visible');
      });
    });
  }

  /* ------------------------------------------------------------------
     1. Login Page (index.html)
     ------------------------------------------------------------------ */
  function initLoginPage() {
    var selectedRole = 'admin';
    var emailInput = document.getElementById('login-email');
    var passInput = document.getElementById('login-password');
    var emailErr = document.getElementById('login-email-error');
    var passErr = document.getElementById('login-password-error');
    var submitBtn = document.getElementById('login-submit-btn');
    var submitLabel = document.getElementById('login-submit-label');
    var roleCards = document.querySelectorAll('[data-role-card]');
    var demoContainer = document.getElementById('demo-credentials-list');
    var togglePassBtn = document.getElementById('toggle-password-btn');
    var form = document.getElementById('login-form');

    function syncRoleUI(roleId) {
      selectedRole = roleId;
      var roleObj = Data.ROLES.find(function (r) { return r.id === roleId; }) || Data.ROLES[0];
      emailInput.value = roleObj.email;
      passInput.value = Data.DEMO_PASSWORD;
      clearErrors();
      roleCards.forEach(function (card) {
        var active = card.dataset.roleCard === roleId;
        card.classList.toggle('active', active);
        card.setAttribute('aria-checked', active ? 'true' : 'false');
      });
      if (submitLabel) submitLabel.textContent = 'Sign in as ' + roleObj.label;
      renderDemoList();
    }

    function clearErrors() {
      emailInput.classList.remove('is-error');
      passInput.classList.remove('is-error');
      emailErr.classList.add('hidden');
      passErr.classList.add('hidden');
    }

    function renderDemoList() {
      if (!demoContainer) return;
      demoContainer.innerHTML = Data.ROLES.map(function (r) {
        var isSel = r.id === selectedRole;
        return (
          '<div class="demo-cred-row' + (isSel ? ' active' : '') + '">' +
            '<div style="min-width:0;flex:1">' +
              '<div class="flex items-center gap-2">' +
                '<strong style="font-size:11.5px;color:var(--slate-900)">' + r.label + '</strong>' +
                (isSel ? '<span style="font-size:10px;font-weight:600;color:var(--royal-700);background:#fff;border:1px solid var(--royal-200);padding:0 6px;border-radius:5px">Selected</span>' : '') +
              '</div>' +
              '<p class="font-mono truncate" style="font-size:11px;color:var(--slate-700);margin-top:2px">' + esc(r.email) + '</p>' +
            '</div>' +
            '<div class="flex items-center gap-2" style="flex-shrink:0">' +
              '<button type="button" class="icon-btn" style="width:32px;height:32px;border-radius:8px" data-copy-email="' + esc(r.email) + '" data-copy-label="' + r.label + '" aria-label="Copy ' + r.label + ' email" title="Copy email">' + Icons.svg('copy', 14) + '</button>' +
              '<button type="button" class="btn btn-xs ' + (isSel ? 'btn-primary' : 'btn-secondary') + '" data-use-role="' + r.id + '">Use</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      demoContainer.querySelectorAll('[data-use-role]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var roleId = btn.dataset.useRole;
          syncRoleUI(roleId);
          var roleObj = Data.ROLES.find(function (x) { return x.id === roleId; });
          App.showToast('info', roleObj.label + ' demo credentials filled', 'Ready to sign in as ' + roleObj.email + '.');
        });
      });

      demoContainer.querySelectorAll('[data-copy-email]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var email = btn.dataset.copyEmail;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).catch(function () {});
          }
          App.showToast('success', 'Copied ' + btn.dataset.copyLabel + ' email', email);
        });
      });
    }

    roleCards.forEach(function (card) {
      card.addEventListener('click', function () {
        syncRoleUI(card.dataset.roleCard);
      });
    });

    if (togglePassBtn) {
      togglePassBtn.addEventListener('click', function () {
        var isHidden = passInput.type === 'password';
        passInput.type = isHidden ? 'text' : 'password';
        togglePassBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        togglePassBtn.innerHTML = Icons.svg(isHidden ? 'eye-off' : 'eye', 16);
      });
    }

    emailInput.addEventListener('input', function () {
      emailInput.classList.remove('is-error');
      emailErr.classList.add('hidden');
    });
    passInput.addEventListener('input', function () {
      passInput.classList.remove('is-error');
      passErr.classList.add('hidden');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = emailInput.value.trim();
      var pass = passInput.value;
      var hasErr = false;

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emailInput.classList.add('is-error');
        emailErr.classList.remove('hidden');
        hasErr = true;
      }
      if (!pass || pass.length < 6) {
        passInput.classList.add('is-error');
        passErr.classList.remove('hidden');
        hasErr = true;
      }

      if (hasErr) {
        App.showToast('error', 'Check login credentials', 'Fix the highlighted fields to continue.');
        return;
      }

      submitBtn.disabled = true;
      var roleObj = Data.ROLES.find(function (r) { return r.id === selectedRole; }) || Data.ROLES[0];
      submitLabel.textContent = 'Signing in...';

      window.AttendFlowAPI.login({ email: email, password: '***', role: selectedRole }).then(function () {
        var state = App.loadState();
        state.role = selectedRole;
        state.pendingToast = {
          type: 'success',
          title: 'Demo sign-in as ' + roleObj.label,
          description: 'Welcome, ' + email + ' (no backend auth connected).'
        };
        App.saveState(state);
        window.setTimeout(function () {
          window.location.href = 'pages/' + roleObj.home;
        }, 380);
      });
    });

    /* Forgot password modal */
    var forgotOpenBtn = document.getElementById('forgot-password-btn');
    var forgotForm = document.getElementById('forgot-form');
    var forgotInput = document.getElementById('forgot-email');
    var forgotSuccess = document.getElementById('forgot-success');
    var forgotSendBtn = document.getElementById('forgot-send-btn');
    var forgotCancelBtn = document.getElementById('forgot-cancel-btn');
    var forgotDoneBtn = document.getElementById('forgot-done-btn');

    if (forgotOpenBtn) {
      forgotOpenBtn.addEventListener('click', function () {
        forgotInput.value = emailInput.value;
        forgotForm.classList.remove('hidden');
        forgotSuccess.classList.add('hidden');
        forgotSendBtn.classList.remove('hidden');
        forgotCancelBtn.classList.remove('hidden');
        forgotDoneBtn.classList.add('hidden');
        App.openModal('forgot-modal');
      });
    }
    if (forgotSendBtn) {
      forgotSendBtn.addEventListener('click', function () {
        var val = forgotInput.value.trim();
        if (!val || val.indexOf('@') === -1) {
          App.showToast('error', 'Invalid email address', 'Enter your college email to receive a reset link.');
          return;
        }
        document.getElementById('forgot-sent-email').textContent = val;
        forgotForm.classList.add('hidden');
        forgotSuccess.classList.remove('hidden');
        forgotSendBtn.classList.add('hidden');
        forgotCancelBtn.classList.add('hidden');
        forgotDoneBtn.classList.remove('hidden');
        App.showToast('success', 'Reset link simulated', 'Demo reset notice shown for ' + val + '.');
      });
    }

    App.bindModals();
    syncRoleUI('admin');
  }

  /* ------------------------------------------------------------------
     2. Admin Dashboard (pages/admin-dashboard.html)
     ------------------------------------------------------------------ */
  function initAdminDashboard() {
    App.renderAppShell('admin-dashboard');
    var state = App.loadState();

    var extra = state.students.length - Data.INITIAL_STUDENTS.length;
    var totalCampus = 2480 + extra;
    var presentToday = 2218 + Math.max(0, extra);
    var absentToday = 262;
    var presentPct = ((presentToday / totalCampus) * 100).toFixed(1);
    var absentPct = ((absentToday / totalCampus) * 100).toFixed(1);
    var atRiskCount = state.students.filter(function (s) { return s.attendanceRate < 75; }).length;

    document.getElementById('admin-hero-rate').textContent = 'Campus Attendance Rate: ' + presentPct + '%';
    document.getElementById('admin-hero-risk').textContent = String(atRiskCount);
    document.getElementById('kpi-total-students').textContent = totalCampus.toLocaleString();
    document.getElementById('kpi-students-sub').textContent = 'Across 6 departments · ' + state.students.length + ' in active directory';
    document.getElementById('kpi-present-today').textContent = presentToday.toLocaleString();
    document.getElementById('kpi-present-delta').textContent = presentPct + '%';
    document.getElementById('kpi-absent-today').textContent = absentToday.toLocaleString();
    document.getElementById('kpi-absent-delta').textContent = absentPct + '%';
    document.getElementById('quick-notify-sub').textContent = atRiskCount + ' below 75%';

    var chartEl = document.getElementById('admin-overview-chart');
    var tooltipEl = document.getElementById('admin-chart-tooltip');
    var currentRange = 'weekly';
    var currentType = 'area';

    function drawChart() {
      var dataset = currentRange === 'weekly' ? Data.ADMIN_WEEKLY_DATA : Data.ADMIN_MONTHLY_DATA;
      if (currentType === 'area') renderAreaChart(chartEl, dataset, tooltipEl);
      else renderBarChart(chartEl, dataset, tooltipEl);
    }

    document.querySelectorAll('[data-chart-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentType = btn.dataset.chartType;
        document.querySelectorAll('[data-chart-type]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        drawChart();
      });
    });
    document.querySelectorAll('[data-chart-range]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentRange = btn.dataset.chartRange;
        document.querySelectorAll('[data-chart-range]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        drawChart();
      });
    });
    drawChart();

    /* Department Progress Bars */
    var deptWrap = document.getElementById('dept-breakdown-list');
    deptWrap.innerHTML = Data.DEPARTMENT_SUMMARY.map(function (dept) {
      var isLow = dept.rate < 85;
      var isPos = dept.trend.charAt(0) === '+';
      return (
        '<div class="dept-row">' +
          '<div class="dept-row-head">' +
            '<div class="truncate"><strong style="color:var(--slate-800)">' + esc(dept.name) + '</strong> <span style="color:var(--slate-500)">(' + dept.students + ')</span></div>' +
            '<div class="flex items-center gap-2 tabular-nums" style="flex-shrink:0">' +
              '<span style="font-size:11px;font-weight:600;color:' + (isPos ? 'var(--emerald-700)' : 'var(--rose-700)') + '">' + dept.trend + '</span>' +
              '<strong style="color:var(--slate-900);width:40px;text-align:right">' + dept.rate + '%</strong>' +
            '</div>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill' + (isLow ? ' amber' : '') + '" style="width:' + dept.rate + '%"></div></div>' +
        '</div>'
      );
    }).join('');

    /* Recent Activity Feed */
    var metaMap = {
      submitted: { icon: 'check-circle', variant: 'success', label: 'Submitted', bg: 'var(--emerald-50)', color: 'var(--emerald-700)', border: 'var(--emerald-200)' },
      completed: { icon: 'clock', variant: 'royal', label: 'Updated', bg: 'var(--royal-50)', color: 'var(--royal-700)', border: 'var(--royal-200)' },
      added: { icon: 'user-plus', variant: 'indigo', label: 'Enrolled', bg: 'var(--indigo-50)', color: 'var(--indigo-700)', border: 'var(--indigo-200)' },
      alert: { icon: 'bell-ring', variant: 'warning', label: 'Alert', bg: 'var(--amber-50)', color: 'var(--amber-700)', border: 'var(--amber-200)' }
    };
    document.getElementById('admin-activity-list').innerHTML = state.activities.slice(0, 6).map(function (act) {
      var m = metaMap[act.status] || metaMap.completed;
      return (
        '<div class="activity-item">' +
          '<div class="flex items-start gap-3" style="min-width:0">' +
            '<div class="activity-avatar-wrap">' +
              App.avatarHtml(act.actor, 'md', 'avatar-royal') +
              '<span class="activity-mini-badge" style="background:' + m.bg + ';color:' + m.color + ';border-color:' + m.border + '">' + Icons.svg(m.icon, 10) + '</span>' +
            '</div>' +
            '<div style="min-width:0">' +
              '<p style="font-size:13px;color:var(--slate-700);line-height:1.4"><strong>' + esc(act.actor) + '</strong> ' + esc(act.action) + ' <strong style="color:var(--royal-700)">' + esc(act.target) + '</strong></p>' +
              '<p style="font-size:12px;color:var(--slate-600);margin-top:2px">' + esc(act.meta) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-3" style="flex-shrink:0">' +
            App.badgeHtml(m.label, m.variant, true, 'sm') +
            '<span class="tabular-nums" style="font-size:11.5px;color:var(--slate-500);min-width:74px;text-align:right">' + esc(act.timestamp) + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    /* Actions */
    function exportDemo() {
      App.showToast('success', 'Report export simulated', 'Ready to wire to Flask CSV endpoint (/api/v1/reports/export).');
    }
    document.getElementById('quick-export-btn').addEventListener('click', exportDemo);
    document.getElementById('export-log-btn').addEventListener('click', exportDemo);
    document.getElementById('quick-notify-btn').addEventListener('click', function () {
      App.showToast('warning', 'Alert notice simulated', atRiskCount + ' students flagged below 75% attendance.');
    });
  }

  /* ------------------------------------------------------------------
     3. Teacher Dashboard (pages/teacher-dashboard.html)
     ------------------------------------------------------------------ */
  function initTeacherDashboard() {
    App.renderAppShell('teacher-dashboard');
    var state = App.loadState();
    var selectedClassId = Data.TEACHER_CLASSES[0].id;
    var selectedDate = '2026-12-30';
    var searchTerm = '';
    var sheets = {};
    var remarks = {};

    /* Seed CS-301 default roster */
    var defaultRoster = state.students.filter(function (s) { return s.department === Data.TEACHER_CLASSES[0].department; });
    var seed = {};
    defaultRoster.forEach(function (s, idx) {
      if (idx === 2) seed[s.id] = 'absent';
      else if (idx === 4) seed[s.id] = 'leave';
      else seed[s.id] = 'present';
    });
    sheets[selectedClassId + '__' + selectedDate] = seed;

    var dateInput = document.getElementById('session-date-input');
    dateInput.value = selectedDate;

    function getClass() {
      return Data.TEACHER_CLASSES.find(function (c) { return c.id === selectedClassId; }) || Data.TEACHER_CLASSES[0];
    }

    function getFullRoster() {
      var cls = getClass();
      var byDept = state.students.filter(function (s) { return s.department === cls.department; });
      return byDept.length >= 4 ? byDept : state.students.slice(0, 8);
    }

    function sheetKey() { return selectedClassId + '__' + selectedDate; }

    function countStatuses() {
      var full = getFullRoster();
      var map = sheets[sheetKey()] || {};
      var c = { present: 0, absent: 0, leave: 0, unmarked: 0, total: full.length };
      full.forEach(function (s) {
        if (map[s.id] === 'present') c.present++;
        else if (map[s.id] === 'absent') c.absent++;
        else if (map[s.id] === 'leave') c.leave++;
        else c.unmarked++;
      });
      return c;
    }

    function renderClasses() {
      var grid = document.getElementById('teacher-class-grid');
      grid.innerHTML = Data.TEACHER_CLASSES.map(function (cls) {
        var active = cls.id === selectedClassId;
        var saved = state.submissions.some(function (sub) { return sub.classId === cls.id && sub.date === selectedDate; });
        return (
          '<button type="button" class="course-card' + (active ? ' active' : '') + '" data-class-id="' + cls.id + '">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<span class="course-code-pill">' + Icons.svg('book-open', 12) + esc(cls.code) + '</span>' +
              (saved ? App.badgeHtml('Submitted', 'success', true, 'sm') : '<span style="font-size:11px;color:var(--slate-600);font-weight:500">' + esc(cls.room) + '</span>') +
            '</div>' +
            '<p class="truncate" style="font-size:13.5px;font-weight:600;color:var(--slate-900);margin-top:8px">' + esc(cls.name) + '</p>' +
            '<p class="flex items-center gap-2" style="font-size:11.5px;color:var(--slate-600);margin-top:3px">' + Icons.svg('clock', 12) + '<span>' + esc(cls.timeSlot) + '</span></p>' +
          '</button>'
        );
      }).join('');

      grid.querySelectorAll('[data-class-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedClassId = btn.dataset.classId;
          renderAll();
        });
      });
    }

    function renderCounts() {
      var c = countStatuses();
      var pct = c.total ? Math.round(((c.total - c.unmarked) / c.total) * 100) : 0;
      document.getElementById('teacher-submitted-metric').textContent = Math.min(2 + state.submissions.length, 4) + '/4';
      document.getElementById('marking-pct').textContent = pct + '%';
      document.getElementById('marking-progress-bar').style.width = pct + '%';
      document.getElementById('cnt-present').textContent = c.present;
      document.getElementById('cnt-absent').textContent = c.absent;
      document.getElementById('cnt-leave').textContent = c.leave;
      document.getElementById('roster-summary-text').textContent = c.present + ' Present · ' + c.absent + ' Absent · ' + c.leave + ' Leave';

      var readyEl = document.getElementById('roster-ready-badge');
      if (c.unmarked > 0) {
        readyEl.innerHTML = App.badgeHtml(c.unmarked + ' student' + (c.unmarked > 1 ? 's' : '') + ' remaining', 'warning', true);
      } else {
        readyEl.innerHTML = App.badgeHtml('Ready to submit', 'success', true);
      }

      var savedRec = state.submissions.find(function (sub) { return sub.classId === selectedClassId && sub.date === selectedDate; });
      var savedBanner = document.getElementById('saved-session-banner');
      if (savedRec) {
        savedBanner.classList.remove('hidden');
        document.getElementById('saved-session-time').textContent = savedRec.submittedAt;
      } else {
        savedBanner.classList.add('hidden');
      }
    }

    function renderRoster() {
      var cls = getClass();
      var full = getFullRoster();
      document.getElementById('roster-title').textContent = cls.code + ' · ' + cls.name;
      document.getElementById('roster-subtitle').textContent = selectedDate + ' · ' + cls.timeSlot + ' · ' + full.length + ' students enrolled';

      var q = searchTerm.toLowerCase();
      var list = q ? full.filter(function (s) {
        return s.name.toLowerCase().indexOf(q) !== -1 || s.id.toLowerCase().indexOf(q) !== -1 || s.rollNo.toLowerCase().indexOf(q) !== -1;
      }) : full;

      var map = sheets[sheetKey()] || {};
      var rMap = remarks[sheetKey()] || {};
      var tbody = document.getElementById('teacher-roster-body');

      tbody.innerHTML = list.map(function (s) {
        var st = map[s.id];
        var rowCls = st === 'absent' ? 'row-absent' : st === 'leave' ? 'row-leave' : '';
        var pctVar = s.attendanceRate < 75 ? 'danger' : s.attendanceRate >= 90 ? 'success' : 'royal';
        var ph = st === 'leave' ? 'e.g. Medical leave' : st === 'absent' ? 'e.g. Uninformed' : 'Add remark...';
        return (
          '<tr class="' + rowCls + '">' +
            '<td><div class="flex items-center gap-3">' + App.avatarHtml(s.name, 'md', s.avatarTheme) + '<div><p style="font-size:13.5px;font-weight:600;color:var(--slate-900)">' + esc(s.name) + '</p><p style="font-size:11.5px;color:var(--slate-600)">' + esc(s.id) + '</p></div></div></td>' +
            '<td class="font-mono" style="font-size:12px;color:var(--slate-700);white-space:nowrap">' + esc(s.rollNo) + '</td>' +
            '<td>' + App.badgeHtml(s.attendanceRate.toFixed(1) + '%', pctVar, false, 'sm') + '</td>' +
            '<td><div class="attendance-toggles" role="group" aria-label="Status for ' + esc(s.name) + '">' +
              '<button type="button" class="att-btn present' + (st === 'present' ? ' active' : '') + '" data-mark="' + s.id + '" data-status="present">' + Icons.svg('check', 14) + 'Present</button>' +
              '<button type="button" class="att-btn absent' + (st === 'absent' ? ' active' : '') + '" data-mark="' + s.id + '" data-status="absent">' + Icons.svg('x', 14) + 'Absent</button>' +
              '<button type="button" class="att-btn leave' + (st === 'leave' ? ' active' : '') + '" data-mark="' + s.id + '" data-status="leave">' + Icons.svg('clock', 14) + 'Leave</button>' +
            '</div></td>' +
            '<td><input type="text" class="input compact" style="min-width:155px;max-width:220px;height:36px;font-size:12px" data-remark="' + s.id + '" value="' + esc(rMap[s.id] || '') + '" placeholder="' + ph + '" aria-label="Remark for ' + esc(s.name) + '"></td>' +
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

    function renderAll() {
      renderClasses();
      renderRoster();
      renderCounts();
    }

    function stepDate(delta) {
      var parts = selectedDate.split('-').map(Number);
      var d = new Date(parts[0], parts[1] - 1, parts[2] + delta);
      var yyyy = d.getFullYear();
      var mm = String(d.getMonth() + 1).padStart(2, '0');
      var dd = String(d.getDate()).padStart(2, '0');
      selectedDate = yyyy + '-' + mm + '-' + dd;
      dateInput.value = selectedDate;
      renderAll();
    }

    document.getElementById('date-prev-btn').addEventListener('click', function () { stepDate(-1); });
    document.getElementById('date-next-btn').addEventListener('click', function () { stepDate(1); });
    dateInput.addEventListener('change', function () { selectedDate = dateInput.value || selectedDate; renderAll(); });

    document.getElementById('roster-search-input').addEventListener('input', function (e) {
      searchTerm = e.target.value;
      renderRoster();
    });

    document.getElementById('mark-all-present-btn').addEventListener('click', function () {
      var next = {};
      getFullRoster().forEach(function (s) { next[s.id] = 'present'; });
      sheets[sheetKey()] = next;
      renderAll();
      App.showToast('info', 'All students marked Present', 'Updated ' + getFullRoster().length + ' students in ' + getClass().code + '.');
    });

    document.getElementById('clear-sheet-btn').addEventListener('click', function () {
      delete sheets[sheetKey()];
      renderAll();
      App.showToast('warning', 'Attendance sheet cleared', 'Mark each student before submitting.');
    });

    document.getElementById('submit-attendance-btn').addEventListener('click', function () {
      var c = countStatuses();
      if (c.unmarked > 0) {
        App.showToast('error', c.unmarked + ' student' + (c.unmarked > 1 ? 's' : '') + ' unmarked', 'Mark Present, Absent, or Leave for everyone first.');
        return;
      }
      var cls = getClass();
      document.getElementById('confirm-modal-subtitle').textContent = cls.code + ' — ' + cls.name + ' · ' + selectedDate;
      document.getElementById('confirm-present').textContent = c.present;
      document.getElementById('confirm-absent').textContent = c.absent;
      document.getElementById('confirm-leave').textContent = c.leave;
      App.openModal('confirm-submit-modal');
    });

    document.getElementById('confirm-save-btn').addEventListener('click', function () {
      var c = countStatuses();
      var cls = getClass();
      var timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      var payload = { classId: selectedClassId, date: selectedDate, counts: c, submittedAt: timeStr };

      window.AttendFlowAPI.submitAttendance(payload).then(function () {
        state = App.loadState();
        state.submissions = [payload].concat(state.submissions.filter(function (s) {
          return !(s.classId === selectedClassId && s.date === selectedDate);
        }));
        state.activities.unshift({
          id: 'act-' + Date.now(),
          actor: 'Dr. Elena Rostova',
          action: 'submitted attendance for',
          target: cls.code + ' ' + cls.name,
          timestamp: 'Just now',
          status: 'submitted',
          meta: c.present + ' Present · ' + c.absent + ' Absent · ' + c.leave + ' Leave (' + selectedDate + ')'
        });
        App.saveState(state);
        App.closeModal('confirm-submit-modal');
        renderAll();
        App.showToast('success', 'Attendance saved for ' + cls.code, c.present + ' Present, ' + c.absent + ' Absent, ' + c.leave + ' Leave recorded (demo mode).');
      });
    });

    renderAll();
  }

  /* ------------------------------------------------------------------
     4. Student Dashboard (pages/student-dashboard.html)
     ------------------------------------------------------------------ */
  function initStudentDashboard() {
    App.renderAppShell('student-dashboard');
    var state = App.loadState();
    var p = state.students[0];

    /* Radial gauge */
    var r = 56, circ = 2 * Math.PI * r;
    var offset = circ - (p.attendanceRate / 100) * circ;
    document.getElementById('student-gauge-arc').setAttribute('stroke-dasharray', String(circ));
    document.getElementById('student-gauge-arc').setAttribute('stroke-dashoffset', String(offset));
    document.getElementById('student-gauge-val').textContent = p.attendanceRate.toFixed(1) + '%';

    /* Monthly bar chart */
    renderBarChart(
      document.getElementById('student-monthly-chart'),
      Data.STUDENT_MONTHLY_CHART,
      document.getElementById('student-chart-tooltip'),
      { height: 245, padL: 34 }
    );

    /* Subject Breakdown */
    document.getElementById('student-subjects-list').innerHTML = Data.STUDENT_SUBJECTS.map(function (sub) {
      return (
        '<div class="dept-row">' +
          '<div class="dept-row-head">' +
            '<div class="truncate"><span class="font-mono" style="font-weight:600;color:var(--royal-700);margin-right:6px">' + esc(sub.code) + '</span><span style="font-weight:500;color:var(--slate-800)">' + esc(sub.name) + '</span></div>' +
            '<span class="tabular-nums" style="color:var(--slate-600);flex-shrink:0">' + sub.attended + '/' + sub.total + ' · <strong style="color:var(--slate-900)">' + sub.percentage + '%</strong></span>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + sub.percentage + '%"></div></div>' +
        '</div>'
      );
    }).join('');

    /* History table filter */
    var currentFilter = 'all';
    function renderHistory() {
      var list = currentFilter === 'all' ? Data.STUDENT_HISTORY : Data.STUDENT_HISTORY.filter(function (h) { return h.status === currentFilter; });
      document.getElementById('student-history-body').innerHTML = list.map(function (item) {
        var b = item.status === 'present' ? App.badgeHtml('Present', 'success', true, 'sm') : item.status === 'absent' ? App.badgeHtml('Absent', 'danger', true, 'sm') : App.badgeHtml('Leave', 'warning', true, 'sm');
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
        currentFilter = btn.dataset.historyFilter;
        document.querySelectorAll('[data-history-filter]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        renderHistory();
      });
    });

    document.getElementById('student-download-btn').addEventListener('click', function () {
      App.showToast('success', 'Summary export simulated', 'Ready to connect to Flask PDF report endpoint.');
    });

    renderHistory();
  }

  /* ------------------------------------------------------------------
     5. Student Management (pages/student-management.html)
     ------------------------------------------------------------------ */
  function initStudentManagement() {
    App.renderAppShell('student-management');
    var state = App.loadState();

    var urlParams = new URLSearchParams(window.location.search);
    var searchVal = urlParams.get('q') || '';
    var deptFilter = 'All', yearFilter = 'All', statusFilter = 'All';
    var addDept = 'Computer Science', addYear = '1st Year';

    var idInput = document.getElementById('add-student-id');
    var nameInput = document.getElementById('add-student-name');
    var emailInput = document.getElementById('add-student-email');
    var formError = document.getElementById('add-form-error');
    var formSuccess = document.getElementById('add-form-success');
    var searchInput = document.getElementById('dir-search-input');
    var clearFiltersBtn = document.getElementById('clear-filters-btn');

    idInput.value = 'STU-2026-' + String(state.students.length + 1).padStart(3, '0');
    searchInput.value = searchVal;

    App.initCustomSelect(document.getElementById('select-add-dept'), function (v) { addDept = v; });
    App.initCustomSelect(document.getElementById('select-add-year'), function (v) { addYear = v; });
    App.initCustomSelect(document.getElementById('select-filter-dept'), function (v) { deptFilter = v; renderTable(); });
    App.initCustomSelect(document.getElementById('select-filter-year'), function (v) { yearFilter = v; renderTable(); });
    App.initCustomSelect(document.getElementById('select-filter-status'), function (v) { statusFilter = v; renderTable(); });

    function resetCustomSelect(id, val, label) {
      var el = document.getElementById(id);
      if (!el) return;
      el.dataset.value = val;
      var lbl = el.querySelector('.select-value');
      if (lbl) lbl.textContent = label;
      el.querySelectorAll('.select-option').forEach(function (o) {
        var match = o.dataset.value === val;
        o.classList.toggle('selected', match);
        o.setAttribute('aria-selected', match ? 'true' : 'false');
        var slot = o.querySelector('.select-check');
        if (slot) slot.innerHTML = match ? Icons.svg('check', 14) : '';
      });
    }

    function updateKPIs() {
      var active = state.students.filter(function (s) { return s.status === 'Active'; }).length;
      var risk = state.students.filter(function (s) { return s.attendanceRate < 75; }).length;
      var avg = state.students.length ? (state.students.reduce(function (a, b) { return a + b.attendanceRate; }, 0) / state.students.length).toFixed(1) : '0.0';
      document.getElementById('dir-kpi-total').textContent = state.students.length;
      document.getElementById('dir-kpi-active').textContent = active + ' Active';
      document.getElementById('dir-kpi-avg').textContent = avg + '%';
      document.getElementById('dir-kpi-risk').textContent = risk;
      var riskDelta = document.getElementById('dir-kpi-risk-delta');
      riskDelta.textContent = risk > 0 ? 'Needs review' : 'Clear';
      riskDelta.className = 'stat-delta ' + (risk > 0 ? 'negative' : 'positive');
      App.updateSidebarStudentBadges();
    }

    function statusBadge(st) {
      if (st === 'Active') return App.badgeHtml('Active', 'success', true, 'sm');
      if (st === 'At Risk') return App.badgeHtml('At Risk', 'danger', true, 'sm');
      return App.badgeHtml('On Leave', 'warning', true, 'sm');
    }

    function renderTable() {
      var q = searchVal.trim().toLowerCase();
      var list = state.students.filter(function (s) {
        var mQ = !q || s.id.toLowerCase().indexOf(q) !== -1 || s.name.toLowerCase().indexOf(q) !== -1 || s.email.toLowerCase().indexOf(q) !== -1 || s.rollNo.toLowerCase().indexOf(q) !== -1;
        var mD = deptFilter === 'All' || s.department === deptFilter;
        var mY = yearFilter === 'All' || s.year === yearFilter;
        var mS = statusFilter === 'All' || s.status === statusFilter;
        return mQ && mD && mY && mS;
      });

      var hasFilters = Boolean(q || deptFilter !== 'All' || yearFilter !== 'All' || statusFilter !== 'All');
      clearFiltersBtn.classList.toggle('hidden', !hasFilters);
      document.getElementById('dir-showing-text').innerHTML = 'Showing <strong style="color:var(--slate-900)">' + list.length + '</strong> of ' + state.students.length + ' students';

      var tbody = document.getElementById('student-records-body');
      if (!list.length) {
        tbody.innerHTML =
          '<tr><td colspan="7" style="padding:48px 20px;text-align:center">' +
            '<p style="font-size:14px;font-weight:600;color:var(--slate-900)">No matching students found</p>' +
            '<p style="font-size:12px;color:var(--slate-600);margin-top:4px">Try adjusting your search keywords or clearing active filters.</p>' +
          '</td></tr>';
        return;
      }

      tbody.innerHTML = list.map(function (s) {
        var fillCls = s.attendanceRate < 75 ? ' rose' : '';
        return (
          '<tr>' +
            '<td style="white-space:nowrap"><span class="id-pill">' + esc(s.id) + '</span></td>' +
            '<td><div class="flex items-center gap-3">' + App.avatarHtml(s.name, 'md', s.avatarTheme) + '<div style="min-width:0"><p class="truncate" style="font-size:13.5px;font-weight:600;color:var(--slate-900)">' + esc(s.name) + '</p><p class="truncate" style="font-size:11.5px;color:var(--slate-600)">' + esc(s.email) + '</p></div></div></td>' +
            '<td style="white-space:nowrap;font-weight:500">' + esc(s.department) + '</td>' +
            '<td style="white-space:nowrap"><span style="font-weight:500;color:var(--slate-700)">' + esc(s.year) + '</span><span style="display:block;font-size:10.5px;color:var(--slate-500)">' + esc(s.semester) + '</span></td>' +
            '<td><div style="width:112px"><div class="flex items-center justify-between tabular-nums" style="font-size:11.5px;margin-bottom:4px"><strong style="color:var(--slate-900)">' + s.attendanceRate.toFixed(1) + '%</strong><span style="color:var(--slate-500)">' + s.presentDays + 'd</span></div><div class="progress-track sm"><div class="progress-fill' + fillCls + '" style="width:' + s.attendanceRate + '%"></div></div></div></td>' +
            '<td>' + statusBadge(s.status) + '</td>' +
            '<td><div class="flex items-center justify-end gap-1">' +
              '<button type="button" class="icon-btn icon-btn-ghost royal" data-view="' + esc(s.id) + '" aria-label="View ' + esc(s.name) + '" title="View profile">' + Icons.svg('eye', 16) + '</button>' +
              '<button type="button" class="icon-btn icon-btn-ghost warning" data-cycle="' + esc(s.id) + '" aria-label="Cycle status for ' + esc(s.name) + '" title="Cycle status">' + Icons.svg('refresh-cw', 16) + '</button>' +
              '<button type="button" class="icon-btn icon-btn-ghost danger" data-del="' + esc(s.id) + '" aria-label="Delete ' + esc(s.name) + '" title="Delete record">' + Icons.svg('trash', 16) + '</button>' +
            '</div></td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-view]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = state.students.find(function (x) { return x.id === btn.dataset.view; });
          if (!s) return;
          document.getElementById('inspect-title').textContent = s.name;
          document.getElementById('inspect-subtitle').textContent = s.id + ' · ' + s.department;
          document.getElementById('inspect-body').innerHTML =
            '<div class="flex items-center gap-3" style="padding:14px;border-radius:12px;background:var(--slate-50);border:1px solid var(--slate-200);margin-bottom:16px">' +
              App.avatarHtml(s.name, 'lg', s.avatarTheme) +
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
          App.openModal('inspect-student-modal');
        });
      });

      tbody.querySelectorAll('[data-cycle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = state.students.find(function (x) { return x.id === btn.dataset.cycle; });
          if (!s) return;
          s.status = s.status === 'Active' ? 'On Leave' : s.status === 'On Leave' ? 'At Risk' : 'Active';
          App.saveState(state);
          updateKPIs();
          renderTable();
          App.showToast('info', 'Status updated', s.name + ' marked as ' + s.status + '.');
        });
      });

      tbody.querySelectorAll('[data-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = state.students.find(function (x) { return x.id === btn.dataset.del; });
          window.AttendFlowAPI.deleteStudent(btn.dataset.del).then(function () {
            state.students = state.students.filter(function (x) { return x.id !== btn.dataset.del; });
            App.saveState(state);
            updateKPIs();
            renderTable();
            if (target) App.showToast('warning', 'Student removed', target.name + ' removed from demo list.');
          });
        });
      });
    }

    searchInput.addEventListener('input', function (e) { searchVal = e.target.value; renderTable(); });
    clearFiltersBtn.addEventListener('click', function () {
      searchVal = ''; searchInput.value = '';
      deptFilter = 'All'; yearFilter = 'All'; statusFilter = 'All';
      resetCustomSelect('select-filter-dept', 'All', 'All Departments');
      resetCustomSelect('select-filter-year', 'All', 'All Years');
      resetCustomSelect('select-filter-status', 'All', 'All Statuses');
      renderTable();
    });

    document.getElementById('export-csv-btn').addEventListener('click', function () {
      App.showToast('success', 'CSV export simulated', 'Connect to Flask GET /api/v1/students/export for real downloads.');
    });

    document.getElementById('reset-form-btn').addEventListener('click', function () {
      nameInput.value = ''; emailInput.value = '';
      idInput.value = 'STU-2026-' + String(state.students.length + 1).padStart(3, '0');
      formError.classList.add('hidden');
      formSuccess.classList.add('hidden');
    });

    document.getElementById('add-student-form').addEventListener('submit', function (e) {
      e.preventDefault();
      formError.classList.add('hidden');
      formSuccess.classList.add('hidden');

      var id = idInput.value.trim().toUpperCase();
      var name = nameInput.value.trim();
      var email = emailInput.value.trim();

      if (!id) {
        document.getElementById('add-form-error-text').textContent = 'Student ID is required.';
        formError.classList.remove('hidden');
        App.showToast('error', 'Validation error', 'Student ID is required.');
        return;
      }
      if (state.students.some(function (s) { return s.id.toUpperCase() === id; })) {
        document.getElementById('add-form-error-text').textContent = 'Student ID "' + id + '" already exists in records.';
        formError.classList.remove('hidden');
        App.showToast('error', 'Duplicate Student ID', '"' + id + '" is already enrolled.');
        return;
      }
      if (name.length < 2) {
        document.getElementById('add-form-error-text').textContent = 'Please enter a valid full name.';
        formError.classList.remove('hidden');
        App.showToast('error', 'Validation error', 'Please enter a valid full name.');
        return;
      }

      var yrNum = parseInt(addYear, 10) || 1;
      var newStudent = {
        id: id,
        name: name,
        email: email || name.toLowerCase().replace(/[^a-z0-9]+/g, '.') + '@college.edu',
        department: addDept,
        year: addYear,
        semester: 'Sem ' + (yrNum * 2),
        rollNo: addDept.slice(0, 2).toUpperCase() + yrNum + '0-' + String(state.students.length + 1).padStart(2, '0'),
        mentor: 'Dr. Elena Rostova',
        attendanceRate: 100.0,
        presentDays: 1,
        absentDays: 0,
        leaveDays: 0,
        status: 'Active',
        avatarTheme: 'avatar-royal'
      };

      window.AttendFlowAPI.createStudent(newStudent).then(function () {
        state.students.unshift(newStudent);
        state.activities.unshift({
          id: 'act-' + Date.now(),
          actor: 'Admin Office',
          action: 'enrolled new student',
          target: newStudent.name + ' (' + newStudent.id + ')',
          timestamp: 'Just now',
          status: 'added',
          meta: newStudent.department + ' · ' + newStudent.year
        });
        App.saveState(state);
        document.getElementById('add-form-success-text').textContent = newStudent.name + ' (' + newStudent.id + ') was successfully added to ' + addDept + ' (demo state).';
        formSuccess.classList.remove('hidden');
        nameInput.value = ''; emailInput.value = '';
        idInput.value = 'STU-2026-' + String(state.students.length + 1).padStart(3, '0');
        updateKPIs();
        renderTable();
        App.showToast('success', 'Student record added', newStudent.name + ' enrolled in ' + addDept + '.');
      });
    });

    updateKPIs();
    renderTable();
  }

  /* ------------------------------------------------------------------
     6. Design System Page (pages/design-system.html)
     ------------------------------------------------------------------ */
  function initDesignSystemPage() {
    App.renderAppShell('design-system');
    App.initCustomSelect(document.getElementById('ds-demo-select'));

    document.querySelectorAll('[data-copy-hex]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var hex = btn.dataset.copyHex;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(hex).catch(function () {});
        }
        App.showToast('success', 'Copied ' + hex, btn.dataset.copyName + ' token copied to clipboard.');
      });
    });

    document.querySelectorAll('[data-demo-toast]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        App.showToast(btn.dataset.demoToast, btn.dataset.toastTitle, btn.dataset.toastDesc);
      });
    });
  }

  /* ------------------------------------------------------------------
     7. User Flow Page (pages/user-flow.html)
     ------------------------------------------------------------------ */
  function initUserFlowPage() {
    App.renderAppShell('user-flow');

    var JOURNEYS = {
      admin: {
        label: 'Admin Flow',
        variant: 'royal',
        summary: 'Monitors campus-wide attendance KPIs, tracks exceptions, and manages student records.',
        steps: [
          { stage: 'Entry', title: 'Login & Role Select', desc: 'Select Admin role, validate email/password', icon: 'log-in', href: '../index.html', note: 'Pre-selected role card + password toggle reduces login friction and prevents mis-routed credentials.' },
          { stage: 'Overview', title: 'Admin Dashboard', desc: 'Inspect KPIs, weekly/monthly chart & alerts', icon: 'bar-chart', href: 'admin-dashboard.html', note: 'Visual hierarchy places Present/Absent totals above the fold; quick actions sit within 1 click.' },
          { stage: 'Operation', title: 'Student Management', desc: 'Add student ID, search & filter directory', icon: 'users', href: 'student-management.html', note: 'Inline duplicate-ID validation prevents dirty records and surfaces immediate success confirmation.' },
          { stage: 'Action', title: 'Alerts & Export', desc: 'Notify <75% students & export CSV reports', icon: 'bell', href: 'admin-dashboard.html', note: 'Clear feedback toast confirms action completion without interrupting the admin workflow.' }
        ]
      },
      teacher: {
        label: 'Teacher Flow',
        variant: 'success',
        summary: 'Fastest possible roll-call flow designed to replace paper registers in under 45 seconds.',
        steps: [
          { stage: 'Entry', title: 'Faculty Sign In', desc: 'Choose Teacher role & authenticate', icon: 'log-in', href: '../index.html', note: 'One-click role selection routes straight to today’s active teaching schedule.' },
          { stage: 'Setup', title: 'Select Class & Date', desc: 'Pick course card and lecture date stepper', icon: 'clipboard-check', href: 'teacher-dashboard.html', note: 'Visual course cards display room, slot, and submitted status so teachers never mark the wrong lecture.' },
          { stage: 'Marking', title: 'Mark P / A / L Status', desc: 'Toggle Present, Absent, Leave + optional note', icon: 'users', href: 'teacher-dashboard.html', note: 'Bulk “Mark All Present” lets faculty tap only exceptions — dramatically faster than manual registers.' },
          { stage: 'Verify', title: 'Confirm & Submit', desc: 'Validate unmarked rows & save live log', icon: 'check-circle', href: 'admin-dashboard.html', note: 'Confirmation summary modal prevents accidental submissions and instantly pushes updates to Admin.' }
        ]
      },
      student: {
        label: 'Student Flow',
        variant: 'indigo',
        summary: 'Self-service transparency dashboard answering “Am I safe above 75%?” in 2 seconds.',
        steps: [
          { stage: 'Entry', title: 'Student Sign In', desc: 'Choose Student role & enter college email', icon: 'log-in', href: '../index.html', note: 'Consistent login shell with Remember Me & Forgot Password self-recovery flow.' },
          { stage: 'Insight', title: 'Attendance Gauge', desc: 'View % ring, safe-margin tip & day counts', icon: 'graduation-cap', href: 'student-dashboard.html', note: 'Radial progress ring turns raw numbers into an instant readout: On Track vs. At Risk.' },
          { stage: 'Trend', title: 'Monthly & Subject View', desc: 'Compare Jul–Dec chart & 5 course bars', icon: 'bar-chart', href: 'student-dashboard.html', note: 'Separating monthly totals from subject-wise bars helps students spot problem courses early.' },
          { stage: 'Audit', title: 'Filterable History', desc: 'Filter All / Present / Absent / Leave logs', icon: 'check-circle', href: 'student-dashboard.html', note: 'Exact faculty, date, and remark trail eliminates disputes over missing marks.' }
        ]
      }
    };

    var activeRole = 'admin';
    var activeStepIdx = 1;

    function render() {
      var j = JOURNEYS[activeRole];
      var s = j.steps[activeStepIdx] || j.steps[0];
      document.getElementById('flow-role-badge').innerHTML = App.badgeHtml(j.label, j.variant);
      document.getElementById('flow-role-summary').textContent = j.summary;

      var html = '';
      j.steps.forEach(function (step, i) {
        var isSel = i === activeStepIdx;
        html +=
          '<button type="button" class="flow-node' + (isSel ? ' active' : '') + '" data-step-idx="' + i + '">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--royal-700);background:var(--royal-50);padding:3px 8px;border-radius:6px">0' + (i + 1) + ' · ' + step.stage + '</span>' +
              '<div style="width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:' + (isSel ? 'var(--royal-700)' : 'var(--slate-100)') + ';color:' + (isSel ? '#fff' : 'var(--slate-600)') + '">' + Icons.svg(step.icon, 16) + '</div>' +
            '</div>' +
            '<div><h3 style="font-size:14px;font-weight:700;color:var(--slate-900)">' + esc(step.title) + '</h3><p style="font-size:12px;color:var(--slate-600);margin-top:4px;line-height:1.45">' + esc(step.desc) + '</p></div>' +
          '</button>';
        if (i < j.steps.length - 1) {
          html +=
            '<div class="flow-connector-h"><div class="flow-connector-line"><div class="flow-connector-bar"></div><div class="flow-connector-circle">' + Icons.svg('arrow-right', 14) + '</div><div class="flow-connector-bar"></div></div></div>' +
            '<div class="flow-connector-v"><div class="flow-connector-circle">' + Icons.svg('arrow-down', 14) + '</div></div>';
        }
      });

      var grid = document.getElementById('flow-diagram-grid');
      grid.innerHTML = html;
      grid.querySelectorAll('[data-step-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeStepIdx = Number(btn.dataset.stepIdx);
          render();
        });
      });

      document.getElementById('flow-inspector-title').textContent = s.title;
      document.getElementById('flow-inspector-note').textContent = s.note;
      document.getElementById('flow-inspector-link').setAttribute('href', s.href);
    }

    document.querySelectorAll('[data-flow-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeRole = btn.dataset.flowRole;
        activeStepIdx = 0;
        document.querySelectorAll('[data-flow-role]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        render();
      });
    });

    render();
  }

  /* ------------------------------------------------------------------
     8. Wireframes Page (pages/wireframes.html)
     ------------------------------------------------------------------ */
  function initWireframesPage() {
    App.renderAppShell('wireframes');

    var WFS = {
      login: {
        label: '1. Login Page',
        href: '../index.html',
        layout: 'Split 50/50 Desktop · Stacked Mobile',
        notes: [
          'A. Left Brand Panel builds institutional trust with live snapshot metrics.',
          'B. Role Cards (Admin / Teacher / Student) route users to the right workspace.',
          'C. Password toggle, Remember Me, Forgot Password & Demo Credentials card.'
        ],
        html:
          '<div class="wf-frame grid-2" style="min-height:340px">' +
            '<div style="background:rgba(226,232,240,0.7);border:1px dashed var(--slate-400);border-radius:10px;padding:18px;display:flex;flex-direction:column;justify-content:space-between;gap:12px">' +
              '<div class="wf-box filled" style="width:160px;height:36px">LOGO · ATTENDFLOW</div>' +
              '<div class="flex flex-col gap-2"><div class="wf-box filled" style="height:40px">HERO HEADLINE (H1)</div><div class="wf-box" style="height:54px">VALUE PROPOSITION COPY</div><div class="wf-box filled" style="height:86px">LIVE CAMPUS SNAPSHOT [A]</div></div>' +
            '</div>' +
            '<div class="flex flex-col gap-2" style="justify-content:center">' +
              '<div class="wf-box" style="height:36px">WELCOME TITLE</div>' +
              '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"><div class="wf-box filled" style="height:46px">ADMIN</div><div class="wf-box" style="height:46px">TEACHER</div><div class="wf-box" style="height:46px">STUDENT</div></div>' +
              '<div class="wf-box" style="height:40px">EMAIL INPUT [B]</div>' +
              '<div class="wf-box" style="height:40px">PASSWORD + TOGGLE [C]</div>' +
              '<div class="wf-box filled" style="height:44px">SIGN IN CTA</div>' +
              '<div class="wf-box" style="height:56px">DEMO CREDENTIALS CARD</div>' +
            '</div>' +
          '</div>'
      },
      admin: {
        label: '2. Admin Dashboard',
        href: 'admin-dashboard.html',
        layout: 'Sidebar + Topbar + 12-col Analytics Grid',
        notes: [
          'A. Top KPI strip gives immediate read on Students, Teachers, Present & Absent.',
          'B. 8/4 split pairs Attendance Chart with Department comparison bars.',
          'C. Bottom activity feed surfaces live submissions and low-attendance alerts.'
        ],
        html: shellWf('admin',
          '<div class="wf-box filled" style="height:56px">GREETING BANNER + QUICK ACTIONS</div>' +
          '<div class="kpi-grid-4" style="gap:8px"><div class="wf-box" style="height:68px">STUDENTS KPI [A]</div><div class="wf-box" style="height:68px">TEACHERS KPI</div><div class="wf-box" style="height:68px">PRESENT KPI</div><div class="wf-box" style="height:68px">ABSENT KPI</div></div>' +
          '<div class="analytics-grid" style="gap:8px"><div class="wf-box filled col-span-8" style="height:130px">ATTENDANCE OVERVIEW CHART [B]</div><div class="wf-box col-span-4" style="height:130px">DEPT BARS</div></div>' +
          '<div class="wf-box" style="height:70px">RECENT ATTENDANCE ACTIVITY FEED [C]</div>'
        )
      },
      teacher: {
        label: '3. Teacher Dashboard',
        href: 'teacher-dashboard.html',
        layout: 'Profile Strip + Class Selector + Attendance Roster',
        notes: [
          'A. Compact faculty card shows today’s progress (completed vs scheduled).',
          'B. Class cards + Date stepper prevent accidentally marking the wrong lecture.',
          'C. Tactile P / A / L toggles + “Mark All Present” optimize roll-call speed.'
        ],
        html: shellWf('teacher',
          '<div class="wf-box filled" style="height:58px">TEACHER PROFILE CARD + TODAY PROGRESS [A]</div>' +
          '<div class="analytics-grid" style="gap:8px"><div class="wf-box col-span-8" style="height:88px">CLASS SELECTOR CARDS (4 COURSES) [B]</div><div class="wf-box col-span-4" style="height:88px">DATE PICKER + COUNTS</div></div>' +
          '<div class="wf-box" style="height:34px">SEARCH · MARK ALL PRESENT · CLEAR</div>' +
          '<div class="wf-box filled" style="height:40px">STUDENT ROW — [PRESENT] [ABSENT] [LEAVE] [C]</div>' +
          '<div class="wf-box" style="height:40px">STUDENT ROW — [PRESENT] [ABSENT] [LEAVE]</div>' +
          '<div class="flex justify-end"><div class="wf-box filled" style="width:200px;height:40px">SUBMIT ATTENDANCE CTA</div></div>'
        )
      },
      student: {
        label: '4. Student Dashboard',
        href: 'student-dashboard.html',
        layout: 'Profile + Radial Gauge + Chart + History Log',
        notes: [
          'A. Hero percentage gauge answers “Am I above 75%?” in a single glance.',
          'B. Monthly bar chart sits beside subject-wise progress breakdown.',
          'C. Filter tabs (All / Present / Absent / Leave) make audit logs effortless.'
        ],
        html: shellWf('student',
          '<div class="analytics-grid" style="gap:8px"><div class="wf-box col-span-8" style="height:100px">STUDENT PROFILE + P / A / L STAT CARDS</div><div class="wf-box filled col-span-4" style="height:100px">ATTENDANCE % GAUGE [A]</div></div>' +
          '<div class="analytics-grid" style="gap:8px"><div class="wf-box filled col-span-7" style="height:120px">MONTHLY ATTENDANCE CHART [B]</div><div class="wf-box col-span-5" style="height:120px">SUBJECT BREAKDOWN</div></div>' +
          '<div class="wf-box" style="height:82px">ATTENDANCE HISTORY TABLE + FILTER TABS [C]</div>'
        )
      },
      management: {
        label: '5. Student Management',
        href: 'student-management.html',
        layout: 'Summary KPIs + Add Form + Filterable Table',
        notes: [
          'A. Inline Add Student form prioritizes ID, Name, Department, and Year.',
          'B. Instant validation guards against duplicate IDs and empty fields.',
          'C. Multi-filter bar (Search, Dept, Year, Status) narrows large rosters quickly.'
        ],
        html: shellWf('management',
          '<div class="kpi-grid-3" style="gap:8px"><div class="wf-box" style="height:56px">TOTAL RECORDS</div><div class="wf-box" style="height:56px">AVG RATE %</div><div class="wf-box" style="height:56px">AT RISK (&lt;75%)</div></div>' +
          '<div class="wf-box filled" style="height:78px">ADD STUDENT FORM: ID · NAME · DEPT · YEAR · SUBMIT [A][B]</div>' +
          '<div class="wf-box" style="height:40px">SEARCH + DEPT / YEAR / STATUS FILTERS [C]</div>' +
          '<div class="wf-box" style="height:126px">STUDENT RECORDS TABLE + ROW ACTIONS (VIEW / STATUS / DELETE)</div>'
        )
      }
    };

    function shellWf(active, inner) {
      return (
        '<div class="wf-frame flex gap-4" style="min-height:360px">' +
          '<div class="wf-sidebar-mock flex flex-col gap-2" style="width:120px;border-right:1px dashed var(--slate-300);padding-right:12px;flex-shrink:0">' +
            '<div class="wf-box filled" style="height:36px">BRAND</div>' +
            '<div class="wf-box' + (active === 'admin' ? ' filled' : '') + '" style="height:28px">ADMIN</div>' +
            '<div class="wf-box' + (active === 'teacher' ? ' filled' : '') + '" style="height:28px">TEACHER</div>' +
            '<div class="wf-box' + (active === 'student' ? ' filled' : '') + '" style="height:28px">STUDENT</div>' +
            '<div class="wf-box' + (active === 'management' ? ' filled' : '') + '" style="height:28px">STUDENTS</div>' +
          '</div>' +
          '<div class="flex flex-col gap-2" style="flex:1;min-width:0">' +
            '<div class="flex gap-2"><div class="wf-box" style="flex:1;height:36px">PAGE TITLE &amp; SUBTITLE</div><div class="wf-box" style="width:130px;height:36px">ROLE / NOTIF</div></div>' +
            inner +
          '</div>' +
        '</div>'
      );
    }

    var selected = 'admin';
    var showNotes = true;

    function render() {
      var w = WFS[selected];
      document.getElementById('wf-url').textContent = 'wireframe://' + selected + '-screen · ' + w.layout;
      document.getElementById('wf-canvas').innerHTML = w.html;
      document.getElementById('wf-note-title').textContent = w.label;
      document.getElementById('wf-note-layout').textContent = w.layout;
      document.getElementById('wf-notes-list').innerHTML = w.notes.map(function (n) {
        return '<div style="padding:12px;border-radius:11px;background:var(--slate-50);border:1px solid var(--slate-200);font-size:12px;color:var(--slate-700);line-height:1.5">' + esc(n) + '</div>';
      }).join('');
      document.getElementById('wf-hifi-top').setAttribute('href', w.href);
      document.getElementById('wf-hifi-side').setAttribute('href', w.href);

      var notePanel = document.getElementById('wf-notes-panel');
      var framePanel = document.getElementById('wf-frame-panel');
      notePanel.classList.toggle('hidden', !showNotes);
      framePanel.className = 'card card-none ' + (showNotes ? 'col-span-9' : 'col-span-12');
    }

    document.querySelectorAll('[data-wf-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selected = btn.dataset.wfTab;
        document.querySelectorAll('[data-wf-tab]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        render();
      });
    });

    var toggleNotesBtn = document.getElementById('wf-toggle-notes');
    toggleNotesBtn.addEventListener('click', function () {
      showNotes = !showNotes;
      toggleNotesBtn.innerHTML = Icons.svg(showNotes ? 'eye-off' : 'eye', 14) + '<span>' + (showNotes ? 'Hide Notes' : 'Show Notes') + '</span>';
      render();
    });

    render();
  }

  /* ------------------------------------------------------------------
     Boot Router based on <body data-page="...">
     ------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.dataset.page;
    var map = {
      'login': initLoginPage,
      'admin-dashboard': initAdminDashboard,
      'teacher-dashboard': initTeacherDashboard,
      'student-dashboard': initStudentDashboard,
      'student-management': initStudentManagement,
      'design-system': initDesignSystemPage,
      'user-flow': initUserFlowPage,
      'wireframes': initWireframesPage
    };
    if (map[page]) map[page]();
  });
})();
