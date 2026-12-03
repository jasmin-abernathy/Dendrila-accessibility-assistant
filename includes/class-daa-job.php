<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** A resumable, browser-driven scan. State stays small; reports are stored per lot for seven days. */
final class DAA_Job
{
    private const STATE = 'daa_scan_job';
    private const LOCK = 'daa_scan_lock';
    private const POST_LOT = 10;
    private const MEDIA_LOT = 40;
    private const REPORT_TTL = 604800;

    public static function state(): array
    {
        $state = get_option(self::STATE, array());
        return is_array($state) && !empty($state['id']) ? $state : array();
    }

    private static function start(): array
    {
        $posts = DAA_Inventory::estimate(DAA_Inventory::posts_query());
        $media = DAA_Inventory::estimate(DAA_Inventory::media_query());
        return array(
            'id' => wp_generate_password(20, false, false),
            'phase' => 'posts', 'post_cursor' => 0, 'media_cursor' => 0,
            'post_pages' => 0, 'media_pages' => 0,
            'checked' => 0, 'failed' => 0, 'incomplete' => 0, 'affected' => 0, 'found' => 0,
            'images' => 0, 'media_errors' => 0,
            'estimate' => $posts === null || $media === null ? null : $posts + $media,
            'started_at' => gmdate('c'), 'updated_at' => gmdate('c'), 'error' => '',
        );
    }

    private static function key(array $state, string $kind, int $page): string
    {
        return 'daa_report_' . $state['id'] . '_' . $kind . '_' . $page;
    }

    private static function store(array $state): void
    {
        if (!update_option(self::STATE, $state, false) && self::state() !== $state) {
            throw new RuntimeException('État de progression non enregistré.');
        }
    }

    private static function store_report(array $state, string $kind, int $page, array $report): void
    {
        $key = self::key($state, $kind, $page);
        if (!set_transient($key, $report, self::REPORT_TTL) && get_transient($key) !== $report) {
            throw new RuntimeException('Résultat du lot non enregistré.');
        }
    }

    /** Only the owner of the current lock may commit a step. */
    private static function lock(): string
    {
        $token = wp_generate_password(20, false, false);
        $lease = array('token' => $token, 'until' => time() + 600);
        if (add_option(self::LOCK, $lease, '', false)) { return $token; }
        $old = get_option(self::LOCK, array());
        // A killed PHP request cannot release its lease. Do not steal a live lease.
        if (is_array($old) && isset($old['until']) && (int) $old['until'] < time()
            && get_option(self::LOCK) === $old) {
            delete_option(self::LOCK);
            if (add_option(self::LOCK, $lease, '', false)) { return $token; }
        }
        throw new RuntimeException('Une autre requête analyse déjà le site. Réessayez après sa fin.');
    }

    private static function owns(string $token): bool
    {
        $lock = get_option(self::LOCK, array());
        return is_array($lock) && ($lock['token'] ?? '') === $token;
    }

