'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.DAA_PILOT_URL||'http://127.0.0.1:8765';
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850}});
    for(const width of [320,390,430,768,1280]){
      await page.setViewportSize({width,height:850});
      await page.goto(base+'/');
      const eye=page.locator('#daa-reading-eye');
      await eye.waitFor();
      if(await eye.getAttribute('aria-pressed')==='false')await eye.click();
      await page.waitForFunction(()=>document.documentElement.hasAttribute('data-daa-readable'));
      const card=page.locator('main.site-main > .page-content > article.post').first();
      await card.waitFor();
      assert.equal(await card.evaluate(e=>getComputedStyle(e).borderInlineStartWidth),'4px','Hello archive accent border');
      assert.equal(await page.locator('header.site-header').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(232, 241, 235)');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Hello archive fits '+width);
      await page.screenshot({path:'test-results/hello-reading-'+width+'.png',fullPage:true});
      await eye.click();
      assert.notEqual(await card.evaluate(e=>getComputedStyle(e).borderInlineStartWidth),'4px','Normal presentation restored');
      await page.goto(base+'/?post_type=tribe_events');
      await eye.waitFor();
      await eye.click();
      const date=page.locator('.tribe-events-c-top-bar__datepicker-button').first();
      await date.waitFor();
      const icons=await page.evaluate(()=>{
        const selector='.tribe-events :is(.tribe-events-c-events-bar__search-button,.tribe-events-c-view-selector__button,.tribe-events-c-top-bar__datepicker-button)';
        return [...document.querySelectorAll(selector)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible').flatMap(e=>{
          const color=getComputedStyle(e).color;
          return [...e.querySelectorAll('svg[aria-hidden="true"] path')].filter(p=>p.getClientRects().length&&!p.closest('defs,clipPath,mask')).map(p=>({name:e.className,color,fill:getComputedStyle(p).fill}));
        });
      });
      assert.ok(icons.length>0,'Calendar has visible painted icons at '+width);
      for(const icon of icons)assert.equal(icon.fill,icon.color,'Calendar icon contrasts: '+icon.name+' at '+width);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Calendar fits '+width);
      await page.screenshot({path:'test-results/events-reading-'+width+'.png',fullPage:true});
      await eye.click();
      assert.equal(await page.locator('[data-daa-command-icon]').count(),0,'Turning off mode removes icon paint markers');
    }
    console.log('Hello Elementor archive and The Events Calendar real rendering at five widths OK');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
