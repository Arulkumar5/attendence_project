/* ==========================================================================
   AttendFlow — Accessible Toast Notifications Module
   ========================================================================== */

(function (window) {
  'use strict';

  var ICON_MAP = {
    success: 'check-circle',
    error: 'alert-circle',
    warning: 'alert-triangle',
    info: 'info'
  };

  function ensureContainer() {
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      container.setAttribute('aria-atomic', 'false');
      document.body.appendChild(container);
    }
    return container;
  }

  function show(type, title, description, options) {
    var opts = options || {};
    var duration = typeof opts.duration === 'number' ? opts.duration : 4200;
    var esc = window.AttendFlow.utils.escapeHtml;
    var safeType = ICON_MAP[type] ? type : 'info';
    var container = ensureContainer();

    while (container.children.length >= 3) {
      container.removeChild(container.firstChild);
    }

    var el = document.createElement('div');
    el.className = 'toast ' + safeType;
    el.setAttribute('role', safeType === 'error' ? 'alert' : 'status');

    var iconWrap = document.createElement('div');
    iconWrap.className = 'toast-icon';
    iconWrap.innerHTML = window.AttendIcons.svg(ICON_MAP[safeType], 16);

    var body = document.createElement('div');
    body.className = 'toast-body';
    var titleEl = document.createElement('p');
    titleEl.className = 'toast-title';
    titleEl.textContent = String(title || '');
    body.appendChild(titleEl);
    if (description) {
      var descEl = document.createElement('p');
      descEl.className = 'toast-desc';
      descEl.textContent = String(description);
      body.appendChild(descEl);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn icon-btn-ghost';
    closeBtn.style.width = '28px';
    closeBtn.style.height = '28px';
    closeBtn.setAttribute('aria-label', 'Dismiss notification: ' + esc(title));
    closeBtn.innerHTML = window.AttendIcons.svg('x', 14);

    el.appendChild(iconWrap);
    el.appendChild(body);
    el.appendChild(closeBtn);

    var timer = null;
    function remove() {
      if (timer) window.clearTimeout(timer);
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    if (duration > 0) {
      timer = window.setTimeout(remove, duration);
    }
    closeBtn.addEventListener('click', remove);
    container.appendChild(el);
    return remove;
  }

  function clearAll() {
    var container = document.getElementById('toast-container');
    if (container) container.innerHTML = '';
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.notifications = {
    show: show,
    success: function (title, desc, opts) { return show('success', title, desc, opts); },
    error: function (title, desc, opts) { return show('error', title, desc, opts); },
    warning: function (title, desc, opts) { return show('warning', title, desc, opts); },
    info: function (title, desc, opts) { return show('info', title, desc, opts); },
    clearAll: clearAll
  };
})(window);
