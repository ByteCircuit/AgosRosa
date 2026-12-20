// result.js – draws the classification result screen (label, severity badge, bars, action).
// It only DISPLAYS probabilities that it is given. It never invents them.

window.AR = window.AR || {};

AR.result = (function () {

  // SAMPLE numbers used ONLY by the preview buttons (address must end with ?preview=1).
  // They are for looking at screen layouts. They are not AI output.
  var SAMPLES = {
    clear:       { clear: 0.93, solid_waste: 0.02, leaves_silt: 0.05 },
    solid_waste: { clear: 0.03, solid_waste: 0.91, leaves_silt: 0.06 },
    leaves_silt: { clear: 0.06, solid_waste: 0.08, leaves_silt: 0.86 },
    uncertain:   { clear: 0.38, solid_waste: 0.34, leaves_silt: 0.28 }
  };

  function loadSample(name) {
    AR.state.result = {
      probs: SAMPLES[name],
      timeMs: null,
      imageUrl: AR.state.imageUrl,
      source: 'preview'
    };
    AR.go('result');
  }

  // Bars start empty and grow to their value (CSS transform, so it stays smooth).
  function growBar(fill, value) {
    fill.style.transform = 'scaleX(0)';
    AR.nextFrame().then(function () { fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, value)) + ')'; });
  }

  function render() {
    var r = AR.state.result;
    var empty = AR.$('#result-empty');
    var content = AR.$('#result-content');
    if (!r) { empty.hidden = false; content.hidden = true; return; }
    empty.hidden = true;
    content.hidden = false;

    var info = AR.interpret(r.probs, r.unusable);

    AR.$('#result-preview-note').hidden = r.source !== 'preview';

    var photo = AR.$('#result-photo');
    if (r.imageUrl) { photo.src = r.imageUrl; photo.hidden = false; } else { photo.hidden = true; }

    var confident = AR.$('#result-confident');
    var uncertain = AR.$('#result-uncertain');
    var actionBox = AR.$('#result-action-box');
    var reportBtn = AR.$('#btn-result-report');

    if (info.uncertain) {
      confident.hidden = true;
      uncertain.hidden = false;
      actionBox.hidden = true;
      reportBtn.hidden = true;   // no definitive result, so no report
      AR.$('#result-uncertain-detail').textContent = info.reason
        ? info.reason + ' The AI score (' + AR.percent(info.confidence) + ') is not reliable for this photo.'
        : 'The highest score was ' + AR.percent(info.confidence) +
          ', which is below the ' + Math.round(AR.THRESHOLD * 100) + '% needed for a reliable result.';
    } else {
      confident.hidden = false;
      uncertain.hidden = true;
      actionBox.hidden = false;
      reportBtn.hidden = false;
      AR.$('#result-badge').innerHTML = AR.badgeHtml(info.cls);
      AR.$('#result-class').textContent = info.cls.label;
      AR.$('#result-conf').textContent = AR.percent(info.confidence);
      AR.$('#result-action').textContent = info.cls.action;
      AR.replay(AR.$('#result-badge .badge'), 'pop');
      var fill = AR.$('#result-conf-fill');
      fill.className = 'bar-fill ' + info.cls.level;
      growBar(fill, info.confidence);
    }
    AR.replay(content, 'result-reveal');   // smooth fade/slide when the result appears

    // Probability bars for all three classes.
    var bars = AR.CLASSES.map(function (c) {
      var p = r.probs[c.key];
      var pct = (p * 100).toFixed(1);
      return '<div class="bar-row">' +
        '<div class="bar-label"><span>' + c.label + '</span><strong>' + pct + '%</strong></div>' +
        '<div class="bar" role="img" aria-label="' + c.label + ' ' + pct + ' percent">' +
        '<span class="bar-fill ' + c.level + '" data-p="' + p + '"></span></div></div>';
    }).join('');
    AR.$('#result-bars').innerHTML = bars;
    AR.$$('#result-bars .bar-fill').forEach(function (f) { growBar(f, parseFloat(f.dataset.p)); });

    AR.$('#result-time').textContent = (typeof r.timeMs === 'number')
      ? (r.timeMs / 1000).toFixed(2) + ' s'
      : 'not measured (preview)';
  }

  function init() {
    var btn = AR.$('#btn-result-report');
    if (!btn) return;
    btn.addEventListener('click', function () { AR.go('report'); });
    AR.$$('[data-sample]').forEach(function (b) {
      b.addEventListener('click', function () { loadSample(b.dataset.sample); });
    });
  }
  document.addEventListener('DOMContentLoaded', init);

  return { render: render, loadSample: loadSample };
})();
