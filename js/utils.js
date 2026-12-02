// utils.js – small helpers shared by all files.
// All AgosRosa code lives inside one object called AR so files can work together
// without needing a build tool (this keeps the project easy to open and explain).

window.AR = window.AR || {};

// Shortcuts for finding elements on the page.
AR.$ = function (selector, root) { return (root || document).querySelector(selector); };
AR.$$ = function (selector, root) { return Array.from((root || document).querySelectorAll(selector)); };

// True when the page address contains ?preview=1 (used only to look at screen layouts).
AR.isPreview = new URLSearchParams(window.location.search).get('preview') === '1';

// Date and time text for the incident report (Philippine format).
AR.formatDate = function (d) {
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
};
AR.formatTime = function (d) {
  return d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

// 0.9134 -> "91.3%"
AR.percent = function (p) { return (p * 100).toFixed(1) + '%'; };

// Shared app state (kept in memory only – nothing is saved to disk).
AR.state = {
  file: null,       // the selected photo (File object)
  imageUrl: null,   // temporary preview address for that photo
  result: null      // latest classification result
};
