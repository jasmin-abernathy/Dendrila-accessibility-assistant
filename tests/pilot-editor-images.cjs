'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const builderFrench=JSON.parse(fs.readFileSync(path.resolve('languages/dendrila-accessibility-assistant-fr_FR-daa-builder-guide.json'),'utf8')).locale_data.messages;
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850}});
    const base=process.env.DAA_PILOT_URL;
    await page.goto(base+'/wp-login.php?redirect_to='+encodeURIComponent(base+'/wp-admin/post-new.php'));
    await page.locator('#user_login').fill('pilot');
    await page.locator('#user_pass').fill(process.env.DAA_PILOT_PASSWORD);
    await page.locator('#wp-submit').click({noWaitAfter:true});
    await page.waitForURL(/wp-admin\/post-new.php/,{timeout:60000});
    await page.waitForFunction(()=>window.wp?.data?.select('core/block-editor')?.getBlocks&&window.wp?.blocks?.createBlock&&window.wp?.plugins?.getPlugin('daa-image-reminder'),null,{timeout:60000});
    await page.evaluate(()=>{
      wp.data.dispatch('core/editor').editPost({title:'Image reminder pilot'});
      wp.data.dispatch('core/block-editor').insertBlocks(wp.blocks.createBlock('core/image',{url:'https://example.test/fixture.png',alt:''}));
    });
    await page.getByText('1 image(s) à vérifier : renseignez les alternatives utiles', {exact:false}).first().waitFor({timeout:15000});
    await page.screenshot({path:'test-results/editor-image-reminder.png'});
    await page.evaluate(()=>{
      const b=wp.data.select('core/block-editor').getBlocks().find(b=>b.name==='core/image');
      wp.data.dispatch('core/block-editor').updateBlockAttributes(b.clientId,{alt:'Deux bénévoles plantent des tomates'});
    });
    await page.waitForFunction(()=>!wp.data.select('core/notices').getNotices().some(n=>n.id==='daa-image-advice'));
    for(const [kind,markup] of [
      ['elementor','<div id="elementor-panel"><div class="elementor-control elementor-control-image"><input name="image_alt" value=""></div></div>'],
      ['divi','<div class="et-fb-modal"><div class="et-fb-form__group"><label for="alt">Texte alternatif</label><input id="alt" name="alt" value=""></div></div>']
    ]){
      await page.goto('about:blank');
      await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">'+markup);
      // The fixture is outside WordPress, so assert the original English fallback first.
      await page.addScriptTag({path:path.resolve('assets/builder-guide.js')});
      await page.locator('.daa-builder-recap summary').click();
      assert.match(await page.locator('.daa-builder-recap').innerText(),/Publishing remains possible/);
      await page.goto('about:blank');
      await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">'+markup);
      // Emulate wp.i18n with the actual bundled French script catalog.
      await page.evaluate(catalog=>{window.wp={i18n:{__:(text)=>catalog[text]?.[0]||text}};},builderFrench);
      await page.addStyleTag({path:path.resolve('assets/builder-guide.css')});
      await page.addScriptTag({path:path.resolve('assets/builder-guide.js')});
      await page.locator('.daa-builder-recap summary').click();
      await page.locator('.daa-builder-hint').first().waitFor();
      assert.match(await page.locator('.daa-builder-recap').innerText(),/publication reste possible/);
      for(const width of [320,390,430,768,1280]){
        await page.setViewportSize({width,height:800});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow '+kind+' '+width);
        await page.screenshot({path:'test-results/editor-'+kind+'-'+width+'.png'});
      }
      if(kind==='divi'){
        assert.match(await page.locator('.daa-builder-hint').innerText(),/alternative vide/);
        await page.locator('#alt').fill('Portrait de jardinier');
        assert.doesNotMatch(await page.locator('.daa-builder-hint').innerText(),/À vérifier : alternative vide/);
      }
    }
    console.log('Gutenberg réel : ajout et correction ; interfaces reconnues Elementor et Divi sur fixtures : vérifiées');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
