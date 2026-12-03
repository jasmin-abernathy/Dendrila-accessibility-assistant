(function () {
  'use strict';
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
    button.textContent = running ? 'Mettre en pause après ce lot' : 'Reprendre automatiquement';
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
        message.textContent = (data && (data.error || data.message)) || 'Analyse interrompue. Reprenez depuis le dernier lot enregistré.';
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
      if (!running) { message.textContent += ' Pause : les résultats précédents sont conservés.'; }
    } catch (error) {
      running = false;
      message.textContent = 'Connexion interrompue. Reprenez l’analyse depuis le dernier lot enregistré.';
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
    else { message.textContent = inFlight ? 'Pause demandée ; le lot actuel se termine.' : 'Analyse en pause.'; }
  });
  label();
  if (running) { step(); }
}());
