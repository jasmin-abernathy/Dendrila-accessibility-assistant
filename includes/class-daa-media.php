<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/**
 * Media guidance. Uploading remains compatible with native WordPress/Elementor/
 * Divi uploads; new images stay pending until explicitly reviewed.
 * Existing attachments are never made invalid retroactively.
 */
final class DAA_Media
{
    public const META = '_daa_media_review';
    public const MAX_MEDIA = 100;

    public static function boot(): void
    {
        add_action('add_attachment', array(__CLASS__, 'new_attachment'));
        add_filter('attachment_fields_to_edit', array(__CLASS__, 'help_fields'), 10, 2);
        add_action('admin_post_daa_media_review', array(__CLASS__, 'save_review'));
        add_action('wp_ajax_daa_native_media_review', array(__CLASS__, 'native_review'));
        add_action('admin_enqueue_scripts', array(__CLASS__, 'enqueue'));
    }

    public static function is_image(int $id): bool
    {
        return get_post_type($id) === 'attachment' &&
            str_starts_with((string) get_post_mime_type($id), 'image/');
    }

    public static function new_attachment(int $id): void
    {
        if (self::is_image($id) && !metadata_exists('post', $id, self::META)) {
            update_post_meta($id, self::META, 'pending');
        }
    }

    public static function reviewed(string $purpose, string $alt): bool
    {
        return (in_array($purpose, array('informative', 'complex'), true) && trim($alt) !== '') ||
            ($purpose === 'decorative' && trim($alt) === '');
    }

    public static function status(int $id): string
    {
        $purpose = (string) get_post_meta($id, self::META, true);
        $alt = (string) get_post_meta($id, '_wp_attachment_image_alt', true);
        if (self::reviewed($purpose, $alt)) {
            return $purpose;
        }
        if ($purpose === 'pending') { return 'pending'; }
        if ($purpose !== '') { return 'needs_review'; }
        // Older uploads are never blocked, with or without an existing alt.
        return trim($alt) === '' ? 'legacy_missing' : 'legacy_described';
    }

    public static function library(int $before = 0, int $limit = self::MAX_MEDIA): array
    {
        $page = DAA_Inventory::page(DAA_Inventory::media_query(), $before, $limit);
        $partial = $page['more'];
        $rows = array();
        foreach ($page['ids'] as $id) {
            $id = (int) $id;
            try {
                if (!self::is_image($id)) { continue; }
                $state = self::status($id);
                $title = (string) get_the_title($id);
            } catch (Throwable $error) {
                $state = 'error';
                $title = (__('Unreadable image', 'dendrila-accessibility-assistant'));
            }
            $rows[] = array('id' => $id, 'title' => $title, 'status' => $state);
        }
        $pending = count(array_filter($rows, static fn ($row) =>
            in_array($row['status'], array('pending', 'needs_review', 'legacy_missing', 'error'), true)
        ));
        return array(
            'items' => $rows, 'pending' => $pending, 'scanned' => count($rows),
            'partial' => $partial, 'progress' => 100, 'completed' => true,
            'next_cursor' => $page['next'],
        );
    }

