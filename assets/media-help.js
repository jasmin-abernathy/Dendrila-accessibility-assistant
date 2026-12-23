(function () {
  'use strict';
  // Give a short, plain-language explanation next to the normal WP media fields.
  // Never intercept uploads or overwrite any existing information.
  const entries = [
    {
      selector: '.media-modal .setting[data-setting="alt"], .attachment-details .setting[data-setting="alt"]',
      marker: 'daa-alt-explained',
      message: 'Exemple : « Deux bénévoles plantent des tomates ». Décrivez ce que l’image apporte à la page. Si elle ne sert qu’à décorer, laissez le texte alternatif vide. Pour valider votre choix, utilisez l’aide Accessibilité de la médiathèque ou le tableau de bord.'
    },
    {
      selector: '.media-modal .setting[data-setting="caption"]',
      marker: 'daa-caption-explained',
      message: 'La légende est affichée sous l’image. Elle sert à donner du contexte ou un crédit, mais ne remplace pas le texte alternatif.'
    },
    {
      selector: '.media-modal .setting[data-setting="description"]',
      marker: 'daa-description-explained',
      message: 'Pour un graphique ou une carte, fournissez aussi une description détaillée accessible dans la page. La description de la médiathèque seule ne garantit pas sa présence dans la page. Elle ne remplace pas le texte alternatif.'
    }
  ];
  // Delegated action survives the media modal's rerenders. No native form submission intercepted.
  document.addEventListener('click', async function (event) {
    const button = event.target.closest && event.target.closest('.daa-native-confirm');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const box = button.closest('.daa-native-review'), select = box && box.querySelector('.daa-native-purpose');
    const status = box && box.querySelector('.daa-native-status');
    if (!box || !select || !status) return;
    // Scope the lookup to the current attachment, not another open modal.
    const scope = box.closest('.attachment-details, .media-sidebar, form#post') || box.closest('.compat-attachment-fields') || box.parentElement;
    const id = box.dataset.id;
    const field = scope && (scope.querySelector('[name="attachments['+id+'][image_alt]"]') ||
      scope.querySelector('.setting[data-setting="alt"] textarea, .setting[data-setting="alt"] input, #attachment_alt'));
    if (!field && !select.value) { status.textContent = 'Champ natif introuvable. Utilisez l’assistant complet.'; return; }
    button.disabled = true; status.textContent = 'Enregistrement en cours…';
    try {
      const body = new URLSearchParams({action:'daa_native_media_review',id:box.dataset.id,nonce:box.dataset.nonce,purpose:select.value});
      if (field) body.set('alt', field.value);
      const response = await fetch(box.dataset.url, {method:'POST', credentials:'same-origin', body});
      const data = await response.json();
      status.textContent = data && data.data && data.data.message || 'Enregistrement impossible. Réessayez.';
    } catch (error) { status.textContent = 'Connexion interrompue ; réessayez.'; }
    finally { button.disabled = false; }
  });
  function warnMissing() {
    document.querySelectorAll('.daa-native-review').forEach(box=>{
      const scope=box.closest('.attachment-details, .media-sidebar, form#post')||box.parentElement;
      const field=scope?.querySelector('[name="attachments['+box.dataset.id+'][image_alt]"], .setting[data-setting="alt"] textarea, .setting[data-setting="alt"] input, #attachment_alt');
      const role=box.querySelector('.daa-native-purpose');
      if(!field||!role)return;
      let note=box.querySelector('.daa-image-warning');
      if(!note){note=document.createElement('p');note.className='daa-image-warning';note.setAttribute('role','status');box.prepend(note);}
      const alt=field.value.trim();
      const message=role.value==='decorative'&&!alt?'Alternative vide volontairement : vérifiez que cette image est décorative dans la page.'
        :role.value==='decorative'?'Une décoration pure doit avoir une alternative vide.'
        :!alt?'À compléter : renseignez le texte alternatif ou choisissez explicitement le rôle décoratif.'
        :role.value==='complex'?'Image complexe : ajoutez une description détaillée accessible dans la page.'
        :!role.value?'Précisez le rôle de cette image.':'Vérifiez ce texte dans le contexte de la page.';
      if(note.textContent!==message)note.textContent=message;
    });
  }
  function fieldChanged(event){if(event.target.closest?.('.attachment-details,.media-modal,.daa-native-review,form#post'))queue();}
  document.addEventListener('input',fieldChanged);
  document.addEventListener('change',fieldChanged);
  let scheduled = false;
  function describe() {
    scheduled = false;
    warnMissing();
    entries.forEach(function (entry) {
      document.querySelectorAll(entry.selector).forEach(function (field) {
        if (field.querySelector('.' + entry.marker)) { return; }
        const p = document.createElement('p');
        p.className = 'description daa-media-help ' + entry.marker;
        p.textContent = entry.message;
        field.appendChild(p);
      });
    });
  }
  function queue() {
    if (scheduled) { return; }
    scheduled = true;
    window.requestAnimationFrame(describe);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      queue();
      new MutationObserver(queue).observe(document.body, {childList: true, subtree: true});
    }, {once: true});
  } else {
    queue();
    new MutationObserver(queue).observe(document.body, {childList: true, subtree: true});
  }
}());
