(function(){
  'use strict';
  const __ = globalThis.wp?.i18n?.__ || ((text) => text);
  const form=document.getElementById('daa-media-review-form');
  if(!form)return;
  const role=form.querySelector('#daa_purpose'),alt=form.querySelector('#daa_alt');
  if(!role||!alt)return;
  function validate(){
    alt.required=['informative','complex'].includes(role.value);
    alt.setCustomValidity(['informative','complex'].includes(role.value)&&!alt.value.trim()
      ? (__('Enter alternative text for this informative or complex image.', 'dendrila-accessibility-assistant'))
      : role.value==='decorative'&&alt.value.trim()
      ? (__('A decorative image must have empty alternative text. Clear the text if this purpose is correct.', 'dendrila-accessibility-assistant')) : '');
  }
  role.addEventListener('change',validate);
  alt.addEventListener('input',validate);
  form.addEventListener('submit',event=>{validate();if(!form.checkValidity()){event.preventDefault();form.reportValidity();}});
  validate();
})();