    /** Start or resume via an explicit admin action; AJAX may only resume its own run. */
    public static function advance(bool $allow_start, string $expected_id = ''): array
    {
        $token = self::lock();
        try {
            $state = self::state();
            if ($expected_id !== '' && ($state['id'] ?? '') !== $expected_id) {
                throw new RuntimeException('Cette analyse a été remplacée. Rechargez la page.');
            }
            if (!$state || $state['phase'] === 'done') {
                if (!$allow_start) { return self::summary($state); }
                $state = self::start();
                self::store($state);
            }
            // Keep the previous checkpoint if a query or storage operation fails.
            $next = $state;
            $next['error'] = '';
            try {
                if ($state['phase'] === 'posts') {
                    $report = DAA_Scanner::batch((int) $state['post_cursor'], self::POST_LOT);
                    if (!empty($report['scan_error'])) { throw new RuntimeException('Inventaire des contenus indisponible.'); }
                    if (!empty($report['partial']) && (int) ($report['next_cursor'] ?? 0) <= 0) {
                        throw new RuntimeException('Curseur de contenu invalide.');
                    }
                    if (!empty($report['posts'])) {
                        ++$next['post_pages'];
                        self::store_report($state, 'posts', $next['post_pages'], $report);
                    }
                    $next['checked'] += (int) $report['total_checked'];
                    $next['failed'] += (int) $report['failed'];
                    $next['incomplete'] += (int) $report['incomplete'];
                    foreach ($report['posts'] as $row) {
                        $next['found'] += (int) $row['count'];
                        if (!empty($row['count'])) { ++$next['affected']; }
                    }
                    $next['post_cursor'] = (int) ($report['next_cursor'] ?? 0);
                    if (empty($report['partial'])) { $next['phase'] = 'media'; }
                } elseif ($state['phase'] === 'media') {
                    $report = DAA_Media::library((int) $state['media_cursor'], self::MEDIA_LOT);
                    if (!empty($report['scan_error']) || (!empty($report['partial']) && (int) ($report['next_cursor'] ?? 0) <= 0)) {
                        throw new RuntimeException('Inventaire des médias indisponible.');
                    }
                    if (!empty($report['items'])) {
                        ++$next['media_pages'];
                        self::store_report($state, 'media', $next['media_pages'], $report);
                    }
                    $next['images'] += (int) $report['scanned'];
                    $next['media_errors'] += count(array_filter($report['items'], static fn($row) => ($row['status'] ?? '') === 'error'));
                    $next['media_cursor'] = (int) ($report['next_cursor'] ?? 0);
                    if (empty($report['partial'])) { $next['phase'] = 'done'; }
                }
                $next['updated_at'] = gmdate('c');
                if (!self::owns($token)) { throw new RuntimeException('Verrou perdu.'); }
                self::store($next);
            } catch (Throwable $error) {
                if (!self::owns($token)) { throw new RuntimeException('Analyse interrompue ; rechargez la page.'); }
                $state['error'] = 'Le dernier lot n’a pas pu être terminé. Les résultats précédents sont conservés ; reprenez l’analyse.';
                $state['updated_at'] = gmdate('c');
                self::store($state);
                return self::summary($state);
            }
            return self::summary($next);
        } finally {
            if (self::owns($token)) { delete_option(self::LOCK); }
        }
    }

    public static function summary(array $state): array
    {
        if (!$state) { return array('done' => true, 'progress' => null, 'message' => 'Aucune analyse en cours.', 'error' => ''); }
        $done = $state['phase'] === 'done';
        $processed = (int) $state['checked'] + (int) $state['images'];
        $estimate = $state['estimate'] ?? null;
        $progress = $done ? 100 : ($estimate && $estimate > 0 ? min(99, (int) floor($processed * 100 / $estimate)) : null);
        return array(
            'id' => $state['id'], 'done' => $done, 'progress' => $progress,
            'checked' => (int) $state['checked'], 'images' => (int) $state['images'],
            'error' => (string) $state['error'],
            'message' => ($done ? 'Analyse terminée : 100 %.' : 'Analyse en cours ou en pause.')
                . ' ' . $state['checked'] . ' contenu(s), ' . $state['images'] . ' image(s) parcourus.',
        );
    }

    public static function report(array $state, string $kind, int $page): array
    {
        if (!in_array($kind, array('posts','media'), true)) { return array(); }
        $count = (int) ($state[$kind === 'posts' ? 'post_pages' : 'media_pages'] ?? 0);
        if ($count === 0) { return array('scanned_at' => $state['updated_at'] ?? '', 'report_page' => 1, 'report_pages' => 0); }
        $page = max(1, min($count, $page));
        $report = get_transient(self::key($state, $kind, $page));
        $report = is_array($report) ? $report : array('report_missing' => true);
        $report['scanned_at'] = $state['updated_at'];
        $report['report_page'] = $page;
        $report['report_pages'] = $count;
        return $report;
    }
}
