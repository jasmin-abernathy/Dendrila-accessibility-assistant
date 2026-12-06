'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.DAA_PILOT_URL;
const id=process.env.DAA_ELEMENTOR_ID;
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850}});
    const frontend=base+'/?page_id='+id;
    // Elementor can redirect the first admin visit to its onboarding screen,
    // which has no admin toolbar. Authenticate, then verify the toolbar on the
    // actual public fixture, not on the intermediate setup screen.
    await page.goto(base+'/wp-login.php?redirect_to='+encodeURIComponent(frontend),{waitUntil:'domcontentloaded'});
    await page.locator('#user_login').fill('pilot');
    await page.locator('#user_pass').fill(process.env.DAA_PILOT_PASSWORD);
    await page.locator('#wp-submit').click({noWaitAfter:true});
    await page.waitForURL(url=>url.pathname!=='/wp-login.php',{waitUntil:'commit',timeout:60000});
    assert.ok((await page.context().cookies(base)).some(cookie=>cookie.name.startsWith('wordpress_logged_in_')),'WordPress login session established');
    await page.goto(frontend,{waitUntil:'domcontentloaded'});
    await page.locator('#wp-admin-bar-daa_render a').waitFor({state:'attached',timeout:20000});
    await page.locator('.elementor-element[data-id="e123abc"] #daa-elementor-unlabelled').waitFor({timeout:20000});
    const eye=page.locator('#daa-reading-eye');
    await eye.waitFor();
    const toolbar=page.locator('#wp-admin-bar-site-name');
    const barPalette=()=>toolbar.evaluate(e=>({background:getComputedStyle(e).backgroundColor,link:getComputedStyle(e.querySelector('a')).color,linkBackground:getComputedStyle(e.querySelector('a')).backgroundColor}));
    const originalBar=await barPalette();
    await eye.click();
    assert.equal(await eye.getAttribute('aria-pressed'),'true');
    assert.ok(await page.locator('#daa-elementor-unlabelled').isVisible(),'Elementor content remains usable');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#daa-reading-eye svg path')).stroke==='rgb(255, 255, 255)');
    assert.deepEqual(await barPalette(),originalBar,'WordPress admin bar palette is unchanged');
    assert.ok(await eye.locator('svg').isVisible(),'Eye remains visible on Elementor');
    await page.screenshot({path:'test-results/elementor-visitor.png'});
    const url=await page.locator('#wp-admin-bar-daa_render a').getAttribute('href');
    assert.ok(url.includes('daa_token='));
    await page.goto(url);
    assert.equal(await page.locator('#daa-reading-eye').count(),0,'Audit excludes visitor mode');
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null);
    const panel=page.locator('#daa-render-audit').locator('#panel');
    await panel.locator('#results article').first().waitFor({timeout:20000});
    const report=await page.evaluate(()=>window.DAAAudit.audit(document).findings.map(({element,...x})=>x));
    assert.ok(report.some(x=>x.rule==='field_label'&&x.locator==='#daa-elementor-unlabelled'&&x.source.includes('Elementor')&&x.source.includes('e123abc')),'Real Elementor HTML widget identified');
    await page.screenshot({path:'test-results/elementor-render.png'});
    await panel.locator('#mode-reading').click();
    await page.waitForFunction(()=>!Array.from(document.querySelector('#daa-render-audit').shadowRoot.querySelectorAll('button')).find(b=>b.textContent.includes('Exporter')).disabled);
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),'');
    assert.ok(await page.locator('#daa-elementor-unlabelled').isVisible());
    await page.screenshot({path:'test-results/elementor-audit-reading.png'});
    await panel.locator('#mode-original').click();
    await page.waitForFunction(()=>!Array.from(document.querySelector('#daa-render-audit').shadowRoot.querySelectorAll('button')).find(b=>b.textContent.includes('Exporter')).disabled);
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null);
    console.log('Elementor Free réel : DOM rendu, widget identifié, constat localisé OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
