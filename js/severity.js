// severity.js – the three approved classes, severity levels, actions and the 70% rule.
// This file contains NO AI. It only turns a set of probabilities into labels and advice.

window.AR = window.AR || {};

// Results below this confidence are treated as "uncertain" (approved in the Phase 1 report).
AR.THRESHOLD = 0.70;

// Class order must match the order of the trained Teachable Machine model (checked in Stage 3).
AR.CLASSES = [
  {
    key: 'clear',
    label: 'Clear',
    severity: 'LOW',
    level: 'low',
    icon: '✓',
    action: 'No significant blockage detected. Continue routine monitoring and inspection.'
  },
  {
    key: 'solid_waste',
    label: 'Clogged with Solid Waste',
    severity: 'HIGH',
    level: 'high',
    icon: '✖',
    action: 'Visible solid waste may be blocking the drainage opening. Report this incident to the barangay and recommend priority clearing.'
  },
  {
    key: 'leaves_silt',
    label: 'Obstructed by Leaves/Silt',
    severity: 'MODERATE',
    level: 'moderate',
    icon: '▲',
    action: 'Leaves, branches, or sediment may obstruct water flow. Recommend clearing and inspecting the drainage channel.'
  }
];

AR.REPORT_DISCLAIMER =
  'This report was generated using an AI-assisted drainage\n' +
  'classification system. The result is advisory and requires\n' +
  'verification by authorized personnel.';

AR.classByKey = function (key) {
  return AR.CLASSES.find(function (c) { return c.key === key; }) || null;
};

// probs looks like { clear: 0.05, solid_waste: 0.90, leaves_silt: 0.05 }.
// Returns the top class, its confidence, and whether it is below the 70% threshold.
// unusable (optional) is a short reason text when the photo failed the quality check in
// classifier.js (too dark, too bright, blank or too blurry). Such a photo is always treated as
// uncertain, even if the model's top score is 70% or higher. The model's probabilities are not changed.
AR.interpret = function (probs, unusable) {
  var topClass = null;
  var topValue = -1;
  AR.CLASSES.forEach(function (c) {
    var p = probs[c.key];
    if (typeof p === 'number' && p > topValue) {
      topValue = p;
      topClass = c;
    }
  });
  return {
    cls: topClass,
    confidence: topValue,
    uncertain: topClass === null || topValue < AR.THRESHOLD || !!unusable,
    reason: unusable || null
  };
};

// Builds the severity badge HTML (icon + text + color, so color is never the only signal).
AR.badgeHtml = function (cls) {
  return '<span class="badge ' + cls.level + '">' +
         '<span class="badge-icon" aria-hidden="true">' + cls.icon + '</span>' +
         '<span>' + cls.severity + ' SEVERITY</span></span>';
};
