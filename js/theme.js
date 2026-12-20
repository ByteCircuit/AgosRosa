// theme.js – the Light/Dark switch in the header.
// The choice is saved on this device only (localStorage). Until the user presses the button,
// the app follows the phone/computer setting (prefers-color-scheme).

window.AR = window.AR || {};

(function () {
  var KEY = 'agosrosa-theme';
  var meta = document.querySelector('meta[name="theme-color"]');

  function systemIsDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    return t ? t === 'dark' : systemIsDark();
  }

  function paintButton() {
    var btn = document.getElementById('btn-theme');
    if (btn) btn.setAttribute('aria-checked', isDark() ? 'true' : 'false');   // the switch position
    if (meta) meta.setAttribute('content', isDark() ? '#0c4a5b' : '#0b5c73');
  }

  var fadeTimer = null;
  function toggle() {
    var root = document.documentElement;
    var next = isDark() ? 'light' : 'dark';
    // Fade the colours for a moment (skipped when the user asked for less motion).
    if (!(AR.reducedMotion && AR.reducedMotion())) {
      root.classList.add('theme-anim');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { root.classList.remove('theme-anim'); }, 600);
    }
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* not saved, still works this visit */ }
    paintButton();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('btn-theme');
    if (btn) btn.addEventListener('click', toggle);
    paintButton();
    // If the user never chose, follow later changes of the device setting.
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { paintButton(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }
  });

  AR.theme = { isDark: isDark, toggle: toggle };
})();
