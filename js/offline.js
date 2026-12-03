// offline.js – registers the service worker and shows an "offline" banner.
// Service workers only run on HTTPS or http://localhost, so this does nothing on plain http sites.

window.AR = window.AR || {};

AR.offline = (function () {

  function setStatus(text) {
    AR.$$('[data-offline-status]').forEach(function (el) { el.textContent = text; });
  }

  function updateBanner() {
    var banner = AR.$('#offline-banner');
    if (banner) banner.hidden = navigator.onLine;
  }

  function register() {
    if (!('serviceWorker' in navigator)) { setStatus('Not supported by this browser'); return; }
    if (!window.isSecureContext) { setStatus('Needs HTTPS or localhost'); return; }

    navigator.serviceWorker.register('service-worker.js')
      .then(function () { return navigator.serviceWorker.ready; })
      .then(function () { setStatus('App files saved – ready for offline use'); })
      .catch(function () { setStatus('Could not be set up'); });
  }

  function init() {
    updateBanner();
    window.addEventListener('online', updateBanner);
    window.addEventListener('offline', updateBanner);
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);   // wait so it never slows the first page load
  }

  document.addEventListener('DOMContentLoaded', init);
  return { updateBanner: updateBanner };
})();
