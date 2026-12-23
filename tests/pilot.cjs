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
    const layoutId=process.env.DAA_LAYOUT_FIXTURE_ID;
    assert.ok(layoutId,'Header/catalogue fixture seeded');
    await reader.goto(base+'/?page_id='+layoutId);
    await eye.waitFor();
    assert.equal(await eye.getAttribute('aria-pressed'),'false');
    for(const width of [320,390,430,768,1280]){
      await reader.setViewportSize({width,height:820});
      await eye.click();
      const palette=await reader.evaluate(()=>{
        const css=id=>getComputedStyle(document.querySelector(id));
        return {header:css('#pilot-layout-header').backgroundColor,cardBorder:css('#pilot-archive-card').borderInlineStartWidth,cardRadius:css('#pilot-archive-card').borderRadius,
          icons:['#pilot-event-search','#pilot-event-view','#pilot-event-date','#pilot-event-disabled'].map(id=>({color:css(id).color,fill:css(id+' path').fill,background:css(id).backgroundColor})),
          stroke:css('#pilot-stroke path').stroke,strokeFill:css('#pilot-stroke path').fill,
          art:[...document.querySelectorAll('#pilot-artwork rect')].map(e=>getComputedStyle(e).fill)};
      });
      assert.equal(palette.header,'rgb(232, 241, 235)','Header keeps an accent surface at '+width);
      assert.equal(palette.cardBorder,'4px','Archive card has a visible accent border');
      assert.notEqual(palette.cardRadius,'0px');
      for(const icon of palette.icons)assert.equal(icon.fill,icon.color,'Calendar command icon uses the button foreground');
      assert.equal(palette.icons[0].color,'rgb(255, 255, 255)');
      assert.equal(palette.icons[3].background,'rgb(232, 236, 233)','Disabled calendar command remains visible');
      assert.equal(palette.stroke,'rgb(255, 255, 255)');
      assert.equal(palette.strokeFill,'none','Do not fill stroke-only icons');
      assert.deepEqual(palette.art,['rgb(176, 0, 0)','rgb(0, 0, 187)'],'Multicolor artwork remains unchanged');
      const longTitle=reader.locator('#pilot-long-title a');
      const {titleBox,actionsBox}=await longTitle.evaluate(title=>({
        titleBox:title.getBoundingClientRect().toJSON(),
        actionsBox:document.querySelector('#pilot-header-actions').getBoundingClientRect().toJSON()
      }));
      assert.ok(titleBox&&actionsBox&&titleBox.x>=0&&titleBox.x+titleBox.width<=width+1,'Long title fits '+width);
      assert.ok(await longTitle.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Title does not clip');
      if(width<=768)assert.ok(actionsBox.y>=titleBox.y+titleBox.height-1,'Controls below title '+width);
      for(const id of ['pilot-menu','pilot-account','pilot-cart']){
        const box=await reader.locator('#'+id).boundingBox();
        assert.ok(box&&box.width>=44&&box.height>=44&&box.x>=0&&box.x+box.width<=width+1,'Header target fits '+id+' '+width);
      }
      assert.equal(await reader.locator('.wp-block-navigation__responsive-container-close[hidden]').count(),1);
      assert.ok(!await reader.locator('.wp-block-navigation__responsive-container-close[hidden]').isVisible(),'Closed control remains hidden');
      if(width<=600){
        // Read both boxes in the same frame: scroll anchoring or late font
        // layout can change their viewport-relative positions between calls.
        try{
          await reader.waitForFunction(()=>{
            const stacked=(a,b)=>{const first=document.querySelector(a).getBoundingClientRect(),second=document.querySelector(b).getBoundingClientRect();return first.height>0&&second.height>0&&second.top>=first.bottom-1;};
            return document.documentElement.hasAttribute('data-daa-readable')&&stacked('#pilot-product-first','#pilot-product-second')&&stacked('#pilot-block-first','#pilot-block-second');
          },null,{timeout:5000});
        }catch(error){
          console.error('DAA_LAYOUT_GRID '+JSON.stringify(await reader.evaluate(()=>({width:innerWidth,mode:document.documentElement.hasAttribute('data-daa-readable'),items:['#pilot-product-first','#pilot-product-second','#pilot-block-first','#pilot-block-second'].map(id=>{const el=document.querySelector(id),style=getComputedStyle(el.parentElement);return {id,rect:el.getBoundingClientRect().toJSON(),display:style.display,columns:style.gridTemplateColumns};})}))));
          await reader.screenshot({path:'test-results/layout-grid-failure-'+width+'.png',fullPage:true});
          throw error;
        }
      }
      const cta=reader.locator('#pilot-booking');
      await assertReadingButton(reader,'#pilot-booking',width);
      assert.ok(await cta.evaluate(el=>{const b=el.getBoundingClientRect();return getComputedStyle(el).display!=='inline'&&el.getClientRects().length===1&&b.height>=44&&el.scrollWidth<=el.clientWidth+2;}),'Multiline booking CTA is a single box');
      assert.equal(await reader.locator('#pilot-menu').evaluate(el=>getComputedStyle(el,'::after').content),'"Menu"','Existing icon name displayed');
      assert.equal(await reader.locator('#pilot-account').evaluate(el=>getComputedStyle(el,'::after').content),'"Compte"','Existing account name displayed');
      assert.equal(await reader.locator('#pilot-cart').getAttribute('data-daa-icon-label'),null,'Visible label not duplicated');
      await cta.evaluate(el=>el.classList.add('is-hidden'));
      await reader.waitForFunction(()=>!document.querySelector('#pilot-booking').getClientRects().length&&!document.querySelector('#pilot-booking').hasAttribute('data-daa-inline-cta'));
      await cta.evaluate(el=>el.classList.remove('is-hidden'));
      await reader.waitForFunction(()=>document.querySelector('#pilot-booking').hasAttribute('data-daa-inline-cta'));
      assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No layout overflow '+width);
      await reader.screenshot({path:'test-results/layout-reading-'+width+'.png',fullPage:true});
      await eye.click();
      assert.equal(await reader.locator('#pilot-header-row').evaluate(el=>getComputedStyle(el).flexDirection),'row','Original header layout restored');
      assert.equal(await reader.locator('#pilot-booking').evaluate(el=>getComputedStyle(el).display),'inline','Original CTA restored');
      assert.equal(await reader.locator('#pilot-menu').getAttribute('data-daa-icon-label'),null,'Original icon appearance restored');
      assert.equal(await reader.locator('#pilot-event-search path').evaluate(e=>getComputedStyle(e).fill),'rgb(20, 24, 39)','Original SVG paint restored');
      assert.equal(await reader.locator('#pilot-event-search svg').getAttribute('data-daa-command-icon'),null);

    }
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
    const retroId=process.env.DAA_RETRO_FIXTURE_ID;
    assert.ok(retroId);
    await right.goto(base+'/?page_id='+retroId);
    await right.waitForFunction(()=>window.DAAReadingProvider?.retro()&&!document.getElementById('daa-reading-eye'));
    await right.locator('#retro-layout-accessible').focus();
    await right.keyboard.press('Space');
    assert.ok(await right.locator('#retro-layout-accessible').isChecked(),'Native toggle remains operable');
    assert.equal(await right.locator('html').getAttribute('data-daa-readable'),null);
    await right.reload();
    await right.waitForFunction(()=>document.querySelector('#retro-layout-accessible').dataset.daaRetroPersistence==='true'&&document.querySelector('#retro-layout-accessible').checked);
    assert.ok(!(await right.locator('#daa-reading-eye').count()),'Legacy native control persists without duplicate eye');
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
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.locator('#daa-visitor-position').selectOption('off');
    await page.getByRole('button',{name:'Enregistrer le mode de lecture'}).click();
    await page.getByText('Réglage du mode de lecture enregistré.').waitFor();
    const nativeOne=process.env.DAA_RETRO_NATIVE_ONE,nativeTwo=process.env.DAA_RETRO_NATIVE_TWO,owned=process.env.DAA_RETRO_NATIVE_OWNED;
    assert.ok(nativeOne&&nativeTwo&&owned,'Native provider fixtures seeded');
    const nativeContext=await browser.newContext({viewport:{width:390,height:820}});
    const nativePublic=await nativeContext.newPage();
    const nativeToggle=nativePublic.locator('#retro-layout-accessible');
    const readyNative=()=>nativePublic.waitForFunction(()=>document.querySelector('#retro-layout-accessible')?.dataset.daaRetroPersistence==='true');
    const firstUrl=base+'/?page_id='+nativeOne,secondUrl=base+'/?page_id='+nativeTwo;
    await nativePublic.goto(base+'/?page_id='+owned);
    assert.equal(await nativePublic.locator('[data-retro-layout-persistent="true"]').count(),1);
    assert.equal(await nativePublic.locator('script[src*="retro-persistence.js"]').count(),0,'Theme owns preference; no plugin bridge');
    assert.equal(await nativePublic.locator('#daa-reading-eye').count(),0);
    assert.equal(await nativePublic.locator('link#daa-visitor-css').count(),0);
    await nativePublic.goto(secondUrl);await readyNative();
    assert.ok(await nativeToggle.isChecked(),'No saved choice: theme responsive default respected');
    assert.equal(await nativePublic.locator('#daa-reading-eye').count(),0);
    assert.equal(await nativePublic.locator('link#daa-visitor-css').count(),0,'No plugin reading CSS for native provider');
    assert.equal(await nativePublic.locator('script[src*="visitor.js"]').count(),0);
    await nativePublic.goto(firstUrl);await readyNative();
    assert.ok(!(await nativeToggle.isChecked()),'No saved choice: visitor default respected');
    await nativePublic.locator('label[for="retro-layout-accessible"]').click();
    assert.ok(await nativeToggle.isChecked());
    assert.equal(await nativePublic.locator('#retro-fixture-content').evaluate(el=>getComputedStyle(el).color),'rgb(18, 52, 86)');
    await nativePublic.goto(secondUrl);await readyNative();
    await nativePublic.goto(firstUrl);await readyNative();
    assert.ok(await nativeToggle.isChecked(),'Native activation survives navigation to unchecked default');
    await nativePublic.reload();await readyNative();
    assert.ok(await nativeToggle.isChecked(),'Native activation survives reload');
    await nativeToggle.focus();await nativePublic.keyboard.press('Space');
    assert.ok(!(await nativeToggle.isChecked()));
    await nativePublic.goto(secondUrl);await readyNative();
    assert.ok(!(await nativeToggle.isChecked()),'Explicit off overrides theme checked default');
    const nativeTab=await nativeContext.newPage();
    await nativeTab.goto(firstUrl);
    await nativeTab.waitForFunction(()=>document.querySelector('#retro-layout-accessible')?.dataset.daaRetroPersistence==='true');
    await nativeTab.locator('label[for="retro-layout-accessible"]').click();
    await nativePublic.waitForFunction(()=>document.querySelector('#retro-layout-accessible').checked);
    await nativePublic.goBack();await readyNative();
    assert.ok(await nativeToggle.isChecked(),'History and cross-tab change restored');
    await nativeContext.close();
    const deniedContext=await browser.newContext();
    await deniedContext.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage unavailable');}});});
    const deniedNative=await deniedContext.newPage();
    await deniedNative.goto(firstUrl);
    await deniedNative.waitForFunction(()=>document.querySelector('#retro-layout-accessible')?.dataset.daaRetroPersistence==='true');
    await deniedNative.locator('label[for="retro-layout-accessible"]').click();
    assert.ok(await deniedNative.locator('#retro-layout-accessible').isChecked(),'Native switch remains operable with blocked storage');
    assert.equal(await deniedNative.locator('#daa-reading-eye').count(),0);
    await deniedContext.close();
    await page.evaluate(()=>localStorage.setItem('daa-audit-test','unchanged'));
    const storageBefore=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    await page.goto(auditLink);
    assert.equal(await page.locator('#daa-reading-eye').count(),0,'No independent public eye in audit');
    assert.equal(await page.locator('script[src*="visitor.js"]').count(),0,'No visitor storage initialization in audit');
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null);
    assert.ok(await page.locator('link#daa-visitor-css').count(),'Reading stylesheet available even with public mode off');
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
    const extra=await page.evaluate(()=>{
      const fixture=document.createElement('div');fixture.id='pilot-audit-extra';
      fixture.innerHTML='<span id="visible-ref">Libellé visible</span><input id="aria-field" aria-labelledby="visible-ref"><label for="icon-field"><svg width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg></label><input id="icon-field" type="checkbox" aria-label="Lecture"><input id="unlabelled-field" type="checkbox"><div aria-hidden="true"><button id="hidden-focus-button">Action</button><button id="aria-disabled-button" aria-disabled="true">Action</button><button id="disabled-button" disabled>Action</button><button id="minus-button" tabindex="-1">Action</button><div inert><button id="inert-button">Action</button></div><div style="opacity:0"><button id="transparent-button">Action</button></div><details><summary>Détails</summary><button id="closed-button">Action</button></details></div><div id="deep-a">'+ '<div>'.repeat(8)+'<div style="background-image:linear-gradient(white,black)">Fond A</div>'+'</div>'.repeat(8)+'</div><div id="deep-b">'+ '<div>'.repeat(8)+'<div style="background-image:linear-gradient(white,black)">Fond B</div>'+'</div>'.repeat(8)+'</div>';
      fixture.insertAdjacentHTML('beforeend', `
        <button id="hidden-icon"><span><span aria-hidden="true">×</span></span></button>
        <button id="nested-image"><span><img alt="Ouvrir le menu"></span></button>
        <button id="explicitly-named" aria-labelledby="hidden-name"><span aria-hidden="true">×</span></button>
        <span id="hidden-name" hidden>Fermer le menu</span>
        <form>
          <fieldset>
            <legend>Format</legend>
            <label><input id="valid-group" type="checkbox" name="options">PDF</label>
            <label><input type="checkbox" name="options">EPUB</label>
          </fieldset>
          <fieldset>
            <legend></legend>
            <label><input id="empty-legend" type="checkbox" name="options">Grand</label>
            <label><input type="checkbox" name="options">Petit</label>
          </fieldset>
          <div role="group" aria-labelledby="named-group-label">
            <span id="named-group-label">Couleur</span>
            <label><input id="named-group" type="checkbox" name="colors">Bleu</label>
            <label><input type="checkbox" name="colors">Vert</label>
          </div>
          <div role="group">
            <label><input id="unnamed-group" type="checkbox" name="sizes">Large</label>
            <label><input type="checkbox" name="sizes">Étroit</label>
          </div>
        </form>`);
      document.body.append(fixture);
      const findings=window.DAAAudit.audit(document).findings;
      const result={rules:findings.filter(x=>fixture.contains(x.element)).map(({element,...x})=>x),
        deep:findings.filter(x=>x.rule==='contrast_unknown'&&x.locator.includes('#deep-')).map(x=>document.querySelectorAll(x.locator).length===1&&document.querySelector(x.locator)===x.element),
        hiddenFromAT:window.DAAAudit.assessFocus(fixture.querySelector('#hidden-focus-button'),null).hiddenFromAT};
      fixture.remove();return result;
    });
    const has=(rule,id)=>extra.rules.some(x=>x.rule===rule&&x.locator==='#'+id);
    assert.ok(!has('field_visible_label','aria-field'),'Visible ARIA reference recognized');
    assert.ok(has('icon_control_label','icon-field'),'Graphical field label recognized');
    assert.ok(has('field_label','unlabelled-field'),'Missing accessible name remains flagged');
    assert.ok(has('control_name','hidden-icon'),'Decorative icon nested in a span is not a name');
    assert.ok(!has('control_name','nested-image'),'Nested image alternative contributes to the button name');
    assert.ok(!has('control_name','explicitly-named'),'An explicit reference can name a control from hidden text');
    assert.ok(!has('group_label','valid-group'),'A fieldset legend names its choices');
    assert.ok(has('group_label','empty-legend'),'A separate fieldset with an empty legend is flagged');
    assert.ok(!has('group_label','named-group'),'A group with an ARIA reference has a name');
    assert.ok(has('group_label','unnamed-group'),'Individual choice labels do not name their group');
    for(const id of ['hidden-focus-button','aria-disabled-button','transparent-button'])assert.ok(has('hidden_focus',id),'Potential hidden tab stop: '+id);
    for(const id of ['disabled-button','minus-button','inert-button','closed-button'])assert.ok(!has('hidden_focus',id),'Non-tab stop excluded: '+id);
    assert.ok(extra.hiddenFromAT);
    assert.equal(extra.deep.length,2,'Each complex background has its own observation');
    assert.ok(extra.deep.every(Boolean),'Exact deep locators');
    // Exercise relation and bypass heuristics independently of the active WP theme.
    const relationPage=await context.newPage();
    try {
      await relationPage.setContent(`<!doctype html><html lang="fr"><head><title>Relations</title><style>body{background:white;color:black}label{display:inline-block}</style></head><body>
        <a id="bad-skip" href="#content" tabindex="-1">Aller au contenu</a>
        <main id="content">
          <a href="#section">Sommaire</a><h2 id="section">Section</h2>
          <label id="missing-label" for="missing-field">Absent</label>
          <label id="invalid-label" for="not-a-field">Invalide</label><div id="not-a-field">Texte</div>
          <label id="valid-label" for="ok-field">Correct</label><input id="ok-field">
          <label id="duplicate-label" for="duplicate-field">Ambigu</label>
          <input id="duplicate-field"><input id="duplicate-field" hidden>
          <button id="ambiguous-name" aria-labelledby="duplicate-name">Action</button>
          <span id="duplicate-name">Nom</span><span id="duplicate-name" hidden>Autre nom</span>
          <div id="missing-active" role="combobox" tabindex="0" aria-label="Choix" aria-activedescendant="missing-option"></div>
          <button id="missing-details" aria-details="missing-description">Détails</button>
          <button id="valid-ref" aria-labelledby="later">Action</button><span id="later" hidden>Nom valide</span>
          <div id="unnamed-search" role="searchbox" tabindex="0" style="min-height:24px"></div>
          <div id="unnamed-option" role="option" tabindex="0" style="min-height:24px"></div>
        </main><footer><a href="#content">Retour au contenu</a></footer>
      </body></html>`);
      await relationPage.addScriptTag({path:require('node:path').join(__dirname,'../assets/render-audit.js')});
      for(const width of [320,1280]){
        await relationPage.setViewportSize({width,height:850});
        const found=await relationPage.evaluate(()=>DAAAudit.audit(document).findings.map(({element,...x})=>x));
        const includes=(rule,id)=>found.some(x=>x.rule===rule&&x.locator==='#'+id);
        for(const id of ['missing-label','invalid-label','duplicate-label'])assert.ok(includes('label_ref',id),id);
        assert.ok(!includes('label_ref','valid-label'));
        for(const id of ['ambiguous-name','missing-active','missing-details'])assert.ok(includes('aria_ref',id),id);
        assert.ok(!includes('aria_ref','valid-ref'));
        assert.ok(includes('field_label','unnamed-search'));
        assert.ok(includes('control_name','unnamed-option'));
        assert.ok(found.some(x=>x.rule==='skip'),'TOC, footer and negative tabindex do not establish bypass');
      }
      await relationPage.evaluate(()=>{
        const link=document.querySelector('#bad-skip');
        link.removeAttribute('tabindex');
        link.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
      });
      assert.equal(await relationPage.evaluate(()=>DAAAudit.audit(document).findings.some(x=>x.rule==='skip')),false,'Visually clipped but keyboard-reachable skip link is a candidate');
    } finally { await relationPage.close(); }
    const originalMode=panel.locator('#mode-original'),readingMode=panel.locator('#mode-reading');
    const waitAudit=()=>page.waitForFunction(()=>!Array.from(document.querySelector('#daa-render-audit').shadowRoot.querySelectorAll('button')).find(b=>b.textContent.includes('Exporter')).disabled);
    await panel.locator('summary').click();
    await panel.locator('.review select').first().selectOption('problem');
    await readingMode.click();await waitAudit();
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),'');
    assert.equal(await page.locator('#pilot-contrast').evaluate(e=>getComputedStyle(e).color),'rgb(17, 24, 32)');
    assert.equal(await page.locator('#pilot-contrast').evaluate(e=>getComputedStyle(e).transitionDuration),'0s','The audit cannot sample a transition from the original palette');
    assert.equal(await panel.locator('.review select').first().inputValue(),'pending');
    await panel.locator('.review select').first().selectOption('ok');
    const readingDownload=page.waitForEvent('download');
    await panel.getByRole('button',{name:'Exporter le rapport JSON'}).click();
    const readingFile=await readingDownload;
    const readingReport=JSON.parse(await fs.readFile(await readingFile.path(),'utf8'));
    assert.equal(readingFile.suggestedFilename(),'dendrila-accessibilite-reading.json');
    assert.equal(readingReport.renderMode,'reading');
    assert.equal(readingReport.readingProvider,'dendrila');
    assert.equal(readingReport.manual[0].status,'ok');
    assert.ok(!readingReport.automated.findings.some(x=>x.rule==='contrast'&&x.locator==='#pilot-contrast'));
    await originalMode.click();await waitAudit();
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null);
    assert.equal(await panel.locator('.review select').first().inputValue(),'problem');
    await readingMode.click();await waitAudit();
    assert.equal(await panel.locator('.review select').first().inputValue(),'ok');
    await originalMode.click();await waitAudit();
    assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),storageBefore,'No persistent visitor changes');
    await panel.locator('summary').click();
    for(const width of [320,390,430,768,1280]){
      await page.setViewportSize({width,height:820});
      if(width===320){
        const reflow=await page.evaluate(()=>{
          const fixture=document.createElement('div');
          fixture.innerHTML=`
            <div id="reading-frame" style="width:240px;overflow-x:auto">
              <main style="width:420px">Contenu principal à largeur fixe</main>
            </div>
            <div id="isolated-table" style="width:240px;overflow-x:auto">
              <table style="width:420px"><tbody><tr><th>Tableau isolé</th></tr></tbody></table>
            </div>`;
          const content=document.querySelector('#pilot-content');
          content.append(fixture);
          const locations=window.DAAAudit.audit(document).findings.filter(x=>x.rule==='reflow').map(x=>x.locator);
          fixture.remove();
          return locations;
        });
        assert.ok(reflow.includes('#reading-frame'),'A fixed main area can overflow inside its own scroll frame');
        assert.ok(!reflow.includes('#isolated-table'),'An isolated scrollable table does not make the entire page overflow');
      }
      await panel.getByRole('button',{name:'Analyser / actualiser'}).click();
      await page.waitForFunction(()=>!Array.from(document.querySelector('#daa-render-audit').shadowRoot.querySelectorAll('button')).find(b=>b.textContent.includes('Analyser')).disabled);
      const rect=await panel.boundingBox();
      assert.ok(rect&&rect.x>=-1&&rect.x+rect.width<=width+1,'Panel fits '+width);
      const overflow=await panel.evaluate(e=>e.scrollWidth-e.clientWidth);
      assert.ok(overflow<=2,'No horizontal overflow in panel at '+width);
      await page.screenshot({path:'test-results/render-'+width+'.png',fullPage:false});
      await readingMode.click();await waitAudit();
      assert.equal(await readingMode.getAttribute('aria-pressed'),'true');
      const bounds=await panel.boundingBox();
      assert.ok(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=width+1,'Reading audit panel fits '+width);
      assert.ok(await panel.evaluate(e=>e.scrollWidth-e.clientWidth<=2));
      await page.screenshot({path:'test-results/render-reading-'+width+'.png'});
      if(width===390||width===1280){
        await panel.getByRole('button',{name:'Réduire',exact:true}).click();
        await page.screenshot({path:'test-results/audit-reading-'+width+'.png',fullPage:true});
        await page.locator('#daa-render-audit').getByRole('button',{name:'Audit · mode de lecture'}).click();
      }
      await originalMode.click();await waitAudit();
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
    assert.equal(report.renderMode,'original');
    assert.equal(report.manual[0].status,'problem');
    assert.ok(report.keyboard.length);
    await readingMode.click();await waitAudit();
    assert.equal(await panel.locator('.keyboard-list li').count(),0,'Separate keyboard logs');
    await originalMode.click();await waitAudit();
    assert.ok(await panel.locator('.keyboard-list li').count()>0,'Original keyboard log restored');
    await page.goto(base+'/?page_id='+nativeOne);
    await page.waitForFunction(()=>document.querySelector('#retro-layout-accessible')?.dataset.daaRetroPersistence==='true');
    await page.locator('label[for="retro-layout-accessible"]').click();
    const nativeStorage=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    const nativeAuditUrl=await page.locator('#wp-admin-bar-daa_render a').getAttribute('href');
    await page.goto(nativeAuditUrl);
    assert.equal(await page.locator('script[src*="retro-persistence.js"]').count(),0,'Audit does not initialize native visitor persistence');
    const nativePanel=page.locator('#daa-render-audit').locator('#panel');
    await nativePanel.locator('#mode-reading').click();await waitAudit();
    assert.ok(await page.locator('#retro-layout-accessible').isChecked());
    assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null,'Native reading uses theme CSS, not plugin overrides');
    assert.equal(await page.locator('#retro-fixture-content').evaluate(el=>getComputedStyle(el).color),'rgb(18, 52, 86)');
    const nativeDownload=page.waitForEvent('download');
    await nativePanel.getByRole('button',{name:'Exporter le rapport JSON'}).click();
    const nativeFile=await nativeDownload;
    const nativeReport=JSON.parse(await fs.readFile(await nativeFile.path(),'utf8'));
    assert.equal(nativeReport.readingProvider,'theme-retro');
    assert.equal(nativeReport.renderMode,'reading');
    await nativePanel.locator('#mode-original').click();await waitAudit();
    assert.ok(!(await page.locator('#retro-layout-accessible').isChecked()));
    await page.screenshot({path:'test-results/audit-retro-original.png'});
    await nativePanel.locator('#mode-reading').click();await waitAudit();
    await page.screenshot({path:'test-results/audit-retro-reading.png'});
    assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),nativeStorage,'Retro audit does not write visitor choice');
    await page.goto(base+'/?page_id='+nativeOne);
    await page.waitForFunction(()=>document.querySelector('#retro-layout-accessible')?.dataset.daaRetroPersistence==='true');
    assert.ok(await page.locator('#retro-layout-accessible').isChecked(),'Visitor selection unchanged after audit');
    // Restore public mode for the subsequent real Elementor visitor test.
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant');
    await page.locator('#daa-visitor-position').selectOption('right');
    await page.getByRole('button',{name:'Enregistrer le mode de lecture'}).click();
    await page.getByText('Réglage du mode de lecture enregistré.').waitFor();
    assert.ok(!raw.includes('never-export-this-synthetic-value'));
    const mediaId=process.env.DAA_PILOT_MEDIA_ID;
    assert.ok(mediaId,'Real attachment seeded');
    const mediaEditor=base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant&daa_media='+mediaId+'#daa-media-editor';
    await page.goto(mediaEditor);
    const mediaForm=page.locator('#daa-media-review-form');
    const role=mediaForm.getByLabel('Rôle de l’image (obligatoire)',{exact:true});
    const save=mediaForm.getByRole('button',{name:'Enregistrer et valider le rôle',exact:true});
    const alt=mediaForm.locator('#daa_alt');
    assert.equal(await mediaForm.locator('button[type="submit"],input[type="submit"]').count(),1,'One save action');
    assert.equal(await role.inputValue(),'','Initial image role unset');
    await alt.fill('Alternative à conserver');
    await save.click();
    assert.equal(await role.evaluate(e=>e.validity.valueMissing),true,'Missing role blocked by native validation');
    assert.equal(await alt.inputValue(),'Alternative à conserver','Missing choice does not discard input');
    await role.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await role.inputValue(),'informative','Native keyboard choice');
    await alt.fill('');
    await save.click();
    assert.equal(await alt.evaluate(e=>e.validity.valid),false,'Informative alt required');
    await alt.fill('Alternative informative');
    await role.selectOption('decorative');
    await save.click();
    assert.equal(await alt.inputValue(),'Alternative informative','Decorative selection does not erase input');
    assert.equal(await alt.evaluate(e=>e.validity.customError),true,'Conflicting decorative alt is explained');
    await role.selectOption('informative');
    await save.click();
    await page.getByText('Texte alternatif et rôle enregistrés dans la médiathèque.').waitFor();
    assert.equal(new URL(page.url()).hash,'#daa-media-editor','Save returns to edited image');
    await page.reload();
    assert.equal(await role.inputValue(),'informative','Role persists after reload');
    assert.equal(await alt.inputValue(),'Alternative informative');
    for(const width of [320,390,430,768,1280]){
      await page.setViewportSize({width,height:820});
      await role.scrollIntoViewIfNeeded();
      for(const control of [role,alt,save]){
        const bounds=await control.boundingBox();
        assert.ok(bounds&&bounds.width>=44&&bounds.height>=44&&bounds.x>=-1&&bounds.x+bounds.width<=width+1,'Media control fits '+width);
      }
      await page.screenshot({path:'test-results/media-role-'+width+'.png'});
    }
    const mobileContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:390,height:820},hasTouch:true,isMobile:true});
    const mobile=await mobileContext.newPage();
    await mobile.goto(mediaEditor);
    const mobileRole=mobile.getByLabel('Rôle de l’image (obligatoire)',{exact:true});
    const mobileAlt=mobile.locator('#daa_alt');
    assert.equal(await mobileRole.inputValue(),'informative');
    await mobileRole.scrollIntoViewIfNeeded();
    assert.ok(await mobileRole.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e;}),'Touch target is not covered');
    await mobileRole.selectOption('decorative');
    await mobileAlt.fill('');
    await mobile.getByRole('button',{name:'Enregistrer et valider le rôle',exact:true}).tap();
    await mobile.getByText('Texte alternatif et rôle enregistrés dans la médiathèque.').waitFor();
    await mobile.reload();
    assert.equal(await mobileRole.inputValue(),'decorative','Decorative role persists on mobile');
    assert.equal(await mobileAlt.inputValue(),'');
    await mobile.screenshot({path:'test-results/media-role-touch.png'});
    await mobileContext.close();
    // Server-side fallback if JS/native constraint checks are bypassed: keep
    // the text, identify the unvalidated role, and return to the image.
    await page.goto(mediaEditor);
    const nonce=await mediaForm.locator('input[name="_wpnonce"]').inputValue();
    const fallback=await page.request.post(base+'/wp-admin/admin-post.php',{form:{action:'daa_media_review',daa_id:mediaId,_wpnonce:nonce,daa_purpose:'informative',daa_alt:''}});
    assert.ok(fallback.ok());
    await page.goto(base+'/wp-admin/admin.php?page=dendrila-accessibility-assistant&daa_media='+mediaId+'&daa_media_saved=1&daa_media_error=role&daa_media_role=informative#daa-media-editor');
    await page.getByText('Le texte a été enregistré, mais le rôle n’a pas été validé.').waitFor();
    assert.equal(await role.inputValue(),'informative','Attempted role redisplayed');
    assert.equal(await alt.inputValue(),'','Server preserves supplied alt');
    await role.selectOption('decorative');
    await save.click();
    await page.getByText('Texte alternatif et rôle enregistrés dans la médiathèque.').waitFor();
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
    await native.getByRole('button',{name:'Enregistrer le texte et le rôle'}).click();
    await native.locator('[role=status]').filter({hasText:'Enregistrez d’abord'}).waitFor();
    await native.locator('select').selectOption('decorative');
    await native.getByRole('button',{name:'Enregistrer le texte et le rôle'}).click();
    await native.locator('[role=status]').filter({hasText:'Usage par défaut validé'}).waitFor();
    // Set the native field without dispatching a WordPress autosave event:
    // this must be the plugin's explicit write, not a coincidental native save.
    await native.evaluate((box)=>{
      const scope=box.closest('.attachment-details, .media-sidebar, form#post')||box.closest('.compat-attachment-fields')||box.parentElement;
      const field=scope.querySelector('[name="attachments['+box.dataset.id+'][image_alt]"]')||scope.querySelector('.setting[data-setting="alt"] textarea, .setting[data-setting="alt"] input, #attachment_alt');
      if(!field)throw Error('Native alternative field not found');
      field.value='Texte enregistré par Dendrila';
    });
    await native.locator('select').selectOption('informative');
    await native.getByRole('button',{name:'Enregistrer le texte et le rôle'}).click();
    await native.locator('[role=status]').filter({hasText:'Usage par défaut validé'}).waitFor();
    await page.goto(mediaEditor);
    assert.equal(await page.locator('#daa_alt').inputValue(),'Texte enregistré par Dendrila');
    assert.equal(await role.inputValue(),'informative','Native saved role visible in assistant');
    await page.locator('#daa_alt').fill('Alternative modifiée depuis le tableau de bord');
    await save.click();
    await page.getByText('Texte alternatif et rôle enregistrés dans la médiathèque.').waitFor();
    assert.equal(await page.locator('#daa_alt').inputValue(),'Alternative modifiée depuis le tableau de bord');
    await page.reload();
    assert.equal(await page.locator('#daa_alt').inputValue(),'Alternative modifiée depuis le tableau de bord');
    assert.equal(new URL(page.url()).hash,'#daa-media-editor');
    await page.locator('#daa-media-editor').scrollIntoViewIfNeeded();
    await page.screenshot({path:'test-results/media-saved.png'});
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
