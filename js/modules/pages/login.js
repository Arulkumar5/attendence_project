/* ==========================================================================
   AttendFlow — Login Page Controller (index.html)
   Handles role selection (with Arrow-key nav), validation, password toggle,
   loading state, error handling, forgot-password flow & mock/live sign-in.
   No plaintext passwords are stored or auto-filled.
   ========================================================================== */

(function (window) {
  'use strict';

  function init() {
    var Data = window.AttendData;
    var Auth = window.AttendFlow.auth;
    var Api = window.AttendFlow.api;
    var Validation = window.AttendFlow.validation;
    var Storage = window.AttendFlow.storage;
    var Notify = window.AttendFlow.notifications;
    var UI = window.AttendFlow.ui;
    var Utils = window.AttendFlow.utils;
    var Icons = window.AttendIcons;
    var Config = window.AttendFlowConfig;
    var esc = Utils.escapeHtml;

    var selectedRole = 'admin';
    var emailInput = document.getElementById('login-email');
    var passInput = document.getElementById('login-password');
    var rememberInput = document.getElementById('remember-me');
    var emailErr = document.getElementById('login-email-error');
    var passErr = document.getElementById('login-password-error');
    var formErrorBanner = document.getElementById('login-form-error');
    var formErrorText = document.getElementById('login-form-error-text');
    var submitBtn = document.getElementById('login-submit-btn');
    var submitLabel = document.getElementById('login-submit-label');
    var roleCards = Array.prototype.slice.call(document.querySelectorAll('[data-role-card]'));
    var demoSection = document.getElementById('demo-credentials-section');
    var demoContainer = document.getElementById('demo-credentials-list');
    var togglePassBtn = document.getElementById('toggle-password-btn');
    var form = document.getElementById('login-form');

    /* Show pending toast (e.g. session expired, signed out, auth required) */
    var pendingToast = Storage.consumePendingToast();
    if (pendingToast) {
      Notify.show(pendingToast.type, pendingToast.title, pendingToast.description);
    }

    /* Hide mock demo credentials card when connected to live production backend */
    if (demoSection && !Config.USE_MOCK_API) {
      demoSection.classList.add('hidden');
    }

    function clearErrors() {
      Validation.setFieldError(emailInput, emailErr, '');
      Validation.setFieldError(passInput, passErr, '');
      if (formErrorBanner) formErrorBanner.classList.add('hidden');
    }

    function showFormError(msg) {
      if (formErrorBanner && formErrorText) {
        formErrorText.textContent = msg;
        formErrorBanner.classList.remove('hidden');
      }
    }

    function syncRoleUI(roleId, shouldFillEmail) {
      selectedRole = roleId;
      var roleObj = Auth.getRoleMeta(roleId);
      if (shouldFillEmail && Config.USE_MOCK_API) {
        emailInput.value = roleObj.email;
        passInput.value = '';
      }
      clearErrors();
      roleCards.forEach(function (card) {
        var active = card.dataset.roleCard === roleId;
        card.classList.toggle('active', active);
        card.setAttribute('aria-checked', active ? 'true' : 'false');
        card.setAttribute('tabindex', active ? '0' : '-1');
      });
      if (submitLabel) submitLabel.textContent = 'Sign in as ' + roleObj.label;
      if (Config.USE_MOCK_API) renderDemoList();
    }

    function renderDemoList() {
      if (!demoContainer) return;
      demoContainer.innerHTML = Data.ROLES.map(function (r) {
        var isSel = r.id === selectedRole;
        return (
          '<div class="demo-cred-row' + (isSel ? ' active' : '') + '">' +
            '<div style="min-width:0;flex:1">' +
              '<div class="flex items-center gap-2">' +
                '<strong style="font-size:11.5px;color:var(--slate-900)">' + esc(r.label) + '</strong>' +
                (isSel ? '<span style="font-size:10px;font-weight:600;color:var(--royal-700);background:#fff;border:1px solid var(--royal-200);padding:0 6px;border-radius:5px">Selected</span>' : '') +
              '</div>' +
              '<p class="font-mono truncate" style="font-size:11px;color:var(--slate-700);margin-top:2px">' + esc(r.email) + '</p>' +
            '</div>' +
            '<div class="flex items-center gap-2" style="flex-shrink:0">' +
              '<button type="button" class="icon-btn" style="width:32px;height:32px;border-radius:8px" data-copy-email="' + esc(r.email) + '" data-copy-label="' + esc(r.label) + '" aria-label="Copy ' + esc(r.label) + ' email" title="Copy email">' + Icons.svg('copy', 14) + '</button>' +
              '<button type="button" class="btn btn-xs ' + (isSel ? 'btn-primary' : 'btn-secondary') + '" data-use-role="' + esc(r.id) + '">Use</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      demoContainer.querySelectorAll('[data-use-role]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var roleId = btn.dataset.useRole;
          syncRoleUI(roleId, true);
          var roleObj = Auth.getRoleMeta(roleId);
          passInput.focus();
          Notify.info(roleObj.label + ' sample email filled', 'Enter any 6+ character password in mock dev mode.');
        });
      });

      demoContainer.querySelectorAll('[data-copy-email]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var email = btn.dataset.copyEmail;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(function () {
              Notify.success('Copied ' + btn.dataset.copyLabel + ' email', email);
            }).catch(function () {
              Notify.info('Sample email', email);
            });
          } else {
            Notify.info('Sample email', email);
          }
        });
      });
    }

    /* Role cards: click + ARIA radiogroup Arrow-key navigation */
    roleCards.forEach(function (card, idx) {
      card.addEventListener('click', function () {
        syncRoleUI(card.dataset.roleCard, Config.USE_MOCK_API);
      });
      card.addEventListener('keydown', function (e) {
        var nextIdx = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (idx + 1) % roleCards.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (idx - 1 + roleCards.length) % roleCards.length;
        }
        if (nextIdx !== -1) {
          e.preventDefault();
          var nextCard = roleCards[nextIdx];
          syncRoleUI(nextCard.dataset.roleCard, Config.USE_MOCK_API);
          nextCard.focus();
        }
      });
    });

    /* Password visibility toggle */
    if (togglePassBtn) {
      togglePassBtn.addEventListener('click', function () {
        var isHidden = passInput.type === 'password';
        passInput.type = isHidden ? 'text' : 'password';
        togglePassBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        togglePassBtn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
        togglePassBtn.innerHTML = Icons.svg(isHidden ? 'eye-off' : 'eye', 16);
      });
    }

    emailInput.addEventListener('input', function () {
      Validation.setFieldError(emailInput, emailErr, '');
      if (formErrorBanner) formErrorBanner.classList.add('hidden');
    });
    passInput.addEventListener('input', function () {
      Validation.setFieldError(passInput, passErr, '');
      if (formErrorBanner) formErrorBanner.classList.add('hidden');
    });

    /* Login submit */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors();

      var email = emailInput.value.trim();
      var pass = passInput.value;
      var rememberMe = rememberInput ? rememberInput.checked : false;
      var check = Validation.validateLoginForm(email, pass);

      if (!check.valid) {
        if (check.errors.email) Validation.setFieldError(emailInput, emailErr, check.errors.email);
        if (check.errors.password) Validation.setFieldError(passInput, passErr, check.errors.password);
        Notify.error('Check login credentials', 'Fix the highlighted fields to continue.');
        if (check.errors.email) emailInput.focus();
        else if (check.errors.password) passInput.focus();
        return;
      }

      var roleObj = Auth.getRoleMeta(selectedRole);
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitLabel.textContent = 'Signing in...';

      Auth.login({
        email: email,
        password: pass,
        role: selectedRole,
        rememberMe: rememberMe
      }).then(function (session) {
        Storage.setPendingToast({
          type: 'success',
          title: (session.mockMode ? 'Mock sign-in as ' : 'Signed in as ') + roleObj.label,
          description: session.mockMode
            ? 'Welcome, ' + session.user.name + ' (development mock mode).'
            : 'Welcome back, ' + session.user.name + '.'
        });

        /* Safe redirect back to requested page if permitted for this role */
        var params = new URLSearchParams(window.location.search);
        var nextParam = params.get('next');
        var nextPageId = nextParam ? nextParam.replace(/\.html$/i, '') : '';
        var target = (nextParam && Auth.canAccessPage(nextPageId, session.user.role))
          ? 'pages/' + Utils.safeRelativeUrl(nextParam, roleObj.home)
          : Auth.getRoleHomePath(session.user.role, false);

        window.location.href = target;
      }).catch(function (err) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute('aria-busy');
        submitLabel.textContent = 'Sign in as ' + roleObj.label;
        var msg = (err && err.message) || 'Invalid credentials. Please try again.';
        showFormError(msg);
        Notify.error('Sign in failed', msg);
      });
    });

    /* Forgot password modal */
    var forgotOpenBtn = document.getElementById('forgot-password-btn');
    var forgotForm = document.getElementById('forgot-form');
    var forgotInput = document.getElementById('forgot-email');
    var forgotErr = document.getElementById('forgot-email-error');
    var forgotSuccess = document.getElementById('forgot-success');
    var forgotSendBtn = document.getElementById('forgot-send-btn');
    var forgotCancelBtn = document.getElementById('forgot-cancel-btn');
    var forgotDoneBtn = document.getElementById('forgot-done-btn');

    if (forgotOpenBtn) {
      forgotOpenBtn.addEventListener('click', function () {
        forgotInput.value = emailInput.value;
        Validation.setFieldError(forgotInput, forgotErr, '');
        forgotForm.classList.remove('hidden');
        forgotSuccess.classList.add('hidden');
        forgotSendBtn.classList.remove('hidden');
        forgotCancelBtn.classList.remove('hidden');
        forgotDoneBtn.classList.add('hidden');
        forgotSendBtn.disabled = false;
        UI.openModal('forgot-modal');
      });
    }
    if (forgotSendBtn) {
      forgotSendBtn.addEventListener('click', function () {
        var val = forgotInput.value.trim();
        var check = Validation.validateForgotEmail(val);
        if (!check.valid) {
          Validation.setFieldError(forgotInput, forgotErr, check.message);
          Notify.error('Invalid email address', check.message);
          return;
        }
        Validation.setFieldError(forgotInput, forgotErr, '');
        forgotSendBtn.disabled = true;

        Api.requestPasswordReset(val).then(function (res) {
          document.getElementById('forgot-sent-email').textContent = val;
          var noteEl = document.getElementById('forgot-success-note');
          if (noteEl && res && res.message) noteEl.textContent = res.message;
          forgotForm.classList.add('hidden');
          forgotSuccess.classList.remove('hidden');
          forgotSendBtn.classList.add('hidden');
          forgotCancelBtn.classList.add('hidden');
          forgotDoneBtn.classList.remove('hidden');
          Notify.success(Config.USE_MOCK_API ? 'Reset link simulated' : 'Reset instructions sent', val);
        }).catch(function (err) {
          forgotSendBtn.disabled = false;
          var msg = (err && err.message) || 'Could not send reset request.';
          Validation.setFieldError(forgotInput, forgotErr, msg);
          Notify.error('Reset failed', msg);
        });
      });
    }

    UI.bindModals();
    syncRoleUI('admin', Config.USE_MOCK_API);
  }

  window.AttendFlow = window.AttendFlow || {};
  window.AttendFlow.pages = window.AttendFlow.pages || {};
  window.AttendFlow.pages.login = init;
})(window);
