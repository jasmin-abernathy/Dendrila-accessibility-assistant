<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

final class DAA_Admin
{
    public static function menu(): void
    {
        add_menu_page(
            'Dendrila Accessibility Assistant', 'Accessibilité',
            'manage_options', 'dendrila-accessibility-assistant',
            array(__CLASS__, 'render'), 'dashicons-universal-access-alt', 66
        );
    }

    public static function assets(string $hook): void
    {
        if ($hook === 'toplevel_page_dendrila-accessibility-assistant' ||
            str_contains($hook, 'post.php') || str_contains($hook, 'post-new.php')) {
            wp_enqueue_style('daa-admin', plugins_url('assets/admin.css', DAA_FILE), array(), DAA_VERSION . '-render2');
            if ($hook === 'toplevel_page_dendrila-accessibility-assistant') {
                wp_enqueue_script('daa-scan', plugins_url('assets/scan.js', DAA_FILE), array(), DAA_VERSION . '-scan1', true);
                wp_enqueue_script('daa-media-role', plugins_url('assets/media-role.js', DAA_FILE), array(), DAA_VERSION . '-media3', true);
            }
        }
    }

    public static function scan(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die('Action réservée à l’administration.', 'Accès refusé', array('response' => 403));
        }
        check_admin_referer('daa_scan');
        try {
            $result = DAA_Job::advance(true);
            $notice = !empty($result['error']) ? 'paused' : (!empty($result['done']) ? 'scanned' : 'running');
        } catch (Throwable $error) {
            $notice = 'paused';
        }
        wp_safe_redirect(add_query_arg(array('page' => 'dendrila-accessibility-assistant',
            'daa_notice' => $notice, 'daa_continue' => $notice === 'running' ? '1' : '0',
            'daa_continue_token' => $notice === 'running' ? wp_create_nonce('daa_continue') : ''), admin_url('admin.php')));
        exit;
    }

    public static function scan_step(): void
    {
        if (!current_user_can('manage_options')) { wp_send_json_error(array('message' => 'Accès refusé.'), 403); }
        check_ajax_referer('daa_scan_step', 'nonce');
        $id = isset($_POST['run']) && is_string($_POST['run']) ? sanitize_text_field(wp_unslash($_POST['run'])) : '';
        if (!preg_match('/^[a-zA-Z0-9]{20}$/D', $id)) { wp_send_json_error(array('message' => 'Analyse non identifiée.'), 400); }
        try {
            $result = DAA_Job::advance(false, $id);
            if (!empty($result['error'])) { wp_send_json_error($result, 409); }
            wp_send_json_success($result);
        } catch (Throwable $error) {
            wp_send_json_error(array('message' => 'Impossible de poursuivre ce lot. Rechargez la page pour reprendre.'), 409);
        }
    }

    private static function report_nav(array $report, string $kind, int $other): void
    {
        $pages = (int) ($report['report_pages'] ?? 0);
        $current = (int) ($report['report_page'] ?? 1);
        if ($pages < 2) { return; }
        $key = $kind === 'posts' ? 'daa_post_page' : 'daa_media_page';
        $otherKey = $kind === 'posts' ? 'daa_media_page' : 'daa_post_page';
        $anchor = $kind === 'posts' ? '#daa-posts' : '#daa-media';
        echo '<nav aria-label="' . esc_attr($kind === 'posts' ? 'Lots de contenus' : 'Lots de médias') . '"><p>';
        foreach (array('Précédent' => $current - 1, 'Suivant' => $current + 1) as $label => $target) {
            if ($label === 'Suivant') { echo ' <strong>Lot ' . esc_html((string) $current) . ' / ' . esc_html((string) $pages) . '</strong> '; }
            if ($target < 1 || $target > $pages) { continue; }
            $url = add_query_arg(array('page' => 'dendrila-accessibility-assistant', $key => $target, $otherKey => $other), admin_url('admin.php'));
            echo '<a class="button" href="' . esc_url($url . $anchor) . '">' . esc_html($label) . '</a> ';
        }
        echo '</p></nav>';
    }

    public static function meta_boxes(): void
    {
        $types = get_post_types(array('public' => true), 'names');
        foreach ((array) $types as $type) {
            if ($type === 'attachment') { continue; }
            add_meta_box('daa_editor_help', 'Dendrila · Aide accessibilité', array(__CLASS__, 'meta_box'),
                $type, 'side', 'default');
        }
    }

    public static function meta_box($post): void
    {
        if (!is_object($post) || empty($post->ID) || !current_user_can('edit_post', (int) $post->ID)) {
            echo '<p>Analyse indisponible.</p>';
            return;
        }
        try {
            $audit = DAA_Scanner::post((int) $post->ID);
        } catch (Throwable $error) {
            echo '<p role="status">Impossible d’examiner ce contenu pour le moment. Vous pouvez continuer à modifier la page normalement.</p>';
            return;
        }
        echo '<div class="daa-editor">';
        echo '<p><strong>Diagnostic du dernier contenu enregistré</strong> — les changements non sauvegardés ne sont pas analysés ici.</p>';
        $render = get_post_status((int) $post->ID) === 'publish' && !post_password_required((int) $post->ID)
            ? DAA_Render::url((string) get_permalink((int) $post->ID)) : '';
        if ($render) {
            echo '<p><a class="button" href="' . esc_url($render) . '" target="_blank" rel="noopener noreferrer">Auditer le rendu publié (nouvel onglet)</a></p>';
        }
        if (!empty($audit['incomplete'])) {
            echo '<p class="daa-note" role="status"><strong>Analyse incomplète :</strong> certains éléments n’ont pas pu être examinés. Aucun résultat nul ne doit être interprété comme une validation.</p>';
        }
        if ($audit['issues']) {
            foreach (array_slice($audit['issues'], 0, 15) as $issue) {
                self::issue($issue);
            }
            if (count($audit['issues']) > 15) {
                echo '<details><summary>Afficher les autres observations (' . esc_html((string) (count($audit['issues']) - 15)) . ')</summary>';
                foreach (array_slice($audit['issues'], 15) as $issue) { self::issue($issue); }
                echo '</details>';
            }
        } else {
            echo '<p>Aucune observation détectée dans les éléments examinés. Le rendu réel reste à tester.</p>';
        }
        foreach ($audit['notes'] as $note) {
            echo '<p class="daa-note">' . esc_html($note) . '</p>';
        }
        echo '</div>';
    }

    private static function issue(array $issue): void
    {
        $severity = ($issue['severity'] ?? '') === 'problem' ? 'problem' : 'review';
        echo '<div class="daa-issue daa-' . esc_attr($severity) . '">';
        echo '<strong>' . ($severity === 'problem' ? 'À corriger' : 'À vérifier') . '</strong> · ' .
            esc_html((string) ($issue['source'] ?? 'Contenu'));
        echo '<p>' . esc_html((string) ($issue['detail'] ?? '')) . '</p>';
        echo '<p class="daa-help">' . esc_html((string) ($issue['help'] ?? '')) . '</p>';
        $refs = DAA_Rules::references((string) ($issue['rule'] ?? ''));
        if ($refs) {
            echo '<p class="daa-meta">Repères : <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer">WCAG ' .
                esc_html($refs['wcag']) . '</a> · <a href="https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/" target="_blank" rel="noopener noreferrer">RGAA ' .
                esc_html($refs['rgaa']) . '</a></p>';
        }
        echo '</div>';
    }

    // The following fixed GET keys control presentation only. The auto-continue flag
    // also requires its dedicated nonce before the separately protected AJAX request.
    private static function query(string $key): string
    {
        if (!in_array($key, array('daa_post_page', 'daa_media_page', 'daa_media', 'daa_notice', 'daa_continue', 'daa_continue_token'), true)) { return ''; }
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only navigation/status; automatic continuation is nonce-checked below.
        return isset($_GET[$key]) && is_string($_GET[$key]) ? sanitize_text_field(wp_unslash($_GET[$key])) : '';
    }

    public static function render(): void
    {
        if (!current_user_can('manage_options')) { return; }
        $job = DAA_Job::state();
        $summary = DAA_Job::summary($job);
        $postPage = max(1, absint(self::query('daa_post_page')));
        $mediaPage = max(1, absint(self::query('daa_media_page')));
        $notice = self::query('daa_notice');
        $autoContinue = self::query('daa_continue') === '1'
            && (bool) wp_verify_nonce(self::query('daa_continue_token'), 'daa_continue');
        $last = $job ? DAA_Job::report($job, 'posts', $postPage) : get_option('daa_last_audit', array());
        $last = is_array($last) ? $last : array();
        $rows = is_array($last['posts'] ?? null) ? $last['posts'] : array();
        $checked = $job ? (int) $job['checked'] : (int) ($last['total_checked'] ?? 0);
        $failed = $job ? (int) $job['failed'] : (int) ($last['failed'] ?? 0);
        $incomplete = $job ? (int) $job['incomplete'] : (int) ($last['incomplete'] ?? 0);
        $media = $job ? DAA_Job::report($job, 'media', $mediaPage) : get_option('daa_last_media_audit', array());
        $media = is_array($media) ? $media : array();
        $mediaItems = is_array($media['items'] ?? null) ? $media['items'] : array();
        // Refresh each displayed lot from current media metadata, so corrected items disappear without a new scan.
        foreach ($mediaItems as &$item) {
            try {
                $id = (int) ($item['id'] ?? 0);
                if (!DAA_Media::is_image($id)) { $item['status'] = 'removed'; continue; }
                $item['status'] = DAA_Media::status($id);
            } catch (Throwable $error) { $item['status'] = 'error'; }
        }
        unset($item);
        $mediaToReview = array_values(array_filter($mediaItems, static fn ($row) =>
            in_array($row['status'] ?? '', array('pending','needs_review','legacy_missing','error'), true)
        ));
        $selected = absint(self::query('daa_media'));
        $found = $job ? (int) $job['found'] : array_sum(array_map(static fn($row) => (int) ($row['count'] ?? 0), $rows));
        $affected = $job ? (int) $job['affected'] : count(array_filter($rows, static fn($row) => !empty($row['count'])));
        ?>
        <div class="wrap daa-wrap">
            <header class="daa-hero">
                <p class="daa-eyebrow">Dendrila · Accessibilité éditoriale</p>
                <h1>Accessibility Assistant <span class="daa-alpha">alpha</span></h1>
                <p>Des constats précis, des conseils pour les corriger et une lecture prudente d’Elementor et Divi, sans modifier votre site à votre place.</p>
            </header>
            <?php if ($notice === 'scanned') : ?>
                <div class="notice notice-success"><p>Analyse terminée. Résultats actualisés.</p></div>
            <?php elseif ($notice === 'paused') : ?>
                <div class="notice notice-warning"><p>Analyse en pause. Les lots déjà enregistrés restent disponibles. Vous pouvez reprendre après la fin d’une autre requête éventuelle.</p></div>
            <?php elseif ($notice === 'visitor_saved') : ?>
                <div class="notice notice-success"><p>Réglage du mode de lecture enregistré.</p></div>
            <?php endif; ?>
            <div class="daa-caution" role="note">
                <strong>Ce n’est pas un audit RGAA/WCAG.</strong>
                Les vérifications portent sur du contenu enregistré et quelques paramètres de constructeurs.
                Le diagnostic enregistré et le diagnostic du rendu sont distincts. Ouvrez « Auditer le rendu » pour contrôler le DOM, les contrastes sur fonds unis et suivre le clavier ; vérifiez manuellement les autres états et les aides techniques.
            </div>
            <?php DAA_Visitor::settings(); ?>
            <section class="daa-panel">
                <h2>Auditer la page réellement affichée</h2>
                <p>Ouvrez une page publique et choisissez « Auditer ce rendu » dans la barre d’administration, ou utilisez le lien dans les résultats ci-dessous. Le navigateur mesure les contrastes simples, repère les éléments concernés et propose un parcours clavier et des vérifications humaines.</p>
                <a class="button button-secondary" href="<?php echo esc_url(DAA_Render::url(home_url('/'))); ?>" target="_blank" rel="noopener noreferrer">Auditer l’accueil (nouvel onglet)</a>
            </section>
            <section class="daa-panel daa-first">
                <div><h2>Analyser les contenus publiés</h2>
                    <p>Parcourt les contenus publics publiés et les images de la médiathèque par petits lots, du plus récent au plus ancien. L’analyse peut être reprise après avoir quitté cette page.</p>
                    <p class="daa-meta">Les résultats de chaque lot restent consultables pendant sept jours au maximum. Les nouveaux contenus ajoutés après le début du parcours seront examinés lors d’une nouvelle analyse.</p>
                    <?php if (!empty($last['scanned_at'])) : ?>
                        <p class="daa-meta">Dernière analyse :
                        <?php echo esc_html(wp_date(get_option('date_format') . ' ' . get_option('time_format'),
                            strtotime($last['scanned_at']))); ?></p>
                    <?php endif; ?>
                </div>
                <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                    <input type="hidden" name="action" value="daa_scan">
                    <?php wp_nonce_field('daa_scan'); ?>
                    <?php submit_button($job && !$summary['done'] ? 'Reprendre l’analyse' : 'Analyser maintenant', 'primary', 'submit', false); ?>
                </form>
            </section>
            <?php if (!empty($last['scanned_at'])) : ?>
                <section class="daa-panel" aria-label="Progression de l’analyse">
                    <h2><?php echo $job && !$summary['done'] ? 'Progression de l’analyse' : 'Analyse terminée : 100 %'; ?></h2>
                    <?php if ($job) : ?>
                        <div id="daa-scan-state" data-run="<?php echo esc_attr($job['id']); ?>"
                            data-auto="<?php echo !$summary['done'] && $autoContinue ? '1' : '0'; ?>"
                            data-done="<?php echo $summary['done'] ? '1' : '0'; ?>"
                            data-nonce="<?php echo esc_attr(wp_create_nonce('daa_scan_step')); ?>"
                            data-url="<?php echo esc_url(admin_url('admin-ajax.php')); ?>"
                            data-return="<?php echo esc_url(admin_url('admin.php?page=dendrila-accessibility-assistant')); ?>">
                            <progress id="daa-scan-progress" max="100" <?php if ($summary['progress'] !== null) : ?>value="<?php echo esc_attr((string) $summary['progress']); ?>"<?php endif; ?> aria-label="Progression estimée du parcours"></progress>
                            <p id="daa-scan-message" role="status" aria-live="polite"><?php echo esc_html($summary['error'] ?: $summary['message']); ?></p>
                            <button type="button" class="button" id="daa-scan-pause" hidden>Mettre en pause après ce lot</button>
                            <p class="daa-meta">Estimation du nombre d’éléments au démarrage ; les compteurs évoluent à chaque lot. Sans JavaScript, utilisez « Reprendre l’analyse » pour traiter le lot suivant.</p>
                        </div>
                    <?php else : ?>
                        <progress max="100" value="100" aria-label="Progression de cette analyse">100 %</progress>
                    <?php endif; ?>
                    <p class="daa-meta">100 % signifie que le travail prévu est fini, même si certaines pages n’ont pas pu être vérifiées. Ce n’est pas le pourcentage de pages accessibles.</p>
                    <p><strong><?php echo esc_html((string) max(0, $checked - $failed)); ?></strong> contenu(s) examiné(s) sans erreur bloquante,
                        <strong><?php echo esc_html((string) $failed); ?></strong> échec(s),
                        <strong><?php echo esc_html((string) $incomplete); ?></strong> analyse(s) partielle(s).
                        <?php if (!$job && !empty($last['partial'])) : ?>
                            L’ancien rapport était limité aux 100 contenus les plus récents.
                        <?php endif; ?>
                    </p>
                    <?php if (!empty($last['scan_error'])) : ?>
                        <p class="daa-caution" role="alert">La liste des pages n’a pas pu être chargée. L’analyse s’est arrêtée proprement : aucune page n’a été vérifiée.</p>
                    <?php endif; ?>
                </section>
                <div class="daa-stats" aria-label="Résumé des observations">
                    <div><strong><?php echo esc_html((string) $checked); ?></strong><span>Contenus analysés</span></div>
                    <div><strong><?php echo esc_html((string) $affected); ?></strong><span>Contenus avec observations</span></div>
                    <div><strong><?php echo esc_html((string) $found); ?></strong><span>Observations (pas un score RGAA)</span></div>
                </div>
                <?php if (!$job && !empty($last['partial'])) : ?>
                    <p class="daa-caution" role="status">Ancien inventaire partiel : seuls les 100 contenus publiés les plus récents ont été parcourus.</p>
                <?php endif; ?>
                <section class="daa-panel" id="daa-posts"><h2>Résultats par contenu</h2>
                    <?php self::report_nav($last, 'posts', (int) ($media['report_page'] ?? 1)); ?>
                    <?php if (!empty($last['report_missing'])) : ?>
                        <p role="status">Ce lot n’est plus disponible dans le cache. Relancez une analyse pour le retrouver.</p>
                    <?php elseif (!$rows) : ?>
                        <p><?php echo $job && !$summary['done'] ? 'Aucun lot de contenus disponible pour le moment.' : 'Aucun contenu public trouvé dans le périmètre.'; ?></p>
                    <?php else : ?>
                        <div class="daa-results">
                        <?php foreach ($rows as $row) : ?>
                            <?php $id = (int) $row['id']; ?>
                            <article class="daa-result">
                                <div class="daa-result-head"><div><h3><?php echo esc_html($row['title'] ?: '(Sans titre)'); ?></h3>
                                    <p class="daa-meta">
                                        <?php echo esc_html((string) $row['count']); ?> observation(s) ·
                                        <?php
                                        $builders = array();
                                        if (!empty($row['builders']['elementor'])) { $builders[] = 'Elementor'; }
                                        if (!empty($row['builders']['divi'])) { $builders[] = 'Divi'; }
                                        if (!empty($row['builders']['gutenberg']) && empty($row['builders']['divi'])) { $builders[] = 'Gutenberg'; }
                                        echo esc_html($builders ? implode(' + ', $builders) : 'WordPress');
                                        ?>
                                    </p>
                                </div><div class="daa-result-actions">
                                    <?php if (current_user_can('edit_post', $id)) : ?>
                                        <a class="button button-secondary" href="<?php echo esc_url(get_edit_post_link($id, '')); ?>">Ouvrir pour corriger</a>
                                    <?php endif; ?>
                                    <?php $builder = DAA_Editor::builder_link($id, $row['builders'] ?? array()); if ($builder) : ?>
                                        <a class="button" href="<?php echo esc_url($builder['url']); ?>"><?php echo esc_html($builder['label']); ?></a>
                                    <?php endif; ?>
                                    <?php $render = get_post_status($id) === 'publish' && !post_password_required($id) ? DAA_Render::url((string) get_permalink($id)) : ''; if ($render) : ?>
                                        <a class="button" href="<?php echo esc_url($render); ?>" target="_blank" rel="noopener noreferrer">Auditer le rendu (nouvel onglet)</a>
                                    <?php endif; ?>
                                </div></div>
                                <?php if (empty($row['issues'])) : ?>
                                    <?php if (!empty($row['incomplete'])) : ?>
                                    <p class="daa-note" role="status">Analyse incomplète : certains contenus ou réglages du constructeur n’ont pas pu être lus.</p>
                                    <?php endif; ?>
                                    <p>Aucune observation affichée dans le périmètre analysé ; cela ne garantit pas une page accessible.</p>
                                <?php else : ?>
                                    <?php foreach ($row['issues'] as $issue) { self::issue($issue); } ?>
                                    <?php if ($row['count'] > count($row['issues'])) : ?>
                                        <p class="daa-note">D’autres observations sont disponibles dans l’éditeur de ce contenu.</p>
                                    <?php endif; ?>
                                <?php endif; ?>
                                <?php if (!empty($row['incomplete']) && !empty($row['issues'])) : ?>
                                    <p class="daa-note" role="status">Analyse partielle : d’autres problèmes peuvent ne pas avoir été repérés.</p>
                                <?php endif; ?>
                            </article>
                        <?php endforeach; ?>
                        </div>
                    <?php endif; ?>
                    <?php self::report_nav($last, 'posts', (int) ($media['report_page'] ?? 1)); ?>
                </section>
            <?php else : ?>
                <section class="daa-panel"><h2>Premier diagnostic</h2>
                    <p>Aucune analyse globale réalisée. Cliquez sur « Analyser maintenant » pour obtenir des pistes de correction, ou ouvrez un contenu dans l’éditeur pour voir son diagnostic local.</p>
                </section>
            <?php endif; ?>
            <?php if ($selected > 0) { DAA_Media::editor($selected, (int) ($media['report_page'] ?? 1), (int) ($last['report_page'] ?? 1)); } ?>
            <section class="daa-panel" id="daa-media">
                <h2>Médiathèque : images à compléter</h2>
                <?php
                // A fresh bounded sample is useful even before the first full scan.
                try { $recentMedia = DAA_Media::library(0, 100); }
                catch (Throwable $error) { $recentMedia = null; }
                ?>
                <?php if ($recentMedia !== null) : ?>
                    <p><strong><?php echo esc_html((string) $recentMedia['pending']); ?> image(s) à compléter</strong>
                        parmi les <?php echo esc_html((string) $recentMedia['scanned']); ?> images les plus récentes.
                        <?php if ($recentMedia['partial']) : ?>Lancez l’inventaire par lots pour examiner le reste.<?php endif; ?></p>
                    <?php if ($recentMedia['pending']) : ?>
                        <details><summary>Corriger les images récentes</summary><ul>
                        <?php foreach ($recentMedia['items'] as $recent) :
                            if (!in_array($recent['status'], array('pending', 'needs_review', 'legacy_missing', 'error'), true) || !current_user_can('edit_post', (int) $recent['id'])) { continue; }
                            $recentUrl = add_query_arg(array('page' => 'dendrila-accessibility-assistant', 'daa_media' => (int) $recent['id']), admin_url('admin.php'));
                            ?>
                            <li><a href="<?php echo esc_url($recentUrl . '#daa-media-editor'); ?>"><?php echo esc_html($recent['title'] ?: 'Image sans titre'); ?> — compléter</a></li>
                        <?php endforeach; ?>
                        </ul></details>
                    <?php endif; ?>
                <?php endif; ?>
                <p>Les nouvelles images sont mises « à compléter » après leur import. Pour finir, indiquez si l’image apporte une information, sert seulement à décorer ou nécessite une description détaillée. Les anciennes images continuent de fonctionner, même sans texte alternatif.</p>
                <?php if (!empty($media['scanned_at'])) : ?>
                    <p><strong><?php echo $job && !$summary['done'] ? 'Inventaire des images en cours' : 'Inventaire des images terminé'; ?></strong> — <?php echo esc_html((string) ($job ? $job['images'] : ($media['scanned'] ?? 0))); ?> images examinées,
                        <?php echo esc_html((string) count($mediaToReview)); ?> à revoir dans ce lot.
                        <?php if (!$job && !empty($media['partial'])) : ?>L’ancien rapport était limité aux 100 plus récentes.<?php endif; ?>
                        <?php if ($job && !empty($job['media_errors'])) : ?><?php echo esc_html((string) $job['media_errors']); ?> image(s) non lisible(s).<?php endif; ?>
                    </p>
                    <?php self::report_nav($media, 'media', (int) ($last['report_page'] ?? 1)); ?>
                    <?php if (!empty($media['report_missing'])) : ?>
                        <p role="status">Ce lot n’est plus disponible dans le cache. Relancez une analyse.</p>
                    <?php elseif (!empty($media['scan_error'])) : ?>
                        <p class="daa-caution" role="alert">La liste des images n’a pas pu être chargée. Relancez l’analyse ultérieurement.</p>
                    <?php elseif (!$mediaToReview) : ?>
                        <p><?php echo $job && !$summary['done'] && empty($mediaItems) ? 'Aucun lot de médias disponible pour le moment.' : 'Aucune image à compléter dans ce lot.'; ?></p>
                    <?php else : ?>
                        <div class="daa-media-list">
                        <?php foreach ($mediaToReview as $item) : ?>
                            <div class="daa-media-item">
                                <div><strong><?php echo esc_html($item['title'] ?: 'Image sans titre'); ?></strong>
                                    <p class="daa-meta"><?php echo $item['status'] === 'legacy_missing'
                                        ? 'Ancienne image : il manque un choix à vérifier'
                                        : ($item['status'] === 'pending' ? 'Nouvelle image : description à terminer' : 'Informations à revoir'); ?></p></div>
                                <?php if (current_user_can('edit_post', (int) $item['id'])) : ?>
                                <a class="button" href="<?php echo esc_url(add_query_arg(array(
                                    'page' => 'dendrila-accessibility-assistant',
                                    'daa_media' => (int) $item['id'],
                                    'daa_media_page' => (int) ($media['report_page'] ?? 1),
                                    'daa_post_page' => (int) ($last['report_page'] ?? 1),
                                ), admin_url('admin.php')) . '#daa-media-editor'); ?>">Compléter cette image</a>
                                <?php endif; ?>
                            </div>
                        <?php endforeach; ?>
                        </div>
                    <?php endif; ?>
                    <?php self::report_nav($media, 'media', (int) ($last['report_page'] ?? 1)); ?>
                <?php else : ?>
                    <p>Lancez une analyse pour obtenir la liste des images à compléter.</p>
                <?php endif; ?>
                <p class="daa-meta">Le texte alternatif décrit l’information utile de l’image. La légende, visible sous l’image, sert à donner du contexte ou un crédit. Une image uniquement décorative peut avoir un texte alternatif vide : il faut le confirmer volontairement.</p>
            </section>
            <p class="daa-meta">Le diagnostic d’une page s’affiche aussi dans son panneau « Dendrila · Aide accessibilité ». Enregistrez vos modifications avant de relancer les contrôles.</p>
        </div>
        <?php
    }
}
