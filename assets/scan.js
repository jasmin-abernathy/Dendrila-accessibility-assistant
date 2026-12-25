(function () {
  'use strict';
  const __ = globalThis.wp?.i18n?.__ || ((text) => text);
  const state = document.getElementById('daa-scan-state');
  if (!state || state.dataset.done === '1') { return; }
  const message = document.getElementById('daa-scan-message');
  const progress = document.getElementById('daa-scan-progress');
  const button = document.getElementById('daa-scan-pause');
  let running = state.dataset.auto === '1';
  // A refresh after pausing must not restart the loop without an explicit action.
  if (running) { window.history.replaceState(null, '', state.dataset.return); }
  let inFlight = false;
  let completed = false;
  button.hidden = false;
  function label() {
    button.textContent = running ? (__('Pause after this batch', 'dendrila-accessibility-assistant')) : (__('Resume automatically', 'dendrila-accessibility-assistant'));
    button.disabled = completed;
  }
  async function step() {
    if (!running || inFlight || completed) { return; }
    inFlight = true;
    try {
      const body = new URLSearchParams({action:'daa_scan_step', nonce:state.dataset.nonce, run:state.dataset.run});
      const response = await fetch(state.dataset.url, {method:'POST', credentials:'same-origin', body});
      const json = await response.json();
      const data = json && json.data;
      if (!response.ok || !json.success || !data) {
        running = false;
        message.textContent = (data && (data.error || data.message)) || (__('Scan interrupted. Resume from the last saved batch.', 'dendrila-accessibility-assistant'));
        return;
      }
      if (typeof data.progress === 'number') { progress.value = data.progress; }
      else { progress.removeAttribute('value'); }
      message.textContent = data.message;
      if (data.done) {
        completed = true;
        running = false;
        window.location.replace(state.dataset.return);
        return;
      }
      if (!running) { message.textContent += (' '+__('Paused: previous results retained.', 'dendrila-accessibility-assistant')); }
    } catch (error) {
      running = false;
      message.textContent = (__('Connection interrupted. Resume the scan from the last saved batch.', 'dendrila-accessibility-assistant'));
    } finally {
      inFlight = false;
      label();
      if (running && !completed) { window.setTimeout(step, 200); }
    }
  }
  button.addEventListener('click', function () {
    running = !running;
    label();
    if (running) { step(); }
    else { message.textContent = inFlight ? (__('Pause requested; the current batch is finishing.', 'dendrila-accessibility-assistant')) : (__('Scan paused.', 'dendrila-accessibility-assistant')); }
  });
  label();
  if (running) { step(); }
}());
