// app.js – moves between the five screens (Home, Inspect, Result, Report, About).
// The address hash (#home, #capture, ...) tells us which screen to show, so the
// browser Back button works.

window.AR = window.AR || {};

(function () {
  var SCREENS = ['home', 'capture', 'result', 'history', 'report', 'about'];
  // Which bottom-nav button should look "active" for each screen.
  var NAV_FOR = { home: 'home', capture: 'capture', result: 'capture', history: 'history', report: 'report', about: 'about' };
  var firstShow = true;
  var current = null;   // the screen being shown right now

  function show(name) {
    if (SCREENS.indexOf(name) === -1) name = 'home';
    current = name;

    SCREENS.forEach(function (s) { AR.$('#screen-' + s).hidden = (s !== name); });

    // Page transition: the new screen fades in with a small upward move (short, and it
    // restarts cleanly if the user switches screens quickly).
    if (!AR.reducedMotion()) AR.replay(AR.$('#screen-' + name), 'screen-enter');
    if (name !== 'capture' && AR.camera) AR.camera.stopLive();   // never leave the camera on

    AR.$$('.nav-btn').forEach(function (b) {
      var active = b.dataset.go === NAV_FOR[name];
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });

    if (name === 'result') AR.result.render();
    if (name === 'report') AR.report.refresh();
    if (name === 'history') AR.history.render();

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

  // Cards fade in once, with a small stagger, the first time they scroll into view.
  function initReveal() {
    if (!('IntersectionObserver' in window) || AR.reducedMotion()) return;   // cards simply stay visible
    var cards = AR.$$('.container .card');
    cards.forEach(function (c) { c.classList.add('reveal'); });
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var card = en.target;
        card.style.transitionDelay = Math.min(n * 60, 240) + 'ms';
        card.classList.add('in');
        setTimeout(function () { card.style.transitionDelay = ''; }, 800);   // so hover effects are not delayed
        io.unobserve(card);
        n++;
      });
    }, { threshold: 0.08 });
    cards.forEach(function (c) { io.observe(c); });
  }

  // Ordinary users should never see raw technical errors.
  var lastErrorToast = 0;
  function unexpectedError(e) {
    console.error(e);
    var now = Date.now();
    if (now - lastErrorToast < 5000) return;
    lastErrorToast = now;
    AR.toast('Something went wrong. Please reload the page and try again.', 'error');
  }
  window.addEventListener('error', unexpectedError);
  window.addEventListener('unhandledrejection', unexpectedError);

  document.addEventListener('DOMContentLoaded', function () {
    initReveal();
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
