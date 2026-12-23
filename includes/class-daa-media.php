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
                $title = 'Image non lisible';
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
                'Décrivez ce que cette image apporte au contenu. Ne commencez pas par « image de ». ' .
                'Pour une image seulement décorative, le texte alternatif doit être laissé vide volontairement. Exemple : « Deux bénévoles plantent des tomates ». Pour un graphique, prévoyez aussi une description détaillée accessible dans la page.';
        }
        if (isset($fields['post_excerpt'])) {
            $fields['post_excerpt']['helps'] =
                'La légende est un texte visible sous l’image, utile pour expliquer son contexte ou son crédit. Elle ne remplace pas le texte alternatif.';
        }
        if (isset($fields['post_content'])) {
            $fields['post_content']['helps'] =
                'La description peut apporter des détails complémentaires. Elle ne remplace pas le texte alternatif.';
        }
        $id = (int) $attachment->ID;
        if (current_user_can('edit_post', $id)) {
            $purpose = (string) get_post_meta($id, self::META, true);
            $state = self::status($id);
            $html = '<div class="daa-native-review" data-id="' . esc_attr((string) $id) .
                '" data-nonce="' . esc_attr(wp_create_nonce('daa_native_review_' . $id)) .
                '" data-url="' . esc_url(admin_url('admin-ajax.php')) . '">';
            $html .= '<label>Usage par défaut de cette image<select class="daa-native-purpose"><option value="">Choisir son rôle</option>' .
                '<option value="informative" ' . selected($purpose, 'informative', false) . '>Informative</option>' .
                '<option value="decorative" ' . selected($purpose, 'decorative', false) . '>Décorative</option>' .
                '<option value="complex" ' . selected($purpose, 'complex', false) . '>Complexe (graphique, carte…)</option></select></label>';
            $html .= '<p class="description">Renseignez le champ natif « Texte alternatif », puis enregistrez-le ici. Le rôle est facultatif pour enregistrer le texte. Une image informative ou complexe doit avoir une alternative ; une décoration doit rester vide. Pour une image complexe, ajoutez aussi une description détaillée accessible dans le contenu de la page.</p>';
            $html .= '<button type="button" class="button daa-native-confirm">Enregistrer le texte et le rôle</button>';
            $html .= '<p class="daa-native-status" role="status">' .
                esc_html(in_array($state, array('informative','decorative','complex'), true) ? 'Rôle et alternative validés ; vérifiez chaque usage, notamment la description détaillée des images complexes.' : 'À vérifier.') . '</p></div>';
            if (current_user_can('manage_options')) {
                $url = add_query_arg(array('page' => 'dendrila-accessibility-assistant', 'daa_media' => $id), admin_url('admin.php'));
                $html .= '<p><a href="' . esc_url($url . '#daa-media-editor') . '" target="_blank" rel="noopener">Ouvrir l’assistant complet (nouvel onglet)</a></p>';
            }
            $fields['daa_accessibility'] = array('label' => 'Accessibilité', 'input' => 'html', 'html' => $html);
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
            wp_send_json_error(array('message' => 'Accès refusé.'), 403);
        }
        check_ajax_referer('daa_native_review_' . $id, 'nonce');
        $purpose = isset($_POST['purpose']) && is_string($_POST['purpose']) ? sanitize_key(wp_unslash($_POST['purpose'])) : '';
        $hasAlt = isset($_POST['alt']) && is_string($_POST['alt']);
        $alt = $hasAlt ? sanitize_text_field(wp_unslash($_POST['alt'])) : (string) get_post_meta($id, '_wp_attachment_image_alt', true);
        if (!self::valid_alt($alt) || ($purpose !== '' && !in_array($purpose, array('informative', 'decorative', 'complex'), true))) {
            wp_send_json_error(array('message' => 'Texte alternatif ou rôle invalide.'), 422);
        }
        if ($hasAlt && !self::persist_alt($id, $alt)) {
            wp_send_json_error(array('message' => 'Le texte alternatif n’a pas été enregistré ; réessayez.'), 409);
        }
        if ($purpose === '') {
            if (!$hasAlt) { wp_send_json_error(array('message' => 'Champ natif introuvable. Utilisez l’assistant complet pour enregistrer le texte.'), 422); }
            wp_send_json_success(array('message' => 'Texte alternatif enregistré. Vous pouvez encore préciser le rôle.', 'alt' => $alt));
        }
        if (!self::reviewed($purpose, $alt)) {
            wp_send_json_error(array('message' => ($hasAlt ? 'Texte alternatif enregistré. ' : '') . 'Enregistrez d’abord une alternative si l’image est informative ou complexe, ou videz-la volontairement si elle est décorative.'), 422);
        }
        update_post_meta($id, self::META, $purpose);
        if (self::status($id) !== $purpose) {
            wp_send_json_error(array('message' => 'La validation n’a pas été enregistrée ; réessayez.'), 409);
        }
        wp_send_json_success(array('message' => 'Texte alternatif enregistré. Usage par défaut validé. Vérifiez aussi l’usage de cette image dans chaque page.', 'alt' => $alt));
    }

    public static function save_review(): void
    {
        $id = isset($_POST['daa_id']) ? absint($_POST['daa_id']) : 0;
        if (!$id || !self::is_image($id) || !current_user_can('edit_post', $id)) {
            wp_die('Vous ne pouvez pas modifier cette image.', 'Accès refusé', array('response' => 403));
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
            wp_die('Le texte alternatif n’a pas été enregistré. Revenez au formulaire et réessayez.', 'Enregistrement impossible', array('response' => 409, 'back_link' => true));
        }
        $invalidRole = !self::reviewed($purpose, $alt);
        if (!$invalidRole) {
            update_post_meta($id, self::META, $purpose);
            if (self::status($id) !== $purpose) {
                wp_die('Le texte a été enregistré, mais pas la validation du rôle. Réessayez.', 'Validation impossible', array('response' => 409, 'back_link' => true));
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
            echo '<p>Cette image ne peut pas être modifiée ici.</p>';
            return;
        }
        $alt = (string) get_post_meta($id, '_wp_attachment_image_alt', true);
        $purpose = (string) get_post_meta($id, self::META, true);
        $state = self::status($id);
        echo '<section class="daa-panel" id="daa-media-editor"><h2>Rendre cette image compréhensible</h2>';
        echo '<p><strong>' . esc_html((string) get_the_title($id)) . '</strong> · ' .
            esc_html($state === 'legacy_missing' ? 'Ancienne image à revoir' :
                ($state === 'pending' ? 'Nouvelle image à compléter' : 'Vérification des informations')) . '</p>';
        echo '<p>Choisissez le rôle de cette image, puis enregistrez son alternative.</p>';
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only feedback after a protected POST.
        $error = isset($_GET['daa_media_error']) && is_string($_GET['daa_media_error']) ? sanitize_key(wp_unslash($_GET['daa_media_error'])) : '';
        if ($error === 'role') {
            // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only redisplays a whitelisted attempted selection, never writes metadata.
            $attempt = isset($_GET['daa_media_role']) && is_string($_GET['daa_media_role']) ? sanitize_key(wp_unslash($_GET['daa_media_role'])) : '';
            $purpose = in_array($attempt, array('informative', 'decorative', 'complex'), true) ? $attempt : '';
        }
        if ($error === '1') {
            echo '<p class="daa-caution" role="alert">Enregistrement impossible : vérifiez le texte (1 200 caractères maximum) et réessayez.</p>';
        }
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only status notice; media writes use the protected POST handler.
        if ($error === '0' && isset($_GET['daa_media_saved']) && is_string($_GET['daa_media_saved']) && sanitize_key(wp_unslash($_GET['daa_media_saved'])) === '1') {
            echo '<p class="notice notice-success" role="status">Texte alternatif et rôle enregistrés dans la médiathèque. Vérifiez la description détaillée dans la page pour une image complexe.</p>';
        }
        if ($error === 'role') {
            echo '<p class="daa-caution" role="alert">Le texte a été enregistré, mais le rôle n’a pas été validé. Choisissez une image informative avec une alternative, ou complexe avec une alternative, ou une image décorative avec un texte vide.</p>';
        }
        echo '<form id="daa-media-review-form" method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        echo '<input type="hidden" name="action" value="daa_media_review"><input type="hidden" name="daa_id" value="' . esc_attr((string) $id) . '">';
        echo '<input type="hidden" name="daa_media_page" value="' . esc_attr((string) $mediaPage) . '"><input type="hidden" name="daa_post_page" value="' . esc_attr((string) $postPage) . '">';
        wp_nonce_field('daa_media_review_' . $id);
        echo '<p class="daa-media-field"><label for="daa_purpose"><strong>Rôle de l’image (obligatoire)</strong></label>';
        echo '<select id="daa_purpose" name="daa_purpose" required aria-describedby="daa-role-help">';
        echo '<option value="" ' . selected(in_array($purpose, array('informative', 'decorative', 'complex'), true) ? $purpose : '', '', false) . '>Choisir le rôle</option>';
        echo '<option value="informative" ' . selected($purpose, 'informative', false) . '>Image informative</option>';
        echo '<option value="decorative" ' . selected($purpose, 'decorative', false) . '>Image décorative</option>';
        echo '<option value="complex" ' . selected($purpose, 'complex', false) . '>Image complexe (graphique, carte…)</option></select></p>';
        echo '<p id="daa-role-help" class="description">Informative : transmet une information ou illustre le propos. Décorative : ne transmet aucune information. Complexe : demande une alternative courte et une description détaillée accessible dans la page (par exemple un tableau de données).</p>';
        echo '<p class="daa-media-field"><label for="daa_alt"><strong>Texte alternatif</strong></label><textarea id="daa_alt" name="daa_alt" rows="3" maxlength="1200" class="large-text" aria-describedby="daa-alt-help">' .
            esc_textarea($alt) . '</textarea></p>';
        echo '<p id="daa-alt-help" class="description">Exemple informatif : « Trois bénévoles plantent des tomates ». Exemple complexe : « Graphique de fréquentation de janvier à juin ; données dans le tableau suivant ». Pour une image décorative, laissez le texte vide. Une alternative déjà intégrée dans une page peut être indépendante de celle de la médiathèque.</p>';
        echo '<p class="submit"><button type="submit" class="button button-primary">Enregistrer et valider le rôle</button></p>';
        echo '</form><p><a href="' . esc_url(admin_url('upload.php')) . '">Retour à la médiathèque</a></p></section>';
    }
}
