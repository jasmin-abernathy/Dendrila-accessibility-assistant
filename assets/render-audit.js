/* Local, read-only browser checks. No request, storage, form values or page text exported. */
(function (global) {
  'use strict';
  const RULES = {
    image_alt: ['1.1.1','1.1','Renseigner une alternative adaptée à l’usage, ou alt vide si décorative.'],
    image_filename: ['1.1.1','1.3','Remplacer le nom de fichier par l’information utile.'],
    control_name: ['4.1.2 / 2.4.4','6.1 / 7.1','Donner un nom explicite au bouton ou au lien ; vérifier le nom annoncé.'],
    field_label: ['3.3.2 / 4.1.2','11.1','Associer une étiquette au champ, via label et id ou un nom ARIA pertinent.'],
    field_visible_label: ['3.3.2','11.2','Préférer un libellé visible et vérifier la concordance avec le nom accessible.'],
    icon_control_label: ['3.3.2 / 4.1.2','11.2 / 11.1','Vérifier que le pictogramme est compréhensible et que le nom accessible décrit le contrôle et son état.'],
    group_label: ['1.3.1 / 3.3.2','11.5 / 11.6','Regrouper les choix liés dans un fieldset avec legend ou un groupe nommé.'],
    aria_ref: ['4.1.2','7.1','Corriger les références ARIA inexistantes ou ambiguës ; vérifier le nom, les descriptions et les relations.'],
    label_ref: ['1.3.1 / 3.3.2','11.1','Associer le libellé à un champ étiquetable existant et utiliser un identifiant unique.'],
    duplicate_id: ['4.1.2','8.2','Vérifier que les identifiants référencés par les labels et ARIA sont uniques.'],
    heading: ['1.3.1 / 2.4.6','9.1','Vérifier que le titre est informatif et s’insère dans une hiérarchie logique.'],
    landmark: ['1.3.1 / 2.4.1','9.2 / 12.6','Identifier le contenu principal et les zones de navigation.'],
    skip: ['2.4.1','12.7','Vérifier un moyen clavier de rejoindre directement le contenu principal.'],
    lang: ['3.1.1','8.3','Déclarer la langue principale sur html.'],
    title: ['2.4.2','8.5 / 8.6','Renseigner un titre de page descriptif.'],
    frame: ['4.1.2','2.1 / 2.2','Nommer le cadre et vérifier son contenu séparément.'],
    table: ['1.3.1','5.4 / 5.6 / 5.7','Vérifier les en-têtes associés et l’intitulé du tableau de données.'],
    media: ['1.2.2','4.3','Vérifier la présence de sous-titres appropriés et les autres alternatives requises.'],
    contrast: ['1.4.3','3.2','Augmenter le contraste du texte par rapport au fond effectif ; contrôler les autres états.'],
    contrast_unknown: ['1.4.3','3.2','Mesurer manuellement le contraste sur les fonds complexes ou non déterminés.'],
    tabindex: ['2.4.3','12.8','Éviter de réordonner le focus avec tabindex positif ; vérifier l’ordre logique.'],
    hidden_focus: ['2.1.1 / 4.1.2','7.1 / 12.8','Ne pas rendre focalisable un élément masqué aux aides techniques.'],
    keyboard_role: ['2.1.1 / 4.1.2','7.1 / 7.3','Préférer un élément natif ou assurer le focus et les interactions clavier attendues.'],
    focus: ['2.4.7 / 2.4.11','10.7','Vérifier un indicateur de focus perceptible et non masqué.'],
    reflow: ['1.4.10','10.11','Vérifier la redistribution à 320 pixels CSS sans défilement horizontal injustifié.'],
    target: ['2.5.8','','Vérifier une cible d’au moins 24 × 24 pixels CSS ou un espacement suffisant, hors exceptions.']
  };
  const clean = value => String(value || '').replace(/\s+/g,' ').trim();
  const bounded = (value, n=100) => clean(value).slice(0,n);
  const cssEscape = value => global.CSS && global.CSS.escape ? global.CSS.escape(value) : String(value).replace(/[^a-z0-9_-]/gi,'_');
  function locator(el) {
    if (!el || el.nodeType !== 1) return 'document';
    const doc=el.ownerDocument,parts=[];
    let node=el;
    while(node&&node.nodeType===1){
      if(node.id&&node.id.length<=80){
        const id='#'+cssEscape(node.id);
        try{
          if(doc.querySelectorAll(id).length===1){
            const candidate=[id,...parts].join(' > ');
            const found=doc.querySelectorAll(candidate);
            if(found.length===1&&found[0]===el)return candidate;
          }
        }catch(_){}
      }
      let i=1,prev=node;
      while((prev=prev.previousElementSibling)){if(prev.localName===node.localName)++i;}
      parts.unshift(cssEscape(node.localName)+':nth-of-type('+i+')');
      node=node.parentElement;
    }
    return parts.join(' > ');
  }
  function context(el) {
    const widget=el && el.closest && el.closest('.elementor-element[data-id]');
    if (widget) return 'Elementor · ' + bounded(widget.getAttribute('data-widget_type') || 'widget',50) + ' #' + bounded(widget.getAttribute('data-id'),40);
    const divi=el && el.closest && el.closest('.et_pb_module, [class*="et_pb_contact_field"], [class*="et_pb_button_"]');
    if (divi) return 'Divi · ' + bounded(Array.from(divi.classList).filter(x=>/^et_pb_[a-z0-9_]+$/.test(x)).slice(0,3).join(' '),100);
    const block=el && el.closest && el.closest('[data-block], [class*="wp-block-"]');
    if (block) return 'WordPress · ' + bounded(Array.from(block.classList).find(x=>x.startsWith('wp-block-')) || block.localName);
    return 'Page / thème';
  }
  function issue(rule, severity, el, detail) {
    const r=RULES[rule];
    return {rule,severity,locator:locator(el),source:context(el),detail,help:r[2],wcag:r[0],rgaa:r[1],element:el};
  }
  function parseColor(s) {
    const m=/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i.exec(s || '');
    if (!m) return null;
    const c=[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]];
    return c.every(Number.isFinite)&&c.slice(0,3).every(x=>x>=0&&x<=255)&&c[3]>=0&&c[3]<=1?c:null;
  }
  function composite(fg,bg) {
    const a=fg[3]+bg[3]*(1-fg[3]);
    if (a===0) return [0,0,0,0];
    return [0,1,2].map(i=>(fg[i]*fg[3]+bg[i]*bg[3]*(1-fg[3]))/a).concat(a);
  }
  function luminance(c) {
    const l=c.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
    return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2];
  }
  function ratio(a,b) {const l=luminance(a),r=luminance(b);return (Math.max(l,r)+0.05)/(Math.min(l,r)+0.05);}
  function contrast(el,style) {
    let bg=[0,0,0,0],node=el;
    const fg=parseColor(style(el).color);
    if (!fg) return null;
    let opaque=false;
    // A solid foreground background hides ancestor images; opacity/filter on any ancestor remains uncertain.
    while(node) {
      const c=style(node);
      if (+c.opacity!==1 || c.filter!=='none' || c.mixBlendMode!=='normal' || (c.backdropFilter && c.backdropFilter!=='none')) return null;
      if (!opaque) {
        if (c.backgroundImage!=='none') return null;
        const col=parseColor(c.backgroundColor);
        if (!col) return null;
        bg=composite(bg,col);
        opaque=bg[3]>=0.99999;
      }
      node=node.parentElement;
    }
    // Browser canvas may be light or dark depending on system/color-scheme. No guess.
    if (!opaque) return null;
    if (style(el).textShadow!=='none' || style(el).webkitTextFillColor && style(el).webkitTextFillColor!==style(el).color) return null;
    const c=style(el),size=parseFloat(c.fontSize),weight=parseInt(c.fontWeight,10);
    if (!Number.isFinite(size)) return null;
    const limit=size>=24 || (size>=18.6667 && weight>=700)?3:4.5;
    return {ratio:ratio(composite(fg,bg),bg),limit};
  }
  function audit(doc, options={}) {
    const win=doc.defaultView, maxNodes=options.maxNodes||6000,maxIssues=options.maxIssues||300;
    const findings=[],counts={nodes:0,contrastTested:0,contrastUnknown:0,frames:0,shadowRoots:0}, partial=[];
    const ignored=el=>!!(el&&el.closest&&el.closest('#wpadminbar,#daa-render-audit'));
    const styles=new WeakMap(),style=el=>{if(!styles.has(el))styles.set(el,win.getComputedStyle(el));return styles.get(el);};
    function rendered(el){
      if(ignored(el)||el.closest('[hidden],[inert]')||!el.getClientRects().length)return false;
      const s=style(el);
      if(s.visibility==='hidden'||s.visibility==='collapse')return false;
      for(let node=el.parentElement;node;node=node.parentElement){
        if(style(node).contentVisibility==='hidden')return false;
        if(node.localName==='details'&&!node.open){
          const summary=Array.from(node.children).find(child=>child.localName==='summary');
          if(!summary||!summary.contains(el))return false;
        }
      }
      return true;
    }
    const visuallyPresent=el=>{
      if(!rendered(el))return false;
      for(let node=el;node;node=node.parentElement)if(Number(style(node).opacity)===0)return false;
      return true;
    };
    function visibleBox(el){
      if(!visuallyPresent(el))return false;
      const r=el.getBoundingClientRect(),s=style(el);
      return r.width>1&&r.height>1&&s.clip!=='rect(0px, 0px, 0px, 0px)'&&!/^inset\(50%/.test(s.clipPath||'');
    }
    function visibleText(el){
      if(!el||ariaHidden(el))return false;
      const walker=doc.createTreeWalker(el,win.NodeFilter.SHOW_TEXT);let node;
      while((node=walker.nextNode())){
        if(!clean(node.nodeValue)||!node.parentElement||node.parentElement.closest('script,style,[aria-hidden="true"]')||!visibleBox(node.parentElement))continue;
        const range=doc.createRange();range.selectNodeContents(node);
        if(Array.from(range.getClientRects()).some(r=>r.width>1&&r.height>1))return true;
      }
      return false;
    }
    function graphicalLabel(el){
      if(!el)return false;
      if([el,...el.querySelectorAll('svg,img,[role="img"]')].some(node=>node.matches('svg,img,[role="img"]')&&visibleBox(node)))return true;
      if(!visibleBox(el))return false;
      if(style(el).backgroundImage!=='none')return true;
      return ['::before','::after'].some(pseudo=>{
        const s=win.getComputedStyle(el,pseudo);
        return s.display!=='none'&&s.visibility!=='hidden'&&(!['none','normal','""',"''"].includes(s.content)||s.backgroundImage!=='none');
      });
    }
    function labelKind(el){
      const labels=Array.from(el.labels||[]);
      const refs=clean(el.getAttribute('aria-labelledby')).split(' ').filter(Boolean).map(id=>doc.getElementById(id)).filter(Boolean);
      const candidates=[...labels,...refs];
      if(candidates.some(visibleText))return 'text';
      if(candidates.some(graphicalLabel))return 'icon';
      return 'unknown';
    }
    const ariaHidden=el=>!!el.closest('[aria-hidden="true"]');
    const add=(rule,severity,el,detail)=>{
      if(findings.length<maxIssues)findings.push(issue(rule,severity,el,detail));
      else if(!partial.includes('Plafond des observations atteint.'))partial.push('Plafond des observations atteint.');
    };
    // Conservative name heuristic, not the browser accessibility tree algorithm.
    function hiddenNameNode(el) {
      return el.matches('[aria-hidden="true"],[hidden]') ||
        style(el).display==='none'||['hidden','collapse'].includes(style(el).visibility);
    }
    function contentName(el, includeHidden=false) {
      let text='';
      for(const child of el.childNodes){
        if(child.nodeType===3) text+=' '+child.nodeValue;
        else if(child.nodeType===1&&!child.matches('script,style,input,select,textarea')&&(includeHidden||!hiddenNameNode(child))) {
          if(child.localName==='img')text+=' '+(child.getAttribute('aria-label')||child.getAttribute('alt')||'');
          else if(child.localName==='svg')text+=' '+(child.getAttribute('aria-label')||child.querySelector('title')?.textContent||'');
          else text+=' '+(child.getAttribute('aria-label')||contentName(child,includeHidden));
        }
      }
      return clean(text);
    }
    function name(el,field=false) {
      const refs=clean(el.getAttribute('aria-labelledby')).split(' ').filter(Boolean);
      const refName=refs.map(id=>{
        const target=doc.getElementById(id);
        if(!target)return '';
        let hiddenReference=false;
        for(let node=target;node;node=node.parentElement){
          if(hiddenNameNode(node)){hiddenReference=true;break;}
        }
        return target.getAttribute('aria-label')||target.getAttribute('alt')||contentName(target,hiddenReference);
      }).join(' ');
      if(clean(refName))return clean(refName);
      if(clean(el.getAttribute('aria-label')))return clean(el.getAttribute('aria-label'));
      if(el.labels&&Array.from(el.labels).some(l=>contentName(l)))return 'label';
      if(el.localName==='input'){
        const t=el.type;
        if(t==='image')return clean(el.getAttribute('alt'));
        if(t==='submit'||t==='reset')return el.hasAttribute('value')?clean(el.getAttribute('value')):'native';
        if(t==='button')return clean(el.getAttribute('value'));
      }
      if(!field&&contentName(el))return 'content';
      if(clean(el.getAttribute('title')))return 'title';
      return '';
    }
    if(!clean(doc.documentElement.lang))add('lang','problem',doc.documentElement,'Langue principale absente.');
    if(!clean(doc.title))add('title','problem',doc.documentElement,'Titre de page vide.');
    const body=doc.body;
    if(!body)return {findings,counts,partial:['Document non disponible.'],viewport:{width:win.innerWidth,height:win.innerHeight}};
    let lastHeading=0,mainCount=0,skipFound=false;
    const relationChecks=[];
    const width=doc.documentElement.clientWidth;
    const ids=new Map(),duplicateIds=new Set(),groups=new Map(),mainScrollers=new Set();
    const walker=doc.createTreeWalker(body,win.NodeFilter.SHOW_ELEMENT);
    let el;
    while((el=walker.nextNode())){
      if(ignored(el))continue;
      if(++counts.nodes>maxNodes){partial.push('Plafond de '+maxNodes+' éléments atteint.');break;}
      if(el.shadowRoot){counts.shadowRoots++;} // Shadow-root internals need a distinct pass.
      if(el.id){
        if(ids.has(el.id)){duplicateIds.add(el.id);add('duplicate_id','review',el,'Identifiant présent plusieurs fois.');}
        else ids.set(el.id,el);
      }
      const hidden=ariaHidden(el),nativeDisabled=el.matches(':disabled');
      // ARIA-disabled does not automatically remove an element from the tab order.
      if(hidden&&!nativeDisabled&&el.tabIndex>=0&&rendered(el)){
        add('hidden_focus','review',el,'Candidat à la tabulation dans une zone aria-hidden'+(visuallyPresent(el)?'':' (visuellement masqué)')+'. Confirmer au clavier dans cet état du composant ; aria-hidden ne retire pas le focus.');
      }
      if(!visuallyPresent(el))continue;
      const tag=el.localName,role=clean(el.getAttribute('role')).split(' ')[0];
      const isField=el.matches('input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]),select,textarea,[role="textbox"],[role="searchbox"],[role="combobox"],[role="slider"],[role="spinbutton"]');
      const control=el.matches('a[href],button,input[type="button"],input[type="submit"],input[type="reset"],input[type="image"],summary,[role="button"],[role="link"],[role="tab"],[role="checkbox"],[role="radio"],[role="switch"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="option"]');
      const disabled=el.matches(':disabled,[aria-disabled="true"]');
      if(!hidden){
        if(tag==='img'&&!['none','presentation'].includes(role)){
          if(!el.hasAttribute('alt')&&!clean(el.getAttribute('aria-label'))&&!clean(el.getAttribute('aria-labelledby')))add('image_alt','review',el,'Image sans alternative explicite détectée.');
          else if(/\.(jpe?g|png|gif|webp|svg|avif)$/i.test(clean(el.getAttribute('alt'))))add('image_filename','review',el,'Alternative ressemblant à un fichier.');
        }
        if(isField&&!disabled){
          if(!name(el,true))add('field_label','review',el,'Aucun nom accessible détecté par les contrôles simples.');
          else {
            const kind=labelKind(el);
            if(kind==='icon')add('icon_control_label','review',el,'Nom accessible repéré et étiquette graphique possible ; vérifier la compréhension du pictogramme et de son état.');
            else if(kind==='unknown')add('field_visible_label','review',el,'Aucun libellé visuel textuel ou graphique repéré ; vérifier le libellé présenté.');
          }
        }
        if(control&&!disabled&&!name(el,false))add('control_name','review',el,'Nom accessible non repéré.');
        if(el.matches('input[type="radio"],input[type="checkbox"]')&&el.name){
          const group=el.closest('fieldset,[role="group"],[role="radiogroup"]');
          const parent=group||el.form||body;
          let map=groups.get(parent);if(!map){map=new Map();groups.set(parent,map);}
          const key=el.type+':'+el.name; const list=map.get(key)||[];list.push(el);map.set(key,list);
        }
        if(/^h[1-6]$/.test(tag)||role==='heading'){
          const level=role==='heading'?Number(el.getAttribute('aria-level')):Number(tag.slice(1));
          if(!contentName(el)&&!name(el,false))add('heading','review',el,'Titre sans intitulé détecté.');
          if(!level||level<1||level>6||lastHeading&&level>lastHeading+1)add('heading','review',el,'Niveau de titre à vérifier dans la structure.');
          if(level>=1&&level<=6)lastHeading=level;
        }
        if(tag==='main'||role==='main'){
          mainCount++;
          if(width<=330){
            for(let container=el;container&&container!==body;container=container.parentElement){
              if(container.clientWidth>0&&container.scrollWidth>container.clientWidth+2&&['auto','scroll'].includes(style(container).overflowX)){
                mainScrollers.add(container);
                break;
              }
            }
          }
        }
        if(tag==='label'&&el.hasAttribute('for')){
          relationChecks.push({el,attr:'for',refs:[el.getAttribute('for')]});
        }
        // A table of contents or footer link to the main area is not evidence of a bypass link.
        // Clipped links that become visible on focus remain candidates.
        if(tag==='a'&&el.tabIndex>=0&&name(el,false)&&!el.closest('main,[role="main"],footer,[role="contentinfo"]')){
          const href=el.getAttribute('href')||'';
          if(href.startsWith('#')&&href.length>1){
            try{const target=doc.getElementById(decodeURIComponent(href.slice(1)));if(target&&rendered(target)&&!ariaHidden(target)&&(el.compareDocumentPosition(target)&win.Node.DOCUMENT_POSITION_FOLLOWING)&&(target.matches('main,[role="main"]')||target.closest('main,[role="main"]')))skipFound=true;}catch(_){}
          }
        }
        if(tag==='iframe'){
          counts.frames++;
          if(!clean(el.getAttribute('title'))&&!clean(el.getAttribute('aria-label'))&&!clean(el.getAttribute('aria-labelledby')))add('frame','review',el,'Cadre sans intitulé apparent.');
        }
        if(tag==='table'&&role!=='presentation'&&role!=='none'&&!el.querySelector('th,[role="columnheader"],[role="rowheader"]'))add('table','review',el,'Tableau sans en-tête repéré ; vérifier s’il s’agit de données ou de mise en page.');
        if(tag==='video'&&!el.querySelector('track[kind="captions"]'))add('media','review',el,'Aucune piste de sous-titres détectée ; vérifier si nécessaire.');
      }
      for(const attr of ['aria-labelledby','aria-describedby','aria-controls','aria-errormessage','aria-activedescendant','aria-details','aria-owns','aria-flowto']){
        const v=clean(el.getAttribute(attr));
        if(v)relationChecks.push({el,attr,refs:v.split(' ')});
      }
      if(!disabled){
        if(el.tabIndex>0)add('tabindex','review',el,'Ordre de tabulation positif ('+el.tabIndex+').');
        if(control&&!hidden&&el.tabIndex<0&&!el.matches('input,button,summary')&&!(tag==='a'&&el.hasAttribute('href')))add('keyboard_role','review',el,'Contrôle personnalisé hors tabulation ; vérifier le clavier, y compris les groupes composites.');
        if((control||isField)&&!hidden){
          const r=el.getBoundingClientRect();
          // Screen-reader-only skip links may be clipped to 1px until focused.
          if(r.width>1&&r.height>1&&(r.width<24||r.height<24)&&!el.closest('p,li,label'))add('target','review',el,'Petite cible ('+Math.round(r.width)+' × '+Math.round(r.height)+' px) ; vérifier espacement et exceptions.');
        }
      }
      if(!disabled&&visibleBox(el)&&!el.matches('script,style,svg,option,textarea,input,select')&&Array.from(el.childNodes).some(n=>n.nodeType===3&&clean(n.nodeValue))){
        const value=contrast(el,style);
        if(value){
          counts.contrastTested++;
          if(value.ratio<value.limit)add('contrast','review',el,'Contraste calculé sur fond uni : '+value.ratio.toFixed(2)+' : 1 (repère '+value.limit+' : 1). Vérifier les exceptions et le fond réel.');
        }else{counts.contrastUnknown++;add('contrast_unknown','review',el,'Contraste de cette zone de texte indéterminé : fond complexe, transparent ou état non calculable avec prudence.');}
      }
    }
    // Resolve relations after scanning IDs, including targets declared later in the DOM.
    // Outside the bounded pass, getElementById still detects missing references, but
    // ambiguity is only reported for duplicates actually visited.
    for(const {el,attr,refs} of relationChecks){
      if(attr==='for'){
        if(!el.control||duplicateIds.has(refs[0]))add('label_ref','review',el,'Association du libellé absente, non étiquetable ou ambiguë ; vérifier le champ visé.');
      }else if(refs.some(id=>!doc.getElementById(id))){
        add('aria_ref','review',el,'Référence '+attr+' non résolue dans cet état de la page.');
      }else if(refs.some(id=>duplicateIds.has(id))){
        add('aria_ref','review',el,'Référence '+attr+' ambiguë : identifiant présent plusieurs fois.');
      }
    }
    for(const map of groups.values())for(const list of map.values()){
      if(list.length<2)continue;
      const group=list[0].closest('fieldset,[role="group"],[role="radiogroup"]');
      const legend=group?.localName==='fieldset'?Array.from(group.children).find(child=>child.localName==='legend'):null;
      if(!group||!(name(group,true)||legend&&!hiddenNameNode(legend)&&contentName(legend)))add('group_label','review',list[0],'Groupe de choix à vérifier : intitulé de groupe non repéré.');
    }
    if(mainCount!==1)add('landmark','review',body,'Nombre de zones principales visibles repérées : '+mainCount+'.');
    if(!skipFound)add('skip','review',body,'Lien d’évitement candidat vers la zone principale non repéré avant le contenu (d’autres mécanismes peuvent exister). Vérifier au clavier.');
    if(counts.frames)partial.push('Contenu interne des cadres non inspecté ; ouvrir et vérifier séparément.');
    if(counts.shadowRoots)partial.push('Composants Shadow DOM : contenu interne non inspecté.');
    if(width<=330){
      if(Math.max(doc.documentElement.scrollWidth,body.scrollWidth)>width+2)add('reflow','review',body,'Défilement horizontal détecté à '+width+' px ; contrôler les exceptions.');
      for(const container of mainScrollers)add('reflow','review',container,'Le contenu principal défile horizontalement dans son conteneur à '+width+' px ; contrôler les exceptions.');
    }
    if(width>330)partial.push('Redistribution à 320 px non testée à cette largeur.');
    return {findings,counts,partial,viewport:{width,height:win.innerHeight}};
  }
  function focusSignature(el) {
    const s=el.ownerDocument.defaultView.getComputedStyle(el);
    return [s.outlineStyle,s.outlineWidth,s.outlineColor,s.boxShadow,s.borderTopColor,s.borderRightColor,s.borderBottomColor,s.borderLeftColor,s.backgroundColor,s.color,s.textDecorationLine].join('|');
  }
  function assessFocus(el,before) {
    const win=el.ownerDocument.defaultView,s=win.getComputedStyle(el),r=el.getBoundingClientRect();
    const styleCue=s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0&&(!parseColor(s.outlineColor)||parseColor(s.outlineColor)[3]>0) || s.boxShadow!=='none';
    const changed=before!==null&&before!==focusSignature(el);
    const x=Math.max(0,Math.min(win.innerWidth-1,(r.left+r.right)/2)),y=Math.max(0,Math.min(win.innerHeight-1,(r.top+r.bottom)/2));
    const top=el.ownerDocument.elementFromPoint(x,y);
    const blocked=r.bottom<=0||r.top>=win.innerHeight||r.right<=0||r.left>=win.innerWidth||!!(top&&!el.contains(top)&&!top.contains(el));
    return {locator:locator(el),source:context(el),cue:!!(before===null?styleCue:changed),blocked,hiddenFromAT:!!el.closest('[aria-hidden="true"]')};
  }
  const api={audit,parseColor,composite,luminance,ratio,contrast,focusSignature,assessFocus,locator,context,RULES};
  global.DAAAudit=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
