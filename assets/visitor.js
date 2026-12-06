(() => {
  'use strict';
  const root = document.documentElement;
  const eye = document.getElementById('daa-reading-eye');
  if (!eye || eye.dataset.ready === 'true') return;
  eye.dataset.ready = 'true';
  const key = eye.dataset.storageKey;
  // Fallback for older Retro versions without the PHP integration.
  if(window.DAAReadingProvider?.retro()) {
    window.DAAReadingProvider.rememberRetro(key.replace(/^daa-reading-/,'daa-retro-reading-'));
    eye.remove();
    return;
  }
  const apply = enabled => {
    if(window.DAAReadingProvider?.setReading)window.DAAReadingProvider.setReading(enabled);
    else root.toggleAttribute('data-daa-readable', enabled);
    eye.setAttribute('aria-pressed', String(enabled));
    const label = enabled ? eye.dataset.disable : eye.dataset.enable;
    eye.setAttribute('aria-label', label);
    eye.title = label;
  };
  let saved = false;
  try { saved = localStorage.getItem(key) === 'true'; } catch (_) {}
  apply(saved);
  eye.hidden = false;
  eye.addEventListener('click', () => {
    const enabled = !root.hasAttribute('data-daa-readable');
    apply(enabled);
    try { localStorage.setItem(key, String(enabled)); } catch (_) {}
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      try { apply(localStorage.getItem(key) === 'true'); } catch (_) {}
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      try { apply(localStorage.getItem(key) === 'true'); } catch (_) {}
    }
  });
})();
