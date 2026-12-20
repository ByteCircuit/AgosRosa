(function () {
  var DEFAULT_THEME = 'dark';
  var theme = DEFAULT_THEME;
  try {
    var saved = localStorage.getItem('agosrosa-theme');
    if (saved === 'dark' || saved === 'light') theme = saved;   // the user's own choice wins
  } catch (e) { /* storage blocked: use the default */ }
  if (theme === 'dark' || theme === 'light') document.documentElement.setAttribute('data-theme', theme);
  // 'system' leaves data-theme off, so the CSS follows prefers-color-scheme.
})();