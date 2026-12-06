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
  window.DAAReadingProvider={retro};
})();
