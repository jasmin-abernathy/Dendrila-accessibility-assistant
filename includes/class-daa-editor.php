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
        add_action('wp_ajax_daa_editor_images', array(__CLASS__, 'image_summary'));
    }

    public static function blocks(): void
    {
        if (!current_user_can('edit_posts') && !current_user_can('edit_pages')) { return; }
        wp_enqueue_script('daa-block-guide', plugins_url('assets/block-guide.js', DAA_FILE),
            array('wp-plugins','wp-edit-post','wp-editor','wp-element','wp-data','wp-notices'), DAA_VERSION . '-guide2', true);
        wp_set_script_translations('daa-block-guide', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
        wp_enqueue_style('daa-builder-guide', plugins_url('assets/builder-guide.css', DAA_FILE), array(), DAA_VERSION . '-guide2');
    }

    public static function elementor(): void
    {
        if (!is_user_logged_in() || (!current_user_can('edit_posts') && !current_user_can('edit_pages'))) { return; }
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only editor context, separately authorized.
        $id = isset($_GET['post']) && is_scalar($_GET['post']) ? absint($_GET['post']) : 0;
        self::guide($id);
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
            self::guide($id);
            DAA_Media::enqueue('post.php');
        }
    }

    private static function guide(int $id): void
    {
        wp_enqueue_script('daa-builder-guide', plugins_url('assets/builder-guide.js', DAA_FILE),
            array(), DAA_VERSION . '-guide2', true);
        wp_set_script_translations('daa-builder-guide', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
        wp_enqueue_style('daa-builder-guide', plugins_url('assets/builder-guide.css', DAA_FILE),
            array(), DAA_VERSION . '-guide2');
        if ($id && current_user_can('edit_post', $id)) {
            wp_localize_script('daa-builder-guide', 'DAAEditorImages', array(
                'url' => admin_url('admin-ajax.php'), 'id' => $id,
                'nonce' => wp_create_nonce('daa_editor_images_' . $id),
            ));
        }
    }

    public static function image_summary(): void
    {
        $id = isset($_POST['id']) && is_scalar($_POST['id']) ? absint($_POST['id']) : 0;
        if (!$id || !current_user_can('edit_post', $id)) { wp_send_json_error(array(), 403); }
        check_ajax_referer('daa_editor_images_' . $id, 'nonce');
        try {
            $audit = DAA_Scanner::post($id);
            $images = array_values(array_filter($audit['issues'], static fn($issue) =>
                str_contains((string) ($issue['rule'] ?? ''), 'image') || str_starts_with((string) ($issue['rule'] ?? ''), 'img_')));
            $rows = array_slice($images, 0, 20);
            foreach ($rows as &$row) {
                if (!empty($row['media_id'])) {
                    $media = (int) $row['media_id'];
                    if (DAA_Media::is_image($media) && current_user_can('edit_post', $media)) {
                        $row['edit_url'] = get_edit_post_link($media, 'raw');
                    }
                }
            }
            unset($row);
            wp_send_json_success(array('count' => count($images), 'partial' => !empty($audit['incomplete']),
                'issues' => $rows));
        } catch (Throwable $error) {
            wp_send_json_error(array(), 503);
        }
    }

    public static function builder_link(int $id, array $builders): array
    {
        if (!current_user_can('edit_post', $id)) { return array(); }
        if (!empty($builders['elementor']) && did_action('elementor/loaded')) {
            return array('label' => (__('Edit with Elementor', 'dendrila-accessibility-assistant')), 'url' => add_query_arg(array('post'=>$id, 'action'=>'elementor'), admin_url('post.php')));
        }
        if (!empty($builders['divi']) && (function_exists('et_fb_is_enabled') || function_exists('et_builder_init'))) {
            $url = get_permalink($id);
            if (is_string($url) && $url !== '') { return array('label'=>(__('Open Divi Visual Builder', 'dendrila-accessibility-assistant')), 'url'=>add_query_arg('et_fb','1',$url)); }
        }
        return array();
    }
}
