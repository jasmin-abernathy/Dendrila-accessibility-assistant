<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Evaluates one WordPress post without changing its content or builder metadata. */
final class DAA_Scanner
{
    public const MAX_POSTS = 100;

    public static function post(int $id): array
    {
        $post = get_post($id);
        if (!$post || !is_string($post->post_content)) {
            return array('status' => 'unavailable', 'issues' => array(), 'notes' => array());
        }
        $content = $post->post_content;
        $notes = array();

        // Divi shortcode attributes may contain responsive HTML; they are not rendered nodes.
        // Strip tokens for the general fragment pass, retaining desktop bodies and free HTML.
        $legacy = (bool) preg_match('/\[et_pb_[a-z0-9_]+\b/i', $content);
        $fragment = $legacy && strlen($content) <= 1500000 ? DAA_Builders::legacy_html($content) : $content;
        $html = $fragment === null ? array('status' => 'unreadable', 'issues' => array()) : DAA_Analyzer::analyze($fragment);
        if ($html['status'] === 'limited') {
            $notes[] = (__('WordPress content: too many findings to display. The result is incomplete; fix the issues and run the scan again.', 'dendrila-accessibility-assistant'));
        } elseif ($html['status'] !== 'ok') {
            $notes[] = (__('WordPress content: some text could not be examined. No conclusion can be drawn.', 'dendrila-accessibility-assistant'));
        }

        // Isolate failures: never discard findings already collected by another adapter.
        try {
            $elementor = DAA_Builders::elementor($id);
        } catch (Throwable $error) {
            $elementor = array('detected' => true, 'issues' => array(), 'notes' => array((__('Elementor: unable to read; manual review required.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        try {
            $divi = DAA_Builders::divi($content);
        } catch (Throwable $error) {
            $divi = array('detected' => true, 'issues' => array(), 'notes' => array((__('Divi: unable to read; manual review required.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        try {
            $blocks = DAA_Blocks::analyze($id, $content);
        } catch (Throwable $error) {
            $blocks = array('detected' => true, 'issues' => array(), 'notes' => array((__('Gutenberg: unable to read synced patterns.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        $rawIssues = $html['issues'];
        if ($legacy && $divi['detected']) {
            // The desktop HTML of recognized modules is inspected twice. Keep the more
            // precise module location while preserving extra cross-module heading observations.
            $duplicates = array();
            $key = static fn(array $issue): string => hash('sha256', ($issue['rule'] ?? '') . "\0" . ($issue['detail'] ?? ''));
            foreach ($divi['issues'] as $issue) {
                $source = (string) ($issue['source'] ?? '');
                if (str_starts_with($source, 'Divi 4 · ') && !str_contains($source, ' · content_')
                    && !str_starts_with((string) ($issue['rule'] ?? ''), 'divi_')) {
                    $k = $key($issue);
                    $duplicates[$k] = ($duplicates[$k] ?? 0) + 1;
                }
            }
            $rawIssues = array_values(array_filter($rawIssues, static function (array $issue) use (&$duplicates, $key): bool {
                $k = $key($issue);
                if (!empty($duplicates[$k])) { --$duplicates[$k]; return false; }
                return true;
            }));
        }
        $issues = array_merge($rawIssues, $elementor['issues'], $divi['issues'], $blocks['issues']);
        foreach (array($elementor, $divi, $blocks) as $adapter) {
            if ($adapter['detected'] || !empty($adapter['partial'])) { $notes = array_merge($notes, $adapter['notes']); }
        }
        if (!$elementor['detected'] && !$divi['detected'] && !$blocks['detected']) {
            $notes[] = (__('Stored content reviewed; the theme, public rendering and dynamic components are not covered.', 'dendrila-accessibility-assistant'));
        }
        $capped = count($issues) > 100;
        if ($capped) {
            array_unshift($notes, (__('Combined findings limited to 100: fix the issues and run the scan again.', 'dendrila-accessibility-assistant')));
        }
        return array(
            'status' => $html['status'],
            'incomplete' => $capped || $html['status'] !== 'ok' || !empty($elementor['partial']) || !empty($divi['partial']) || !empty($blocks['partial']),
            'issues' => array_slice($issues, 0, 100),
            'notes' => array_slice($notes, 0, 12),
            'builders' => array('elementor' => $elementor['detected'], 'divi' => $divi['detected'], 'gutenberg' => $blocks['detected']),
        );
    }

    public static function batch(int $before = 0, int $limit = self::MAX_POSTS): array
    {
        try {
            $page = DAA_Inventory::page(DAA_Inventory::posts_query(), $before, $limit);
        } catch (Throwable $error) {
            return array(
                'posts' => array(), 'partial' => true, 'total_checked' => 0,
                'failed' => 1, 'incomplete' => 0, 'outside_limit' => 'unknown',
                'progress' => 100, 'completed' => true, 'scan_error' => true,
            );
        }
        $partial = $page['more'];
        $checked = $page['ids'];
        $rows = array();
        $failed = 0;
        $incomplete = 0;
        foreach ($checked as $id) {
            $id = (int) $id;
            try {
                $audit = self::post($id);
                if (!in_array($audit['status'] ?? '', array('ok', 'limited', 'too_large', 'unreadable', 'unsupported'), true)) {
                    throw new RuntimeException((__('Content unavailable.', 'dendrila-accessibility-assistant')));
                }
                if (!empty($audit['incomplete'])) { ++$incomplete; }
            } catch (Throwable $error) {
                // One broken content / builder must never abort the other pages.
                ++$failed;
                $audit = array('status' => 'error', 'issues' => array(), 'incomplete' => true, 'builders' => array());
            }
            try {
                $title = (string) get_the_title($id);
            } catch (Throwable $error) {
                $title = (__('Content #', 'dendrila-accessibility-assistant')) . $id;
            }
            $rows[] = array(
                'id' => $id,
                'title' => $title,
                'count' => count($audit['issues']),
                'issues' => array_slice($audit['issues'], 0, 8),
                'status' => $audit['status'],
                'incomplete' => !empty($audit['incomplete']),
                'builders' => $audit['builders'] ?? array(),
            );
        }
        // Progress measures execution of the planned bounded pass, not site coverage.
        return array(
            'posts' => $rows,
            'partial' => $partial,
            'total_checked' => count($checked),
            'failed' => $failed,
            'incomplete' => $incomplete,
            'outside_limit' => $partial ? 'at_least_one' : 'none',
            'next_cursor' => $page['next'],
            'progress' => 100,
            'completed' => true,
        );
    }
}