    public static function help_fields(array $fields, $attachment): array
    {
        if (!is_object($attachment) || !self::is_image((int) $attachment->ID)) {
            return $fields;
        }
        if (isset($fields['image_alt'])) {
            $fields['image_alt']['helps'] =
                (__('Describe what the image contributes to the content. Do not start with “image of”.', 'dendrila-accessibility-assistant') . ' ') .
                (__('For a purely decorative image, deliberately leave alternative text empty. Example: “Two volunteers planting tomatoes”. For a chart, also provide an accessible detailed description on the page.', 'dendrila-accessibility-assistant'));
        }
        if (isset($fields['post_excerpt'])) {
            $fields['post_excerpt']['helps'] =
                (__('A caption is visible below the image and provides context or credit. It does not replace alternative text.', 'dendrila-accessibility-assistant'));
        }
        if (isset($fields['post_content'])) {
            $fields['post_content']['helps'] =
                (__('A description can provide extra details. It does not replace alternative text.', 'dendrila-accessibility-assistant'));
        }
        $id = (int) $attachment->ID;
        if (current_user_can('edit_post', $id)) {
            $purpose = (string) get_post_meta($id, self::META, true);
            $state = self::status($id);
            $html = '<div class="daa-native-review" data-id="' . esc_attr((string) $id) .
                '" data-nonce="' . esc_attr(wp_create_nonce('daa_native_review_' . $id)) .
                '" data-url="' . esc_url(admin_url('admin-ajax.php')) . '">';
            $html .= ('<label>' . esc_html__('Default purpose of this image', 'dendrila-accessibility-assistant') . '<select class="daa-native-purpose"><option value="">' . esc_html__('Choose its purpose', 'dendrila-accessibility-assistant') . '</option>') .
                '<option value="informative" ' . selected($purpose, 'informative', false) . ('>' . esc_html__('Informative', 'dendrila-accessibility-assistant') . '</option>') .
                '<option value="decorative" ' . selected($purpose, 'decorative', false) . ('>' . esc_html__('Decorative', 'dendrila-accessibility-assistant') . '</option>') .
                '<option value="complex" ' . selected($purpose, 'complex', false) . ('>' . esc_html__('Complex (chart, map, etc.)', 'dendrila-accessibility-assistant') . '</option></select></label>');
            $html .= ('<p class="description">' . esc_html__('Fill in the native “Alternative text” field and save it here. Choosing a purpose is optional when saving text. An informative or complex image needs an alternative; a decorative image should have an empty one. For a complex image, also add an accessible detailed description to the page content.', 'dendrila-accessibility-assistant') . '</p>');
            $html .= ('<button type="button" class="button daa-native-confirm">' . esc_html__('Save text and purpose', 'dendrila-accessibility-assistant') . '</button>');
            $html .= '<p class="daa-native-status" role="status">' .
                esc_html(in_array($state, array('informative','decorative','complex'), true) ? (__('Purpose and alternative confirmed; review each use, especially the detailed description of complex images.', 'dendrila-accessibility-assistant')) : (__('Needs review.', 'dendrila-accessibility-assistant'))) . '</p></div>';
            if (current_user_can('manage_options')) {
                $url = add_query_arg(array('page' => 'dendrila-accessibility-assistant', 'daa_media' => $id), admin_url('admin.php'));
                $html .= '<p><a href="' . esc_url($url . '#daa-media-editor') . ('" target="_blank" rel="noopener">' . esc_html__('Open the full assistant (new tab)', 'dendrila-accessibility-assistant') . '</a></p>');
            }
            $fields['daa_accessibility'] = array('label' => (__('Accessibility', 'dendrila-accessibility-assistant')), 'input' => 'html', 'html' => $html);
        }
        return $fields;
    }

