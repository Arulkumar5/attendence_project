/* ==========================================================================
   AttendFlow — Application Boot Router
   Dispatches initialization based on `<body data-page="...">`.
   ========================================================================== */

(function (window) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body && document.body.dataset ? document.body.dataset.page : '';
    var pages = (window.AttendFlow && window.AttendFlow.pages) || {};
    var handler = pages[page];
    if (typeof handler === 'function') {
      handler();
    }
  });
})(window);
