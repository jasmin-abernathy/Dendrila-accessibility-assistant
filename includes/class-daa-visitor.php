<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Optional visitor reading style; separate from the authenticated audit. */
final class DAA_Visitor
{
    private const OPTION = 'daa_visitor_position';

    public static function boot(): void
    {
        add_action('admin_post_daa_visitor_settings', array(__CLASS__, 'save'));
        add_action('wp_enqueue_scripts', array(__CLASS__, 'assets'), 99);
        add_action('wp_footer', array(__CLASS__, 'button'), 10);
    }

    private static function position(): string
    {
        $value = get_option(self::OPTION, 'off');
        return in_array($value, array('left', 'right'), true) ? $value : 'off';
    }

    private static function native_retro(): bool
    {
        return function_exists('dendrila_retro_layout_mode')
            && in_array(dendrila_retro_layout_mode(), array('visitor', 'responsive'), true);
    }

    public static function enqueue_provider(): void
    {
        wp_enqueue_script('daa-reading-provider', plugins_url('assets/reading-provider.js', DAA_FILE), array(), DAA_VERSION . '-reading10', true);
    }

    private static function public_context(): bool
    {
        if (is_admin() || is_feed() || is_trackback() || is_embed()
            || is_preview() || is_customize_preview() || DAA_Render::is_active()) { return false; }
        // Keep authoring interfaces and the original rendered audit independent.
        if (is_user_logged_in()) {
            if (function_exists('et_fb_is_enabled') && et_fb_is_enabled()) { return false; }
            if (wp_script_is('daa-builder-guide', 'enqueued')) { return false; }
            if (did_action('elementor/loaded') && class_exists('\\Elementor\\Plugin')
                && isset(\Elementor\Plugin::$instance->preview)
                && \Elementor\Plugin::$instance->preview->is_preview_mode()) { return false; }
        }
        return true;
    }

    private static function available(): bool
    {
        return self::position() !== 'off' && self::public_context() && !self::native_retro();
    }

    public static function assets(): void
    {
        $audit = DAA_Render::is_active();
        if (!$audit && !self::public_context()) { return; }
        if (!$audit && self::native_retro()) {
            // Recent Retro versions own their server-side display preference.
            if (function_exists('dendrila_retro_manages_layout_preference') && dendrila_retro_manages_layout_preference()) { return; }
            // Keep the older theme's CSS-only switch. Load only its persistence bridge,
            // even when the plugin's own eye is disabled; never in an audit.
            self::enqueue_provider();
            $url = add_query_arg('daa_site', md5(home_url('/')), plugins_url('assets/retro-persistence.js', DAA_FILE));
            wp_enqueue_script('daa-retro-persistence', $url, array('daa-reading-provider'), DAA_VERSION . '-retro1', true);
            return;
        }
        if (!$audit && !self::available()) { return; }
        wp_enqueue_style('daa-visitor', plugins_url('assets/visitor.css', DAA_FILE), array(), DAA_VERSION . '-reading10');
        self::enqueue_provider();
        if (!$audit) {
            wp_enqueue_script('daa-visitor', plugins_url('assets/visitor.js', DAA_FILE), array('daa-reading-provider'), DAA_VERSION . '-reading10', true);
        }
    }

    public static function button(): void
    {
        static $rendered = false;
        if ($rendered || !wp_script_is('daa-visitor', 'enqueued') || !self::available()) { return; }
        $rendered = true;
        $enable = __('Enable accessible reading mode', 'dendrila-accessibility-assistant');
        $disable = __('Disable accessible reading mode', 'dendrila-accessibility-assistant');
        ?>
        <button id="daa-reading-eye" type="button" class="daa-reading-eye daa-reading-<?php echo esc_attr(self::position()); ?>"
            aria-label="<?php echo esc_attr($enable); ?>" title="<?php echo esc_attr($enable); ?>" aria-pressed="false"
            data-enable="<?php echo esc_attr($enable); ?>" data-disable="<?php echo esc_attr($disable); ?>"
            data-storage-key="<?php echo esc_attr('daa-reading-' . md5(home_url('/'))); ?>" hidden>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
            </svg>
        </button>
        <?php
    }

    public static function settings(): void
    {
        if (!current_user_can('manage_options')) { return; }
        ?>
        <section class="daa-panel">
            <h2><?php echo esc_html__('Reading mode for visitors', 'dendrila-accessibility-assistant'); ?></h2>
            <p><?php echo esc_html__('An eye button lets visitors choose a more readable presentation: contrast, typography, links, focus and reduced motion. The choice stays in the browser. Recognized Divi columns in the main content are arranged vertically; saved content and layout are unchanged. The audit can preview the mode even when the public button is disabled. When Retro provides its own eye button, no second button is shown and the reading choice is remembered locally, even if the Dendrila eye is disabled.', 'dendrila-accessibility-assistant'); ?></p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="daa_visitor_settings">
                <?php wp_nonce_field('daa_visitor_settings'); ?>
                <p><label for="daa-visitor-position"><strong><?php echo esc_html__('Show the eye button', 'dendrila-accessibility-assistant'); ?></strong></label></p>
                <select id="daa-visitor-position" name="daa_visitor_position">
                    <option value="off" <?php selected(self::position(), 'off'); ?>><?php echo esc_html__('Disabled', 'dendrila-accessibility-assistant'); ?></option>
                    <option value="left" <?php selected(self::position(), 'left'); ?>><?php echo esc_html__('Bottom left', 'dendrila-accessibility-assistant'); ?></option>
                    <option value="right" <?php selected(self::position(), 'right'); ?>><?php echo esc_html__('Bottom right', 'dendrila-accessibility-assistant'); ?></option>
                </select>
                <?php submit_button((__('Save reading mode', 'dendrila-accessibility-assistant')), 'secondary', 'submit', false); ?>
            </form>
            <p class="description"><?php echo esc_html__('Test the theme’s pages, menus and forms before enabling this in production; choose a side that does not cover any controls. Clear the page cache after changes. This mode does not replace editorial corrections or an accessibility audit.', 'dendrila-accessibility-assistant'); ?></p>
        </section>
        <?php
    }

    public static function save(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die((esc_html__('Administration only.', 'dendrila-accessibility-assistant')), (esc_html__('Access denied', 'dendrila-accessibility-assistant')), array('response' => 403));
        }
        check_admin_referer('daa_visitor_settings');
        $position = isset($_POST['daa_visitor_position']) && is_string($_POST['daa_visitor_position'])
            ? sanitize_key(wp_unslash($_POST['daa_visitor_position'])) : '';
        if (!in_array($position, array('off', 'left', 'right'), true)) {
            wp_die((esc_html__('Invalid setting.', 'dendrila-accessibility-assistant')), (esc_html__('Invalid setting', 'dendrila-accessibility-assistant')), array('response' => 400));
        }
        update_option(self::OPTION, $position, false);
        wp_safe_redirect(add_query_arg(array('page' => 'dendrila-accessibility-assistant', 'daa_notice' => 'visitor_saved'), admin_url('admin.php')));
        exit;
    }
}
