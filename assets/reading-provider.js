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
  function refresh(){
    frame=0;
    if(!document.documentElement.hasAttribute('data-daa-readable'))return;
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
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','aria-label','aria-hidden']});
  }
  window.DAAReadingProvider={retro,setReading};
})();