    public static function enqueue(string $hook): void
    {
        if (in_array($hook, array('upload.php', 'post.php', 'post-new.php'), true)) {
            wp_enqueue_style('daa-builder-guide', plugins_url('assets/builder-guide.css', DAA_FILE), array(), DAA_VERSION . '-guide2');
            wp_enqueue_script(
                'daa-media-help',
                plugins_url('assets/media-help.js', DAA_FILE),
                array(), DAA_VERSION . '-native4', true
            );
            wp_set_script_translations('daa-media-help', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
        }
    }

    // update_post_meta unslashes its input. Read the stored value back rather
    // than treating a false return (unchanged value) as a write failure.
    private static function persist_alt(int $id, string $alt): bool
    {
        update_post_meta($id, '_wp_attachment_image_alt', wp_slash($alt));
        return (string) get_post_meta($id, '_wp_attachment_image_alt', true) === $alt;
    }

    private static function valid_alt(string $alt): bool
    {
        return function_exists('mb_strlen') ? mb_strlen($alt, 'UTF-8') <= 1200 : strlen($alt) <= 1200;
    }

    /** Save the explicit native field value and optionally confirm its role. */
    public static function native_review(): void
    {
        $id = isset($_POST['id']) && is_scalar($_POST['id']) ? absint($_POST['id']) : 0;
        if (!$id || !self::is_image($id) || !current_user_can('edit_post', $id)) {
            wp_send_json_error(array('message' => (__('Access denied.', 'dendrila-accessibility-assistant'))), 403);
        }
        check_ajax_referer('daa_native_review_' . $id, 'nonce');
        $purpose = isset($_POST['purpose']) && is_string($_POST['purpose']) ? sanitize_key(wp_unslash($_POST['purpose'])) : '';
        $hasAlt = isset($_POST['alt']) && is_string($_POST['alt']);
        $alt = $hasAlt ? sanitize_text_field(wp_unslash($_POST['alt'])) : (string) get_post_meta($id, '_wp_attachment_image_alt', true);
        if (!self::valid_alt($alt) || ($purpose !== '' && !in_array($purpose, array('informative', 'decorative', 'complex'), true))) {
            wp_send_json_error(array('message' => (__('Invalid alternative text or purpose.', 'dendrila-accessibility-assistant'))), 422);
        }
        if ($hasAlt && !self::persist_alt($id, $alt)) {
            wp_send_json_error(array('message' => (__('Alternative text was not saved; try again.', 'dendrila-accessibility-assistant'))), 409);
        }
        if ($purpose === '') {
            if (!$hasAlt) { wp_send_json_error(array('message' => (__('Native field not found. Use the full assistant to save the text.', 'dendrila-accessibility-assistant'))), 422); }
            wp_send_json_success(array('message' => (__('Alternative text saved. You can still specify the purpose.', 'dendrila-accessibility-assistant')), 'alt' => $alt));
        }
        if (!self::reviewed($purpose, $alt)) {
            wp_send_json_error(array('message' => ($hasAlt ? (__('Alternative text saved.', 'dendrila-accessibility-assistant') . ' ') : '') . (__('Save an alternative first if the image is informative or complex, or deliberately clear it if the image is decorative.', 'dendrila-accessibility-assistant'))), 422);
        }
        update_post_meta($id, self::META, $purpose);
        if (self::status($id) !== $purpose) {
            wp_send_json_error(array('message' => (__('Confirmation was not saved; try again.', 'dendrila-accessibility-assistant'))), 409);
        }
        wp_send_json_success(array('message' => (__('Alternative text saved. Default purpose confirmed. Also check how this image is used on each page.', 'dendrila-accessibility-assistant')), 'alt' => $alt));
    }

    public static function save_review(): void
    {
        $id = isset($_POST['daa_id']) ? absint($_POST['daa_id']) : 0;
        if (!$id || !self::is_image($id) || !current_user_can('edit_post', $id)) {
            wp_die((esc_html__('You cannot edit this image.', 'dendrila-accessibility-assistant')), (esc_html__('Access denied', 'dendrila-accessibility-assistant')), array('response' => 403));
        }
        check_admin_referer('daa_media_review_' . $id);
        $mediaPage = isset($_POST['daa_media_page']) && is_scalar($_POST['daa_media_page']) ? max(1, absint($_POST['daa_media_page'])) : 1;
        $postPage = isset($_POST['daa_post_page']) && is_scalar($_POST['daa_post_page']) ? max(1, absint($_POST['daa_post_page'])) : 1;
        $purpose = isset($_POST['daa_purpose']) && is_string($_POST['daa_purpose'])
            ? sanitize_key(wp_unslash($_POST['daa_purpose'])) : '';
        $alt = isset($_POST['daa_alt']) && is_string($_POST['daa_alt'])
            ? sanitize_text_field(wp_unslash($_POST['daa_alt'])) : '';
        if (!isset($_POST['daa_alt']) || !is_string($_POST['daa_alt']) || !self::valid_alt($alt)) {
            wp_safe_redirect(add_query_arg(array(
                'page' => 'dendrila-accessibility-assistant',
                'daa_media' => $id,
                'daa_media_error' => '1', 'daa_media_page' => $mediaPage, 'daa_post_page' => $postPage,
            ), admin_url('admin.php')) . '#daa-media-editor');
            exit;
        }
        // Media itself is never deleted, replaced, or modified beyond its
        // explicitly requested accessibility metadata.
        if (!self::persist_alt($id, $alt)) {
            wp_die((esc_html__('Alternative text was not saved. Return to the form and try again.', 'dendrila-accessibility-assistant')), (esc_html__('Could not save', 'dendrila-accessibility-assistant')), array('response' => 409, 'back_link' => true));
        }
        $invalidRole = !self::reviewed($purpose, $alt);
        if (!$invalidRole) {
            update_post_meta($id, self::META, $purpose);
            if (self::status($id) !== $purpose) {
                wp_die((esc_html__('The text was saved, but the purpose was not confirmed. Try again.', 'dendrila-accessibility-assistant')), (esc_html__('Confirmation failed', 'dendrila-accessibility-assistant')), array('response' => 409, 'back_link' => true));
            }
        }
        // Keep the latest inventory consistent with the explicit review.
        $audit = get_option('daa_last_media_audit', array());
        if (is_array($audit) && is_array($audit['items'] ?? null)) {
            foreach ($audit['items'] as &$item) {
                if ((int) ($item['id'] ?? 0) === $id) { $item['status'] = self::status($id); }
            }
            unset($item);
            $audit['pending'] = count(array_filter($audit['items'], static fn($item) =>
                in_array($item['status'] ?? '', array('pending','needs_review','legacy_missing','error'), true)));
            update_option('daa_last_media_audit', $audit, false);
        }
        wp_safe_redirect(add_query_arg(array(
            'page' => 'dendrila-accessibility-assistant',
            'daa_media' => $id,
            'daa_media_saved' => '1', 'daa_media_error' => $invalidRole ? 'role' : '0',
            'daa_media_role' => $invalidRole && in_array($purpose, array('informative', 'decorative', 'complex'), true) ? $purpose : '',
            'daa_media_page' => $mediaPage, 'daa_post_page' => $postPage,
        ), admin_url('admin.php')) . '#daa-media-editor');
        exit;
    }

    public static function editor(int $id, int $mediaPage = 1, int $postPage = 1): void
    {
        if (!self::is_image($id) || !current_user_can('edit_post', $id)) {
            echo ('<p>' . esc_html__('This image cannot be edited here.', 'dendrila-accessibility-assistant') . '</p>');
            return;
        }
        $alt = (string) get_post_meta($id, '_wp_attachment_image_alt', true);
        $purpose = (string) get_post_meta($id, self::META, true);
        $state = self::status($id);
        echo ('<section class="daa-panel" id="daa-media-editor"><h2>' . esc_html__('Make this image understandable', 'dendrila-accessibility-assistant') . '</h2>');
        echo '<p><strong>' . esc_html((string) get_the_title($id)) . '</strong> · ' .
            esc_html($state === 'legacy_missing' ? (__('Older image to review', 'dendrila-accessibility-assistant')) :
                ($state === 'pending' ? (__('New image to complete', 'dendrila-accessibility-assistant')) : (__('Review image information', 'dendrila-accessibility-assistant')))) . '</p>';
        echo ('<p>' . esc_html__('Choose the purpose of this image, then save its alternative.', 'dendrila-accessibility-assistant') . '</p>');
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only feedback after a protected POST.
        $error = isset($_GET['daa_media_error']) && is_string($_GET['daa_media_error']) ? sanitize_key(wp_unslash($_GET['daa_media_error'])) : '';
        if ($error === 'role') {
            // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only redisplays a whitelisted attempted selection, never writes metadata.
            $attempt = isset($_GET['daa_media_role']) && is_string($_GET['daa_media_role']) ? sanitize_key(wp_unslash($_GET['daa_media_role'])) : '';
            $purpose = in_array($attempt, array('informative', 'decorative', 'complex'), true) ? $attempt : '';
        }
        if ($error === '1') {
            echo ('<p class="daa-caution" role="alert">' . esc_html__('Could not save: check the text (1,200 characters maximum) and try again.', 'dendrila-accessibility-assistant') . '</p>');
        }
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only status notice; media writes use the protected POST handler.
        if ($error === '0' && isset($_GET['daa_media_saved']) && is_string($_GET['daa_media_saved']) && sanitize_key(wp_unslash($_GET['daa_media_saved'])) === '1') {
            echo ('<p class="notice notice-success" role="status">' . esc_html__('Alternative text and purpose saved in the media library. Check the detailed description on the page for a complex image.', 'dendrila-accessibility-assistant') . '</p>');
        }
        if ($error === 'role') {
            echo ('<p class="daa-caution" role="alert">' . esc_html__('The text was saved, but the purpose was not confirmed. Choose an informative or complex image with an alternative, or a decorative image with empty text.', 'dendrila-accessibility-assistant') . '</p>');
        }
        echo '<form id="daa-media-review-form" method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        echo '<input type="hidden" name="action" value="daa_media_review"><input type="hidden" name="daa_id" value="' . esc_attr((string) $id) . '">';
        echo '<input type="hidden" name="daa_media_page" value="' . esc_attr((string) $mediaPage) . '"><input type="hidden" name="daa_post_page" value="' . esc_attr((string) $postPage) . '">';
        wp_nonce_field('daa_media_review_' . $id);
        echo ('<p class="daa-media-field"><label for="daa_purpose"><strong>' . esc_html__('Image purpose (required)', 'dendrila-accessibility-assistant') . '</strong></label>');
        echo '<select id="daa_purpose" name="daa_purpose" required aria-describedby="daa-role-help">';
        echo '<option value="" ' . selected(in_array($purpose, array('informative', 'decorative', 'complex'), true) ? $purpose : '', '', false) . ('>' . esc_html__('Choose purpose', 'dendrila-accessibility-assistant') . '</option>');
        echo '<option value="informative" ' . selected($purpose, 'informative', false) . ('>' . esc_html__('Informative image', 'dendrila-accessibility-assistant') . '</option>');
        echo '<option value="decorative" ' . selected($purpose, 'decorative', false) . ('>' . esc_html__('Decorative image', 'dendrila-accessibility-assistant') . '</option>');
        echo '<option value="complex" ' . selected($purpose, 'complex', false) . ('>' . esc_html__('Complex image (chart, map, etc.)', 'dendrila-accessibility-assistant') . '</option></select></p>');
        echo ('<p id="daa-role-help" class="description">' . esc_html__('Informative: conveys information or illustrates the content. Decorative: conveys no information. Complex: requires a short alternative and an accessible detailed description on the page (for example, a data table).', 'dendrila-accessibility-assistant') . '</p>');
        echo ('<p class="daa-media-field"><label for="daa_alt"><strong>' . esc_html__('Alternative text', 'dendrila-accessibility-assistant') . '</strong></label><textarea id="daa_alt" name="daa_alt" rows="3" maxlength="1200" class="large-text" aria-describedby="daa-alt-help">') .
            esc_textarea($alt) . '</textarea></p>';
        echo ('<p id="daa-alt-help" class="description">' . esc_html__('Informative example: “Three volunteers planting tomatoes”. Complex example: “Attendance chart from January to June; data in the following table”. Leave text empty for a decorative image. An alternative already embedded in a page may differ from the one in the media library.', 'dendrila-accessibility-assistant') . '</p>');
        echo ('<p class="submit"><button type="submit" class="button button-primary">' . esc_html__('Save and confirm purpose', 'dendrila-accessibility-assistant') . '</button></p>');
        echo '</form><p><a href="' . esc_url(admin_url('upload.php')) . ('">' . esc_html__('Return to the media library', 'dendrila-accessibility-assistant') . '</a></p></section>');
    }
}
