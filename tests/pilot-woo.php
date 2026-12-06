<?php
/** Synthetic shop and actual block header, used only inside the isolated pilot. */
if (!class_exists('WC_Product_Simple')) { throw new RuntimeException('WooCommerce not loaded'); }
// The pilot is synthetic and isolated. New stores default to Coming Soon,
// which intentionally omits the native minicart for anonymous visitors.
update_option('woocommerce_coming_soon', 'no');
update_option('woocommerce_store_pages_only', 'no');
update_option('blogname', 'WordPress — laboratoire du Potager');
foreach (array('Affiche botanique A3','Carnet recyclé A5','Guide pratique fictif','Prestation de test') as $index => $name) {
    $product = new WC_Product_Simple();
    $product->set_name($name);
    $product->set_regular_price((string) (12 + $index * 4));
    $product->set_status('publish');
    $product->set_catalog_visibility('visible');
    $product->save();
}
$content = <<<'HTML'
<!-- wp:group {"tagName":"header","anchor":"daa-woo-header","layout":{"type":"flex","flexWrap":"nowrap","justifyContent":"space-between"}} -->
<header class="wp-block-group" id="daa-woo-header">
<!-- wp:site-title /-->
<!-- wp:group {"anchor":"daa-woo-actions","layout":{"type":"flex","flexWrap":"nowrap"}} -->
<div class="wp-block-group" id="daa-woo-actions">
<!-- wp:navigation {"overlayMenu":"always"} -->
<!-- wp:navigation-link {"label":"Accueil","url":"/","kind":"custom","isTopLevelLink":true} /-->
<!-- /wp:navigation -->
<!-- wp:woocommerce/customer-account {"displayStyle":"icon_only"} /-->
<!-- wp:woocommerce/mini-cart /-->
</div>
<!-- /wp:group -->
</header>
<!-- /wp:group -->
<!-- wp:shortcode -->
[products limit="4" columns="2" orderby="id" order="ASC"]
<!-- /wp:shortcode -->
HTML;
$id = wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>'Boutique WooCommerce de test','post_name'=>'daa-woo-pilot','post_content'=>$content), true);
if (is_wp_error($id) || !$id) { throw new RuntimeException('Cannot create WooCommerce pilot page'); }
echo "WooCommerce fixture #$id\n";
