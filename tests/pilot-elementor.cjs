'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.DAA_PILOT_URL;
const id=process.env.DAA_ELEMENTOR_ID;
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850}});
    await page.goto(base+'/wp-login.php');
    await page.locator('#user_login').fill('pilot');
    await page.locator('#user_pass').fill(process.env.DAA_PILOT_PASSWORD);
    await page.locator('#wp-submit').click();
    await page.waitForURL(/wp-admin/);
    await page.goto(base+'/?page_id='+id);
    await page.locator('.elementor-element[data-id="e123abc"] #daa-elementor-unlabelled').waitFor({timeout:20000});
    const url=await page.locator('#wp-admin-bar-daa_render a').getAttribute('href');
    assert.ok(url.includes('daa_token='));
    await page.goto(url);
    const panel=page.locator('#daa-render-audit').locator('#panel');
    await panel.locator('#results article').first().waitFor({timeout:20000});
    const report=await page.evaluate(()=>window.DAAAudit.audit(document).findings.map(({element,...x})=>x));
    assert.ok(report.some(x=>x.rule==='field_label'&&x.locator==='#daa-elementor-unlabelled'&&x.source.includes('Elementor')&&x.source.includes('e123abc')),'Real Elementor HTML widget identified');
    await page.screenshot({path:'test-results/elementor-render.png'});
    console.log('Elementor Free réel : DOM rendu, widget identifié, constat localisé OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
