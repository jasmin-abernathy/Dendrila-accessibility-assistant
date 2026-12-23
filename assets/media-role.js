(function(){
  'use strict';
  const form=document.getElementById('daa-media-review-form');
  if(!form)return;
  const role=form.querySelector('#daa_purpose'),alt=form.querySelector('#daa_alt');
  if(!role||!alt)return;
  function validate(){
    alt.required=['informative','complex'].includes(role.value);
    alt.setCustomValidity(['informative','complex'].includes(role.value)&&!alt.value.trim()
      ? 'Renseignez le texte alternatif de cette image informative ou complexe.'
      : role.value==='decorative'&&alt.value.trim()
      ? 'Une image décorative doit avoir un texte alternatif vide. Effacez le texte si ce rôle est correct.' : '');
  }
  role.addEventListener('change',validate);
  alt.addEventListener('input',validate);
  form.addEventListener('submit',event=>{validate();if(!form.checkValidity()){event.preventDefault();form.reportValidity();}});
  validate();
})();
