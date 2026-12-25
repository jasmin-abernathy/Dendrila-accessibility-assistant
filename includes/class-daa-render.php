<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Render audit only on an explicit, nonce-protected admin visit. No public script or telemetry. */
final class DAA_Render
{
    private static bool $active = false;

    public static function boot(): void
    {
        add_action('template_redirect', array(__CLASS__, 'activate'), 0);
        add_action('wp_enqueue_scripts', array(__CLASS__, 'assets'));
        add_action('admin_bar_menu', array(__CLASS__, 'toolbar'), 90);
        add_filter('wp_robots', array(__CLASS__, 'robots'));
    }

    public static function url(string $url): string
    {
        if ($url === '' || !current_user_can('manage_options')) { return ''; }
        $target = wp_parse_url($url);
        $home = wp_parse_url(home_url('/'));
        if (!is_array($target) || !is_array($home) || isset($target['user']) || isset($target['pass'])
            || strtolower((string) ($target['host'] ?? '')) !== strtolower((string) ($home['host'] ?? ''))
            || ($target['scheme'] ?? '') !== ($home['scheme'] ?? '')
            || ($target['port'] ?? null) !== ($home['port'] ?? null)) { return ''; }
        return add_query_arg(array('daa_render' => '1', 'daa_token' => wp_create_nonce('daa_render')), $url);
    }

    public static function activate(): void
    {
        if (!isset($_GET['daa_render']) || !is_string($_GET['daa_render']) || $_GET['daa_render'] !== '1') { return; }
        if (!is_user_logged_in() || !current_user_can('manage_options')) { return; }
        $token = isset($_GET['daa_token']) && is_string($_GET['daa_token']) ? sanitize_text_field(wp_unslash($_GET['daa_token'])) : '';
        if (!wp_verify_nonce($token, 'daa_render')) { return; }
        if (is_feed() || is_trackback() || is_embed()) { return; }
        self::$active = true;
        if (!defined('DONOTCACHEPAGE')) { define('DONOTCACHEPAGE', true); }
        nocache_headers();
        if (!headers_sent()) { header('Referrer-Policy: no-referrer'); }
    }

    public static function is_active(): bool
    {
        return self::$active;
    }

    public static function robots(array $robots): array
    {
        if (self::$active) { $robots['noindex'] = true; $robots['nofollow'] = true; }
        return $robots;
    }

    public static function assets(): void
    {
        if (!self::$active) { return; }
        wp_enqueue_script('daa-render-engine', plugins_url('assets/render-audit.js', DAA_FILE), array(), DAA_VERSION . '-render3', true);
        wp_set_script_translations('daa-render-engine', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
        DAA_Visitor::enqueue_provider();
        wp_enqueue_script('daa-render-panel', plugins_url('assets/render-panel.js', DAA_FILE), array('daa-render-engine', 'daa-reading-provider'), DAA_VERSION . '-render3', true);
        wp_set_script_translations('daa-render-panel', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
    }

    public static function toolbar($bar): void
    {
        if (is_admin() || !current_user_can('manage_options')) { return; }
        $id = get_queried_object_id();
        // Admin bar on a public page; use the canonical path for singular pages.
        $url = is_singular() && $id > 0 ? get_permalink($id) : '';
        if (!$url && (is_front_page() || is_home())) { $url = home_url('/'); }
        if (!$url && is_archive()) {
            $object = get_queried_object();
            if ($object instanceof WP_Term) { $url = get_term_link($object); }
            elseif (is_post_type_archive()) { $url = get_post_type_archive_link((string) get_query_var('post_type')); }
        }
        if (!is_string($url) || $url === '') { return; }
        $audit = self::url($url);
        if ($audit !== '') { $bar->add_node(array('id'=>'daa_render', 'title'=>(__('Audit this page', 'dendrila-accessibility-assistant')), 'href'=>$audit)); }
    }
}
