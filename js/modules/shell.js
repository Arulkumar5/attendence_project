/* ==========================================================================
   AttendFlow — Shared App Shell Module (Sidebar, Drawer, Topbar, Guard)
   Preserves the exact original AttendFlow UI/UX layout & visual styling.
   ========================================================================== */

(function (window) {
  'use strict';

  var Storage = window.AttendFlow.storage;
  var Auth = window.AttendFlow.auth;
  var Utils = window.AttendFlow.utils;
  var UI = window.AttendFlow.ui;
  var Notify = window.AttendFlow.notifications;
  var Icons = window.AttendIcons;
  var Data = window.AttendData;
  var Config = window.AttendFlowConfig;
  var esc = Utils.escapeHtml;

  var ROUTE_META = {
    'admin-dashboard': { title: 'Admin Dashboard', subtitle: 'Institution-wide attendance intelligence & operations' },
    'teacher-dashboard': { title: 'Teacher Dashboard', subtitle: 'Mark, review, and submit live class attendance' },
    'student-dashboard': { title: 'Student Dashboard', subtitle: 'Personal attendance analytics, goals & history' },
    'student-management': { title: 'Student Management', subtitle: 'Add, search, filter, and maintain student records' },
    'design-system': { title: 'Design System', subtitle: 'Reusable color tokens, typography, and UI primitives' },
    'user-flow': { title: 'User Flow Architecture', subtitle: 'End-to-end journeys for Admin, Teacher, and Student roles' },
    'wireframes': { title: 'Low-Fidelity Wireframes', subtitle: 'Annotated structural blueprints for all 5 core screens' }
  };

  var WORKSPACE_NAV = [
    { id: 'admin-dashboard', file: 'admin-dashboard.html', label: 'Admin Dashboard', icon: 'layout-dashboard' },
    { id: 'teacher-dashboard', file: 'teacher-dashboard.html', label: 'Teacher Attendance', icon: 'clipboard-check' },
    { id: 'student-dashboard', file: 'student-dashboard.html', label: 'Student Portal', icon: 'graduation-cap' },
    { id: 'student-management', file: 'student-management.html', label: 'Student Directory', icon: 'users', dynamicBadge: true }
  ];

  var SPEC_NAV = [
    { id: 'design-system', file: 'design-system.html', label: 'Design System', icon: 'palette' },
    { id: 'user-flow', file: 'user-flow.html', label: 'User Flow', icon: 'git-branch' },
    { id: 'wireframes', file: 'wireframes.html', label: 'Wireframes', icon: 'layout-template' }
  ];

  function renderNavLinks(items, activePage, state, roleId) {
    return items.filter(function (item) {
      /* On public UX spec pages without session, show all workspace links so users can explore/sign in.
         When signed in as non-admin, show only pages that role is permitted to access. */
      if (!roleId) return true;
      return Auth.canAccessPage(item.id, roleId);
    }).map(function (item) {
      var isActive = item.id === activePage;
      var badge = item.dynamicBadge ? '<span class="nav-badge" data-student-count>' + state.students.length + '</span>' : '';
      return (
        '<a href="' + esc(item.file) + '" class="nav-link' + (isActive ? ' active' : '') + '"' +
        (isActive ? ' aria-current="page"' : '') + ' title="' + esc(item.label) + '">' +
          Icons.svg(item.icon, 18) +
          '<span class="nav-text truncate">' + esc(item.label) + '</span>' +
          badge +
        '</a>'
      );
    }).join('');
  }

  function buildNotificationsHtml(state) {
    var atRisk = state.students.filter(function (s) { return s.attendanceRate < Config.MIN_ATTENDANCE_THRESHOLD; }).length;
    var items = [];
    if (atRisk > 0) {
      items.push({
        icon: 'alert-triangle',
        bg: 'var(--amber-50)',
        color: 'var(--amber-600)',
        title: atRisk + ' student' + (atRisk > 1 ? 's' : '') + ' below ' + Config.MIN_ATTENDANCE_THRESHOLD + '% threshold',
        time: 'Active alert'
      });
    }
    state.activities.slice(0, 3).forEach(function (act) {
      var isAdded = act.status === 'added';
      var isSub = act.status === 'submitted';
      items.push({
        icon: isSub ? 'check-circle' : (isAdded ? 'user-plus' : 'info'),
        bg: isSub ? 'var(--emerald-50)' : 'var(--royal-50)',
        color: isSub ? 'var(--emerald-600)' : 'var(--royal-600)',
        title: act.actor + ' ' + act.action + ' ' + act.target,
        time: act.timestamp
      });
    });

    return (
      '<div class="notif-head"><span>Notifications</span><span class="badge badge-royal badge-sm">' + items.length + ' new</span></div>' +
      items.slice(0, 4).map(function (it) {
        return (
          '<div class="notif-item">' +
            '<div class="notif-item-icon" style="background:' + it.bg + ';color:' + it.color + '">' + Icons.svg(it.icon, 16) + '</div>' +
            '<div style="min-width:0">' +
              '<p style="font-size:12px;font-weight:600;color:var(--slate-800);line-height:1.35">' + esc(it.title) + '</p>' +
              '<p style="font-size:11px;color:var(--slate-500);margin-top:2px">' + esc(it.time) + '</p>' +
            '</div>' +
          '</div>'
        );
      }).join('')
    );
  }

  function renderAppShell(activePage) {
    /* Enforce client-side UX auth/role guard before rendering workspace pages */
    var guard = Auth.enforcePageAccess(activePage);
    if (!guard.allowed) return false;

    var root = document.getElementById('app-shell-mount');
    var pageContent = document.getElementById('page-content');
    if (!root || !pageContent) return false;

    var state = Storage.loadState();
    var session = guard.session;
    var activeRole = session ? session.user.role : null;
    var roleMeta = Auth.getRoleMeta(activeRole || 'admin');
    var userName = session ? session.user.name : roleMeta.userName;
    var userRoleLabel = session ? (session.user.roleTitle || roleMeta.roleTitle) : 'Guest Preview';
    var homeHref = activeRole ? roleMeta.home : '../index.html';
    var meta = ROUTE_META[activePage] || ROUTE_META['admin-dashboard'];
    var collapsedClass = state.sidebarCollapsed ? ' collapsed' : '';
    var expandedMainClass = state.sidebarCollapsed ? ' expanded' : '';
    var isAdminMock = Boolean(session && session.mockMode && session.user.role === 'admin');
    var canSearchStudents = activeRole === 'admin';

    var navHtml =
      '<div class="nav-section">' +
        '<p class="nav-section-label">Workspace</p>' +
        renderNavLinks(WORKSPACE_NAV, activePage, state, activeRole) +
      '</div>' +
      '<div class="nav-divider"></div>' +
      '<div class="nav-section">' +
        '<p class="nav-section-label">UX &amp; Design Specs</p>' +
        renderNavLinks(SPEC_NAV, activePage, state, activeRole) +
      '</div>' +
      '<div class="sidebar-note">' +
        '<div class="sidebar-note-title">' + Icons.svg('shield-check', 16) + '<span>' + (Config.USE_MOCK_API ? 'Mock Dev Mode' : 'Live API Mode') + '</span></div>' +
        '<p>' + (Config.USE_MOCK_API
          ? 'Using local mock data adapter. Set USE_MOCK_API to false in js/config.js to connect Flask + PostgreSQL.'
          : 'Connected to Flask REST API at ' + esc(Config.API_BASE_URL) + '.') + '</p>' +
      '</div>';

    var roleSwitcherHtml = isAdminMock
      ? '<div class="role-switcher" role="group" aria-label="Preview role">' +
          Data.ROLES.map(function (r) {
            var isCurrent = (activePage === 'admin-dashboard' && r.id === 'admin') ||
              (activePage === 'teacher-dashboard' && r.id === 'teacher') ||
              (activePage === 'student-dashboard' && r.id === 'student') ||
              (activePage === 'student-management' && r.id === 'admin');
            return '<a href="' + esc(r.home) + '" data-preview-role="' + esc(r.id) + '" class="role-switcher-btn' + (isCurrent ? ' active' : '') + '">' + esc(r.label) + '</a>';
          }).join('') +
        '</div>'
      : '';

    var mobileRoleHtml = isAdminMock
      ? '<div class="mobile-role-group">' +
          '<p class="nav-section-label">Preview Role</p>' +
          '<div class="mobile-role-pills">' +
            Data.ROLES.map(function (r) {
              var isCurrent = activePage.indexOf(r.id) === 0;
              return '<a href="' + esc(r.home) + '" data-preview-role="' + esc(r.id) + '" class="mobile-role-btn' + (isCurrent ? ' active' : '') + '" style="display:flex;align-items:center;justify-content:center">' + esc(r.label) + '</a>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    var authActionLabel = session ? 'Sign Out' : 'Login';
    var authActionIcon = session ? 'log-out' : 'log-in';

    var shell = document.createElement('div');
    shell.className = 'app-shell';
    shell.innerHTML =
      '<a href="#shell-main-slot" class="skip-link">Skip to main content</a>' +

      /* Desktop Sidebar */
      '<aside id="desktop-sidebar" class="sidebar' + collapsedClass + '" aria-label="Sidebar navigation">' +
        '<div class="sidebar-header">' +
          '<a href="' + esc(homeHref) + '" aria-label="AttendFlow home">' + UI.brandLogoHtml(false) + '</a>' +
          '<button type="button" id="sidebar-collapse-btn" class="icon-btn icon-btn-ghost royal sidebar-header-collapse" style="width:32px;height:32px" aria-label="Collapse sidebar" title="Collapse sidebar">' +
            Icons.svg('panel-left-close', 16) +
          '</button>' +
        '</div>' +
        '<nav class="sidebar-body" aria-label="Main navigation">' +
          '<button type="button" id="sidebar-expand-btn" class="sidebar-expand-btn" aria-label="Expand sidebar" title="Expand sidebar">' +
            Icons.svg('panel-left-open', 18) +
          '</button>' +
          navHtml +
        '</nav>' +
        '<div class="sidebar-footer">' +
          '<div class="sidebar-user">' +
            UI.avatarHtml(userName, 'sm', 'avatar-royal') +
            '<div class="sidebar-user-meta">' +
              '<p class="sidebar-user-name truncate">' + esc(userName) + '</p>' +
              '<p class="sidebar-user-role truncate">' + esc(userRoleLabel) + '</p>' +
            '</div>' +
            '<button type="button" data-logout-trigger class="icon-btn icon-btn-ghost danger sidebar-signout-inline" style="width:32px;height:32px" title="' + authActionLabel + '" aria-label="' + authActionLabel + '">' +
              Icons.svg(authActionIcon, 16) +
            '</button>' +
          '</div>' +
          '<button type="button" data-logout-trigger class="sidebar-signout-collapsed" title="' + authActionLabel + '" aria-label="' + authActionLabel + '">' +
            Icons.svg(authActionIcon, 16) +
          '</button>' +
        '</div>' +
      '</aside>' +

      /* Mobile Slide-Over Drawer */
      '<div id="mobile-drawer-overlay" class="mobile-drawer-overlay" role="dialog" aria-modal="true" aria-label="Navigation menu">' +
        '<div class="mobile-drawer-backdrop" id="mobile-drawer-backdrop"></div>' +
        '<aside class="mobile-drawer">' +
          '<div class="sidebar-header">' +
            '<a href="' + esc(homeHref) + '" aria-label="AttendFlow home">' + UI.brandLogoHtml(false) + '</a>' +
            '<button type="button" id="mobile-drawer-close" class="icon-btn icon-btn-ghost" aria-label="Close navigation menu">' +
              Icons.svg('x', 18) +
            '</button>' +
          '</div>' +
          '<nav class="sidebar-body" aria-label="Mobile navigation">' +
            mobileRoleHtml +
            navHtml +
          '</nav>' +
          '<div class="sidebar-footer">' +
            '<div class="sidebar-user">' +
              UI.avatarHtml(userName, 'sm', 'avatar-royal') +
              '<div class="sidebar-user-meta">' +
                '<p class="sidebar-user-name truncate">' + esc(userName) + '</p>' +
                '<p class="sidebar-user-role truncate">' + esc(userRoleLabel) + '</p>' +
              '</div>' +
              '<button type="button" data-logout-trigger class="icon-btn icon-btn-ghost danger" style="width:36px;height:36px" aria-label="' + authActionLabel + '">' +
                Icons.svg(authActionIcon, 16) +
              '</button>' +
            '</div>' +
          '</div>' +
        '</aside>' +
      '</div>' +

      /* Main Area */
      '<div id="app-main-wrap" class="app-main-wrap' + expandedMainClass + '">' +
        '<header class="topbar">' +
          '<div class="topbar-left">' +
            '<button type="button" id="mobile-menu-open" class="topbar-menu-btn" aria-label="Open navigation menu" aria-expanded="false">' +
              Icons.svg('menu', 20) +
            '</button>' +
            '<div style="min-width:0">' +
              '<h1 class="topbar-title truncate">' + esc(meta.title) + '</h1>' +
              '<p class="topbar-subtitle truncate">' + esc(meta.subtitle) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="topbar-right">' +
            (canSearchStudents
              ? '<div class="topbar-search">' +
                  Icons.svg('search', 14) +
                  '<input id="topbar-search-input" type="search" placeholder="Search students..." aria-label="Search students">' +
                '</div>'
              : '') +
            '<div class="term-pill">' + Icons.svg('calendar', 14) + '<span>' + esc(Utils.formatDisplayDate(Utils.getTodayISO())) + '</span></div>' +
            roleSwitcherHtml +
            '<div class="notif-wrap">' +
              '<button type="button" id="notif-btn" class="icon-btn" aria-label="Notifications" aria-expanded="false" aria-controls="notif-popover">' +
                Icons.svg('bell', 16) +
                '<span class="notif-dot" aria-hidden="true"></span>' +
              '</button>' +
              '<div id="notif-popover" class="notif-popover" role="region" aria-label="Recent notifications">' +
                buildNotificationsHtml(state) +
              '</div>' +
            '</div>' +
            (session
              ? '<button type="button" data-logout-trigger class="topbar-login-btn" title="Sign out" aria-label="Sign out">' +
                  Icons.svg('log-out', 15) +
                  '<span class="topbar-login-text">Logout</span>' +
                '</button>'
              : '<a href="../index.html" class="topbar-login-btn" title="Return to Login Screen" aria-label="Return to Login Screen">' +
                  Icons.svg('log-in', 15) +
                  '<span class="topbar-login-text">Login</span>' +
                '</a>') +
          '</div>' +
        '</header>' +
        '<main id="shell-main-slot" class="page-container page-animate" tabindex="-1"></main>' +
        '<footer class="app-footer">' +
          '<span>AttendFlow · Smart Attendance Management System (HTML5 / CSS3 / Vanilla JS)</span>' +
          '<span class="app-footer-muted">' +
            (Config.USE_MOCK_API
              ? 'Development mock adapter active · Configure Flask + PostgreSQL API in js/config.js'
              : 'Connected to Flask REST API (' + esc(Config.API_BASE_URL) + ')') +
          '</span>' +
        '</footer>' +
      '</div>';

    root.appendChild(shell);
    var slot = document.getElementById('shell-main-slot');
    slot.appendChild(pageContent);
    pageContent.classList.remove('hidden');

    /* Sidebar collapse/expand */
    var desktopSidebar = document.getElementById('desktop-sidebar');
    var mainWrap = document.getElementById('app-main-wrap');
    function setCollapsed(val) {
      var st = Storage.loadState();
      st.sidebarCollapsed = val;
      Storage.saveState(st);
      desktopSidebar.classList.toggle('collapsed', val);
      mainWrap.classList.toggle('expanded', val);
    }
    var collapseBtn = document.getElementById('sidebar-collapse-btn');
    var expandBtn = document.getElementById('sidebar-expand-btn');
    if (collapseBtn) collapseBtn.addEventListener('click', function () { setCollapsed(true); });
    if (expandBtn) expandBtn.addEventListener('click', function () { setCollapsed(false); });

    /* Mobile drawer */
    var overlay = document.getElementById('mobile-drawer-overlay');
    var openMenuBtn = document.getElementById('mobile-menu-open');
    var closeMenuBtn = document.getElementById('mobile-drawer-close');
    var backdrop = document.getElementById('mobile-drawer-backdrop');
    function setMobileDrawer(open) {
      overlay.classList.toggle('open', open);
      openMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('scroll-locked', open);
      if (open && closeMenuBtn) closeMenuBtn.focus();
      else if (!open && openMenuBtn) openMenuBtn.focus();
    }
    if (openMenuBtn) openMenuBtn.addEventListener('click', function () { setMobileDrawer(true); });
    if (closeMenuBtn) closeMenuBtn.addEventListener('click', function () { setMobileDrawer(false); });
    if (backdrop) backdrop.addEventListener('click', function () { setMobileDrawer(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) setMobileDrawer(false);
    });

    /* Logout buttons */
    document.querySelectorAll('[data-logout-trigger]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!session) {
          window.location.href = '../index.html';
          return;
        }
        Auth.logout({
          fromPagesDir: true,
          toast: { type: 'info', title: 'Signed out', description: 'Your AttendFlow session has ended safely.' }
        });
      });
    });

    /* Admin mock preview role switcher */
    document.querySelectorAll('[data-preview-role]').forEach(function (link) {
      link.addEventListener('click', function () {
        Auth.switchPreviewRole(link.dataset.previewRole);
      });
    });

    /* Notifications popover */
    var notifBtn = document.getElementById('notif-btn');
    var notifPop = document.getElementById('notif-popover');
    if (notifBtn && notifPop) {
      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = notifPop.classList.toggle('open');
        notifBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', function (e) {
        if (!notifPop.contains(e.target) && !notifBtn.contains(e.target)) {
          notifPop.classList.remove('open');
          notifBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && notifPop.classList.contains('open')) {
          notifPop.classList.remove('open');
          notifBtn.setAttribute('aria-expanded', 'false');
          notifBtn.focus();
        }
      });
    }

    /* Topbar student search (Admin) */
    var topSearch = document.getElementById('topbar-search-input');
    if (topSearch) {
      topSearch.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && topSearch.value.trim()) {
          if (activePage !== 'student-management') {
            window.location.href = 'student-management.html?q=' + encodeURIComponent(topSearch.value.trim());
          } else {
            var dirInput = document.getElementById('dir-search-input');
            if (dirInput) {
              dirInput.value = topSearch.value.trim();
              dirInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
      });
    }

    /* Consume pending cross-page toast */
    var pending = Storage.consumePendingToast();
    if (pending) {
      window.setTimeout(function () {
        Notify.show(pending.type, pending.title, pending.description);
      }, 140);
    }

    UI.bindModals();
    return true;
  }

  function refreshShellMeta() {
    var state = Storage.loadState();
    document.querySelectorAll('[data-student-count]').forEach(function (el) {
      el.textContent = String(state.students.length);
    });
    var notifPop = document.getElementById('notif-popover');
    if (notifPop) notifPop.innerHTML = buildNotificationsHtml(state);
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.shell = {
    renderAppShell: renderAppShell,
    refreshShellMeta: refreshShellMeta
  };
})(window);
