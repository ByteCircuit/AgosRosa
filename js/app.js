// app.js – moves between the five screens (Home, Inspect, Result, Report, About).
// The address hash (#home, #capture, ...) tells us which screen to show, so the
// browser Back button works.

window.AR = window.AR || {};

(function () {
  var SCREENS = ['home', 'capture', 'result', 'report', 'about'];
  // Which bottom-nav button should look "active" for each screen.
  var NAV_FOR = { home: 'home', capture: 'capture', result: 'capture', report: 'report', about: 'about' };
  var firstShow = true;
  var current = null;   // the screen being shown right now

  function show(name) {
    if (SCREENS.indexOf(name) === -1) name = 'home';
    current = name;

    SCREENS.forEach(function (s) { AR.$('#screen-' + s).hidden = (s !== name); });

    AR.$$('.nav-btn').forEach(function (b) {
      var active = b.dataset.go === NAV_FOR[name];
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });

    if (name === 'result') AR.result.render();
    if (name === 'report') AR.report.refresh();

    window.scrollTo(0, 0);
    if (!firstShow) {
      // Move keyboard/screen-reader focus to the new screen's title.
      var h = AR.$('#screen-' + name + ' h2');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    firstShow = false;
  }

  // Switch screen right away, then update the address hash so Back/Forward work.
  AR.go = function (name) {
    show(name);
    if (window.location.hash !== '#' + name) window.location.hash = name;
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('click', function (e) {
      var target = e.target.closest('[data-go]');
      if (target) { e.preventDefault(); AR.go(target.dataset.go); }
    });
    // Runs for the browser Back/Forward buttons. Skipped when AR.go() already showed the screen.
    window.addEventListener('hashchange', function () {
      var name = window.location.hash.slice(1);
      if (name !== current) show(name);
    });

    if (AR.isPreview) {
      AR.$('#preview-banner').hidden = false;
      AR.$('#preview-tools').hidden = false;
    }
    show(window.location.hash.slice(1) || 'home');
  });
})();
