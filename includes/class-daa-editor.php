<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

final class DAA_Editor
{
    public static function boot(): void
    {
        add_action('enqueue_block_editor_assets', array(__CLASS__, 'blocks'));
        add_action('elementor/editor/after_enqueue_scripts', array(__CLASS__, 'elementor'));
        add_action('wp_enqueue_scripts', array(__CLASS__, 'divi'), 30);
    }

    public static function blocks(): void
    {
        if (!current_user_can('edit_posts') && !current_user_can('edit_pages')) { return; }
        wp_enqueue_script('daa-block-guide', plugins_url('assets/block-guide.js', DAA_FILE),
            array('wp-plugins','wp-edit-post','wp-element','wp-data'), DAA_VERSION . '-guide1', true);
    }

    public static function elementor(): void
    {
        if (!is_user_logged_in() || (!current_user_can('edit_posts') && !current_user_can('edit_pages'))) { return; }
        self::guide();
        DAA_Media::enqueue('post.php');
    }

    public static function divi(): void
    {
        $id = get_queried_object_id();
        if (!$id || !current_user_can('edit_post', $id)) { return; }
        // Visual Builder only, never on a normal public page.
        $active = function_exists('et_fb_is_enabled') && et_fb_is_enabled();
        // Divi 5 may expose the Visual Builder before legacy helper functions.
        // This is a read-only UI flag, gated by edit_post above.
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only builder detection, gated by edit_post; no action or data change.
        $flag = isset($_GET['et_fb']) && is_string($_GET['et_fb']) ? sanitize_key(wp_unslash($_GET['et_fb'])) : '';
        if (!$active && $flag === '1') {
            $active = strtolower((string) get_template()) === 'divi' || class_exists('ET_Builder_Module');
        }
        if ($active) {
            self::guide();
            DAA_Media::enqueue('post.php');
        }
    }

    private static function guide(): void
    {
        wp_enqueue_script('daa-builder-guide', plugins_url('assets/builder-guide.js', DAA_FILE),
            array(), DAA_VERSION . '-guide1', true);
        wp_enqueue_style('daa-builder-guide', plugins_url('assets/builder-guide.css', DAA_FILE),
            array(), DAA_VERSION . '-guide1');
    }

    public static function builder_link(int $id, array $builders): array
    {
        if (!current_user_can('edit_post', $id)) { return array(); }
        if (!empty($builders['elementor']) && did_action('elementor/loaded')) {
            return array('label' => 'Modifier avec Elementor', 'url' => add_query_arg(array('post'=>$id, 'action'=>'elementor'), admin_url('post.php')));
        }
        if (!empty($builders['divi']) && (function_exists('et_fb_is_enabled') || function_exists('et_builder_init'))) {
            $url = get_permalink($id);
            if (is_string($url) && $url !== '') { return array('label'=>'Ouvrir Divi Visual Builder', 'url'=>add_query_arg('et_fb','1',$url)); }
        }
        return array();
    }
}
