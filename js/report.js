// report.js – incident report screen: form checks, report text, and copy to clipboard.
// (Save as image, native share and optional GPS are added in Stage 4.)

window.AR = window.AR || {};

AR.report = (function () {

  // Builds the standard report text. A plain function, so it is easy to test.
  // values: { date: Date, barangay, landmark, notes, result }
  function buildText(values) {
    var info = AR.interpret(values.result.probs);
    var lines = [];
    if (values.result.source === 'preview') {
      lines.push('[UI PREVIEW – SAMPLE DATA, NOT AN AI RESULT]');
      lines.push('');
    }
    lines.push('AGOSROSA – DRAINAGE INCIDENT REPORT');
    lines.push('');
    lines.push('Report Date: ' + AR.formatDate(values.date));
    lines.push('Report Time: ' + AR.formatTime(values.date));
    lines.push('Barangay: ' + values.barangay);
    lines.push('Location / Landmark: ' + values.landmark);
    lines.push('');
    lines.push('Detected Condition: ' + info.cls.label);
    lines.push('Severity: ' + info.cls.severity);
    lines.push('AI Confidence: ' + AR.percent(info.confidence));
    lines.push('');
    lines.push('Recommended Action: ' + info.cls.action);
    lines.push('');
    lines.push('Additional Observations: ' + (values.notes ? values.notes : 'None'));
    lines.push('');
    lines.push('Disclaimer:');
    lines.push(AR.REPORT_DISCLAIMER);
    return lines.join('\n');
  }

  // A report is only allowed for a confident (>= 70%) result.
  function reportableResult() {
    var r = AR.state.result;
    if (!r) return null;
    return AR.interpret(r.probs).uncertain ? null : r;
  }

  function refresh() {
    var r = reportableResult();
    AR.$('#report-empty').hidden = !!r;
    AR.$('#report-body').hidden = !r;
    if (!r) return;

    var info = AR.interpret(r.probs);
    AR.$('#report-preview-note').hidden = r.source !== 'preview';
    AR.$('#report-summary').innerHTML =
      AR.badgeHtml(info.cls) +
      '<span><strong>' + info.cls.label + '</strong> · ' + AR.percent(info.confidence) + ' confidence</span>';
    AR.$('#report-output-wrap').hidden = true;
    AR.$('#copy-status').textContent = '';
  }

  function setError(inputId, errId, text) {
    var input = AR.$('#' + inputId);
    var err = AR.$('#' + errId);
    if (text) {
      err.textContent = text; err.hidden = false;
      input.classList.add('invalid'); input.setAttribute('aria-invalid', 'true');
    } else {
      err.hidden = true;
      input.classList.remove('invalid'); input.removeAttribute('aria-invalid');
    }
  }

  function submit(event) {
    event.preventDefault();
    var r = reportableResult();
    if (!r) { refresh(); return; }

    var barangay = AR.$('#rpt-barangay').value.trim();
    var landmark = AR.$('#rpt-landmark').value.trim();
    var notes = AR.$('#rpt-notes').value.trim();

    setError('rpt-barangay', 'err-barangay', barangay ? '' : 'Please enter the barangay.');
    setError('rpt-landmark', 'err-landmark', landmark ? '' : 'Please enter a street or landmark.');
    if (!barangay || !landmark) {
      (barangay ? AR.$('#rpt-landmark') : AR.$('#rpt-barangay')).focus();
      return;
    }

    var text = buildText({ date: new Date(), barangay: barangay, landmark: landmark, notes: notes, result: r });
    AR.$('#report-output').textContent = text;
    AR.$('#report-output-wrap').hidden = false;
    AR.$('#copy-status').textContent = '';
    AR.$('#report-output-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Copy text to the clipboard. Falls back to an older method if needed.
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }

  function init() {
    var form = AR.$('#report-form');
    if (!form) return;
    form.addEventListener('submit', submit);
    AR.$('#btn-copy').addEventListener('click', function () {
      var status = AR.$('#copy-status');
      copyText(AR.$('#report-output').textContent)
        .then(function () { status.textContent = 'Report copied. You can paste it into Messenger or SMS.'; })
        .catch(function () { status.textContent = 'Copy failed. Press and hold the report text to select and copy it.'; });
    });
  }
  document.addEventListener('DOMContentLoaded', init);

  return { buildText: buildText, refresh: refresh };
})();
