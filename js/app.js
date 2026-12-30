/* ==========================================================================
   AttendFlow — Shared App Shell, UI Helpers & Client-Side Demo State
   (No backend database — state persists in sessionStorage for demo navigation)
   ========================================================================== */

(function (window) {
  'use strict';

  var STORAGE_KEY = 'attendflow_demo_state_v1';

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

  function loadState() {
    try {
      var raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students)) return parsed;
      }
    } catch (e) { /* Ignore storage errors */ }

    return {
      role: 'admin',
      students: window.AttendData.INITIAL_STUDENTS.slice(),
      activities: window.AttendData.INITIAL_ACTIVITIES.slice(),
      submissions: [],
      pendingToast: null,
      sidebarCollapsed: false
    };
  }

  function saveState(state) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* Ignore storage errors */ }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    var cleaned = String(name || '')
      .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s+/i, '')
      .trim()
      .split(/\s+/);
    if (!cleaned.length || !cleaned[0]) return 'AF';
    if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
    return (cleaned[0][0] + cleaned[cleaned.length - 1][0]).toUpperCase();
  }

  function avatarHtml(name, size, theme) {
    var s = size || 'md';
    var t = theme || 'avatar-royal';
    return '<div class="avatar avatar-' + s + ' ' + t + '" title="' + escapeHtml(name) + '">' + escapeHtml(getInitials(name)) + '</div>';
  }

  function badgeHtml(text, variant, dot, size) {
    var v = variant || 'neutral';
    var sz = size === 'sm' ? ' badge-sm' : '';
    var dotEl = dot ? '<span class="badge-dot"></span>' : '';
    return '<span class="badge badge-' + v + sz + '">' + dotEl + escapeHtml(text) + '</span>';
  }

  function brandLogoHtml(light, subtitle) {
    var iconClass = light ? 'brand-icon light' : 'brand-icon';
    var brandClass = light ? 'brand light' : 'brand';
    return (
      '<div class="' + brandClass + '">' +
        '<div class="' + iconClass + '">' + window.AttendIcons.svg('brand-check', 20) + '</div>' +
        '<div class="brand-text">' +
          '<p class="brand-title">AttendFlow</p>' +
          '<p class="brand-subtitle">' + escapeHtml(subtitle || 'Smart Attendance') + '</p>' +
        '</div>' +
      '</div>'
    );
  }

  /* ------------------------------------------------------------------
     Toast Notifications
     ------------------------------------------------------------------ */
  function ensureToastContainer() {
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(type, title, description) {
    var iconMap = {
      success: 'check-circle',
      error: 'alert-circle',
      warning: 'alert-triangle',
      info: 'info'
    };
    var container = ensureToastContainer();
    while (container.children.length >= 3) {
      container.removeChild(container.firstChild);
    }

    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<div class="toast-icon">' + window.AttendIcons.svg(iconMap[type] || 'info', 16) + '</div>' +
      '<div class="toast-body">' +
        '<p class="toast-title">' + escapeHtml(title) + '</p>' +
        (description ? '<p class="toast-desc">' + escapeHtml(description) + '</p>' : '') +
      '</div>' +
      '<button type="button" class="icon-btn icon-btn-ghost" style="width:28px;height:28px" aria-label="Dismiss notification">' +
        window.AttendIcons.svg('x', 14) +
      '</button>';

    var closeBtn = el.querySelector('button');
    var timer = window.setTimeout(remove, 4200);
    function remove() {
      window.clearTimeout(timer);
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    closeBtn.addEventListener('click', remove);
    container.appendChild(el);
  }

  /* ------------------------------------------------------------------
     Modal Dialog Helpers
     ------------------------------------------------------------------ */
  function openModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('open');
    document.body.classList.add('scroll-locked');
  }

  function closeModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('open');
    document.body.classList.remove('scroll-locked');
  }

  function bindModals() {
    document.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var modal = btn.closest('.modal-overlay');
        if (modal) closeModal(modal.id);
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(function (m) {
          closeModal(m.id);
        });
      }
    });
  }

  /* ------------------------------------------------------------------
     Custom Accessible Select Dropdown
     ------------------------------------------------------------------ */
  function initCustomSelect(container, onChange) {
    if (!container || container.dataset.initialized === 'true') return;
    container.dataset.initialized = 'true';

    var trigger = container.querySelector('.select-trigger');
    var labelEl = container.querySelector('.select-value');
    var optionBtns = container.querySelectorAll('.select-option');

    function close() {
      container.classList.remove('open');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }

    if (trigger) {
      trigger.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = !container.classList.contains('open');
        document.querySelectorAll('.custom-select.open').forEach(function (other) {
          other.classList.remove('open');
          var t = other.querySelector('.select-trigger');
          if (t) t.setAttribute('aria-expanded', 'false');
        });
        if (willOpen) {
          container.classList.add('open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    }

    optionBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = btn.dataset.value || '';
        var text = btn.dataset.label || btn.textContent.trim();
        container.dataset.value = val;
        if (labelEl) labelEl.textContent = text;
        optionBtns.forEach(function (o) {
          o.classList.toggle('selected', o === btn);
          o.setAttribute('aria-selected', o === btn ? 'true' : 'false');
          var checkSlot = o.querySelector('.select-check');
          if (checkSlot) checkSlot.innerHTML = o === btn ? window.AttendIcons.svg('check', 14) : '';
        });
        close();
        if (typeof onChange === 'function') onChange(val, text);
      });
    });

    document.addEventListener('click', function (e) {
      if (!container.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
  }

  /* ------------------------------------------------------------------
     Shared Sidebar & Topbar Shell (for pages/*.html)
     ------------------------------------------------------------------ */
  function renderNavLinks(items, activePage, state) {
    return items.map(function (item) {
      var isActive = item.id === activePage;
      var badge = item.dynamicBadge ? '<span class="nav-badge" data-student-count>' + state.students.length + '</span>' : '';
      return (
        '<a href="' + item.file + '" class="nav-link' + (isActive ? ' active' : '') + '"' +
        (isActive ? ' aria-current="page"' : '') + ' title="' + escapeHtml(item.label) + '">' +
          window.AttendIcons.svg(item.icon, 18) +
          '<span class="nav-text truncate">' + escapeHtml(item.label) + '</span>' +
          badge +
        '</a>'
      );
    }).join('');
  }

  function renderAppShell(activePage) {
    var root = document.getElementById('app-shell-mount');
    var pageContent = document.getElementById('page-content');
    if (!root || !pageContent) return;

    var state = loadState();
    var meta = ROUTE_META[activePage] || ROUTE_META['admin-dashboard'];
    var roleObj = window.AttendData.ROLES.find(function (r) { return r.id === state.role; }) || window.AttendData.ROLES[0];
    var collapsedClass = state.sidebarCollapsed ? ' collapsed' : '';
    var expandedMainClass = state.sidebarCollapsed ? ' expanded' : '';

    var navHtml =
      '<div class="nav-section">' +
        '<p class="nav-section-label">Workspace</p>' +
        renderNavLinks(WORKSPACE_NAV, activePage, state) +
      '</div>' +
      '<div class="nav-divider"></div>' +
      '<div class="nav-section">' +
        '<p class="nav-section-label">UX &amp; Design Specs</p>' +
        renderNavLinks(SPEC_NAV, activePage, state) +
      '</div>' +
      '<div class="sidebar-note">' +
        '<div class="sidebar-note-title">' + window.AttendIcons.svg('shield-check', 16) + '<span>Interactive Prototype</span></div>' +
        '<p>Pure HTML5, CSS3 &amp; Vanilla JS demo. Ready for Flask + PostgreSQL REST API integration.</p>' +
      '</div>';

    var roleSwitcherBtns = window.AttendData.ROLES.map(function (r) {
      return '<a href="' + r.home + '" data-switch-role="' + r.id + '" class="role-switcher-btn' + (state.role === r.id ? ' active' : '') + '">' + r.label + '</a>';
    }).join('');

    var mobileRoleBtns = window.AttendData.ROLES.map(function (r) {
      return '<a href="' + r.home + '" data-switch-role="' + r.id + '" class="mobile-role-btn' + (state.role === r.id ? ' active' : '') + '" style="display:flex;align-items:center;justify-content:center">' + r.label + '</a>';
    }).join('');

    var shell = document.createElement('div');
    shell.className = 'app-shell';
    shell.innerHTML =
      /* Desktop Sidebar */
      '<aside id="desktop-sidebar" class="sidebar' + collapsedClass + '" aria-label="Sidebar navigation">' +
        '<div class="sidebar-header">' +
          '<a href="' + roleObj.home + '" aria-label="AttendFlow home">' + brandLogoHtml(false) + '</a>' +
          '<button type="button" id="sidebar-collapse-btn" class="icon-btn icon-btn-ghost royal sidebar-header-collapse" style="width:32px;height:32px" aria-label="Collapse sidebar" title="Collapse sidebar">' +
            window.AttendIcons.svg('panel-left-close', 16) +
          '</button>' +
        '</div>' +
        '<nav class="sidebar-body" aria-label="Main navigation">' +
          '<button type="button" id="sidebar-expand-btn" class="sidebar-expand-btn" aria-label="Expand sidebar" title="Expand sidebar">' +
            window.AttendIcons.svg('panel-left-open', 18) +
          '</button>' +
          navHtml +
        '</nav>' +
        '<div class="sidebar-footer">' +
          '<div class="sidebar-user">' +
            avatarHtml(roleObj.userName, 'sm', 'avatar-royal') +
            '<div class="sidebar-user-meta">' +
              '<p class="sidebar-user-name truncate">' + escapeHtml(roleObj.userName) + '</p>' +
              '<p class="sidebar-user-role truncate">' + escapeHtml(roleObj.roleTitle) + '</p>' +
            '</div>' +
            '<a href="../index.html" class="icon-btn icon-btn-ghost danger sidebar-signout-inline" style="width:32px;height:32px" title="Sign out to Login page" aria-label="Sign out">' +
              window.AttendIcons.svg('log-out', 16) +
            '</a>' +
          '</div>' +
          '<a href="../index.html" class="sidebar-signout-collapsed" title="Sign out to Login page" aria-label="Sign out">' +
            window.AttendIcons.svg('log-out', 16) +
          '</a>' +
        '</div>' +
      '</aside>' +

      /* Mobile Slide-Over Drawer */
      '<div id="mobile-drawer-overlay" class="mobile-drawer-overlay" role="dialog" aria-modal="true" aria-label="Navigation menu">' +
        '<div class="mobile-drawer-backdrop" id="mobile-drawer-backdrop"></div>' +
        '<aside class="mobile-drawer">' +
          '<div class="sidebar-header">' +
            '<a href="' + roleObj.home + '" aria-label="AttendFlow home">' + brandLogoHtml(false) + '</a>' +
            '<button type="button" id="mobile-drawer-close" class="icon-btn icon-btn-ghost" aria-label="Close navigation menu">' +
              window.AttendIcons.svg('x', 18) +
            '</button>' +
          '</div>' +
          '<nav class="sidebar-body" aria-label="Mobile navigation">' +
            '<div class="mobile-role-group">' +
              '<p class="nav-section-label">Preview Role</p>' +
              '<div class="mobile-role-pills">' + mobileRoleBtns + '</div>' +
            '</div>' +
            navHtml +
          '</nav>' +
          '<div class="sidebar-footer">' +
            '<div class="sidebar-user">' +
              avatarHtml(roleObj.userName, 'sm', 'avatar-royal') +
              '<div class="sidebar-user-meta">' +
                '<p class="sidebar-user-name truncate">' + escapeHtml(roleObj.userName) + '</p>' +
                '<p class="sidebar-user-role truncate">' + escapeHtml(roleObj.roleTitle) + '</p>' +
              '</div>' +
              '<a href="../index.html" class="icon-btn icon-btn-ghost danger" style="width:36px;height:36px" aria-label="Sign out">' +
                window.AttendIcons.svg('log-out', 16) +
              '</a>' +
            '</div>' +
          '</div>' +
        '</aside>' +
      '</div>' +

      /* Main Area */
      '<div id="app-main-wrap" class="app-main-wrap' + expandedMainClass + '">' +
        '<header class="topbar">' +
          '<div class="topbar-left">' +
            '<button type="button" id="mobile-menu-open" class="topbar-menu-btn" aria-label="Open navigation menu" aria-expanded="false">' +
              window.AttendIcons.svg('menu', 20) +
            '</button>' +
            '<div style="min-width:0">' +
              '<h1 class="topbar-title truncate">' + escapeHtml(meta.title) + '</h1>' +
              '<p class="topbar-subtitle truncate">' + escapeHtml(meta.subtitle) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="topbar-right">' +
            '<div class="topbar-search">' +
              window.AttendIcons.svg('search', 14) +
              '<input id="topbar-search-input" type="search" placeholder="Search students..." aria-label="Search students">' +
            '</div>' +
            '<div class="term-pill">' + window.AttendIcons.svg('calendar', 14) + '<span>Dec 30, 2026</span></div>' +
            '<div class="role-switcher" role="group" aria-label="Preview role">' + roleSwitcherBtns + '</div>' +
            '<div class="notif-wrap">' +
              '<button type="button" id="notif-btn" class="icon-btn" aria-label="Notifications" aria-expanded="false">' +
                window.AttendIcons.svg('bell', 16) +
                '<span class="notif-dot"></span>' +
              '</button>' +
              '<div id="notif-popover" class="notif-popover">' +
                '<div class="notif-head"><span>Notifications</span><span class="badge badge-royal badge-sm">3 new</span></div>' +
                '<div class="notif-item"><div class="notif-item-icon" style="background:var(--amber-50);color:var(--amber-600)">' + window.AttendIcons.svg('alert-triangle', 16) + '</div><div><p style="font-size:12px;font-weight:600;color:var(--slate-800)">3 students below 75% threshold</p><p style="font-size:11px;color:var(--slate-500);margin-top:2px">18 mins ago</p></div></div>' +
                '<div class="notif-item"><div class="notif-item-icon" style="background:var(--emerald-50);color:var(--emerald-600)">' + window.AttendIcons.svg('check-circle', 16) + '</div><div><p style="font-size:12px;font-weight:600;color:var(--slate-800)">CS-301 attendance submitted</p><p style="font-size:11px;color:var(--slate-500);margin-top:2px">45 mins ago</p></div></div>' +
                '<div class="notif-item"><div class="notif-item-icon" style="background:var(--royal-50);color:var(--royal-600)">' + window.AttendIcons.svg('info', 16) + '</div><div><p style="font-size:12px;font-weight:600;color:var(--slate-800)">Semester 6 report ready for export</p><p style="font-size:11px;color:var(--slate-500);margin-top:2px">2 hours ago</p></div></div>' +
              '</div>' +
            '</div>' +
            '<a href="../index.html" class="topbar-login-btn" title="Return to Login Screen" aria-label="Return to Login Screen">' +
              window.AttendIcons.svg('log-in', 15) +
              '<span class="topbar-login-text">Login</span>' +
            '</a>' +
          '</div>' +
        '</header>' +
        '<main id="shell-main-slot" class="page-container page-animate"></main>' +
        '<footer class="app-footer">' +
          '<span>AttendFlow · Smart Attendance Management System (HTML5 / CSS3 / Vanilla JS)</span>' +
          '<span class="app-footer-muted">Demo frontend only · Connect Flask + PostgreSQL APIs in js/data.js</span>' +
        '</footer>' +
      '</div>';

    root.appendChild(shell);
    var slot = document.getElementById('shell-main-slot');
    slot.appendChild(pageContent);
    pageContent.classList.remove('hidden');

    /* Shell event wiring */
    var desktopSidebar = document.getElementById('desktop-sidebar');
    var mainWrap = document.getElementById('app-main-wrap');
    function setCollapsed(val) {
      var st = loadState();
      st.sidebarCollapsed = val;
      saveState(st);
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
    }
    if (openMenuBtn) openMenuBtn.addEventListener('click', function () { setMobileDrawer(true); });
    if (closeMenuBtn) closeMenuBtn.addEventListener('click', function () { setMobileDrawer(false); });
    if (backdrop) backdrop.addEventListener('click', function () { setMobileDrawer(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) setMobileDrawer(false);
    });

    /* Save role when switching */
    document.querySelectorAll('[data-switch-role]').forEach(function (link) {
      link.addEventListener('click', function () {
        var st = loadState();
        st.role = link.dataset.switchRole;
        st.pendingToast = { type: 'info', title: 'Preview switched to ' + link.textContent.trim(), description: 'Demo role workspace loaded.' };
        saveState(st);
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
        if (e.key === 'Escape') {
          notifPop.classList.remove('open');
          notifBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    /* Topbar global search */
    var topSearch = document.getElementById('topbar-search-input');
    if (topSearch) {
      topSearch.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && topSearch.value.trim()) {
          if (activePage !== 'student-management') {
            window.location.href = 'student-management.html?q=' + encodeURIComponent(topSearch.value.trim());
          }
        }
      });
    }

    /* Consume pending cross-page toast */
    if (state.pendingToast) {
      var pt = state.pendingToast;
      state.pendingToast = null;
      saveState(state);
      window.setTimeout(function () {
        showToast(pt.type, pt.title, pt.description);
      }, 150);
    }

    bindModals();
  }

  function updateSidebarStudentBadges() {
    var count = loadState().students.length;
    document.querySelectorAll('[data-student-count]').forEach(function (el) {
      el.textContent = String(count);
    });
  }

  window.AttendApp = {
    loadState: loadState,
    saveState: saveState,
    escapeHtml: escapeHtml,
    getInitials: getInitials,
    avatarHtml: avatarHtml,
    badgeHtml: badgeHtml,
    brandLogoHtml: brandLogoHtml,
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal,
    bindModals: bindModals,
    initCustomSelect: initCustomSelect,
    renderAppShell: renderAppShell,
    updateSidebarStudentBadges: updateSidebarStudentBadges
  };
})(window);
