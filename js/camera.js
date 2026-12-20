// camera.js – taking/choosing a photo, checking it, previewing it, and sending it to the classifier.
// Photos stay in memory only. Nothing is uploaded or saved.
//
// Two ways to take a photo:
//   1. In-app camera (live preview, Capture / Cancel) when the browser allows it.
//   2. The phone's own camera app (file input) as a fallback.

window.AR = window.AR || {};

AR.camera = (function () {
  var MAX_MB = 15;
  var ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
  var el = {};
  var busy = false;       // true while a photo is being classified
  var stream = null;      // the live camera stream, when open

  function showMessage(text, type) {
    el.msg.textContent = text;
    el.msg.className = 'message ' + (type || 'warn');
    el.msg.hidden = false;
  }
  function hideMessage() { el.msg.hidden = true; }

  // Returns an error text, or null when the file is fine.
  function validate(file) {
    if (!file) return 'No photo was selected. If the camera did not open, allow camera access in your browser settings or use the gallery.';
    if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
      return 'HEIC/HEIF photos are not supported. Please choose a JPEG, PNG or WebP photo.';
    }
    if (ALLOWED.indexOf(file.type) === -1) return 'Unsupported file type. Please choose a JPEG, PNG or WebP photo.';
    if (file.size === 0) return 'This file is empty. Please choose another photo.';
    if (file.size > MAX_MB * 1024 * 1024) return 'This photo is larger than ' + MAX_MB + ' MB. Please choose a smaller one.';
    return null;
  }

  // Forget the current photo and free its temporary memory.
  function clearPhoto() {
    if (AR.state.imageUrl) URL.revokeObjectURL(AR.state.imageUrl);
    AR.state.file = null;
    AR.state.imageUrl = null;
    AR.state.result = null;
    el.img.removeAttribute('src');
    el.previewWrap.hidden = true;
    el.camInput.value = '';
    el.galInput.value = '';
  }

  function loadFile(file) {
    var problem = validate(file);
    if (problem) { showMessage(problem, 'error'); return; }

    var url = URL.createObjectURL(file);
    var test = new Image();
    test.onload = function () {
      clearPhoto();
      AR.state.file = file;
      AR.state.imageUrl = url;
      el.img.src = url;
      el.name.textContent = file.name + ' (' + (file.size / 1024 / 1024).toFixed(2) + ' MB)';
      el.previewWrap.hidden = false;
      AR.replay(el.previewWrap, 'fade-in');   // smooth appearance, also when a photo is replaced
      AR.replay(el.frame, 'pulse-ok');        // small "photo accepted" feedback
      showMessage('Photo ready. Check that the drain opening is clearly visible, then tap "Classify photo".', 'ok');
    };
    test.onerror = function () {
      URL.revokeObjectURL(url);
      showMessage('This file could not be opened as an image. Please choose another photo.', 'error');
    };
    test.src = url;
  }

  // ---------- Loading state (shown only while real work is happening) ----------
  function setPhase(text) { el.loadingText.textContent = text; }

  function setLoading(isLoading) {
    el.loading.hidden = !isLoading;
    el.frame.classList.toggle('is-scanning', isLoading);       // scan line + glow
    el.classify.classList.toggle('is-loading', isLoading);     // spinner on the button
    el.classify.disabled = isLoading;
    el.retake.disabled = isLoading;
    el.remove.disabled = isLoading;
    el.btnCamera.disabled = isLoading;
    el.btnGallery.disabled = isLoading;
  }

  function finish() {
    busy = false;
    setLoading(false);
  }

  // Real steps: Preparing image -> (Loading model, only if the model is really loading) -> Analyzing image.
  function classify() {
    if (busy) return;                       // ignore repeated taps while a request is running
    if (!AR.state.file) { showMessage('Please take or choose a photo first.', 'error'); return; }
    busy = true;
    hideMessage();
    setLoading(true);
    setPhase('Preparing image…');

    var prepared = (el.img.decode ? el.img.decode() : Promise.resolve()).catch(function () {});

    prepared
      .then(function () {
        if (AR.classifier.getStatus() === 'loading') setPhase('Loading model…');
        return AR.classifier.init();        // does nothing new if the model is already loaded
      })
      .then(function () {
        if (AR.classifier.isReady()) {
          setPhase('Analyzing image…');
          return AR.nextFrame();            // lets this label be painted before the heavy work
        }
      })
      .then(function () { return AR.classifier.classify(el.img); })
      .then(function (out) {
        AR.state.result = {
          probs: out.probs,
          timeMs: out.timeMs,
          unusable: out.unusable,
          imageUrl: AR.state.imageUrl,
          source: 'model'
        };
        AR.history.add(AR.state.result);
        finish();                            // the loading display disappears immediately
        AR.toast('Classification complete', 'ok');
        AR.go('result');
      })
      .catch(function (err) {
        finish();
        if (err && err.message === 'MODEL_NOT_INTEGRATED') {
          showMessage('The AI model is not connected yet, so no result can be shown.', 'warn');
        } else if (err && err.message === 'MODEL_ERROR') {
          showMessage('The AI model could not be loaded. Reload the page while online and try again. Details are in the "AI model status" box below.', 'error');
          AR.toast('Model could not be loaded', 'error');
        } else {
          showMessage('Classification failed. Please try again or use a different photo.', 'error');
          AR.toast('Classification failed', 'error');
        }
      });
  }

  // ---------- In-app camera ----------
  function liveSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext);
  }

  function stopLive() {
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    if (el.video) el.video.srcObject = null;
    if (el.panel) el.panel.hidden = true;
  }

  function cameraErrorText(err) {
    var name = err && err.name;
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
      return 'Camera permission was denied. Allow camera access for this site in your browser settings, or choose a photo from your gallery.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
      return 'No camera was found on this device. Please choose a photo from your gallery.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'The camera is being used by another app. Close that app and try again.';
    }
    return 'The camera could not be started. Please choose a photo from your gallery instead.';
  }

  function openCamera() {
    if (busy || stream) return;
    hideMessage();
    if (!liveSupported()) { el.camInput.click(); return; }   // fall back to the phone's camera app

    clearPhoto();
    el.btnCamera.disabled = true;           // avoids a second permission request
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    }).then(function (s) {
      stream = s;
      el.video.srcObject = s;
      el.panel.hidden = false;
      AR.replay(el.panel, 'fade-in');
      return el.video.play().catch(function () {});
    }).catch(function (err) {
      showMessage(cameraErrorText(err), 'error');
      AR.toast('Camera not available', 'error');
    }).then(function () {
      el.btnCamera.disabled = busy;
    });
  }

  function captureFrame() {
    var v = el.video;
    if (!stream || !v.videoWidth) {
      showMessage('The camera is not ready yet. Wait a moment and try again.', 'warn');
      return;
    }
    var scale = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
    var canvas = document.createElement('canvas');
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(function (blob) {
      stopLive();
      if (!blob) { showMessage('The photo could not be captured. Please try again.', 'error'); return; }
      loadFile(new File([blob], 'camera-photo.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  }

  // "Retake": discard the current photo and open the camera again.
  function retake() {
    clearPhoto();
    hideMessage();
    openCamera();
  }

  // "Classify another image": clear everything and let the user pick a new photo.
  function startAnother() {
    stopLive();
    clearPhoto();
    hideMessage();
  }

  function init() {
    el.camInput = AR.$('#input-camera');
    el.galInput = AR.$('#input-gallery');
    el.btnCamera = AR.$('#btn-camera');
    el.btnGallery = AR.$('#btn-gallery');
    el.msg = AR.$('#capture-message');
    el.previewWrap = AR.$('#preview-wrap');
    el.frame = AR.$('#scan-frame');
    el.img = AR.$('#preview-img');
    el.name = AR.$('#preview-name');
    el.retake = AR.$('#btn-retake');
    el.remove = AR.$('#btn-remove');
    el.classify = AR.$('#btn-classify');
    el.loading = AR.$('#loading');
    el.loadingText = AR.$('#loading-text');
    el.panel = AR.$('#camera-panel');
    el.video = AR.$('#camera-video');
    if (!el.camInput) return;

    el.btnCamera.addEventListener('click', openCamera);
    el.btnGallery.addEventListener('click', function () { if (!busy) el.galInput.click(); });
    AR.$('#btn-camera-capture').addEventListener('click', captureFrame);
    AR.$('#btn-camera-cancel').addEventListener('click', stopLive);

    el.camInput.addEventListener('change', function () { loadFile(el.camInput.files[0]); });
    el.galInput.addEventListener('change', function () { loadFile(el.galInput.files[0]); });

    // Fired when the user closes the camera/picker without choosing anything (newer browsers).
    el.camInput.addEventListener('cancel', function () {
      showMessage('No photo was taken. If the camera is blocked, allow camera access in your browser settings or use the gallery.', 'warn');
    });

    el.retake.addEventListener('click', retake);
    el.remove.addEventListener('click', function () {
      clearPhoto();
      showMessage('Photo removed.', 'warn');
    });
    el.classify.addEventListener('click', classify);

    AR.$('#btn-result-retake').addEventListener('click', function () {
      AR.go('capture');
      retake();
    });
    AR.$('#btn-result-another').addEventListener('click', function () {
      AR.go('capture');
      startAnother();
    });

    // If the model starts loading while we are already working, say so.
    document.addEventListener('ar:model-status', function (e) {
      if (busy && e.detail === 'loading') setPhase('Loading model…');
    });

    // Always switch the camera off when the page is hidden or closed.
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopLive(); });
    window.addEventListener('pagehide', stopLive);
  }

  document.addEventListener('DOMContentLoaded', init);

  return { retake: retake, clearPhoto: clearPhoto, stopLive: stopLive };
})();
