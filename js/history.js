// history.js – a small list of past results, kept ONLY on this device (localStorage).
//
// What is saved: the result label, confidence, date and time.
// What is NOT saved: the photo, the GPS location, the barangay/landmark, or any personal details.
// Results from the "?preview=1" sample buttons are never saved.

window.AR = window.AR || {};

AR.history = (function () {
  var KEY = 'agosrosa.history.v1';
  var MAX = 30;                 // keep only the newest 30 entries
  var memory = [];              // used if the browser blocks localStorage
  var persistent = true;
  var clearTimer = null;

  function clean(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (e) {
      return e && typeof e.id === 'string' && typeof e.t === 'string' &&
             typeof e.conf === 'number' && (e.key === null || !!AR.classByKey(e.key));
    });
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      persistent = true;
      return clean(raw ? JSON.parse(raw) : []);
    } catch (err) {
      persistent = false;
      return memory.slice();
    }
  }

  function save(list) {
    memory = list.slice();
    try { localStorage.setItem(KEY, JSON.stringify(list)); persistent = true; }
    catch (err) { persistent = false; }
  }

  // result = { probs, source }. Only real model results are recorded.
  function add(result) {
    if (!result || result.source !== 'model') return;
    var info = AR.interpret(result.probs, result.unusable);
    var list = load();
    list.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      t: new Date().toISOString(),
      key: info.uncertain ? null : info.cls.key,
      conf: info.confidence
    });
    save(list.slice(0, MAX));
  }

  function formatWhen(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function row(entry) {
    var cls = entry.key ? AR.classByKey(entry.key) : null;

    var li = document.createElement('li');
    li.className = 'history-item';
    li.dataset.id = entry.id;

    var dot = document.createElement('span');
    dot.className = 'history-dot ' + (cls ? cls.level : 'uncertain');
    dot.setAttribute('aria-hidden', 'true');
    dot.textContent = cls ? cls.icon : '?';

    var main = document.createElement('div');
    main.className = 'history-main';
    var title = document.createElement('strong');
    title.textContent = cls ? cls.label : 'Uncertain result';
    var meta = document.createElement('span');
    meta.className = 'small muted';
    meta.textContent = (cls ? cls.severity + ' severity' : 'Retake needed') +
      ' · Confidence ' + AR.percent(entry.conf) + ' · ' + formatWhen(entry.t);
    main.appendChild(title);
    main.appendChild(meta);

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn btn-outline btn-small';
    del.textContent = 'Delete';
    del.setAttribute('aria-label', 'Delete this history entry');
    del.addEventListener('click', function () { remove(entry.id, li); });

    li.appendChild(dot);
    li.appendChild(main);
    li.appendChild(del);
    return li;
  }

  function render() {
    var listEl = AR.$('#history-list');
    if (!listEl) return;
    var items = load();
    listEl.textContent = '';
    items.forEach(function (e) { listEl.appendChild(row(e)); });

    AR.$('#history-empty').hidden = items.length > 0;
    listEl.hidden = items.length === 0;
    AR.$('#btn-history-clear').hidden = items.length === 0;
    AR.$('#history-note').hidden = persistent;
    resetClearButton();
  }

  function remove(id, li) {
    save(load().filter(function (e) { return e.id !== id; }));
    function finish() { render(); }
    if (li && !AR.reducedMotion()) {
      li.classList.add('removing');
      setTimeout(finish, 200);
    } else {
      finish();
    }
    AR.toast('Entry deleted', 'ok');
  }

  function resetClearButton() {
    var btn = AR.$('#btn-history-clear');
    if (!btn) return;
    clearTimeout(clearTimer);
    btn.textContent = 'Clear all history';
    btn.dataset.confirm = '';
  }

  // Two taps are needed to clear everything, so it cannot happen by accident.
  function onClearClick() {
    var btn = AR.$('#btn-history-clear');
    if (btn.dataset.confirm === 'yes') {
      save([]);
      render();
      AR.toast('History cleared', 'ok');
      return;
    }
    btn.dataset.confirm = 'yes';
    btn.textContent = 'Tap again to clear all';
    clearTimer = setTimeout(resetClearButton, 3000);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = AR.$('#btn-history-clear');
    if (btn) btn.addEventListener('click', onClearClick);
  });

  return { add: add, render: render };
})();
