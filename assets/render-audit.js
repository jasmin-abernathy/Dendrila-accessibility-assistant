/* Local, read-only browser checks. No request, storage, form values or page text exported. */
(function (global) {
  'use strict';
  const __ = globalThis.wp?.i18n?.__ || ((text) => text);
  const RULES = {
    image_alt: ['1.1.1','1.1',(__('Provide an alternative appropriate to the image’s purpose, or an empty alt if decorative.', 'dendrila-accessibility-assistant'))],
    image_filename: ['1.1.1','1.3',(__('Replace the file name with useful information.', 'dendrila-accessibility-assistant'))],
    control_name: ['4.1.2 / 2.4.4','6.1 / 7.1',(__('Give the button or link a descriptive name; check the announced name.', 'dendrila-accessibility-assistant'))],
    field_label: ['3.3.2 / 4.1.2','11.1',(__('Associate a label with the field via label and ID or an appropriate ARIA name.', 'dendrila-accessibility-assistant'))],
    field_visible_label: ['3.3.2','11.2',(__('Prefer a visible label and check that it matches the accessible name.', 'dendrila-accessibility-assistant'))],
    icon_control_label: ['3.3.2 / 4.1.2','11.2 / 11.1',(__('Check that the icon is understandable and the accessible name describes the control and its state.', 'dendrila-accessibility-assistant'))],
    group_label: ['1.3.1 / 3.3.2','11.5 / 11.6',(__('Group related choices in a fieldset with a legend or a named group.', 'dendrila-accessibility-assistant'))],
    aria_ref: ['4.1.2','7.1',(__('Fix missing or ambiguous ARIA references; check names, descriptions and relationships.', 'dendrila-accessibility-assistant'))],
    label_ref: ['1.3.1 / 3.3.2','11.1',(__('Associate the label with an existing labelable field and use a unique ID.', 'dendrila-accessibility-assistant'))],
    duplicate_id: ['4.1.2','8.2',(__('Check that IDs referenced by labels and ARIA are unique.', 'dendrila-accessibility-assistant'))],
    heading: ['1.3.1 / 2.4.6','9.1',(__('Check that the heading is informative and fits a logical hierarchy.', 'dendrila-accessibility-assistant'))],
    landmark: ['1.3.1 / 2.4.1','9.2 / 12.6',(__('Identify the main content and navigation regions.', 'dendrila-accessibility-assistant'))],
    skip: ['2.4.1','12.7',(__('Check for a keyboard-accessible way to jump directly to the main content.', 'dendrila-accessibility-assistant'))],
    lang: ['3.1.1','8.3',(__('Declare the primary language on the html element.', 'dendrila-accessibility-assistant'))],
    title: ['2.4.2','8.5 / 8.6',(__('Provide a descriptive page title.', 'dendrila-accessibility-assistant'))],
    frame: ['4.1.2','2.1 / 2.2',(__('Name the frame and check its content separately.', 'dendrila-accessibility-assistant'))],
    table: ['1.3.1','5.4 / 5.6 / 5.7',(__('Check associated headers and the data table’s label.', 'dendrila-accessibility-assistant'))],
    media: ['1.2.2','4.3',(__('Check for appropriate captions and other required alternatives.', 'dendrila-accessibility-assistant'))],
    contrast: ['1.4.3','3.2',(__('Increase text contrast against the effective background; check other states.', 'dendrila-accessibility-assistant'))],
    contrast_unknown: ['1.4.3','3.2',(__('Measure contrast manually on complex or uncertain backgrounds.', 'dendrila-accessibility-assistant'))],
    tabindex: ['2.4.3','12.8',(__('Avoid reordering focus with positive tabindex; check the logical order.', 'dendrila-accessibility-assistant'))],
    hidden_focus: ['2.1.1 / 4.1.2','7.1 / 12.8',(__('Do not make an element hidden from assistive technology focusable.', 'dendrila-accessibility-assistant'))],
    keyboard_role: ['2.1.1 / 4.1.2','7.1 / 7.3',(__('Prefer a native element or provide the expected focus and keyboard interactions.', 'dendrila-accessibility-assistant'))],
    focus: ['2.4.7 / 2.4.11','10.7',(__('Check for a visible, unobscured focus indicator.', 'dendrila-accessibility-assistant'))],
    reflow: ['1.4.10','10.11',(__('Check reflow at 320 CSS pixels without unnecessary horizontal scrolling.', 'dendrila-accessibility-assistant'))],
    target: ['2.5.8','',(__('Check for a target of at least 24 × 24 CSS pixels or sufficient spacing, subject to exceptions.', 'dendrila-accessibility-assistant'))]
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
    return (__('Page / theme', 'dendrila-accessibility-assistant'));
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
      else if(!partial.includes((__('Finding limit reached.', 'dendrila-accessibility-assistant'))))partial.push((__('Finding limit reached.', 'dendrila-accessibility-assistant')));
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
    if(!clean(doc.documentElement.lang))add('lang','problem',doc.documentElement,(__('Primary language is missing.', 'dendrila-accessibility-assistant')));
    if(!clean(doc.title))add('title','problem',doc.documentElement,(__('Empty page title.', 'dendrila-accessibility-assistant')));
    const body=doc.body;
    if(!body)return {findings,counts,partial:[(__('Document unavailable.', 'dendrila-accessibility-assistant'))],viewport:{width:win.innerWidth,height:win.innerHeight}};
    let lastHeading=0,mainCount=0,skipFound=false;
    const relationChecks=[];
    const width=doc.documentElement.clientWidth;
    const ids=new Map(),duplicateIds=new Set(),groups=new Map(),mainScrollers=new Set();
    const walker=doc.createTreeWalker(body,win.NodeFilter.SHOW_ELEMENT);
    let el;
    while((el=walker.nextNode())){
      if(ignored(el))continue;
      if(++counts.nodes>maxNodes){partial.push((__('Limit of', 'dendrila-accessibility-assistant')+' ')+maxNodes+(' '+__('elements reached.', 'dendrila-accessibility-assistant')));break;}
      if(el.shadowRoot){counts.shadowRoots++;} // Shadow-root internals need a distinct pass.
      if(el.id){
        if(ids.has(el.id)){duplicateIds.add(el.id);add('duplicate_id','review',el,(__('ID appears more than once.', 'dendrila-accessibility-assistant')));}
        else ids.set(el.id,el);
      }
      const hidden=ariaHidden(el),nativeDisabled=el.matches(':disabled');
      // ARIA-disabled does not automatically remove an element from the tab order.
      if(hidden&&!nativeDisabled&&el.tabIndex>=0&&rendered(el)){
        add('hidden_focus','review',el,(__('Tab stop candidate in an aria-hidden region', 'dendrila-accessibility-assistant'))+(visuallyPresent(el)?'':(' '+__('(visually hidden)', 'dendrila-accessibility-assistant')))+(__('. Confirm with the keyboard in this component state; aria-hidden does not remove focus.', 'dendrila-accessibility-assistant')));
      }
      if(!visuallyPresent(el))continue;
      const tag=el.localName,role=clean(el.getAttribute('role')).split(' ')[0];
      const isField=el.matches('input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]),select,textarea,[role="textbox"],[role="searchbox"],[role="combobox"],[role="slider"],[role="spinbutton"]');
      const control=el.matches('a[href],button,input[type="button"],input[type="submit"],input[type="reset"],input[type="image"],summary,[role="button"],[role="link"],[role="tab"],[role="checkbox"],[role="radio"],[role="switch"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="option"]');
      const disabled=el.matches(':disabled,[aria-disabled="true"]');
      if(!hidden){
        if(tag==='img'&&!['none','presentation'].includes(role)){
          if(!el.hasAttribute('alt')&&!clean(el.getAttribute('aria-label'))&&!clean(el.getAttribute('aria-labelledby')))add('image_alt','review',el,(__('Image without an explicit alternative detected.', 'dendrila-accessibility-assistant')));
          else if(/\.(jpe?g|png|gif|webp|svg|avif)$/i.test(clean(el.getAttribute('alt'))))add('image_filename','review',el,(__('Alternative resembles a file name.', 'dendrila-accessibility-assistant')));
        }
        if(isField&&!disabled){
          if(!name(el,true))add('field_label','review',el,(__('No accessible name detected by simple checks.', 'dendrila-accessibility-assistant')));
          else {
            const kind=labelKind(el);
            if(kind==='icon')add('icon_control_label','review',el,(__('Accessible name detected and possible graphic label; check that the icon and its state are understandable.', 'dendrila-accessibility-assistant')));
            else if(kind==='unknown')add('field_visible_label','review',el,(__('No visible textual or graphic label detected; check the presented label.', 'dendrila-accessibility-assistant')));
          }
        }
        if(control&&!disabled&&!name(el,false))add('control_name','review',el,(__('Accessible name not detected.', 'dendrila-accessibility-assistant')));
        if(el.matches('input[type="radio"],input[type="checkbox"]')&&el.name){
          const group=el.closest('fieldset,[role="group"],[role="radiogroup"]');
          const parent=group||el.form||body;
          let map=groups.get(parent);if(!map){map=new Map();groups.set(parent,map);}
          const key=el.type+':'+el.name; const list=map.get(key)||[];list.push(el);map.set(key,list);
        }
        if(/^h[1-6]$/.test(tag)||role==='heading'){
          const level=role==='heading'?Number(el.getAttribute('aria-level')):Number(tag.slice(1));
          if(!contentName(el)&&!name(el,false))add('heading','review',el,(__('Heading without a label detected.', 'dendrila-accessibility-assistant')));
          if(!level||level<1||level>6||lastHeading&&level>lastHeading+1)add('heading','review',el,(__('Heading level needs review in the structure.', 'dendrila-accessibility-assistant')));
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
          if(!clean(el.getAttribute('title'))&&!clean(el.getAttribute('aria-label'))&&!clean(el.getAttribute('aria-labelledby')))add('frame','review',el,(__('Frame has no apparent title.', 'dendrila-accessibility-assistant')));
        }
        if(tag==='table'&&role!=='presentation'&&role!=='none'&&!el.querySelector('th,[role="columnheader"],[role="rowheader"]'))add('table','review',el,(__('Table has no detected header; check whether it contains data or is used for layout.', 'dendrila-accessibility-assistant')));
        if(tag==='video'&&!el.querySelector('track[kind="captions"]'))add('media','review',el,(__('No caption track detected; check whether one is needed.', 'dendrila-accessibility-assistant')));
      }
      for(const attr of ['aria-labelledby','aria-describedby','aria-controls','aria-errormessage','aria-activedescendant','aria-details','aria-owns','aria-flowto']){
        const v=clean(el.getAttribute(attr));
        if(v)relationChecks.push({el,attr,refs:v.split(' ')});
      }
      if(!disabled){
        if(el.tabIndex>0)add('tabindex','review',el,(__('Positive tab order (', 'dendrila-accessibility-assistant'))+el.tabIndex+').');
        if(control&&!hidden&&el.tabIndex<0&&!el.matches('input,button,summary')&&!(tag==='a'&&el.hasAttribute('href')))add('keyboard_role','review',el,(__('Custom control outside tab order; check keyboard interaction, including composite groups.', 'dendrila-accessibility-assistant')));
        if((control||isField)&&!hidden){
          const r=el.getBoundingClientRect();
          // Screen-reader-only skip links may be clipped to 1px until focused.
          if(r.width>1&&r.height>1&&(r.width<24||r.height<24)&&!el.closest('p,li,label'))add('target','review',el,(__('Small target (', 'dendrila-accessibility-assistant'))+Math.round(r.width)+' × '+Math.round(r.height)+(' '+__('px); check spacing and exceptions.', 'dendrila-accessibility-assistant')));
        }
      }
      if(!disabled&&visibleBox(el)&&!el.matches('script,style,svg,option,textarea,input,select')&&Array.from(el.childNodes).some(n=>n.nodeType===3&&clean(n.nodeValue))){
        const value=contrast(el,style);
        if(value){
          counts.contrastTested++;
          if(value.ratio<value.limit)add('contrast','review',el,(__('Contrast calculated on solid background:', 'dendrila-accessibility-assistant')+' ')+value.ratio.toFixed(2)+(' '+__(': 1 (reference', 'dendrila-accessibility-assistant')+' ')+value.limit+(' '+__(': 1). Check exceptions and the actual background.', 'dendrila-accessibility-assistant')));
        }else{counts.contrastUnknown++;add('contrast_unknown','review',el,(__('Contrast of this text area is unknown: complex or transparent background, or a state that cannot be calculated reliably.', 'dendrila-accessibility-assistant')));}
      }
    }
    // Resolve relations after scanning IDs, including targets declared later in the DOM.
    // Outside the bounded pass, getElementById still detects missing references, but
    // ambiguity is only reported for duplicates actually visited.
    for(const {el,attr,refs} of relationChecks){
      if(attr==='for'){
        if(!el.control||duplicateIds.has(refs[0]))add('label_ref','review',el,(__('Label association is missing, unlabelable or ambiguous; check the intended field.', 'dendrila-accessibility-assistant')));
      }else if(refs.some(id=>!doc.getElementById(id))){
        add('aria_ref','review',el,(__('Reference', 'dendrila-accessibility-assistant')+' ')+attr+(' '+__('not resolved in this page state.', 'dendrila-accessibility-assistant')));
      }else if(refs.some(id=>duplicateIds.has(id))){
        add('aria_ref','review',el,(__('Reference', 'dendrila-accessibility-assistant')+' ')+attr+(' '+__('ambiguous: ID appears more than once.', 'dendrila-accessibility-assistant')));
      }
    }
    for(const map of groups.values())for(const list of map.values()){
      if(list.length<2)continue;
      const group=list[0].closest('fieldset,[role="group"],[role="radiogroup"]');
      const legend=group?.localName==='fieldset'?Array.from(group.children).find(child=>child.localName==='legend'):null;
      if(!group||!(name(group,true)||legend&&!hiddenNameNode(legend)&&contentName(legend)))add('group_label','review',list[0],(__('Choice group needs review: group label not detected.', 'dendrila-accessibility-assistant')));
    }
    if(mainCount!==1)add('landmark','review',body,(__('Number of visible main regions detected:', 'dendrila-accessibility-assistant')+' ')+mainCount+'.');
    if(!skipFound)add('skip','review',body,(__('No candidate skip link to the main region found before the content (other mechanisms may exist). Check with a keyboard.', 'dendrila-accessibility-assistant')));
    if(counts.frames)partial.push((__('Internal frame content not inspected; open and check separately.', 'dendrila-accessibility-assistant')));
    if(counts.shadowRoots)partial.push((__('Shadow DOM components: internal content not inspected.', 'dendrila-accessibility-assistant')));
    if(width<=330){
      if(Math.max(doc.documentElement.scrollWidth,body.scrollWidth)>width+2)add('reflow','review',body,(__('Horizontal scrolling detected at', 'dendrila-accessibility-assistant')+' ')+width+(' '+__('px; check exceptions.', 'dendrila-accessibility-assistant')));
      for(const container of mainScrollers)add('reflow','review',container,(__('Main content scrolls horizontally in its container at', 'dendrila-accessibility-assistant')+' ')+width+(' '+__('px; check exceptions.', 'dendrila-accessibility-assistant')));
    }
    if(width>330)partial.push((__('Reflow at 320 px was not tested at this width.', 'dendrila-accessibility-assistant')));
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
