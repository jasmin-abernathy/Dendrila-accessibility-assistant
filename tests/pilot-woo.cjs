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
    await menu.waitFor();await cart.waitFor();await account.waitFor();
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
      if(width<=768)assert.ok(a.y>=t.y+t.height-1,'Actual navigation follows title');
      for(const control of [menu,cart,account]){
        const b=await control.boundingBox();
        assert.ok(b&&b.width>=44&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1,'Actual header action fits '+width);
      }
      const p1=await products.nth(0).boundingBox(),p2=await products.nth(1).boundingBox();
      if(width<=600)assert.ok(p2.y>=p1.y+p1.height-1,'Real products stacked');
      assert.equal(await add.getAttribute('href'),href,'Add to cart action preserved');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Real shop has no horizontal overflow');
      await page.screenshot({path:'test-results/woo-reading-'+width+'.png',fullPage:true});
      if(width===390){
        await menu.click();
        await header.locator('.wp-block-navigation__responsive-container.is-menu-open').waitFor();
        await header.locator('.wp-block-navigation__responsive-container-close').click();
        await header.locator('.wp-block-navigation__responsive-container.is-menu-open').waitFor({state:'hidden'});
        await cart.click();
        const drawer=page.locator('.wc-block-mini-cart__drawer,[role="dialog"].wc-block-mini-cart__drawer').first();
        await drawer.waitFor({timeout:20000});
        const close=drawer.locator('button.wc-block-components-drawer__close,button[aria-label*="Close"],button[aria-label*="Fermer"]').first();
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
