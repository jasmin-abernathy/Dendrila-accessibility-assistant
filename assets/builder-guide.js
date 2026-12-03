/* Contextual helper for known builder controls, with no writes to the builder state. */
(function(){
  'use strict';
  const hints={
    alt:'Texte alternatif : décrivez le rôle de cette image dans la page. Pour une décoration pure, l’alternative peut rester vide.',
    image:'Image : ouvrez les réglages du média et vérifiez son texte alternatif dans le contexte de cette page.',
    heading:'Titre : donnez un intitulé informatif, puis choisissez un niveau cohérent avec la structure de la page.',
    button:'Bouton : un texte explicite doit indiquer son action ou sa destination. Vérifiez aussi le focus et le contraste.',
    field:'Champ de formulaire : fournissez une étiquette compréhensible ; un texte indicatif (placeholder) seul ne suffit pas.',
    caption:'La légende donne un contexte ou un crédit visible ; elle ne remplace pas le texte alternatif.',
    description:'La description peut apporter des précisions ; ne la confondez pas avec le texte alternatif.',
    color:'Couleur : vérifiez le contraste réel dans le rendu (4,5:1 pour le texte courant, 3:1 pour le grand texte, hors exceptions).'
  };
  const exact=[
    ['.elementor-control-image','image'],['.elementor-control-title','heading'],['.elementor-control-header_size','heading'],
    ['.elementor-control-field_label','field'],['.elementor-control-form_fields','field'],['.elementor-control-button_text','button'],
    ['.elementor-control-caption','caption'],['.elementor-control-text_color','color'],['.elementor-control-title_color','color']
  ];
  const byName={
    alt:'alt',image_alt:'alt',imageAlt:'alt',button_text:'button',buttonText:'button',field_title:'field',fieldLabel:'field',
    header_size:'heading',headingLevel:'heading',caption:'caption',description:'description',text_color:'color',textColor:'color'
  };
  const labels=[
    [/^(texte alternatif|alternative textuelle|alt text|alternative text)$/i,'alt'],
    [/^(button text|texte du bouton|libellé du bouton)$/i,'button'],
    [/^(field title|field label|intitulé du champ|libellé du champ|étiquette du champ)$/i,'field'],
    [/^(heading level|heading tag|niveau du titre|niveau de titre)$/i,'heading'],
    [/^(text color|couleur du texte)$/i,'color']
  ];
  let scheduled=false, serial=0;
  function add(control,kind,field){
    if(!control||control.querySelector('.daa-builder-hint'))return;
    if(control.closest('.media-modal,.attachment-details'))return;
    const hint=document.createElement('p');hint.className='daa-builder-hint';hint.id='daa-builder-hint-'+(++serial);
    hint.textContent=hints[kind];control.appendChild(hint);
    if(field&&field.matches('input,textarea,select')){
      const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
      if(!ids.includes(hint.id)){ids.push(hint.id);field.setAttribute('aria-describedby',ids.join(' '));}
    }
  }
  function scan(){
    scheduled=false;
    for(const [selector,kind] of exact){
      for(const control of document.querySelectorAll('#elementor-panel '+selector)){
        add(control,kind,control.querySelector('input:not([type="hidden"]),textarea,select'));
      }
    }
    const panelSelector='#elementor-panel,.et-fb-modal,.et-fb-settings,.et-fb-form,.et-vb-app,.et-builder-app,[class*="et-vb-settings"]';
    for(const panel of document.querySelectorAll(panelSelector)){
      for(const field of panel.querySelectorAll('input[name],textarea[name],select[name]')){
        const name=field.getAttribute('name');
        if(byName[name])add(field.closest('.elementor-control,.et-fb-form__group,.et-fb-option,[class*="et-vb-field"]')||field.parentElement,byName[name],field);
      }
      for(const label of panel.querySelectorAll('label')){
        const text=(label.textContent||'').trim();
        const match=labels.find(([pattern])=>pattern.test(text));
        if(!match)continue;
        const field=label.control||label.querySelector('input,textarea,select');
        const container=label.closest('.elementor-control,.et-fb-form__group,.et-fb-option,[class*="et-vb-field"]')||label.parentElement;
        add(container,match[1],field);
      }
    }
  }
  function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}
  function start(){queue();new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}());
