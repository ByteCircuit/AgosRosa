// classifier.js – loads the exported Teachable Machine model and runs real inference in the browser.
//
// What this file does NOT do: it never invents predictions. If the model files are missing or fail
// to load, classify() fails and the app says so. Nothing is uploaded: the photo is analyzed on the device.
//
// Expected files (exported from Teachable Machine > TensorFlow.js > Download):
//   model/model.json, model/metadata.json, model/weights.bin
// Libraries (saved locally so the app works offline):
//   js/lib/tf.min.js (TensorFlow.js 1.3.1), js/lib/teachablemachine-image.min.js (0.8.5)
//
// The libraries are loaded only when model/model.json exists, so the app stays light until then.

window.AR = window.AR || {};

AR.classifier = (function () {
  var MODEL_URL = 'model/model.json';
  var METADATA_URL = 'model/metadata.json';
  var LIB_URLS = ['js/lib/tf.min.js', 'js/lib/teachablemachine-image.min.js'];

  // Set to true after the model was tested on the held-out test images (Phase 3 report).
  // This only changes the wording of the status; it does not change any prediction.
  var TESTED = true;

  // 'not-integrated' | 'loading' | 'integrated-untested' | 'tested' | 'error'
  var status = 'not-integrated';
  var note = 'No model files were found in the model folder yet, so the app cannot classify photos.';
  var model = null;
  var nameToKey = null;       // e.g. { "Clear": "clear", "Clogged with Solid Waste": "solid_waste", ... }
  var loadPromise = null;
  var offlineNote = 'Not applicable until the model is connected.';

  // ---------- Showing the status on the page ----------
  var STATUS_TEXT = {
    'not-integrated': 'Not yet integrated',
    'loading': 'Loading model…',
    'integrated-untested': 'Model ready (not yet tested)',
    'tested': 'Model ready and tested',
    'error': 'Model failed to load'
  };

  function render() {
    AR.$$('[data-model-status]').forEach(function (el) { el.textContent = STATUS_TEXT[status]; el.dataset.state = status; });
    AR.$$('[data-model-status-note]').forEach(function (el) { el.textContent = note; });
    AR.$$('[data-offline-model-status]').forEach(function (el) { el.textContent = offlineNote; });
  }

  function setStatus(newStatus, newNote) {
    status = newStatus;
    note = newNote || '';
    render();
    // Lets other files (the loading screen) know what the model is really doing.
    document.dispatchEvent(new CustomEvent('ar:model-status', { detail: newStatus }));
  }

  // ---------- Helpers ----------
  function readJson(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) return null;
      return res.json();
    }).catch(function () { return null; });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  // Match a Teachable Machine class name to one of our three classes by its words,
  // so the order of the classes in the model does not matter.
  function keyForLabel(label) {
    var n = String(label).toLowerCase().replace(/[^a-z]/g, '');
    if (n.indexOf('solid') !== -1 || n.indexOf('clog') !== -1) return 'solid_waste';
    if (n.indexOf('leaves') !== -1 || n.indexOf('leaf') !== -1 || n.indexOf('silt') !== -1 || n.indexOf('obstruct') !== -1) return 'leaves_silt';
    if (n.indexOf('clear') !== -1) return 'clear';
    return null;
  }

  // Throws an error with a clear message if the model's classes are not our three classes.
  function buildLabelMap(labels) {
    var map = {};
    var seen = {};
    labels.forEach(function (label) {
      var key = keyForLabel(label);
      if (key && !seen[key]) { map[label] = key; seen[key] = true; }
    });
    var ok = labels.length === 3 && AR.CLASSES.every(function (c) { return seen[c.key]; });
    if (!ok) {
      throw new Error('The model classes (' + labels.join(', ') + ') do not match the three approved classes: ' +
        AR.CLASSES.map(function (c) { return c.label; }).join(', ') + '. Rename them in Teachable Machine and export again.');
    }
    return map;
  }

  // Is the model saved on this device for offline use?
  function checkOfflineSaved() {
    if (!window.caches) { offlineNote = 'Not available in this browser.'; render(); return; }
    caches.match(MODEL_URL).then(function (hit) {
      offlineNote = hit ? 'AI model saved on this device for offline use.'
                        : 'AI model not saved yet. Keep the app open online for a moment, then reload.';
      render();
    }).catch(function () { render(); });
  }

  // ---------- Loading ----------
  // Safe to call many times: the model is loaded once.
  function init() {
    if (loadPromise) return loadPromise;

    loadPromise = readJson(MODEL_URL).then(function (info) {
      if (!info || !info.modelTopology) {
        setStatus('not-integrated', 'No model files were found in the model folder yet, so the app cannot classify photos.');
        return false;
      }
      setStatus('loading', 'Loading the AI model…');

      var libs = window.tmImage ? Promise.resolve()
        : loadScript(LIB_URLS[0]).then(function () { return loadScript(LIB_URLS[1]); });

      return libs.then(function () {
        return window.tmImage.load(MODEL_URL, METADATA_URL);
      }).then(function (loaded) {
        var labels = loaded.getClassLabels();
        nameToKey = buildLabelMap(labels);
        model = loaded;
        // The exported model names can be shortened ("Clogged with..."), so show the full
        // approved class names that the app matched them to.
        var names = labels.map(function (l) {
          var key = nameToKey[l];
          var cls = AR.CLASSES.filter(function (x) { return x.key === key; })[0];
          return cls ? cls.label : l;
        });
        setStatus(TESTED ? 'tested' : 'integrated-untested',
          'Loaded and running on this device. Classes: ' + names.join(', ') + '. Photos never leave this device.');
        checkOfflineSaved();
        return true;
      });
    }).catch(function (err) {
      model = null;
      loadPromise = null;   // allow another try later
      setStatus('error', err.message || 'The model could not be loaded.');
      return false;
    });

    return loadPromise;
  }

  // ---------- Photo quality check (added after Phase 3 testing) ----------
  // Phase 3 found that an all-black, all-white or heavily blurred image was shown as a confident
  // "Clear" result (78-91%), because the model must always pick one of its three classes.
  // This check looks only at the photo itself (brightness, detail and sharpness). It does not use
  // the model's output and it does not change it. If the photo is unusable, the result screen shows
  // the "Uncertain - Please retake photo" message with the reason.
  // Limits were set from the 30 Phase 3 test photos: the dullest had brightness 53, the lowest detail
  // spread was 23.6 and the softest had edge strength 440, so none of them is rejected.
  // BLUR is about one quarter of the softest real photo.
  var QUALITY = {
    SIZE: 256,        // photo is shrunk so its longest side is 256 px before measuring
    DARK: 20,         // average brightness (0-255) below this = too dark
    BRIGHT: 240,      // average brightness above this = too bright
    FLAT: 8,          // brightness spread (standard deviation) below this = blank / no detail
    BLUR: 100         // variance of the Laplacian (edge strength) below this = too blurry
  };

  function photoCheck(img) {
    try {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      if (!w || !h) return { problem: null };
      var scale = Math.min(1, QUALITY.SIZE / Math.max(w, h));
      var cw = Math.max(8, Math.round(w * scale)), ch = Math.max(8, Math.round(h * scale));
      var canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, cw, ch);
      var px = ctx.getImageData(0, 0, cw, ch).data;
      var n = cw * ch, g = new Float32Array(n), sum = 0, i;
      for (i = 0; i < n; i++) {
        g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
        sum += g[i];
      }
      var mean = sum / n, sq = 0;
      for (i = 0; i < n; i++) sq += (g[i] - mean) * (g[i] - mean);
      var std = Math.sqrt(sq / n);
      // Laplacian (edge) strength: a sharp photo has strong edges, a blurry one does not.
      var lsum = 0, lsq = 0, cnt = 0, x, y, v;
      for (y = 1; y < ch - 1; y++) {
        for (x = 1; x < cw - 1; x++) {
          i = y * cw + x;
          v = g[i - 1] + g[i + 1] + g[i - cw] + g[i + cw] - 4 * g[i];
          lsum += v; lsq += v * v; cnt++;
        }
      }
      var lap = cnt ? (lsq / cnt) - (lsum / cnt) * (lsum / cnt) : 0;
      var problem = null;
      if (mean < QUALITY.DARK) problem = 'The photo is too dark to judge.';
      else if (mean > QUALITY.BRIGHT) problem = 'The photo is too bright or washed out to judge.';
      else if (std < QUALITY.FLAT) problem = 'The photo is blank or has almost no detail.';
      else if (lap < QUALITY.BLUR) problem = 'The photo is too blurry to judge.';
      return { problem: problem, mean: mean, std: std, lap: lap };
    } catch (err) {
      return { problem: null };   // if the check itself fails, never block a classification
    }
  }

  // ---------- Classifying ----------
  // imageElement: an <img> that has finished loading.
  // Returns { probs: { clear, solid_waste, leaves_silt }, timeMs, unusable } using the model's real output.
  // unusable is null for a normal photo, or a short reason text from the photo quality check.
  function classify(imageElement) {
    return init().then(function (ok) {
      if (!ok) {
        throw new Error(status === 'error' ? 'MODEL_ERROR' : 'MODEL_NOT_INTEGRATED');
      }
      var start = performance.now();
      return model.predict(imageElement).then(function (predictions) {
        var timeMs = performance.now() - start;
        var probs = {};
        predictions.forEach(function (p) { probs[nameToKey[p.className]] = p.probability; });
        return { probs: probs, timeMs: timeMs, unusable: photoCheck(imageElement).problem };
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    init();   // start loading early so the model is saved for offline use
  });

  return {
    init: init,
    classify: classify,
    photoCheck: photoCheck,
    getStatus: function () { return status; },
    isReady: function () { return model !== null; },
    keyForLabel: keyForLabel
  };
})();
