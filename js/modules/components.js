/* ==========================================================================
   AttendFlow — Reusable UI Components Module
   Avatar, Badge, Brand Logo, Accessible Modal (focus trap/restore),
   Keyboard-Accessible Custom Select, Pagination, Empty/Loading States,
   and Responsive Interactive SVG Charts (hover + keyboard focus).
   ========================================================================== */

(function (window) {
  'use strict';

  var Utils = window.AttendFlow.utils;
  var Icons = window.AttendIcons;
  var esc = Utils.escapeHtml;

  var modalReturnFocus = {};

  function avatarHtml(name, size, theme) {
    var s = Utils.sanitizeCssClass(size || 'md');
    var t = Utils.sanitizeCssClass(theme || 'avatar-royal');
    return '<div class="avatar avatar-' + s + ' ' + t + '" title="' + esc(name) + '" aria-hidden="true">' + esc(Utils.getInitials(name)) + '</div>';
  }

  function badgeHtml(text, variant, dot, size) {
    var v = Utils.sanitizeCssClass(variant || 'neutral');
    var sz = size === 'sm' ? ' badge-sm' : '';
    var dotEl = dot ? '<span class="badge-dot" aria-hidden="true"></span>' : '';
    return '<span class="badge badge-' + v + sz + '">' + dotEl + esc(text) + '</span>';
  }

  function brandLogoHtml(light, subtitle) {
    var iconClass = light ? 'brand-icon light' : 'brand-icon';
    var brandClass = light ? 'brand light' : 'brand';
    return (
      '<div class="' + brandClass + '">' +
        '<div class="' + iconClass + '">' + Icons.svg('brand-check', 20) + '</div>' +
        '<div class="brand-text">' +
          '<p class="brand-title">AttendFlow</p>' +
          '<p class="brand-subtitle">' + esc(subtitle || 'Smart Attendance') + '</p>' +
        '</div>' +
      '</div>'
    );
  }

  function emptyStateHtml(title, description, iconName, actionHtml) {
    return (
      '<div class="empty-state" role="status">' +
        '<div class="empty-state-icon">' + Icons.svg(iconName || 'search', 20) + '</div>' +
        '<p class="empty-state-title">' + esc(title) + '</p>' +
        '<p class="empty-state-desc">' + esc(description) + '</p>' +
        (actionHtml ? '<div style="margin-top:12px">' + actionHtml + '</div>' : '') +
      '</div>'
    );
  }

  function loadingStateHtml(label) {
    return (
      '<div class="loading-state" role="status" aria-live="polite">' +
        Icons.svg('loader', 18, 'spin') +
        '<span>' + esc(label || 'Loading data...') + '</span>' +
      '</div>'
    );
  }

  /* ------------------------------------------------------------------
     Accessible Modal Dialog Manager (Focus Trap + Escape + Restore)
     ------------------------------------------------------------------ */
  function getFocusable(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
        'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(function (el) {
      return el.offsetParent !== null;
    });
  }

  function openModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    modalReturnFocus[modalId] = document.activeElement;
    el.classList.add('open');
    document.body.classList.add('scroll-locked');

    window.setTimeout(function () {
      var focusable = getFocusable(el);
      if (focusable.length) focusable[0].focus();
    }, 30);
  }

  function closeModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el || !el.classList.contains('open')) return;
    el.classList.remove('open');
    var stillOpen = document.querySelector('.modal-overlay.open');
    if (!stillOpen) document.body.classList.remove('scroll-locked');

    var prev = modalReturnFocus[modalId];
    delete modalReturnFocus[modalId];
    if (prev && typeof prev.focus === 'function' && document.body.contains(prev)) {
      prev.focus();
    }
  }

  var modalsBound = false;
  function bindModals() {
    if (modalsBound) return;
    modalsBound = true;

    document.addEventListener('click', function (e) {
      var closeBtn = e.target.closest('[data-modal-close]');
      if (closeBtn) {
        var modal = closeBtn.closest('.modal-overlay');
        if (modal) closeModal(modal.id);
      }
    });

    document.addEventListener('keydown', function (e) {
      var openModals = document.querySelectorAll('.modal-overlay.open');
      if (!openModals.length) return;
      var activeModal = openModals[openModals.length - 1];

      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(activeModal.id);
        return;
      }

      if (e.key === 'Tab') {
        var focusable = getFocusable(activeModal);
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ------------------------------------------------------------------
     Custom Accessible Select Dropdown (Full Keyboard Support)
     ------------------------------------------------------------------ */
  var selectDocBound = false;
  function initCustomSelect(container, onChange) {
    if (!container || container.dataset.initialized === 'true') return;
    container.dataset.initialized = 'true';

    var trigger = container.querySelector('.select-trigger');
    var labelEl = container.querySelector('.select-value');
    var optionBtns = Array.prototype.slice.call(container.querySelectorAll('.select-option'));

    function close(restoreFocus) {
      var wasOpen = container.classList.contains('open');
      container.classList.remove('open');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && wasOpen && trigger) trigger.focus();
    }

    function open() {
      document.querySelectorAll('.custom-select.open').forEach(function (other) {
        if (other !== container) {
          other.classList.remove('open');
          var t = other.querySelector('.select-trigger');
          if (t) t.setAttribute('aria-expanded', 'false');
        }
      });
      container.classList.add('open');
      if (trigger) trigger.setAttribute('aria-expanded', 'true');
      var sel = optionBtns.find(function (b) { return b.classList.contains('selected'); }) || optionBtns[0];
      if (sel) sel.focus();
    }

    function selectOption(btn) {
      var val = btn.dataset.value || '';
      var text = btn.dataset.label || btn.textContent.trim();
      container.dataset.value = val;
      if (labelEl) labelEl.textContent = text;
      optionBtns.forEach(function (o) {
        var match = o === btn;
        o.classList.toggle('selected', match);
        o.setAttribute('aria-selected', match ? 'true' : 'false');
        var checkSlot = o.querySelector('.select-check');
        if (checkSlot) checkSlot.innerHTML = match ? Icons.svg('check', 14) : '';
      });
      close(true);
      if (typeof onChange === 'function') onChange(val, text);
    }

    if (trigger) {
      trigger.addEventListener('click', function (e) {
        e.stopPropagation();
        if (container.classList.contains('open')) close(false);
        else open();
      });
      trigger.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    }

    optionBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () { selectOption(btn); });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          optionBtns[(idx + 1) % optionBtns.length].focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          optionBtns[(idx - 1 + optionBtns.length) % optionBtns.length].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          optionBtns[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          optionBtns[optionBtns.length - 1].focus();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectOption(btn);
        }
      });
    });

    if (!selectDocBound) {
      selectDocBound = true;
      document.addEventListener('click', function (e) {
        document.querySelectorAll('.custom-select.open').forEach(function (cs) {
          if (!cs.contains(e.target)) {
            cs.classList.remove('open');
            var t = cs.querySelector('.select-trigger');
            if (t) t.setAttribute('aria-expanded', 'false');
          }
        });
      });
    }
  }

  function setCustomSelectValue(idOrEl, val, label) {
    var el = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
    if (!el) return;
    el.dataset.value = val;
    var lbl = el.querySelector('.select-value');
    var optionBtns = el.querySelectorAll('.select-option');
    var resolvedLabel = label;
    optionBtns.forEach(function (o) {
      var match = o.dataset.value === val;
      o.classList.toggle('selected', match);
      o.setAttribute('aria-selected', match ? 'true' : 'false');
      if (match && !resolvedLabel) resolvedLabel = o.dataset.label || o.textContent.trim();
      var slot = o.querySelector('.select-check');
      if (slot) slot.innerHTML = match ? Icons.svg('check', 14) : '';
    });
    if (lbl && resolvedLabel) lbl.textContent = resolvedLabel;
  }

  /* ------------------------------------------------------------------
     Pagination Bar Component
     ------------------------------------------------------------------ */
  function renderPagination(container, page, totalItems, pageSize, onPageChange) {
    if (!container) return;
    var totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    var current = Utils.clamp(page, 1, totalPages);

    if (totalItems === 0) {
      container.innerHTML = '';
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    var start = (current - 1) * pageSize + 1;
    var end = Math.min(totalItems, current * pageSize);

    var buttonsHtml = '';
    for (var p = 1; p <= totalPages; p++) {
      if (totalPages > 7 && p > 1 && p < totalPages && Math.abs(p - current) > 1) {
        if (p === 2 || p === totalPages - 1) {
          buttonsHtml += '<span class="pagination-ellipsis" aria-hidden="true">…</span>';
        }
        continue;
      }
      buttonsHtml +=
        '<button type="button" class="btn btn-xs ' + (p === current ? 'btn-primary' : 'btn-secondary') +
        '" data-page-num="' + p + '" aria-label="Page ' + p + '"' +
        (p === current ? ' aria-current="page"' : '') + '>' + p + '</button>';
    }

    container.innerHTML =
      '<span class="tabular-nums" style="font-size:12px;color:var(--slate-600)">' +
        'Showing <strong style="color:var(--slate-900)">' + start + '–' + end + '</strong> of ' + totalItems +
      '</span>' +
      '<nav class="pagination-controls" aria-label="Table pagination">' +
        '<button type="button" class="btn btn-xs btn-secondary" data-page-num="' + (current - 1) + '"' +
          (current <= 1 ? ' disabled' : '') + ' aria-label="Previous page">' + Icons.svg('chevron-left', 14) + 'Prev</button>' +
        buttonsHtml +
        '<button type="button" class="btn btn-xs btn-secondary" data-page-num="' + (current + 1) + '"' +
          (current >= totalPages ? ' disabled' : '') + ' aria-label="Next page">Next' + Icons.svg('chevron-right', 14) + '</button>' +
      '</nav>';

    container.querySelectorAll('[data-page-num]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = Number(btn.dataset.pageNum);
        if (target >= 1 && target <= totalPages && target !== current) {
          onPageChange(target);
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     Interactive Responsive SVG Charts (Area + Grouped Bar)
     ------------------------------------------------------------------ */
  function bindChartTooltips(container, tooltipEl, data, renderHtml, getLeftPct) {
    if (!tooltipEl) return;
    container.querySelectorAll('.chart-pt').forEach(function (pt) {
      function show() {
        var idx = Number(pt.dataset.index);
        var item = data[idx];
        if (!item) return;
        tooltipEl.innerHTML = renderHtml(item);
        tooltipEl.style.left = Math.min(86, Math.max(14, getLeftPct(idx))) + '%';
        tooltipEl.style.top = '32%';
        tooltipEl.classList.add('visible');
      }
      function hide() {
        tooltipEl.classList.remove('visible');
      }
      pt.addEventListener('mouseenter', show);
      pt.addEventListener('focus', show);
      pt.addEventListener('mouseleave', hide);
      pt.addEventListener('blur', hide);
    });
  }

  function renderAreaChart(container, data, tooltipEl) {
    if (!container || !Array.isArray(data) || !data.length) return;
    var w = 640, h = 260, padL = 46, padR = 18, padT = 16, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var maxVal = Math.max.apply(null, data.map(function (d) { return Math.max(Utils.safeNumber(d.present), Utils.safeNumber(d.absent)); }));
    var yMax = Math.ceil((maxVal * 1.1) / 500) * 500 || 100;

    function xPos(i) { return padL + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2); }
    function yPos(v) { return padT + plotH - (Utils.safeNumber(v) / yMax) * plotH; }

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
      var aria = d.label + ': ' + d.present + ' present, ' + d.absent + ' absent, ' + (d.leave || 0) + ' leave';
      return (
        '<g class="chart-pt" data-index="' + i + '" tabindex="0" role="img" aria-label="' + esc(aria) + '" style="cursor:pointer">' +
          '<circle cx="' + x + '" cy="' + yPos(d.present) + '" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="2" />' +
          '<circle cx="' + x + '" cy="' + yPos(d.absent) + '" r="4" fill="#e11d48" stroke="#fff" stroke-width="2" />' +
          '<rect x="' + (x - 32) + '" y="' + padT + '" width="64" height="' + plotH + '" fill="transparent" />' +
        '</g>'
      );
    }).join('');

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Attendance overview area chart">' +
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
        '<div style="color:#1d4ed8">Present: <strong>' + Utils.safeNumber(d.present).toLocaleString() + '</strong></div>' +
        '<div style="color:#be123c">Absent: <strong>' + Utils.safeNumber(d.absent).toLocaleString() + '</strong></div>' +
        '<div style="color:#b45309">Leave: <strong>' + Utils.safeNumber(d.leave).toLocaleString() + '</strong></div>'
      );
    }, function (i) { return (xPos(i) / w) * 100; });
  }

  function renderBarChart(container, data, tooltipEl, opts) {
    if (!container || !Array.isArray(data) || !data.length) return;
    var o = opts || {};
    var w = 640, h = o.height || 260, padL = o.padL || 46, padR = 18, padT = 16, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var maxVal = Math.max.apply(null, data.map(function (d) { return Math.max(Utils.safeNumber(d.present), Utils.safeNumber(d.absent), Utils.safeNumber(d.leave)); }));
    var stepUnit = maxVal > 100 ? 500 : 5;
    var yMax = Math.ceil((maxVal * 1.15) / stepUnit) * stepUnit || 10;

    function yPos(v) { return padT + plotH - (Utils.safeNumber(v) / yMax) * plotH; }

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
      var pVal = Utils.safeNumber(d.present);
      var aVal = Utils.safeNumber(d.absent);
      var lVal = Utils.safeNumber(d.leave);
      var pH = (pVal / yMax) * plotH;
      var aH = (aVal / yMax) * plotH;
      var lH = (lVal / yMax) * plotH;
      var aria = d.label + ': ' + pVal + ' present, ' + aVal + ' absent, ' + lVal + ' leave';
      return (
        '<g class="chart-pt" data-index="' + i + '" tabindex="0" role="img" aria-label="' + esc(aria) + '" style="cursor:pointer">' +
          '<rect x="' + (cx - bw * 1.5 - 2) + '" y="' + yPos(pVal) + '" width="' + bw + '" height="' + pH + '" rx="4" fill="#1d4ed8" />' +
          '<rect x="' + (cx - bw * 0.5) + '" y="' + yPos(aVal) + '" width="' + bw + '" height="' + aH + '" rx="4" fill="#f43f5e" />' +
          '<rect x="' + (cx + bw * 0.5 + 2) + '" y="' + yPos(lVal) + '" width="' + bw + '" height="' + lH + '" rx="4" fill="#fbbf24" />' +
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
        '<div style="color:#1d4ed8">Present: <strong>' + Utils.safeNumber(d.present).toLocaleString() + '</strong></div>' +
        '<div style="color:#be123c">Absent: <strong>' + Utils.safeNumber(d.absent).toLocaleString() + '</strong></div>' +
        '<div style="color:#b45309">Leave: <strong>' + Utils.safeNumber(d.leave).toLocaleString() + '</strong></div>'
      );
    }, function (i) { return ((padL + groupW * i + groupW / 2) / w) * 100; });
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.ui = {
    avatarHtml: avatarHtml,
    badgeHtml: badgeHtml,
    brandLogoHtml: brandLogoHtml,
    emptyStateHtml: emptyStateHtml,
    loadingStateHtml: loadingStateHtml,
    openModal: openModal,
    closeModal: closeModal,
    bindModals: bindModals,
    initCustomSelect: initCustomSelect,
    setCustomSelectValue: setCustomSelectValue,
    renderPagination: renderPagination,
    renderAreaChart: renderAreaChart,
    renderBarChart: renderBarChart
  };
})(window);
