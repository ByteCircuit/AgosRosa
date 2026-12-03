// utils.js – small helpers shared by all files.
// All AgosRosa code lives inside one object called AR so files can work together
// without needing a build tool (this keeps the project easy to open and explain).

window.AR = window.AR || {};

// Shortcuts for finding elements on the page.
AR.$ = function (selector, root) { return (root || document).querySelector(selector); };
AR.$$ = function (selector, root) { return Array.from((root || document).querySelectorAll(selector)); };

// True when the page address contains ?preview=1 (used only to look at screen layouts).
AR.isPreview = new URLSearchParams(window.location.search).get('preview') === '1';

// Date and time text for the incident report (Philippine format).
AR.formatDate = function (d) {
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
};
AR.formatTime = function (d) {
  return d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

// 0.9134 -> "91.3%"
AR.percent = function (p) { return (p * 100).toFixed(1) + '%'; };

// Shared app state (kept in memory only – nothing is saved to disk).
AR.state = {
  file: null,       // the selected photo (File object)
  imageUrl: null,   // temporary preview address for that photo
  result: null      // latest classification result
};

// ---------- Motion and feedback helpers (added in the UI/UX update) ----------

// True when the phone/computer is set to "reduce motion".
AR.reducedMotion = function () {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
};

// Restart a CSS animation class on an element (for example when a new photo replaces the old one).
AR.replay = function (el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;          // forces the browser to notice the change
  el.classList.add(cls);
};

// Lets the browser paint once before heavy work starts (so the loading state is really visible).
// This is NOT a delay: it ends as soon as the next frame is drawn (80 ms at most).
AR.nextFrame = function () {
  return new Promise(function (resolve) {
    var done = false;
    function finish() { if (!done) { done = true; resolve(); } }
    requestAnimationFrame(function () { requestAnimationFrame(finish); });
    setTimeout(finish, 80);
  });
};

// Small pop-up message at the bottom. type: 'ok' | 'warn' | 'error'.
AR.toast = function (text, type, ms) {
  var box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  while (box.children.length >= 3) box.removeChild(box.firstChild);

  var t = document.createElement('div');
  t.className = 'toast toast-' + (type || 'ok');
  t.textContent = text;
  box.appendChild(t);

  setTimeout(function () {
    t.classList.add('leaving');
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, AR.reducedMotion() ? 0 : 220);
  }, ms || (type === 'error' ? 4500 : 2600));
};
