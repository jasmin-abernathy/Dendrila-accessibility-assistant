'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const base=process.env.DAA_PILOT_URL||'http://127.0.0.1:8765';
const password=process.env.DAA_PILOT_PASSWORD||'daa-pilot-only-2026';
// Record the actual cascade and viewport before aborting a visual assertion.
// Keep diagnostic output restricted to synthetic pilot selectors and CSS properties.
async function readingStyles(page, selector) {
  return page.locator(selector).evaluate(el=>{
    const css=getComputedStyle(el), matches=[];
    const properties=['color','background','background-color','background-image','transition','transition-delay','transition-duration','outline','outline-style'];
    const walk=(rules, source, active=true)=>{
      for(const rule of rules){
        if(matches.length>=100) return;
        if(rule instanceof CSSMediaRule && !matchMedia(rule.conditionText).matches) continue;
        if(rule instanceof CSSSupportsRule && !CSS.supports(rule.conditionText)) continue;
        if(rule.selectorText && rule.style){
          try{
            if(el.matches(rule.selectorText)){
              const declarations=properties.flatMap(name=>{
                const value=rule.style.getPropertyValue(name);
                return value ? [{name,value,priority:rule.style.getPropertyPriority(name)}] : [];
              });
              if(declarations.length) matches.push({source,selector:rule.selectorText,declarations});
            }
          }catch(_){}
        }
        if(rule.cssRules) walk(rule.cssRules,source,active);
      }
    };
    const sheets=[];
    for(const sheet of document.styleSheets){
      const source=sheet.href||sheet.ownerNode?.id||'inline';
      sheets.push({source,disabled:sheet.disabled});
      if(sheet.disabled) continue;
      try{walk(sheet.cssRules,source);}catch(_){}
    }
    return {viewport:innerWidth,mode:document.documentElement.hasAttribute('data-daa-readable'),
      selector:el.id,inline:el.getAttribute('style'),color:css.color,background:css.backgroundColor,
      backgroundImage:css.backgroundImage,transition:css.transition,outline:css.outline,
      sheets,matches};
  });
}
async function assertReadingButton(page, selector, width) {
  // A state attribute can change before the browser finishes resolving styles.
  // Wait for the expected pair, not a fixed sleep or a weaker assertion.
  try{
    await page.waitForFunction(sel=>{
      const element=document.querySelector(sel);
      if(!element) return false;
      const style=getComputedStyle(element);
      return style.color==='rgb(255, 255, 255)' &&
        ['rgb(23, 61, 43)','rgb(11, 40, 27)'].includes(style.backgroundColor);
    },selector,{timeout:3000});
  }catch(error){
    const details=await readingStyles(page,selector);
    console.error('DAA_READING_CASCADE '+JSON.stringify(details));
    await fs.writeFile('test-results/visitor-cascade-'+width+'-'+details.selector+'.json',JSON.stringify(details,null,2));
    await page.screenshot({path:'test-results/visitor-failure-'+width+'.png',fullPage:true});
    throw new Error('Reading button '+selector+' at '+width+'px has '+details.color+' on '+details.background,{cause:error});
  }
}
// The synthetic WordPress instance may redirect to a slower first dashboard.
// Wait for the committed admin URL and then check the authenticated UI.
async function login(page, user, password, redirect) {
  await page.goto(base+'/wp-login.php?redirect_to='+encodeURIComponent(base+redirect),{waitUntil:'domcontentloaded'});
  await page.locator('#user_login').fill(user);
  await page.locator('#user_pass').fill(password);
  await page.locator('#wp-submit').click({noWaitAfter:true});
  try{
    await page.waitForURL(url=>url.pathname.startsWith('/wp-admin/'),{waitUntil:'commit',timeout:60000});
    await page.locator('#wpadminbar').waitFor({state:'attached',timeout:60000});
  }catch(error){
    const location=new URL(page.url());
    const message=await page.locator('#login_error,.login .message').allTextContents().catch(()=>[]);
    console.error('DAA_PILOT_LOGIN '+JSON.stringify({user,path:location.pathname,queryKeys:[...location.searchParams.keys()],message}));
    await page.screenshot({path:'test-results/login-'+user+'.png'}).catch(()=>{});
    throw error;
  }
}
async function main(){
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1280,height:850},acceptDownloads:true});
    const page=await context.newPage();
    await page.goto(base+'/?daa_render=1&daa_token=invalid');
    assert.equal(await page.locator('#daa-render-audit').count(),0,'Anonymous visitor has no audit panel');
    assert.equal(await page.locator('script[src*="render-audit.js"]').count(),0,'No audit script for anonymous visitor');
    assert.equal(await page.locator('#daa-reading-eye').count(),0,'Visitor mode is off by default');
    assert.equal(await page.locator('script[src*="visitor.js"]').count(),0,'No public visitor script when disabled');
    await login(page,'pilot',password,'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.getByRole('heading',{name:'Auditer la page réellement affichée'}).waitFor();
    const auditLink=await page.getByRole('link',{name:'Auditer l’accueil (nouvel onglet)'}).getAttribute('href');
    assert.ok(auditLink.includes('daa_token='));
    const settings=page.locator('form').filter({has:page.locator('#daa-visitor-position')});
    assert.ok(await settings.locator('input[name="_wpnonce"]').inputValue());
    const invalid=await page.request.post(base+'/wp-admin/admin-post.php',{form:{action:'daa_visitor_settings',daa_visitor_position:'left',_wpnonce:'invalid'}});
    assert.equal(invalid.status(),403,'Visitor setting requires nonce');
    await settings.locator('select').selectOption('left');
    await settings.getByRole('button',{name:'Enregistrer le mode de lecture'}).click();
    await page.getByText('Réglage du mode de lecture enregistré.').waitFor();
    assert.equal(await page.locator('#daa-visitor-position').inputValue(),'left');
    const anonymous=await browser.newContext({viewport:{width:390,height:820}});
    const reader=await anonymous.newPage();
    await reader.goto(base+'/');
    const eye=reader.locator('#daa-reading-eye');
    await eye.waitFor();
    assert.equal(await eye.getAttribute('aria-pressed'),'false');
    assert.equal(await eye.locator('svg').count(),1);
    const stylesheet=await reader.locator('link#daa-visitor-css').getAttribute('href');
    assert.ok(stylesheet&&stylesheet.includes('/assets/visitor.css'),'Visitor stylesheet URL is present');
    const styleResponse=await reader.request.get(stylesheet);
    assert.ok(styleResponse.ok(),'Visitor stylesheet HTTP status');
    assert.match(await styleResponse.text(),/data-daa-readable/,'Visitor stylesheet content is current');
    await reader.waitForFunction(()=>Array.from(document.styleSheets).some(sheet=>sheet.href&&sheet.href.includes('/assets/visitor.css')&&!sheet.disabled));
    const original=await reader.locator('#pilot-link').evaluate(e=>getComputedStyle(e).textDecorationLine);
    const normalText=await reader.locator('#pilot-contrast').evaluate(e=>getComputedStyle(e).color);
    const normalGradient=await reader.locator('#pilot-complex').evaluate(e=>getComputedStyle(e).backgroundImage);
    assert.ok(normalGradient.includes('gradient'));
    const diviRow=reader.locator('#pilot-divi-row');
    const diviOriginal=await diviRow.evaluate(e=>getComputedStyle(e).flexDirection);
    assert.equal(diviOriginal,'row');
    for(const width of [320,390,430,768,1280]){
      await reader.setViewportSize({width,height:820});
      await eye.focus();
      await reader.keyboard.press('Space');
      assert.equal(await eye.getAttribute('aria-pressed'),'true');
      assert.equal(await reader.locator('html').getAttribute('data-daa-readable'),'');
      assert.ok(await eye.locator('svg').isVisible(),'SVG remains after toggle');
      await reader.waitForFunction(()=>getComputedStyle(document.querySelector('#daa-reading-eye svg path')).stroke==='rgb(255, 255, 255)');
      assert.equal(await eye.locator('svg path').evaluate(e=>getComputedStyle(e).strokeOpacity),'1','Eye stroke remains visible');
      const rect=await eye.boundingBox();
      assert.ok(rect&&rect.width>=44&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width,'Eye fits '+width);
      assert.equal(await reader.locator('#pilot-link').evaluate(e=>getComputedStyle(e).textDecorationLine),'underline');
      await assertReadingButton(reader,'#pilot-button',width);
      const palette=await reader.locator('#pilot-contrast').evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor}));
      assert.equal(palette.color,'rgb(17, 24, 32)','Inline low-contrast text neutralized');
      assert.equal(palette.background,'rgb(255, 255, 255)');
      const gradient=await reader.locator('#pilot-complex').evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,image:getComputedStyle(e).backgroundImage}));
      assert.deepEqual(gradient,{color:'rgb(17, 24, 32)',background:'rgb(255, 255, 255)',image:'none'},'Decorative gradient replaced');
      const control=await reader.locator('#pilot-button').boundingBox();
      assert.ok(control&&control.width>=44&&control.height>=44,'Button has 44px target at '+width);
      const field=await reader.locator('#pilot-input').boundingBox();
      assert.ok(field&&field.height>=44&&field.x+field.width<=width+1,'Input fits with larger target at '+width);
      const title=reader.locator('header .wp-block-site-title').first();
      if(await title.count()){
        const titleFits=await title.evaluate(el=>{
          const style=getComputedStyle(el), range=document.createRange(), walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
          let node;
          while((node=walker.nextNode())){
            const value=node.textContent;
            for(const word of value.matchAll(/\S+/g)){
              range.setStart(node,word.index); range.setEnd(node,word.index+word[0].length);
              if(range.getClientRects().length>1) return false;
            }
          }
          return style.wordBreak==='normal' && el.getBoundingClientRect().right<=innerWidth+1;
        });
        assert.ok(titleFits,'Site title not split inside words at '+width);
      }
      const menu=reader.locator('header .wp-block-navigation__responsive-container-open').first();
      if(await menu.isVisible()){
        const menuBox=await menu.boundingBox();
        assert.ok(menuBox&&menuBox.width>=44&&menuBox.height>=44,'Mobile menu target at '+width);
      }
      assert.equal(await eye.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
      assert.equal(await diviRow.evaluate(e=>getComputedStyle(e).flexDirection),'column');
      const first=await reader.locator('#pilot-divi-first').boundingBox();
      const second=await reader.locator('#pilot-divi-second').boundingBox();
      assert.ok(first&&second&&second.y>=first.y+first.height-1,'Divi columns stacked in DOM order at '+width);
      assert.ok(second.x>=-1&&second.x+second.width<=width+1,'Divi content fits '+width);
      assert.equal(await reader.locator('#pilot-divi-hidden').isVisible(),false,'Hidden content remains hidden');
      assert.ok(await reader.locator('#pilot-divi-cta').isVisible(),'Divi CTA preserved');
      await assertReadingButton(reader,'#pilot-divi-cta',width);
      assert.ok(await reader.locator('#pilot-divi-kept').isEditable(),'Divi input remains editable');
      assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No page horizontal overflow at '+width);
      await reader.screenshot({path:'test-results/visitor-'+width+'.png',fullPage:true});
      await reader.keyboard.press('Space');
      assert.equal(await eye.getAttribute('aria-pressed'),'false');
      assert.equal(await reader.locator('html').getAttribute('data-daa-readable'),null);
      assert.equal(await reader.locator('#pilot-link').evaluate(e=>getComputedStyle(e).textDecorationLine),original);
      assert.equal(await diviRow.evaluate(e=>getComputedStyle(e).flexDirection),diviOriginal,'Divi original layout restored');
      assert.equal(await reader.locator('#pilot-contrast').evaluate(e=>getComputedStyle(e).color),normalText,'Original inline color restored');
      assert.equal(await reader.locator('#pilot-complex').evaluate(e=>getComputedStyle(e).backgroundImage),normalGradient,'Original gradient restored');
    }
    await eye.click();
    await reader.reload();
    await eye.waitFor();
    assert.equal(await eye.getAttribute('aria-pressed'),'true','Preference survives reload');
    await reader.goto(base+'/?s=fixture');
    await eye.waitFor();
    assert.equal(await eye.getAttribute('aria-pressed'),'true','Preference survives navigation');
    await eye.click();
    await anonymous.close();
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.locator('#daa-visitor-position').selectOption('right');
    await page.getByRole('button',{name:'Enregistrer le mode de lecture'}).click();
    await page.getByText('Réglage du mode de lecture enregistré.').waitFor();
    const right=await browser.newPage({viewport:{width:390,height:820}});
    await right.goto(base+'/');
    const rightEye=right.locator('#daa-reading-eye');
    await rightEye.waitFor();
    assert.ok((await rightEye.boundingBox()).x>300,'Right placement');
    await right.close();
    const restrictedStorage=await browser.newContext();
    await restrictedStorage.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage unavailable');}});});
    const blocked=await restrictedStorage.newPage();
    await blocked.goto(base+'/');
    await blocked.locator('#daa-reading-eye').click();
    assert.equal(await blocked.locator('#daa-reading-eye').getAttribute('aria-pressed'),'true');
    await restrictedStorage.close();
    await page.goto(base+'/?daa_render=1&daa_token=invalid');
    assert.equal(await page.locator('#daa-render-audit').count(),0,'Invalid nonce rejected for administrator');
    await page.goto(auditLink);
    assert.equal(await page.locator('#daa-reading-eye').count(),0,'Audit is independent of visitor mode');
    const panel=page.locator('#daa-render-audit').locator('#panel');
    await panel.waitFor();
    await panel.locator('#results article').first().waitFor({timeout:20000});
    const findings=await page.evaluate(()=>window.DAAAudit.audit(document).findings.map(({element,...x})=>x));
    assert.ok(findings.some(x=>x.rule==='contrast'&&x.locator==='#pilot-contrast'),'Computed low contrast detected');
    assert.ok(findings.some(x=>x.rule==='image_alt'&&x.locator==='#pilot-image'),'Missing alternative detected');
    assert.ok(findings.some(x=>x.rule==='field_label'&&x.source.includes('fixture-abc')),'Elementor context detected');
    assert.ok(findings.some(x=>x.rule==='field_label'&&x.source.includes('Divi')),'Divi context detected');
    assert.ok(findings.some(x=>x.rule==='aria_ref'&&x.locator==='#pilot-input'));
    assert.ok(findings.some(x=>x.rule==='contrast_unknown'));
    assert.ok(!JSON.stringify(findings).includes('never-export-this-synthetic-value'));
    for(const width of [320,390,430,768,1280]){
      await page.setViewportSize({width,height:820});
      await panel.getByRole('button',{name:'Analyser / actualiser'}).click();
      await page.waitForFunction(()=>!Array.from(document.querySelector('#daa-render-audit').shadowRoot.querySelectorAll('button')).find(b=>b.textContent.includes('Analyser')).disabled);
      const rect=await panel.boundingBox();
      assert.ok(rect&&rect.x>=-1&&rect.x+rect.width<=width+1,'Panel fits '+width);
      const overflow=await panel.evaluate(e=>e.scrollWidth-e.clientWidth);
      assert.ok(overflow<=2,'No horizontal overflow in panel at '+width);
      await page.screenshot({path:'test-results/render-'+width+'.png',fullPage:false});
    }
    await panel.getByRole('combobox',{name:'Filtrer les observations'}).selectOption('contrast');
    const cards=panel.locator('#results article');
    assert.ok(await cards.count()>0);
    await cards.first().getByRole('button',{name:'Repérer sur la page'}).click();
    await page.locator('#daa-render-audit').locator('.marker').waitFor();
    await panel.getByRole('button',{name:'Démarrer le parcours clavier'}).click();
    await page.locator('#pilot-link').focus();
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(100);
    await page.locator('#daa-render-audit').getByRole('button',{name:'Arrêter / voir le parcours clavier'}).click();
    assert.ok(await panel.locator('.keyboard-list li').count()>0,'Actual tab focus recorded');
    await panel.locator('summary').click();
    await panel.locator('.review select').first().selectOption('problem');
    const downloaded=page.waitForEvent('download');
    await panel.getByRole('button',{name:'Exporter le rapport JSON'}).click();
    const dl=await downloaded;
    const raw=await fs.readFile(await dl.path(),'utf8');
    const report=JSON.parse(raw);
    assert.ok(report.automated.findings.length);
    assert.equal(report.manual[0].status,'problem');
    assert.ok(report.keyboard.length);
    assert.ok(!raw.includes('never-export-this-synthetic-value'));
    const mediaId=process.env.DAA_PILOT_MEDIA_ID;
    assert.ok(mediaId,'Real attachment seeded');
    await page.goto(base+'/wp-admin/upload.php?item='+mediaId);
    let native=page.locator('.daa-native-review').first();
    if(!(await native.isVisible())) {
      try { await native.waitFor({timeout:8000}); }
      catch (_) { await page.goto(base+'/wp-admin/post.php?post='+mediaId+'&action=edit'); }
    }
    await native.waitFor({timeout:15000});
    const info=await native.evaluate(e=>({id:e.dataset.id,url:e.dataset.url,nonce:e.dataset.nonce}));
    assert.equal(info.id,mediaId);
    const denied=await page.request.post(info.url,{form:{action:'daa_native_media_review',id:mediaId,nonce:'invalid',purpose:'decorative'}});
    assert.equal(denied.status(),403,'Invalid media nonce rejected');
    await native.locator('select').selectOption('informative');
    await native.getByRole('button',{name:'Valider l’accessibilité de cette image'}).click();
    await native.locator('[role=status]').filter({hasText:'Enregistrez d’abord'}).waitFor();
    await native.locator('select').selectOption('decorative');
    await native.getByRole('button',{name:'Valider l’accessibilité de cette image'}).click();
    await native.locator('[role=status]').filter({hasText:'Usage par défaut validé'}).waitFor();
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.getByRole('button',{name:'Analyser maintenant'}).click();
    await page.getByRole('heading',{name:'Analyse terminée : 100 %'}).waitFor({timeout:60000});
    assert.ok(await page.locator('.daa-result').count()>0);
    assert.ok(await page.getByRole('link',{name:'Auditer le rendu (nouvel onglet)'}).count()>0);
    await page.screenshot({path:'test-results/admin-dashboard.png',fullPage:false});
    const restricted=await browser.newContext();
    const viewer=await restricted.newPage();
    await login(viewer,'viewer',password,'/wp-admin/profile.php');
    await viewer.goto(auditLink);
    assert.equal(await viewer.locator('script[src*="render-audit.js"]').count(),0,'Subscriber cannot audit');
    await viewer.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    assert.equal(await viewer.locator('.daa-result').count(),0,'Subscriber cannot view reports');
    const forbidden=await viewer.request.post(base+'/wp-admin/admin-post.php',{form:{action:'daa_visitor_settings',daa_visitor_position:'off',_wpnonce:'invalid'}});
    assert.equal(forbidden.status(),403,'Subscriber cannot change visitor setting');
    await restricted.close();
    console.log('WordPress pilote : activation, accès, DOM, contraste, clavier, export, lots, média natif, abonné et 5 largeurs OK');
    await context.close();
  }finally{await browser.close();}
}
fs.mkdir('test-results',{recursive:true}).then(main).catch(e=>{console.error(e);process.exitCode=1;});
