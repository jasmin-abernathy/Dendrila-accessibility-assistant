const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.DAA_PILOT_URL;
const id=process.env.DAA_WOO_ID;
async function main(){
  assert.ok(base&&id);
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width:390,height:820}});
    const page=await context.newPage();
    await page.goto(base+'/?page_id='+id);
    const eye=page.locator('#daa-reading-eye'),header=page.locator('#daa-woo-header');
    await eye.waitFor();
    assert.equal(await header.locator('.wp-block-site-title').count(),1,'Real site-title block');
    const actions=header.locator('#daa-woo-actions');
    const menu=header.locator('.wp-block-navigation__responsive-container-open');
    const cart=header.locator('.wc-block-mini-cart__button');
    const account=header.locator(':is(.wc-block-customer-account,.wp-block-woocommerce-customer-account) a').first();
    try{
      await menu.waitFor();await cart.waitFor();await account.waitFor();
    }catch(error){
      console.error('DAA_WOO_HEADER '+JSON.stringify(await header.evaluate(el=>Array.from(el.querySelectorAll('button,a,[class*="mini-cart"],[class*="customer-account"]')).map(n=>({tag:n.tagName,cls:n.className,label:n.getAttribute('aria-label'),visible:!!n.getClientRects().length})))));
      await page.screenshot({path:'test-results/woo-header-failure.png',fullPage:true});
      throw error;
    }
    const products=page.locator('.woocommerce ul.products li.product');
    assert.equal(await products.count(),4,'Actual WooCommerce product loop');
    const add=products.first().locator('a.add_to_cart_button');
    const href=await add.getAttribute('href');
    assert.ok(href);
    for(const width of [320,390,430,768,1280]){
      await page.setViewportSize({width,height:820});
      await eye.click();
      assert.equal(await eye.getAttribute('aria-pressed'),'true');
      const title=header.locator('.wp-block-site-title a');
      const t=await title.boundingBox(),a=await actions.boundingBox();
      assert.ok(t&&a&&t.x>=0&&t.x+t.width<=width+1,'Long real title fits '+width);
      assert.ok(await title.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Actual title not clipped');
      if(width<=768){
        // Read both viewport-relative boxes in the same frame and allow font
        // and responsive layout to settle, without weakening the constraint.
        await page.waitForFunction(()=>{
          const h=document.querySelector('#daa-woo-header');
          const t=h.querySelector('.wp-block-site-title a').getBoundingClientRect();
          const a=h.querySelector('#daa-woo-actions').getBoundingClientRect();
          return t.height>0&&a.height>0&&a.top>=t.bottom-1;
        },null,{timeout:5000});
      }
      for(const control of [menu,cart,account]){
        const b=await control.boundingBox();
        assert.ok(b&&b.width>=44&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1,'Actual header action fits '+width);
      }
      if(width<=600)await page.waitForFunction(()=>{
        const items=document.querySelectorAll('.woocommerce ul.products li.product');
        if(items.length<2)return false;
        const first=items[0].getBoundingClientRect(),second=items[1].getBoundingClientRect();
        return first.height>0&&second.height>0&&second.top>=first.bottom-1;
      },null,{timeout:5000});
      assert.equal(await add.getAttribute('href'),href,'Add to cart action preserved');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Real shop has no horizontal overflow');
      await page.screenshot({path:'test-results/woo-reading-'+width+'.png',fullPage:true});
      if(width===390){
        await menu.click();
        await header.locator('.wp-block-navigation__responsive-container.is-menu-open').waitFor();
        await header.locator('.wp-block-navigation__responsive-container-close').click();
        await header.locator('.wp-block-navigation__responsive-container.is-menu-open').waitFor({state:'hidden'});
        await cart.click();
        const drawer=page.locator('.wc-block-mini-cart__drawer[aria-modal="true"],.wc-block-mini-cart__drawer[role="dialog"]:not([aria-hidden="true"])').first();
        await drawer.waitFor({timeout:20000});
        const close=drawer.getByRole('button',{name:/close|fermer/i}).first();
        await close.click();
        await drawer.waitFor({state:'hidden',timeout:20000});
      }
      await eye.click();
      assert.equal(await page.locator('html').getAttribute('data-daa-readable'),null);
    }
    console.log('WooCommerce réel : catalogue, en-tête, navigation, compte, panier et cinq largeurs OK');
    await context.close();
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
