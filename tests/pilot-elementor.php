<?php
/** Fictitious Elementor page on the disposable WordPress pilot only. */
if (!defined('ABSPATH') || !defined('ELEMENTOR_VERSION')) { throw new RuntimeException('Elementor not loaded'); }
$id = wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>'DAA Elementor pilot','post_name'=>'daa-elementor-pilot'), true);
if (is_wp_error($id) || !$id) { throw new RuntimeException('Cannot create fixture'); }
$nodes = array(array(
    'id'=>'a123abc','elType'=>'section','settings'=>array(),'isInner'=>false,'elements'=>array(array(
        'id'=>'b123abc','elType'=>'column','settings'=>array('_column_size'=>100),'isInner'=>false,'elements'=>array(
            array('id'=>'c123abc','elType'=>'widget','widgetType'=>'heading','settings'=>array('title'=>'Elementor pilot','header_size'=>'h2'),'elements'=>array()),
            array('id'=>'d123abc','elType'=>'widget','widgetType'=>'text-editor','settings'=>array('editor'=>'<p><img src="fixture.png"></p>'),'elements'=>array()),
            array('id'=>'e123abc','elType'=>'widget','widgetType'=>'html','settings'=>array('html'=>'<input id="daa-elementor-unlabelled" type="text">'),'elements'=>array())
        )
    ))
));
update_post_meta($id, '_elementor_edit_mode', 'builder');
update_post_meta($id, '_elementor_template_type', 'wp-page');
update_post_meta($id, '_elementor_version', ELEMENTOR_VERSION);
update_post_meta($id, '_elementor_data', wp_slash(wp_json_encode($nodes)));
$before = get_post_meta($id, '_elementor_data', true);
$report = DAA_Builders::elementor($id);
if (!$report['detected'] || !in_array('img_alt', array_column($report['issues'],'rule'), true)
    || !in_array('field_label', array_column($report['issues'],'rule'), true)
    || get_post_meta($id, '_elementor_data', true) !== $before) {
    throw new RuntimeException('Elementor stored data diagnosis or read-only contract failed');
}
if (DAA_Render::url('https://outside.example.test/') !== '') { throw new RuntimeException('Audit nonce must not leave the site origin'); }
echo 'Elementor ' . ELEMENTOR_VERSION . ' — stored-data read-only diagnosis OK, fixture #' . $id . "\n";
