/* Administrator-only local audit panel. No remote requests or persistent browser state. */
(function(){
  'use strict';
  const api=window.DAAAudit;
  if(!api||document.getElementById('daa-render-audit'))return;
  const script=document.currentScript;
  const styleURL=new URL('render-panel.css',script.src);
  styleURL.search= new URL(script.src).search;
  const host=document.createElement('div');host.id='daa-render-audit';
  const root=host.attachShadow({mode:'open'});
  const css=document.createElement('link');css.rel='stylesheet';css.href=styleURL.href;root.append(css);
  const el=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
  const button=(text,action,attrs={})=>{const b=el('button',text,{type:'button',...attrs});b.addEventListener('click',action);return b;};
  const launcher=button('Audit accessibilité',()=>{panel.hidden=false;launcher.hidden=true;close.focus();},{'aria-expanded':'false'});
  const panel=el('section','',{'aria-label':'Audit accessibilité du rendu',id:'panel',lang:'fr'});
  const heading=el('h2','Audit du rendu');
  const close=button('Réduire',()=>{panel.hidden=true;launcher.hidden=false;launcher.setAttribute('aria-expanded','false');launcher.focus();});
  const header=el('header');header.append(heading,close);
  const native=window.DAAReadingProvider?.retro()||null;
  const provider=native?'theme-retro':'dendrila';
  const pageRoot=document.documentElement;
  const intro=el('p','Contrôles locaux dans ce navigateur. Comparez les présentations ; la vue connectée peut différer de celle des visiteurs. Aucun score de conformité.');
  const modeNames={original:'Rendu original',reading:'Mode de lecture'};
  const modeControls=el('div','',{class:'mode-controls',role:'group','aria-label':'Présentation à auditer'});
  const originalButton=button(modeNames.original,()=>switchMode('original'),{'aria-pressed':'true',id:'mode-original'});
  const readingButton=button(modeNames.reading,()=>switchMode('reading'),{'aria-pressed':'false',id:'mode-reading'});
  modeControls.append(originalButton,readingButton);
  const modeNote=el('p',native?'Mode natif Dendrila Retro : aperçu du vrai contrôle du thème.':'Aperçu du mode Dendrila, même si le bouton public est désactivé.',{class:'mode-note'});
  originalButton.disabled=true;readingButton.disabled=true;
  const status=el('p','Prêt à analyser.',{role:'status','aria-live':'polite'});
  const controls=el('div','',{class:'controls'});
  const results=el('div','',{id:'results'});
  const filter=el('select','',{'aria-label':'Filtrer les observations'});
  const showAll=el('option','Toutes les observations',{value:'all'});filter.append(showAll);
  const download=button('Exporter le rapport JSON',exportReport);download.disabled=true;
  const scan=button('Analyser / actualiser',run);
  const keyboard=button('Démarrer le parcours clavier',toggleKeyboard,{'aria-pressed':'false'});
  controls.append(scan,keyboard,download);
  const keyboardStatus=el('p','',{role:'status','aria-live':'polite'});
  const keyboardList=el('ol','',{class:'keyboard-list'});
  const checklist=el('details');checklist.append(el('summary','Vérifications humaines à effectuer'));
  const questions=[
    ['Tab et Maj+Tab : ordre logique, focus visible, aucun piège.','WCAG 2.1.1, 2.1.2, 2.4.3, 2.4.7 · RGAA 7.3, 10.7, 12.8'],
    ['Entrée, Espace, Échap et flèches : menus, modales et composants utilisables sans souris.','WCAG 2.1.1, 2.1.2 · RGAA 7.3'],
    ['Avec un lecteur d’écran : noms, rôles, états, messages et changements dynamiques compréhensibles.','WCAG 4.1.2, 4.1.3 · RGAA 7.1, 7.5'],
    ['À 200 % et à 320 pixels CSS : texte, contenu et fonctionnalités disponibles sans perte.','WCAG 1.4.4, 1.4.10 · RGAA 10.4, 10.11'],
    ['Images : alternatives pertinentes dans leur contexte ; décorations ignorées.','WCAG 1.1.1 · RGAA 1.1, 1.2, 1.3'],
    ['Formulaires : erreurs explicites, instructions, étiquettes et annonces accessibles.','WCAG 3.3.1, 3.3.2, 4.1.3 · RGAA 11.1, 11.10, 7.5'],
    ['Fonds complexes, états survol/focus, graphiques et icônes : mesurer le contraste.','WCAG 1.4.3, 1.4.11 · RGAA 3.2, 3.3'],
    ['Contenus multimédias : sous-titres, alternatives, commandes.','WCAG 1.2.2, 1.2.3 · RGAA 4.3']
  ];
  const reviews=[];
  for(const [text,refs] of questions){
    const row=el('label','',{class:'review'}), desc=el('span',text);
    desc.append(el('small',refs));
    const select=el('select','',{'aria-label':text});
    for(const [value,label] of [['pending','À vérifier'],['ok','Vérifié — satisfaisant'],['problem','Problème constaté'],['na','Non applicable']])select.append(el('option',label,{value}));
    row.append(desc,select);checklist.append(row);reviews.push({text,refs,select});
  }
  const filters=el('label','Filtrer les observations');filters.append(filter);
  const note=el('p','Les seuils, références WCAG 2.2 et RGAA 4.1.2 sont des pistes de test. Contraste sur fond uni seulement ; cadres, composants encapsulés, états non ouverts et exceptions à vérifier séparément.');
  panel.append(header,intro,modeControls,modeNote,controls,status,keyboardStatus,keyboardList,checklist,filters,results,note);
  launcher.hidden=true;
  root.append(launcher,panel);
  document.body.append(host);
  let report=null,recording=false,pendingTab=0,focusLog=[],signatures=new WeakMap(),highlight=null;
  let mode=native?.checked?'reading':'original',busy=false,ready=false,focusEpoch=0,scanEpoch=0;
  const drafts={original:{manual:[],keyboard:[]},reading:{manual:[],keyboard:[]}};
  function applyMode(){
    if(window.DAAReadingProvider?.setReading)window.DAAReadingProvider.setReading(!native&&mode==='reading');
    else pageRoot.toggleAttribute('data-daa-readable',!native&&mode==='reading');
    if(native)native.checked=mode==='reading';
    originalButton.setAttribute('aria-pressed',String(mode==='original'));
    readingButton.setAttribute('aria-pressed',String(mode==='reading'));
  }
  function labelLauncher(){if(!recording)launcher.textContent=mode==='reading'?'Audit · mode de lecture':'Audit accessibilité';}
  function updateControls(){
    originalButton.disabled=readingButton.disabled=!ready;
    scan.disabled=keyboard.disabled=!ready||busy;
    download.disabled=busy||!report;
  }
  function appendFocus(data){
    const text=data.source+' · '+data.locator+' — '+(data.cue?'indice visuel repéré':'indicateur à vérifier')+(data.blocked?' ; élément possiblement masqué':'')+(data.hiddenFromAT?' ; focus observé dans une zone aria-hidden':'');
    keyboardList.append(el('li',text));
  }
  function switchMode(next){
    if(!ready||next===mode)return;
    if(recording)toggleKeyboard();
    drafts[mode].manual=reviews.map(r=>r.select.value);
    drafts[mode].keyboard=focusLog.slice();
    focusEpoch++;mode=next;applyMode();
    focusLog=drafts[mode].keyboard.slice();
    keyboardList.replaceChildren();
    for(const entry of focusLog)appendFocus(entry);
    keyboardStatus.textContent=focusLog.length?focusLog.length+' déplacement(s) observé(s) dans cette présentation.':'';
    reviews.forEach((r,i)=>{r.select.value=drafts[mode].manual[i]||'pending';});
    labelLauncher();run(true);
  }
  applyMode();
  if(native)native.addEventListener('change',()=>switchMode(native.checked?'reading':'original'));
  function clearHighlight(){if(highlight){highlight.remove();highlight=null;}}
  function locate(target){
    if(!target||!target.isConnected){status.textContent='Élément déplacé ou supprimé : actualisez le diagnostic.';return;}
    clearHighlight();target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const r=target.getBoundingClientRect();
    highlight=el('div','',{'aria-hidden':'true',class:'marker'});
    Object.assign(highlight.style,{left:Math.max(0,r.left)+'px',top:Math.max(0,r.top)+'px',width:Math.max(2,Math.min(innerWidth,r.right)-Math.max(0,r.left))+'px',height:Math.max(2,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))+'px'});
    root.append(highlight);window.setTimeout(clearHighlight,2500);
    status.textContent='Élément repéré sur la page ; '+api.context(target)+'.';
    if(innerWidth<680){panel.hidden=true;launcher.hidden=false;launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true});}
  }
  function render(){
    results.replaceChildren();
    if(!report)return;
    const visible=report.findings.filter(x=>filter.value==='all'||x.rule===filter.value);
    if(!visible.length){results.append(el('p','Aucune observation pour ce filtre. Cela ne garantit pas la conformité.'));return;}
    const fragment=document.createDocumentFragment();
    for(const finding of visible){
      const card=el('article','',{class:'finding '+finding.severity});
      card.append(el('h3',finding.severity==='problem'?'À corriger':'À vérifier'),
        el('p',finding.detail),el('p',finding.help,{class:'help'}),
        el('p',finding.source+' · '+finding.locator,{class:'locator'}));
      const refs=el('p','',{class:'references'});
      const wcag=el('a','WCAG '+finding.wcag,{href:'https://www.w3.org/TR/WCAG22/',target:'_blank',rel:'noopener noreferrer'});
      refs.append(wcag);
      if(finding.rgaa)refs.append(document.createTextNode(' · '),el('a','RGAA '+finding.rgaa,{href:'https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/',target:'_blank',rel:'noopener noreferrer'}));
      card.append(refs,button('Repérer sur la page',()=>locate(finding.element)));
      fragment.append(card);
    }
    results.append(fragment);
  }
  function run(force=false){
    if(!ready||(busy&&force!==true))return;
    if(recording)toggleKeyboard();
    const epoch=++scanEpoch;
    busy=true;report=null;results.replaceChildren();updateControls();
    status.textContent=modeNames[mode]+' · analyse du DOM en cours…';clearHighlight();
    window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>window.setTimeout(()=>{
      if(epoch!==scanEpoch)return;
      try{
        report=api.audit(document);
        status.textContent=modeNames[mode]+' · '+report.findings.length+' observation(s) · '+report.counts.nodes+' éléments parcourus · '+report.counts.contrastTested+' contrastes calculés · '+report.counts.contrastUnknown+' indéterminés · '+report.viewport.width+' px. '+report.partial.join(' ');
        filter.replaceChildren(el('option','Toutes les observations',{value:'all'}));
        const grouped=new Map();
        for(const x of report.findings)grouped.set(x.rule,(grouped.get(x.rule)||0)+1);
        for(const [key,count] of grouped)filter.append(el('option',key.replace(/_/g,' ')+' ('+count+')',{value:key}));
        render();
      }catch(error){
        report=null;results.replaceChildren();
        status.textContent=modeNames[mode]+' · analyse impossible dans cet état de la page. Réessayez après chargement.';
      }
      finally{busy=false;updateControls();}
    },0)));
  }
  filter.addEventListener('change',render);
  function handleKey(event){if(recording&&event.key==='Tab')pendingTab=Date.now();}
  function handleFocus(event){
    if(!recording||Date.now()-pendingTab>750)return;
    const target=event.target;
    if(!target||target===host||target.closest('#wpadminbar,#daa-render-audit'))return;
    if(focusLog.length>=150){toggleKeyboard();return;}
    const before=signatures.get(target)??null,epoch=focusEpoch;
    requestAnimationFrame(()=>{
      if(!recording||epoch!==focusEpoch||!target.isConnected)return;
      const data=api.assessFocus(target,before);
      focusLog.push(data);pendingTab=0;
      keyboardStatus.textContent=focusLog.length+' déplacement(s) observé(s).';
      appendFocus(data);
    });
  }
  function toggleKeyboard(){
    focusEpoch++;recording=!recording;keyboard.setAttribute('aria-pressed',String(recording));
    keyboard.textContent=recording?'Terminer le parcours clavier':'Démarrer le parcours clavier';
    if(recording){
      focusLog=[];keyboardList.replaceChildren();pendingTab=0;signatures=new WeakMap();
      for(const node of Array.from(document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]')).slice(0,2000)){
        if(!node.closest('#wpadminbar,#daa-render-audit'))signatures.set(node,api.focusSignature(node));
      }
      keyboardStatus.textContent='Utilisez Tab et Maj+Tab dans la page. Aucun caractère saisi n’est enregistré. Vérifiez aussi l’ordre et les actions manuellement.';
      document.addEventListener('keydown',handleKey,true);document.addEventListener('focusin',handleFocus,true);
      panel.hidden=true;launcher.hidden=false;launcher.textContent='Arrêter / voir le parcours clavier';
      launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true});
    }else{
      document.removeEventListener('keydown',handleKey,true);document.removeEventListener('focusin',handleFocus,true);
      labelLauncher();
      keyboardStatus.textContent=focusLog.length+' déplacement(s) clavier observé(s). Les indices détectés ne démontrent pas un focus conforme.';
      updateControls();
    }
  }
  launcher.addEventListener('click',()=>{launcher.setAttribute('aria-expanded','true');if(recording)toggleKeyboard();});
  function exportReport(){
    const safe=report?{findings:report.findings.map(({element,...rest})=>rest),counts:report.counts,partial:report.partial,viewport:report.viewport}:null;
    if(!report||busy)return;
    const data={date:new Date().toISOString(),standard:'WCAG 2.2 / RGAA 4.1.2 (repères)',renderMode:mode,readingProvider:provider,automated:safe,keyboard:focusLog,manual:reviews.map(({text,refs,select})=>({text,refs,status:select.value}))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=el('a','',{href:url,download:'dendrila-accessibilite-'+mode+'.json'});root.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function start(){ready=true;applyMode();labelLauncher();run();}
  updateControls();
  if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
}());
