// service-worker.js – lets AgosRosa open and work without internet after the first visit.
//
// A service worker is a small script the browser runs in the background. It sits between the
// app and the network and can answer requests from saved copies (the Cache API).
//
// Two kinds of saved files:
//   1. APP SHELL  (index.html, CSS, JS, icons): "network first". If the internet works we get the
//      newest file and save a copy; if not (or it is slow) we use the saved copy.
//   2. ASSETS     (the AI model in /model/ and libraries in /js/lib/): "cache first". They are big
//      and rarely change, so once saved we always use the saved copy.
//
// IMPORTANT – when you replace the model files (for example after retraining), change
// ASSET_VERSION below (v1 -> v2). That makes every phone download the new model together
// and throw away the old one. Without this, phones could keep using the old saved model.

var SHELL_VERSION = 'v3';
var ASSET_VERSION = 'v1';
var SHELL_CACHE = 'agosrosa-shell-' + SHELL_VERSION;
var ASSET_CACHE = 'agosrosa-assets-' + ASSET_VERSION;

// Must all exist, otherwise installation fails (so we notice a missing file early).
var SHELL_FILES = [
  './',
  'index.html',
  'offline.html',
  'manifest.json',
  'css/styles.css',
  'js/utils.js',
  'js/severity.js',
  'js/classifier.js',
  'js/history.js',
  'js/camera.js',
  'js/result.js',
  'js/report.js',
  'js/offline.js',
  'js/theme-init.js',
  'js/theme.js',
  'js/app.js',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/apple-touch-icon.png'
];

// Saved if they exist. It is fine if they do not exist yet (the model comes in Stage 3).
// Teachable Machine usually exports these three model files.
var OPTIONAL_ASSETS = [
  'model/model.json',
  'model/metadata.json',
  'model/weights.bin',
  'js/lib/tf.min.js',
  'js/lib/teachablemachine-image.min.js'
];

// ---------- Install: save the files ----------
self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var shell = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_FILES.map(async function (file) {
      var res = await fetch(file, { cache: 'reload' });
      if (!res.ok) throw new Error('Could not save ' + file);
      await shell.put(file, res);
    }));

    var assets = await caches.open(ASSET_CACHE);
    await Promise.all(OPTIONAL_ASSETS.map(async function (file) {
      try {
        var res = await fetch(file, { cache: 'reload' });
        if (res.ok) await assets.put(file, res);
      } catch (err) { /* optional file is not there yet – ignore */ }
    }));

    await self.skipWaiting();   // use the new version right away
  })());
});

// ---------- Activate: remove old saved versions ----------
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var names = await caches.keys();
    await Promise.all(names.map(function (name) {
      var ours = name.indexOf('agosrosa-') === 0;
      var current = (name === SHELL_CACHE || name === ASSET_CACHE);
      return (ours && !current) ? caches.delete(name) : null;
    }));
    await self.clients.claim();   // take control of already-open pages
  })());
});

// ---------- Fetch: answer requests ----------
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // never touch other websites

  if (/\/(model|js\/lib)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
  } else {
    event.respondWith(networkFirst(req, url));
  }
});

function fetchWithTimeout(req, ms) {
  return Promise.race([
    fetch(req),
    new Promise(function (_, reject) { setTimeout(function () { reject(new Error('timeout')); }, ms); })
  ]);
}

async function networkFirst(req, url) {
  var cache = await caches.open(SHELL_CACHE);
  try {
    var res = await fetchWithTimeout(req, 4000);
    if (res && res.ok && res.type === 'basic') {
      // For page loads, ignore "?preview=1" when saving so we do not keep many copies.
      var key = req.mode === 'navigate' ? new Request(url.origin + url.pathname) : req;
      cache.put(key, res.clone());
    }
    return res;
  } catch (err) {
    var saved = await cache.match(req, { ignoreSearch: true });
    if (saved) return saved;
    if (req.mode === 'navigate') {
      var fallback = await cache.match('offline.html');
      if (fallback) return fallback;
    }
    return Response.error();
  }
}

async function cacheFirst(req) {
  var saved = await caches.match(req);
  if (saved) return saved;
  var res = await fetch(req);
  if (res && res.ok && res.type === 'basic') {
    var assets = await caches.open(ASSET_CACHE);
    assets.put(req, res.clone());
  }
  return res;
}
