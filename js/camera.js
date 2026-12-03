// camera.js – taking/choosing a photo, checking it, previewing it, and sending it to the classifier.
// Photos stay in memory only. Nothing is uploaded or saved.

window.AR = window.AR || {};

AR.camera = (function () {
  var MAX_MB = 15;
  var ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
  var el = {};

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
      showMessage('Photo ready. Check that the drain opening is clearly visible, then tap "Classify photo".', 'ok');
    };
    test.onerror = function () {
      URL.revokeObjectURL(url);
      showMessage('This file could not be opened as an image. Please choose another photo.', 'error');
    };
    test.src = url;
  }

  function setLoading(isLoading) {
    el.loading.hidden = !isLoading;
    el.classify.disabled = isLoading;
    el.retake.disabled = isLoading;
    el.remove.disabled = isLoading;
    el.btnCamera.disabled = isLoading;
    el.btnGallery.disabled = isLoading;
  }

  function classify() {
    if (!AR.state.file) { showMessage('Please take or choose a photo first.', 'error'); return; }
    hideMessage();
    setLoading(true);

    AR.classifier.classify(el.img)
      .then(function (out) {
        AR.state.result = {
          probs: out.probs,
          timeMs: out.timeMs,
          imageUrl: AR.state.imageUrl,
          source: 'model'
        };
        AR.go('result');
      })
      .catch(function (err) {
        if (err && err.message === 'MODEL_NOT_INTEGRATED') {
          showMessage('The AI model is not connected yet, so no result can be shown. This is added in the next development stage.', 'warn');
        } else if (err && err.message === 'MODEL_ERROR') {
          showMessage('The AI model could not be loaded. Reload the page while online and try again. Details are in the "AI model status" box below.', 'error');
        } else {
          showMessage('Classification failed. Please try again or use a different photo.', 'error');
        }
      })
      .then(function () { setLoading(false); });
  }

  // Used by the "Retake" buttons: clear the old photo and open the camera again.
  function retake() {
    clearPhoto();
    hideMessage();
    el.camInput.click();
  }

  function init() {
    el.camInput = AR.$('#input-camera');
    el.galInput = AR.$('#input-gallery');
    el.btnCamera = AR.$('#btn-camera');
    el.btnGallery = AR.$('#btn-gallery');
    el.msg = AR.$('#capture-message');
    el.previewWrap = AR.$('#preview-wrap');
    el.img = AR.$('#preview-img');
    el.name = AR.$('#preview-name');
    el.retake = AR.$('#btn-retake');
    el.remove = AR.$('#btn-remove');
    el.classify = AR.$('#btn-classify');
    el.loading = AR.$('#loading');
    if (!el.camInput) return;

    el.btnCamera.addEventListener('click', function () { el.camInput.click(); });
    el.btnGallery.addEventListener('click', function () { el.galInput.click(); });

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
  }

  document.addEventListener('DOMContentLoaded', init);

  return { retake: retake, clearPhoto: clearPhoto };
})();
