// report.js – incident report screen: form checks, report text, and copy to clipboard.
// Stage 4 added: optional GPS, save as image, and native share.

window.AR = window.AR || {};

AR.report = (function () {

  var gps = null;            // "lat, lng (accuracy ...)" – kept in memory only, never saved
  var gpsPending = false;    // true while the browser is still finding the location
  var lastReport = null;     // { text, date, level } of the report on screen
  var shownResult = null;    // which result the report screen was last prepared for

  // Builds the standard report text. A plain function, so it is easy to test.
  // values: { date: Date, barangay, landmark, notes, result }
  function buildText(values) {
    var info = AR.interpret(values.result.probs, values.result.unusable);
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
    if (values.gps) lines.push('GPS Coordinates: ' + values.gps);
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
    return AR.interpret(r.probs, r.unusable).uncertain ? null : r;
  }

  function refresh() {
    var r = reportableResult();
    AR.$('#report-empty').hidden = !!r;
    AR.$('#report-body').hidden = !r;
    if (!r) return;

    var info = AR.interpret(r.probs, r.unusable);
    AR.$('#report-preview-note').hidden = r.source !== 'preview';
    AR.$('#report-summary').innerHTML =
      AR.badgeHtml(info.cls) +
      '<span><strong>' + info.cls.label + '</strong> · ' + AR.percent(info.confidence) + ' confidence</span>';
    // Start fresh only when a different result is being reported.
    if (shownResult !== r) {
      shownResult = r;
      lastReport = null;
      resetGps();
      AR.$('#report-output-wrap').hidden = true;
      AR.$('#copy-status').textContent = '';
    }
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

    if (gpsPending) {
      AR.$('#gps-status').textContent = 'Still getting your location. Please wait a moment and try again.';
      return;
    }

    var date = new Date();
    var text = buildText({ date: date, barangay: barangay, landmark: landmark, notes: notes, gps: gps, result: r });
    lastReport = { text: text, date: date, level: AR.interpret(r.probs, r.unusable).cls.level };
    AR.$('#report-output').textContent = text;
    AR.$('#report-output-wrap').hidden = false;
    AR.$('#copy-status').textContent = '';
    AR.$('#report-output-wrap').scrollIntoView({ behavior: AR.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    AR.toast('Report generated', 'ok');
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
        .then(function () { status.textContent = 'Report copied. You can paste it into Messenger or SMS.'; AR.toast('Report copied', 'ok'); })
        .catch(function () { status.textContent = 'Copy failed. Press and hold the report text to select and copy it.'; });
    });
  }
  document.addEventListener('DOMContentLoaded', init);

  // ---------- Optional GPS (asked only when the box is ticked, never stored) ----------
  function resetGps() {
    gps = null;
    gpsPending = false;
    var box = AR.$('#rpt-gps');
    if (box) box.checked = false;
    var status = AR.$('#gps-status');
    if (status) status.textContent = '';
  }

  function onGpsToggle() {
    var box = AR.$('#rpt-gps');
    var status = AR.$('#gps-status');
    if (!box.checked) { gps = null; gpsPending = false; status.textContent = 'GPS will not be included.'; return; }
    if (!navigator.geolocation) {
      box.checked = false;
      status.textContent = 'This browser cannot provide a GPS location. The report will be made without it.';
      return;
    }
    gpsPending = true;
    status.textContent = 'Getting your location…';
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        gpsPending = false;
        if (!box.checked) return;   // user un-ticked while waiting
        gps = pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5) +
              ' (accuracy about ' + Math.round(pos.coords.accuracy) + ' m)';
        status.textContent = 'Location will be added to this report: ' + gps;
      },
      function (err) {
        gpsPending = false;
        gps = null;
        box.checked = false;
        var why = err.code === 1 ? 'Location permission was denied.'
                : err.code === 3 ? 'Getting your location took too long.'
                : 'Your location is not available right now.';
        status.textContent = why + ' The report will be made without GPS.';
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  // ---------- Save as image ----------
  var LEVEL_COLORS = { low: '#1b7f3b', moderate: '#f5a623', high: '#c62828' };

  // Split text into lines that fit the given width (keeps the report's own line breaks).
  function wrapLines(ctx, text, maxWidth) {
    var out = [];
    text.split('\n').forEach(function (para) {
      if (para === '') { out.push(''); return; }
      var line = '';
      para.split(' ').forEach(function (word) {
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width <= maxWidth || !line) { line = test; }
        else { out.push(line); line = word; }
      });
      out.push(line);
    });
    return out;
  }

  function reportToCanvas(rep) {
    var W = 900, PAD = 40, FONT = 24, LINE_H = 34, HEADER_H = 84, STRIPE = 14;
    var fontCss = FONT + 'px "Courier New", Courier, monospace';
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = fontCss;
    // In the image, let the disclaimer flow as one paragraph so it wraps neatly.
    var imageText = rep.text.replace(AR.REPORT_DISCLAIMER, AR.REPORT_DISCLAIMER.replace(/\n/g, ' '));
    var lines = wrapLines(probe, imageText, W - PAD * 2 - STRIPE);

    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = HEADER_H + PAD + lines.length * LINE_H + PAD;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, canvas.height);

    ctx.fillStyle = '#0b5c73';
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('AgosRosa', PAD, HEADER_H / 2 - 8);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText('Drainage & Canal Waste Classifier', PAD, HEADER_H / 2 + 24);

    ctx.fillStyle = LEVEL_COLORS[rep.level] || '#0b5c73';
    ctx.fillRect(0, HEADER_H, STRIPE, canvas.height - HEADER_H);

    ctx.fillStyle = '#12262e';
    ctx.font = fontCss;
    ctx.textBaseline = 'alphabetic';
    lines.forEach(function (ln, i) {
      ctx.fillText(ln, PAD + STRIPE, HEADER_H + PAD + (i + 1) * LINE_H - 8);
    });
    return canvas;
  }

  function two(n) { return (n < 10 ? '0' : '') + n; }

  function saveImage() {
    var status = AR.$('#copy-status');
    if (!lastReport) { status.textContent = 'Generate the report first.'; return; }
    var d = lastReport.date;
    var name = 'AgosRosa-report-' + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) +
               '-' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) + '.png';
    reportToCanvas(lastReport).toBlob(function (blob) {
      if (!blob) { status.textContent = 'Could not create the image. Please try again.'; return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      status.textContent = 'Image saved as ' + name + '. Check your Downloads folder.';
      AR.toast('Image saved', 'ok');
    }, 'image/png');
  }

  // ---------- Share ----------
  // Phones: use the built-in share sheet (navigator.share).
  // Laptops/desktops: that sheet does not exist, so we copy the report text
  // and open the user's email app with the report already filled in.
  var SHARE_TITLE = 'AgosRosa drainage incident report';

  function shareByEmail(status) {
    var body = lastReport.text;
    // mailto links have a length limit, so very long reports are trimmed in the
    // email body. The full text is always copied to the clipboard first.
    var MAX = 1800;
    var trimmed = body.length > MAX;
    var mailBody = trimmed ? body.slice(0, MAX) + '\n\n[Report shortened. Paste the full copied report here.]' : body;
    copyText(body).then(function () {
      status.textContent = 'Report copied. Your email app is opening. Paste the report if it is cut short.';
    }).catch(function () {
      status.textContent = 'Opening your email app. If the report is cut short, use "Copy report text".';
    });
    window.location.href = 'mailto:?subject=' + encodeURIComponent(SHARE_TITLE) +
                           '&body=' + encodeURIComponent(mailBody);
  }

  function share() {
    var status = AR.$('#copy-status');
    if (!lastReport) { status.textContent = 'Generate the report first.'; return; }
    if (!navigator.share) { shareByEmail(status); return; }
    navigator.share({ title: SHARE_TITLE, text: lastReport.text })
      .then(function () { status.textContent = 'Report shared.'; })
      .catch(function (err) {
        status.textContent = (err && err.name === 'AbortError')
          ? 'Sharing cancelled.'
          : 'Sharing failed. Use "Copy report text" or "Save as image" instead.';
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var box = AR.$('#rpt-gps');
    if (!box) return;
    box.addEventListener('change', onGpsToggle);
    AR.$('#btn-save-image').addEventListener('click', saveImage);
    AR.$('#btn-share').addEventListener('click', share);
  });

  return { buildText: buildText, refresh: refresh };
})();
