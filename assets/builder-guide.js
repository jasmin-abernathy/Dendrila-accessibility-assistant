/* Contextual helper for known builder controls, with no writes to the builder state. */
(function(){
  'use strict';
  const hints={
    alt:'Texte alternatif : décrivez l’information utile, par exemple « Deux bénévoles plantent des tomates ». Une décoration pure peut rester vide. Pour un graphique, ajoutez une description détaillée dans la page.',
    image:'Image : ouvrez les réglages du média et renseignez son alternative ou confirmez son rôle décoratif. Pour un graphique ou une carte, prévoyez aussi une description détaillée accessible dans la page.',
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
    if(!control||control.querySelector('.daa-builder-hint[data-kind="'+kind+'"]'))return;
    if(control.closest('.media-modal,.attachment-details'))return;
    const hint=document.createElement('p');hint.className='daa-builder-hint';hint.id='daa-builder-hint-'+(++serial);hint.dataset.kind=kind;
    hint.textContent=hints[kind];control.appendChild(hint);
    if(kind==='alt'&&field){hint.classList.add('daa-live-alt');hint.dataset.kind='alt';if(!field.value.trim())hint.textContent='À vérifier : alternative vide. '+hints.alt;}
    if(field&&field.matches('input,textarea,select')){
      const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
      if(!ids.includes(hint.id)){ids.push(hint.id);field.setAttribute('aria-describedby',ids.join(' '));}
    }
  }
  function recap(panel){
    if(panel.querySelector('.daa-builder-recap'))return;
    const details=document.createElement('details');details.className='daa-builder-recap';
    const title=document.createElement('summary');title.textContent='Dendrila · Images avant publication';
    const intro=document.createElement('p');intro.textContent='Avant de publier, vérifiez les alternatives des images utiles, laissez les décorations pures vides et donnez une description détaillée des graphiques dans la page. La publication reste possible.';
    details.append(title,intro);
    const config=window.DAAEditorImages;
    if(config){
      const button=document.createElement('button');button.type='button';button.textContent='Examiner les images du contenu enregistré';
      const status=document.createElement('p');status.setAttribute('role','status');
      const list=document.createElement('ul');
      button.addEventListener('click',async()=>{
        button.disabled=true;status.textContent='Analyse…';list.replaceChildren();
        try{
          const body=new URLSearchParams({action:'daa_editor_images',nonce:config.nonce,id:String(config.id)});
          const res=await fetch(config.url,{method:'POST',credentials:'same-origin',body});
          const data=await res.json();if(!res.ok||!data.success)throw Error('audit');
          status.textContent=data.data.count+' observation(s) dans la dernière version enregistrée. Les changements non enregistrés et le rendu restent à vérifier.'+(data.data.partial?' Analyse partielle.':'');
          for(const issue of data.data.issues){
            const li=document.createElement('li');li.textContent=issue.source+' : '+issue.detail+' '+issue.help;if(issue.edit_url){const a=document.createElement('a');a.textContent=' Modifier le média (nouvel onglet)';a.href=issue.edit_url;a.target='_blank';a.rel='noopener';li.append(a);}list.append(li);
          }
        }catch(error){status.textContent='Analyse indisponible. Vérifiez les images manuellement.';}
        finally{button.disabled=false;}
      });
      details.append(button,status,list);
    }
    const target=panel.querySelector('#elementor-panel-page-editor,.et-fb-form')||panel;
    target.prepend(details);
  }
  function scan(){
    scheduled=false;
    for(const [selector,kind] of exact){
      for(const control of document.querySelectorAll('#elementor-panel '+selector)){
        add(control,kind,control.querySelector('input:not([type="hidden"]),textarea,select'));
      }
    }
    const root=document.querySelector('#elementor-panel,.et-fb-modal,.et-fb-settings,.et-vb-app,.et-builder-app');
    if(root)recap(root);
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
  document.addEventListener('input',event=>{
    const f=event.target;
    if(!f.matches?.('input,textarea'))return;
    const ids=(f.getAttribute('aria-describedby')||'').split(/\s+/);
    for(const id of ids){
      if(!id.startsWith('daa-builder-hint-'))continue;
      const hint=document.getElementById(id);
      if(hint?.dataset.kind==='alt'){
        const message=(f.value.trim()?'':'À vérifier : alternative vide. ')+hints.alt;
        if(hint.textContent!==message)hint.textContent=message;
      }
    }
  });
  function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}
  function start(){queue();new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}());
