/* Explicit integration with Dendrila Retro's native CSS-only reading switch. */
(function(){
  'use strict';
  function retro(){
    const node=document.getElementById('retro-layout-accessible');
    if(!node||!node.matches('input[type="checkbox"]')||node.disabled||node.closest('[hidden],[inert],[aria-hidden="true"]'))return null;
    const label=Array.from(node.labels||[]).find(l=>l.classList.contains('retro-layout-switch')||l.querySelector('svg.retro-layout-eye'));
    if(!label||label.closest('[hidden],[inert],[aria-hidden="true"]')||!label.getClientRects().length)return null;
    const style=getComputedStyle(label);
    if(style.visibility==='hidden'||style.visibility==='collapse')return null;
    return node;
  }
  const iconSelector='header :is(.wp-block-navigation__responsive-container-open,.wc-block-mini-cart__button,.wc-block-customer-account a,.wp-block-woocommerce-customer-account a)';
  const ctaSelector='a:is([role="button"],.button,.btn,.wp-block-button__link,.wp-element-button,.elementor-button,.et_pb_button,.add_to_cart_button,.wc-block-components-product-button__button)';
  let observer=null,frame=0;
  function visibleText(control){
    const walk=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);let node;
    while((node=walk.nextNode())){
      if(!node.nodeValue.trim()||!node.parentElement||node.parentElement.closest('svg,[aria-hidden="true"],.screen-reader-text,.screen-reader-only,.sr-only,.visually-hidden'))continue;
      const style=getComputedStyle(node.parentElement);
      if(style.display==='none'||style.visibility==='hidden')continue;
      const range=document.createRange();range.selectNodeContents(node);
      if(Array.from(range.getClientRects()).some(r=>r.width>1&&r.height>1))return true;
    }
    return false;
  }
  const commandSelector='button:not(#daa-reading-eye),'+ctaSelector+',.tribe-events a.tribe-events-c-top-bar__nav-link,header :is(.wc-block-customer-account a,.wp-block-woocommerce-customer-account a)';
  const paintedShape='path,circle,ellipse,rect,line,polyline,polygon,use';
  const iconMarks='[data-daa-command-icon],[data-daa-icon-fill],[data-daa-icon-stroke]';
  function clearIconMarks(){
    document.querySelectorAll(iconMarks).forEach(node=>{
      node.removeAttribute('data-daa-command-icon');
      node.removeAttribute('data-daa-icon-fill');
      node.removeAttribute('data-daa-icon-stroke');
    });
  }
  function refreshIcons(){
    clearIconMarks();
    for(const control of document.querySelectorAll(commandSelector)){
      if(control.closest('#wpadminbar,#daa-render-audit')||!control.getClientRects().length)continue;
      for(const svg of control.querySelectorAll('svg[aria-hidden="true"]')){
        // Only ordinary monochrome icons, never artwork or gradient paints.
        const items=[],paints=new Set();let complex=false;
        for(const shape of svg.querySelectorAll(paintedShape)){
          if(shape.closest('defs,clipPath,mask,pattern,marker,symbol'))continue;
          const style=getComputedStyle(shape);
          const paint=(value,opacity)=>{
            if(value==='none'||value==='transparent'||Number(opacity)===0)return false;
            if(!/^rgba?\(/.test(value)){complex=true;return false;}
            paints.add(value);return true;
          };
          const fill=paint(style.fill,style.fillOpacity),stroke=paint(style.stroke,style.strokeOpacity);
          items.push({shape,fill,stroke});
        }
        if(complex||paints.size!==1)continue;
        svg.setAttribute('data-daa-command-icon','');
        for(const {shape,fill,stroke} of items){
          if(fill)shape.setAttribute('data-daa-icon-fill','');
          if(stroke)shape.setAttribute('data-daa-icon-stroke','');
        }
      }
    }
  }
  // Derive only a safe palette category from explicit solid Gutenberg colours.
  // Never reuse arbitrary site colours as reading-mode foreground/background.
  function refreshTones(){
    document.querySelectorAll('[data-daa-tone]').forEach(node=>node.removeAttribute('data-daa-tone'));
    for(const node of document.querySelectorAll('main :is(.wp-block-group,.wp-block-column).has-background,.entry-content :is(.wp-block-group,.wp-block-column).has-background,.wp-block-post-content :is(.wp-block-group,.wp-block-column).has-background')){
      const rgb=node.style.backgroundColor.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
      if(!rgb)continue;
      const [r,g,b]=rgb.slice(1).map(Number);
      const max=Math.max(r,g,b),min=Math.min(r,g,b);
      const tone=max<125?'dark':max-min<15?'neutral':r>b&&r>=g?'warm':b>g&&b>=r?'cool':'green';
      node.setAttribute('data-daa-tone',tone);
    }
  }
  function refresh(){
    frame=0;
    if(!document.documentElement.hasAttribute('data-daa-readable'))return;
    refreshIcons();
    refreshTones();
    for(const node of document.querySelectorAll(iconSelector)){
      node.toggleAttribute('data-daa-icon-label',Boolean(node.getAttribute('aria-label')?.trim()&&!visibleText(node)));
    }
    // Remove our marker first to examine the site's own computed display.
    // Never force visible an element that was not an inline, rendered CTA.
    for(const node of document.querySelectorAll(ctaSelector)){
      node.removeAttribute('data-daa-inline-cta');
      if(node.getClientRects().length&&getComputedStyle(node).display==='inline'){
        node.setAttribute('data-daa-inline-cta','');
      }
    }
  }
  function setReading(enabled){
    const root=document.documentElement;
    root.toggleAttribute('data-daa-readable',enabled);
    if(observer){observer.disconnect();observer=null;}
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(!enabled){
      clearIconMarks();
      document.querySelectorAll('[data-daa-tone]').forEach(node=>node.removeAttribute('data-daa-tone'));
      document.querySelectorAll('[data-daa-icon-label],[data-daa-inline-cta]').forEach(node=>{
        node.removeAttribute('data-daa-icon-label');node.removeAttribute('data-daa-inline-cta');
      });
      return;
    }
    refresh();
    observer=new MutationObserver(records=>{
      if(!records.some(record=>!record.target.closest?.('#daa-render-audit,#wpadminbar')))return;
      if(!frame)frame=requestAnimationFrame(refresh);
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','aria-label','aria-hidden','fill','stroke','disabled','aria-expanded','aria-pressed']});
  }
  // A native Retro checkbox is recreated by every WordPress page. Persist
  // only an explicit visitor choice, and keep the theme default if none exists.
  // This method is never initialized by the authenticated audit.
  function rememberRetro(key){
    if(document.querySelector('[data-retro-layout-persistent="true"]'))return false;
    const node=retro();
    if(!node||typeof key!=='string'||!/^daa-retro-reading-[a-f0-9]{32}$/.test(key))return false;
    if(node.dataset.daaRetroPersistence==='true')return true;
    const initial=node.defaultChecked;
    const restore=()=>{
      try{
        const saved=localStorage.getItem(key);
        node.checked=saved==='true'?true:saved==='false'?false:initial;
      }catch(_){ /* Native switch still works without storage. */ }
    };
    node.dataset.daaRetroPersistence='true';
    restore();
    node.addEventListener('change',()=>{
      try{localStorage.setItem(key,String(node.checked));}catch(_){}
    });
    window.addEventListener('storage',event=>{
      if(event.key===key||event.key===null)restore();
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
    return true;
  }
  window.DAAReadingProvider={retro,setReading,rememberRetro};
})();
