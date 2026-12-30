/* ==========================================================================
   AttendFlow — UX Deliverables Controllers
   Handles Design System, User Flow & Wireframes pages.
   ========================================================================== */

(function (window) {
  'use strict';

  function initDesignSystemPage() {
    var Shell = window.AttendFlow.shell;
    var UI = window.AttendFlow.ui;
    var Notify = window.AttendFlow.notifications;
    if (!Shell.renderAppShell('design-system')) return;

    UI.initCustomSelect(document.getElementById('ds-demo-select'));

    document.querySelectorAll('[data-copy-hex]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var hex = btn.dataset.copyHex;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(hex).then(function () {
            Notify.success('Copied ' + hex, btn.dataset.copyName + ' token copied to clipboard.');
          }).catch(function () {
            Notify.info(btn.dataset.copyName, hex);
          });
        } else {
          Notify.info(btn.dataset.copyName, hex);
        }
      });
    });

    document.querySelectorAll('[data-demo-toast]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Notify.show(btn.dataset.demoToast, btn.dataset.toastTitle, btn.dataset.toastDesc);
      });
    });
  }

  function initUserFlowPage() {
    var Shell = window.AttendFlow.shell;
    var UI = window.AttendFlow.ui;
    var Utils = window.AttendFlow.utils;
    var Icons = window.AttendIcons;
    var esc = Utils.escapeHtml;
    if (!Shell.renderAppShell('user-flow')) return;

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
      document.getElementById('flow-role-badge').innerHTML = UI.badgeHtml(j.label, j.variant);
      document.getElementById('flow-role-summary').textContent = j.summary;

      var html = '';
      j.steps.forEach(function (step, i) {
        var isSel = i === activeStepIdx;
        html +=
          '<button type="button" class="flow-node' + (isSel ? ' active' : '') + '" data-step-idx="' + i + '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--royal-700);background:var(--royal-50);padding:3px 8px;border-radius:6px">0' + (i + 1) + ' · ' + esc(step.stage) + '</span>' +
              '<div style="width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:' + (isSel ? 'var(--royal-700)' : 'var(--slate-100)') + ';color:' + (isSel ? '#fff' : 'var(--slate-600)') + '">' + Icons.svg(step.icon, 16) + '</div>' +
            '</div>' +
            '<div><h3 style="font-size:14px;font-weight:700;color:var(--slate-900)">' + esc(step.title) + '</h3><p style="font-size:12px;color:var(--slate-600);margin-top:4px;line-height:1.45">' + esc(step.desc) + '</p></div>' +
          '</button>';
        if (i < j.steps.length - 1) {
          html +=
            '<div class="flow-connector-h" aria-hidden="true"><div class="flow-connector-line"><div class="flow-connector-bar"></div><div class="flow-connector-circle">' + Icons.svg('arrow-right', 14) + '</div><div class="flow-connector-bar"></div></div></div>' +
            '<div class="flow-connector-v" aria-hidden="true"><div class="flow-connector-circle">' + Icons.svg('arrow-down', 14) + '</div></div>';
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
      document.getElementById('flow-inspector-link').setAttribute('href', Utils.safeRelativeUrl(s.href, 'admin-dashboard.html'));
    }

    document.querySelectorAll('[data-flow-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeRole = btn.dataset.flowRole;
        activeStepIdx = 0;
        document.querySelectorAll('[data-flow-role]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        render();
      });
    });

    render();
  }

  function initWireframesPage() {
    var Shell = window.AttendFlow.shell;
    var Utils = window.AttendFlow.utils;
    var Icons = window.AttendIcons;
    var esc = Utils.escapeHtml;
    if (!Shell.renderAppShell('wireframes')) return;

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
          '<div class="wf-box" style="height:126px">STUDENT RECORDS TABLE + ROW ACTIONS (VIEW / EDIT / STATUS / DELETE)</div>'
        )
      }
    };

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
      var safeHref = Utils.safeRelativeUrl(w.href, 'admin-dashboard.html');
      document.getElementById('wf-hifi-top').setAttribute('href', safeHref);
      document.getElementById('wf-hifi-side').setAttribute('href', safeHref);

      var notePanel = document.getElementById('wf-notes-panel');
      var framePanel = document.getElementById('wf-frame-panel');
      notePanel.classList.toggle('hidden', !showNotes);
      framePanel.className = 'card card-none ' + (showNotes ? 'col-span-9' : 'col-span-12');
    }

    document.querySelectorAll('[data-wf-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selected = btn.dataset.wfTab;
        document.querySelectorAll('[data-wf-tab]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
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

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages['design-system'] = initDesignSystemPage;
  window.AttendFlow.pages['user-flow'] = initUserFlowPage;
  window.AttendFlow.pages['wireframes'] = initWireframesPage;
})(window);
