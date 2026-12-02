// classifier.js – the place where the Teachable Machine model will be loaded (Stage 3).
//
// STAGE 2 STATUS: the model is NOT integrated yet. This file deliberately returns NO
// predictions. It never makes up a result. In Stage 3 we will replace classify() with
// real TensorFlow.js code that uses the exported model files in the /model folder.

window.AR = window.AR || {};

AR.classifier = {
  // One of: 'not-integrated' | 'integrated-untested' | 'tested'
  status: 'not-integrated',

  statusText: function () {
    switch (this.status) {
      case 'integrated-untested': return 'Integrated, not yet tested';
      case 'tested': return 'Integrated and tested';
      default: return 'Not yet integrated';
    }
  },

  statusNote: function () {
    if (this.status === 'not-integrated') {
      return 'The trained model has not been connected yet, so the app cannot classify photos.';
    }
    return '';
  },

  // Will return { probs: { clear, solid_waste, leaves_silt }, timeMs } in Stage 3.
  classify: function (/* imageElement */) {
    return Promise.reject(new Error('MODEL_NOT_INTEGRATED'));
  }
};

// Show the model status wherever the page asks for it.
document.addEventListener('DOMContentLoaded', function () {
  AR.$$('[data-model-status]').forEach(function (el) { el.textContent = AR.classifier.statusText(); });
  AR.$$('[data-model-status-note]').forEach(function (el) { el.textContent = AR.classifier.statusNote(); });
});
