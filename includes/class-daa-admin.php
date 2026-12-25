<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

final class DAA_Admin
{
    public static function menu(): void
    {
        add_menu_page(
            'Dendrila Accessibility Assistant', (__('Accessibility', 'dendrila-accessibility-assistant')),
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
                wp_set_script_translations('daa-scan', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
                wp_enqueue_script('daa-media-role', plugins_url('assets/media-role.js', DAA_FILE), array(), DAA_VERSION . '-media3', true);
                wp_set_script_translations('daa-media-role', 'dendrila-accessibility-assistant', DAA_DIR . 'languages');
            }
        }
    }

    public static function scan(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die((esc_html__('Administration only.', 'dendrila-accessibility-assistant')), (esc_html__('Access denied', 'dendrila-accessibility-assistant')), array('response' => 403));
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
        if (!current_user_can('manage_options')) { wp_send_json_error(array('message' => (__('Access denied.', 'dendrila-accessibility-assistant'))), 403); }
        check_ajax_referer('daa_scan_step', 'nonce');
        $id = isset($_POST['run']) && is_string($_POST['run']) ? sanitize_text_field(wp_unslash($_POST['run'])) : '';
        if (!preg_match('/^[a-zA-Z0-9]{20}$/D', $id)) { wp_send_json_error(array('message' => (__('Scan not identified.', 'dendrila-accessibility-assistant'))), 400); }
        try {
            $result = DAA_Job::advance(false, $id);
            if (!empty($result['error'])) { wp_send_json_error($result, 409); }
            wp_send_json_success($result);
        } catch (Throwable $error) {
            wp_send_json_error(array('message' => (__('Could not continue this batch. Reload the page to resume.', 'dendrila-accessibility-assistant'))), 409);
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
        echo '<nav aria-label="' . esc_attr($kind === 'posts' ? (__('Content batches', 'dendrila-accessibility-assistant')) : (__('Media batches', 'dendrila-accessibility-assistant'))) . '"><p>';
        foreach (array(array(__('Previous', 'dendrila-accessibility-assistant'), $current - 1), array(__('Next', 'dendrila-accessibility-assistant'), $current + 1)) as $index => [$label, $target]) {
            if ($index === 1) { echo (' <strong>' . esc_html__('Batch', 'dendrila-accessibility-assistant') . ' ') . esc_html((string) $current) . ' / ' . esc_html((string) $pages) . '</strong> '; }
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
            add_meta_box('daa_editor_help', (__('Dendrila · Accessibility help', 'dendrila-accessibility-assistant')), array(__CLASS__, 'meta_box'),
                $type, 'side', 'default');
        }
    }

    public static function meta_box($post): void
    {
        if (!is_object($post) || empty($post->ID) || !current_user_can('edit_post', (int) $post->ID)) {
            echo ('<p>' . esc_html__('Analysis unavailable.', 'dendrila-accessibility-assistant') . '</p>');
            return;
        }
        try {
            $audit = DAA_Scanner::post((int) $post->ID);
        } catch (Throwable $error) {
            echo ('<p role="status">' . esc_html__('Unable to examine this content right now. You can continue editing the page normally.', 'dendrila-accessibility-assistant') . '</p>');
            return;
        }
        echo '<div class="daa-editor">';
        echo ('<p><strong>' . esc_html__('Review of the last saved content', 'dendrila-accessibility-assistant') . '</strong>' . ' ' . esc_html__('— unsaved changes are not analyzed here.', 'dendrila-accessibility-assistant') . '</p>');
        $render = get_post_status((int) $post->ID) === 'publish' && !post_password_required((int) $post->ID)
            ? DAA_Render::url((string) get_permalink((int) $post->ID)) : '';
        if ($render) {
            echo '<p><a class="button" href="' . esc_url($render) . ('" target="_blank" rel="noopener noreferrer">' . esc_html__('Audit the published page (new tab)', 'dendrila-accessibility-assistant') . '</a></p>');
        }
        if (!empty($audit['incomplete'])) {
            echo ('<p class="daa-note" role="status"><strong>' . esc_html__('Incomplete analysis:', 'dendrila-accessibility-assistant') . '</strong>' . ' ' . esc_html__('some elements could not be examined. Zero findings must not be interpreted as confirmation.', 'dendrila-accessibility-assistant') . '</p>');
        }
        if ($audit['issues']) {
            foreach (array_slice($audit['issues'], 0, 15) as $issue) {
                self::issue($issue);
            }
            if (count($audit['issues']) > 15) {
                echo ('<details><summary>' . esc_html__('Show other findings (', 'dendrila-accessibility-assistant')) . esc_html((string) (count($audit['issues']) - 15)) . ')</summary>';
                foreach (array_slice($audit['issues'], 15) as $issue) { self::issue($issue); }
                echo '</details>';
            }
        } else {
            echo ('<p>' . esc_html__('No findings detected in the inspected elements. The rendered page still needs testing.', 'dendrila-accessibility-assistant') . '</p>');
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
        echo '<strong>' . ($severity === 'problem' ? (esc_html__('Needs correction', 'dendrila-accessibility-assistant')) : (esc_html__('Needs review', 'dendrila-accessibility-assistant'))) . '</strong> · ' .
            esc_html((string) ($issue['source'] ?? (__('Content', 'dendrila-accessibility-assistant'))));
        echo '<p>' . esc_html((string) ($issue['detail'] ?? '')) . '</p>';
        echo '<p class="daa-help">' . esc_html((string) ($issue['help'] ?? '')) . '</p>';
        $refs = DAA_Rules::references((string) ($issue['rule'] ?? ''));
        if ($refs) {
            echo ('<p class="daa-meta">' . esc_html__('References:', 'dendrila-accessibility-assistant') . ' ' . '<a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer">WCAG ') .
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
                <p class="daa-eyebrow"><?php echo esc_html__('Dendrila · Editorial accessibility', 'dendrila-accessibility-assistant'); ?></p>
                <h1>Accessibility Assistant <span class="daa-alpha">alpha</span></h1>
                <p><?php echo esc_html__('Specific findings, guidance to fix them and cautious checks of Elementor and Divi, without modifying your site for you.', 'dendrila-accessibility-assistant'); ?></p>
            </header>
            <?php if ($notice === 'scanned') : ?>
                <div class="notice notice-success"><p><?php echo esc_html__('Scan complete. Results updated.', 'dendrila-accessibility-assistant'); ?></p></div>
            <?php elseif ($notice === 'paused') : ?>
                <div class="notice notice-warning"><p><?php echo esc_html__('Scan paused. Saved batches remain available. Resume when any other request has finished.', 'dendrila-accessibility-assistant'); ?></p></div>
            <?php elseif ($notice === 'visitor_saved') : ?>
                <div class="notice notice-success"><p><?php echo esc_html__('Reading mode setting saved.', 'dendrila-accessibility-assistant'); ?></p></div>
            <?php endif; ?>
            <div class="daa-caution" role="note">
                <strong><?php echo esc_html__('This is not a WCAG or RGAA audit.', 'dendrila-accessibility-assistant'); ?></strong>
                <?php echo esc_html__('The checks cover stored content and some builder settings. The stored-content scan and rendered-page audit are separate. Open “Audit the rendered page” to inspect the DOM, contrast on solid backgrounds and keyboard navigation; manually check other states and assistive technology.', 'dendrila-accessibility-assistant'); ?>
            </div>
            <?php DAA_Visitor::settings(); ?>
            <section class="daa-panel">
                <h2><?php echo esc_html__('Audit the rendered page', 'dendrila-accessibility-assistant'); ?></h2>
                <p><?php echo esc_html__('Open a public page and choose “Audit this page” in the admin bar, or use the link in the results below. The browser measures simple contrast, locates affected elements and offers a keyboard walkthrough and manual checks.', 'dendrila-accessibility-assistant'); ?></p>
                <a class="button button-secondary" href="<?php echo esc_url(DAA_Render::url(home_url('/'))); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html__('Audit the home page (new tab)', 'dendrila-accessibility-assistant'); ?></a>
            </section>
            <section class="daa-panel daa-first">
                <div><h2><?php echo esc_html__('Scan published content', 'dendrila-accessibility-assistant'); ?></h2>
                    <p><?php echo esc_html__('Scan public published content and media library images in small batches, newest first. The scan can resume after leaving this page.', 'dendrila-accessibility-assistant'); ?></p>
                    <p class="daa-meta"><?php echo esc_html__('Each batch’s results remain available for up to seven days. Content added after the scan starts will be examined in a new scan.', 'dendrila-accessibility-assistant'); ?></p>
                    <?php if (!empty($last['scanned_at'])) : ?>
                        <p class="daa-meta"><?php echo esc_html__('Last scan:', 'dendrila-accessibility-assistant'); ?>
                        <?php echo esc_html(wp_date(get_option('date_format') . ' ' . get_option('time_format'),
                            strtotime($last['scanned_at']))); ?></p>
                    <?php endif; ?>
                </div>
                <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                    <input type="hidden" name="action" value="daa_scan">
                    <?php wp_nonce_field('daa_scan'); ?>
                    <?php submit_button($job && !$summary['done'] ? (__('Resume scan', 'dendrila-accessibility-assistant')) : (__('Scan now', 'dendrila-accessibility-assistant')), 'primary', 'submit', false); ?>
                </form>
            </section>
            <?php if (!empty($last['scanned_at'])) : ?>
                <section class="daa-panel" aria-label="<?php echo esc_attr__('Scan progress', 'dendrila-accessibility-assistant'); ?>">
                    <h2><?php echo $job && !$summary['done'] ? (esc_html__('Scan progress', 'dendrila-accessibility-assistant')) : (esc_html__('Scan complete: 100%', 'dendrila-accessibility-assistant')); ?></h2>
                    <?php if ($job) : ?>
                        <div id="daa-scan-state" data-run="<?php echo esc_attr($job['id']); ?>"
                            data-auto="<?php echo !$summary['done'] && $autoContinue ? '1' : '0'; ?>"
                            data-done="<?php echo $summary['done'] ? '1' : '0'; ?>"
                            data-nonce="<?php echo esc_attr(wp_create_nonce('daa_scan_step')); ?>"
                            data-url="<?php echo esc_url(admin_url('admin-ajax.php')); ?>"
                            data-return="<?php echo esc_url(admin_url('admin.php?page=dendrila-accessibility-assistant')); ?>">
                            <progress id="daa-scan-progress" max="100" <?php if ($summary['progress'] !== null) : ?>value="<?php echo esc_attr((string) $summary['progress']); ?>"<?php endif; ?> aria-label="<?php echo esc_html__('Estimated scan progress', 'dendrila-accessibility-assistant'); ?>"></progress>
                            <p id="daa-scan-message" role="status" aria-live="polite"><?php echo esc_html($summary['error'] ?: $summary['message']); ?></p>
                            <button type="button" class="button" id="daa-scan-pause" hidden><?php echo esc_html__('Pause after this batch', 'dendrila-accessibility-assistant'); ?></button>
                            <p class="daa-meta"><?php echo esc_html__('The number of items is estimated at the start; counters update with each batch. Without JavaScript, choose “Resume scan” to process the next batch.', 'dendrila-accessibility-assistant'); ?></p>
                        </div>
                    <?php else : ?>
                        <progress max="100" value="100" aria-label="<?php echo esc_html__('Progress of this scan', 'dendrila-accessibility-assistant'); ?>">100 %</progress>
                    <?php endif; ?>
                    <p class="daa-meta"><?php echo esc_html__('100% means the planned work is finished, even if some pages could not be checked. It is not the percentage of accessible pages.', 'dendrila-accessibility-assistant'); ?></p>
                    <p><strong><?php echo esc_html((string) max(0, $checked - $failed)); ?></strong> <?php echo esc_html__('content item(s) examined without a blocking error,', 'dendrila-accessibility-assistant'); ?>
                        <strong><?php echo esc_html((string) $failed); ?></strong> <?php echo esc_html__('failure(s),', 'dendrila-accessibility-assistant'); ?>
                        <strong><?php echo esc_html((string) $incomplete); ?></strong> <?php echo esc_html__('partial scan(s).', 'dendrila-accessibility-assistant'); ?>
                        <?php if (!$job && !empty($last['partial'])) : ?>
                            <?php echo esc_html__('The previous report was limited to the 100 most recent content items.', 'dendrila-accessibility-assistant'); ?>
                        <?php endif; ?>
                    </p>
                    <?php if (!empty($last['scan_error'])) : ?>
                        <p class="daa-caution" role="alert"><?php echo esc_html__('The page list could not be loaded. The scan stopped safely: no pages were checked.', 'dendrila-accessibility-assistant'); ?></p>
                    <?php endif; ?>
                </section>
                <div class="daa-stats" aria-label="<?php echo esc_html__('Findings summary', 'dendrila-accessibility-assistant'); ?>">
                    <div><strong><?php echo esc_html((string) $checked); ?></strong><span><?php echo esc_html__('Content items analyzed', 'dendrila-accessibility-assistant'); ?></span></div>
                    <div><strong><?php echo esc_html((string) $affected); ?></strong><span><?php echo esc_html__('Content items with findings', 'dendrila-accessibility-assistant'); ?></span></div>
                    <div><strong><?php echo esc_html((string) $found); ?></strong><span><?php echo esc_html__('Findings (not an RGAA score)', 'dendrila-accessibility-assistant'); ?></span></div>
                </div>
                <?php if (!$job && !empty($last['partial'])) : ?>
                    <p class="daa-caution" role="status"><?php echo esc_html__('Previous partial inventory: only the 100 most recent published content items were scanned.', 'dendrila-accessibility-assistant'); ?></p>
                <?php endif; ?>
                <section class="daa-panel" id="daa-posts"><h2><?php echo esc_html__('Results by content item', 'dendrila-accessibility-assistant'); ?></h2>
                    <?php self::report_nav($last, 'posts', (int) ($media['report_page'] ?? 1)); ?>
                    <?php if (!empty($last['report_missing'])) : ?>
                        <p role="status"><?php echo esc_html__('This batch is no longer available in the cache. Run a new scan to retrieve it.', 'dendrila-accessibility-assistant'); ?></p>
                    <?php elseif (!$rows) : ?>
                        <p><?php echo $job && !$summary['done'] ? (esc_html__('No content batch available yet.', 'dendrila-accessibility-assistant')) : (esc_html__('No public content found within scope.', 'dendrila-accessibility-assistant')); ?></p>
                    <?php else : ?>
                        <div class="daa-results">
                        <?php foreach ($rows as $row) : ?>
                            <?php $id = (int) $row['id']; ?>
                            <article class="daa-result">
                                <div class="daa-result-head"><div><h3><?php echo esc_html($row['title'] ?: (__('(Untitled)', 'dendrila-accessibility-assistant'))); ?></h3>
                                    <p class="daa-meta">
                                        <?php echo esc_html((string) $row['count']); ?> <?php echo esc_html__('finding(s) ·', 'dendrila-accessibility-assistant'); ?>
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
                                        <a class="button button-secondary" href="<?php echo esc_url(get_edit_post_link($id, '')); ?>"><?php echo esc_html__('Open to correct', 'dendrila-accessibility-assistant'); ?></a>
                                    <?php endif; ?>
                                    <?php $builder = DAA_Editor::builder_link($id, $row['builders'] ?? array()); if ($builder) : ?>
                                        <a class="button" href="<?php echo esc_url($builder['url']); ?>"><?php echo esc_html($builder['label']); ?></a>
                                    <?php endif; ?>
                                    <?php $render = get_post_status($id) === 'publish' && !post_password_required($id) ? DAA_Render::url((string) get_permalink($id)) : ''; if ($render) : ?>
                                        <a class="button" href="<?php echo esc_url($render); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html__('Audit the rendered page (new tab)', 'dendrila-accessibility-assistant'); ?></a>
                                    <?php endif; ?>
                                </div></div>
                                <?php if (empty($row['issues'])) : ?>
                                    <?php if (!empty($row['incomplete'])) : ?>
                                    <p class="daa-note" role="status"><?php echo esc_html__('Incomplete analysis: some content or builder settings could not be read.', 'dendrila-accessibility-assistant'); ?></p>
                                    <?php endif; ?>
                                    <p><?php echo esc_html__('No findings shown within scope; this does not guarantee an accessible page.', 'dendrila-accessibility-assistant'); ?></p>
                                <?php else : ?>
                                    <?php foreach ($row['issues'] as $issue) { self::issue($issue); } ?>
                                    <?php if ($row['count'] > count($row['issues'])) : ?>
                                        <p class="daa-note"><?php echo esc_html__('Other findings are available in this content’s editor.', 'dendrila-accessibility-assistant'); ?></p>
                                    <?php endif; ?>
                                <?php endif; ?>
                                <?php if (!empty($row['incomplete']) && !empty($row['issues'])) : ?>
                                    <p class="daa-note" role="status"><?php echo esc_html__('Partial analysis: other issues may not have been detected.', 'dendrila-accessibility-assistant'); ?></p>
                                <?php endif; ?>
                            </article>
                        <?php endforeach; ?>
                        </div>
                    <?php endif; ?>
                    <?php self::report_nav($last, 'posts', (int) ($media['report_page'] ?? 1)); ?>
                </section>
            <?php else : ?>
                <section class="daa-panel"><h2><?php echo esc_html__('First scan', 'dendrila-accessibility-assistant'); ?></h2>
                    <p><?php echo esc_html__('No site-wide scan yet. Click “Scan now” for guidance, or open a content item in the editor to see its local review.', 'dendrila-accessibility-assistant'); ?></p>
                </section>
            <?php endif; ?>
            <?php if ($selected > 0) { DAA_Media::editor($selected, (int) ($media['report_page'] ?? 1), (int) ($last['report_page'] ?? 1)); } ?>
            <section class="daa-panel" id="daa-media">
                <h2><?php echo esc_html__('Media library: images to complete', 'dendrila-accessibility-assistant'); ?></h2>
                <?php
                // A fresh bounded sample is useful even before the first full scan.
                try { $recentMedia = DAA_Media::library(0, 100); }
                catch (Throwable $error) { $recentMedia = null; }
                ?>
                <?php if ($recentMedia !== null) : ?>
                    <p><strong><?php echo esc_html((string) $recentMedia['pending']); ?> <?php echo esc_html__('image(s) to complete', 'dendrila-accessibility-assistant'); ?></strong>
                        <?php echo esc_html__('among the', 'dendrila-accessibility-assistant'); ?> <?php echo esc_html((string) $recentMedia['scanned']); ?> <?php echo esc_html__('most recent images.', 'dendrila-accessibility-assistant'); ?>
                        <?php if ($recentMedia['partial']) : ?><?php echo esc_html__('Run the batch inventory to examine the rest.', 'dendrila-accessibility-assistant'); ?><?php endif; ?></p>
                    <?php if ($recentMedia['pending']) : ?>
                        <details><summary><?php echo esc_html__('Correct recent images', 'dendrila-accessibility-assistant'); ?></summary><ul>
                        <?php foreach ($recentMedia['items'] as $recent) :
                            if (!in_array($recent['status'], array('pending', 'needs_review', 'legacy_missing', 'error'), true) || !current_user_can('edit_post', (int) $recent['id'])) { continue; }
                            $recentUrl = add_query_arg(array('page' => 'dendrila-accessibility-assistant', 'daa_media' => (int) $recent['id']), admin_url('admin.php'));
                            ?>
                            <li><a href="<?php echo esc_url($recentUrl . '#daa-media-editor'); ?>"><?php echo esc_html($recent['title'] ?: (__('Untitled image', 'dendrila-accessibility-assistant'))); ?> <?php echo esc_html__('— complete', 'dendrila-accessibility-assistant'); ?></a></li>
                        <?php endforeach; ?>
                        </ul></details>
                    <?php endif; ?>
                <?php endif; ?>
                <p><?php echo esc_html__('New images are marked “to complete” after import. To finish, specify whether the image conveys information, is purely decorative or needs a detailed description. Older images still work, even without alternative text.', 'dendrila-accessibility-assistant'); ?></p>
                <?php if (!empty($media['scanned_at'])) : ?>
                    <p><strong><?php echo $job && !$summary['done'] ? (esc_html__('Image inventory in progress', 'dendrila-accessibility-assistant')) : (esc_html__('Image inventory complete', 'dendrila-accessibility-assistant')); ?></strong> — <?php echo esc_html((string) ($job ? $job['images'] : ($media['scanned'] ?? 0))); ?> <?php echo esc_html__('images examined,', 'dendrila-accessibility-assistant'); ?>
                        <?php echo esc_html((string) count($mediaToReview)); ?> <?php echo esc_html__('to review in this batch.', 'dendrila-accessibility-assistant'); ?>
                        <?php if (!$job && !empty($media['partial'])) : ?><?php echo esc_html__('The previous report was limited to the 100 most recent images.', 'dendrila-accessibility-assistant'); ?><?php endif; ?>
                        <?php if ($job && !empty($job['media_errors'])) : ?><?php echo esc_html((string) $job['media_errors']); ?> <?php echo esc_html__('unreadable image(s).', 'dendrila-accessibility-assistant'); ?><?php endif; ?>
                    </p>
                    <?php self::report_nav($media, 'media', (int) ($last['report_page'] ?? 1)); ?>
                    <?php if (!empty($media['report_missing'])) : ?>
                        <p role="status"><?php echo esc_html__('This batch is no longer available in the cache. Run a new scan.', 'dendrila-accessibility-assistant'); ?></p>
                    <?php elseif (!empty($media['scan_error'])) : ?>
                        <p class="daa-caution" role="alert"><?php echo esc_html__('The image list could not be loaded. Run the scan again later.', 'dendrila-accessibility-assistant'); ?></p>
                    <?php elseif (!$mediaToReview) : ?>
                        <p><?php echo $job && !$summary['done'] && empty($mediaItems) ? (esc_html__('No media batch available yet.', 'dendrila-accessibility-assistant')) : (esc_html__('No images to complete in this batch.', 'dendrila-accessibility-assistant')); ?></p>
                    <?php else : ?>
                        <div class="daa-media-list">
                        <?php foreach ($mediaToReview as $item) : ?>
                            <div class="daa-media-item">
                                <div><strong><?php echo esc_html($item['title'] ?: (__('Untitled image', 'dendrila-accessibility-assistant'))); ?></strong>
                                    <p class="daa-meta"><?php echo $item['status'] === 'legacy_missing'
                                        ? (esc_html__('Older image: purpose needs review', 'dendrila-accessibility-assistant'))
                                        : ($item['status'] === 'pending' ? (esc_html__('New image: description needs completion', 'dendrila-accessibility-assistant')) : (esc_html__('Information needs review', 'dendrila-accessibility-assistant'))); ?></p></div>
                                <?php if (current_user_can('edit_post', (int) $item['id'])) : ?>
                                <a class="button" href="<?php echo esc_url(add_query_arg(array(
                                    'page' => 'dendrila-accessibility-assistant',
                                    'daa_media' => (int) $item['id'],
                                    'daa_media_page' => (int) ($media['report_page'] ?? 1),
                                    'daa_post_page' => (int) ($last['report_page'] ?? 1),
                                ), admin_url('admin.php')) . '#daa-media-editor'); ?>"><?php echo esc_html__('Complete this image', 'dendrila-accessibility-assistant'); ?></a>
                                <?php endif; ?>
                            </div>
                        <?php endforeach; ?>
                        </div>
                    <?php endif; ?>
                    <?php self::report_nav($media, 'media', (int) ($last['report_page'] ?? 1)); ?>
                <?php else : ?>
                    <p><?php echo esc_html__('Run a scan to get the list of images to complete.', 'dendrila-accessibility-assistant'); ?></p>
                <?php endif; ?>
                <p class="daa-meta"><?php echo esc_html__('Alternative text describes the useful information in an image. The caption, visible below the image, provides context or credit. A purely decorative image may have empty alternative text: confirm this deliberately.', 'dendrila-accessibility-assistant'); ?></p>
            </section>
            <p class="daa-meta"><?php echo esc_html__('A page’s review also appears in its “Dendrila · Accessibility help” panel. Save changes before rerunning the checks.', 'dendrila-accessibility-assistant'); ?></p>
        </div>
        <?php
    }
}
