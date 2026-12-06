/* Native Retro integration: per-site preference, no replacement CSS or button. */
(function(){
  'use strict';
  const script=document.currentScript||document.getElementById('daa-retro-persistence-js');
  if(!script||!script.src)return;
  try{
    const site=new URL(script.src,document.baseURI).searchParams.get('daa_site');
    if(site&&/^[a-f0-9]{32}$/.test(site))window.DAAReadingProvider?.rememberRetro('daa-retro-reading-'+site);
  }catch(_){ /* Leave the native switch usable if the script URL is rewritten. */ }
})();
