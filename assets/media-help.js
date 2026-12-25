(function () {
  'use strict';
  const __ = globalThis.wp?.i18n?.__ || ((text) => text);
  // Give a short, plain-language explanation next to the normal WP media fields.
  // Never intercept uploads or overwrite any existing information.
  const entries = [
    {
      selector: '.media-modal .setting[data-setting="alt"], .attachment-details .setting[data-setting="alt"]',
      marker: 'daa-alt-explained',
      message: (__('Example: “Two volunteers planting tomatoes”. Describe what the image contributes to the page. If it is purely decorative, leave alternative text empty. To confirm your choice, use the media library Accessibility help or dashboard.', 'dendrila-accessibility-assistant'))
    },
    {
      selector: '.media-modal .setting[data-setting="caption"]',
      marker: 'daa-caption-explained',
      message: (__('The caption is displayed below the image. It provides context or credit but does not replace alternative text.', 'dendrila-accessibility-assistant'))
    },
    {
      selector: '.media-modal .setting[data-setting="description"]',
      marker: 'daa-description-explained',
      message: (__('For a chart or map, also provide an accessible detailed description on the page. The media library description alone does not ensure that it appears on the page. It does not replace alternative text.', 'dendrila-accessibility-assistant'))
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
    if (!field && !select.value) { status.textContent = (__('Native field not found. Use the full assistant.', 'dendrila-accessibility-assistant')); return; }
    button.disabled = true; status.textContent = (__('Saving…', 'dendrila-accessibility-assistant'));
    try {
      const body = new URLSearchParams({action:'daa_native_media_review',id:box.dataset.id,nonce:box.dataset.nonce,purpose:select.value});
      if (field) body.set('alt', field.value);
      const response = await fetch(box.dataset.url, {method:'POST', credentials:'same-origin', body});
      const data = await response.json();
      status.textContent = data && data.data && data.data.message || (__('Could not save. Try again.', 'dendrila-accessibility-assistant'));
    } catch (error) { status.textContent = (__('Connection interrupted; try again.', 'dendrila-accessibility-assistant')); }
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
      const message=role.value==='decorative'&&!alt?(__('Alternative deliberately empty: check that this image is decorative in the page.', 'dendrila-accessibility-assistant'))
        :role.value==='decorative'?(__('A purely decorative image must have an empty alternative.', 'dendrila-accessibility-assistant'))
        :!alt?(__('To complete: enter alternative text or explicitly choose the decorative purpose.', 'dendrila-accessibility-assistant'))
        :role.value==='complex'?(__('Complex image: add an accessible detailed description to the page.', 'dendrila-accessibility-assistant'))
        :!role.value?(__('Specify the purpose of this image.', 'dendrila-accessibility-assistant')):(__('Check this text in the page context.', 'dendrila-accessibility-assistant'));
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
