<?php
declare(strict_types=1);
define('ABSPATH', __DIR__ . '/');
require __DIR__ . '/i18n-test-bootstrap.php';

function verify_job(bool $condition, string $message): void
{
    if (!$condition) { throw new RuntimeException('Échec : ' . $message); }
}
$GLOBALS['options'] = array();
$GLOBALS['transients'] = array();
$GLOBALS['filters'] = array();
$GLOBALS['posts_ids'] = range(1, 125);
$GLOBALS['media_ids'] = range(201, 285);
$GLOBALS['sequence'] = 0;
$GLOBALS['fail_query'] = false;

function get_option($key, $default = false) { return $GLOBALS['options'][$key] ?? $default; }
function update_option($key, $value, $autoload = null): bool {
    $changed = !array_key_exists($key, $GLOBALS['options']) || $GLOBALS['options'][$key] !== $value;
    $GLOBALS['options'][$key] = $value;
    return $changed;
}
function add_option($key, $value, $deprecated = '', $autoload = null): bool {
    if (array_key_exists($key, $GLOBALS['options'])) { return false; }
    $GLOBALS['options'][$key] = $value; return true;
}
function delete_option($key): bool { unset($GLOBALS['options'][$key]); return true; }
function set_transient($key, $value, $ttl): bool { $GLOBALS['transients'][$key] = $value; return true; }
function get_transient($key) { return $GLOBALS['transients'][$key] ?? false; }
function wp_generate_password($length, $special, $extra): string {
    return str_pad((string) ++$GLOBALS['sequence'], $length, 'x');
}
function get_post_types($query, $format): array { return array('post', 'page', 'attachment'); }
function add_filter($name, $callback, $priority, $accepted): void { $GLOBALS['filters'][$name] = $callback; }
function remove_filter($name, $callback, $priority): void { unset($GLOBALS['filters'][$name]); }
class WP_Query {
    public int $found_posts;
    public function __construct($args) {
        $this->found_posts = count($GLOBALS[$args['post_type'] === 'attachment' ? 'media_ids' : 'posts_ids']);
    }
}
function get_posts($args): array {
    if ($GLOBALS['fail_query']) { throw new RuntimeException('Inventaire inaccessible'); }
    $before = $args['daa_before_id'] ?? 0;
    $ids = $GLOBALS[$args['post_type'] === 'attachment' ? 'media_ids' : 'posts_ids'];
    rsort($ids, SORT_NUMERIC);
    if ($before > 0) {
        verify_job(isset($GLOBALS['filters']['posts_where']), 'filtre de curseur actif');
        $ids = array_values(array_filter($ids, static fn($id) => $id < $before));
    }
    return array_slice($ids, 0, $args['numberposts']);
}
require dirname(__DIR__) . '/includes/class-daa-inventory.php';
class DAA_Scanner {
    public static function batch(int $before, int $limit): array {
        $page = DAA_Inventory::page(DAA_Inventory::posts_query(), $before, $limit);
        $rows = array_map(static fn($id) => array('id' => $id, 'count' => $id === 52 ? 0 : 1), $page['ids']);
        return array('posts' => $rows, 'partial' => $page['more'], 'next_cursor' => $page['next'],
            'total_checked' => count($rows), 'failed' => in_array(52, $page['ids'], true) ? 1 : 0, 'incomplete' => 0);
    }
}
class DAA_Media {
    public static function library(int $before, int $limit): array {
        $page = DAA_Inventory::page(DAA_Inventory::media_query(), $before, $limit);
        return array('items' => array_map(static fn($id) => array('id' => $id, 'status' => 'pending'), $page['ids']),
            'partial' => $page['more'], 'next_cursor' => $page['next'], 'scanned' => count($page['ids']));
    }
}
require dirname(__DIR__) . '/includes/class-daa-job.php';

$first = DAA_Job::advance(true);
verify_job($first['checked'] === 10 && !$first['done'] && $first['progress'] > 0 && $first['progress'] < 100, 'premier lot et progression réelle');
$id = $first['id'];
$cursor = DAA_Job::state()['post_cursor'];
$GLOBALS['fail_query'] = true;
$failure = DAA_Job::advance(false, $id);
verify_job($failure['error'] !== '' && $failure['checked'] === 10 && DAA_Job::state()['post_cursor'] === $cursor, 'erreur conserve le dernier checkpoint');
verify_job(!isset($GLOBALS['filters']['posts_where']), 'filtre retiré après erreur');
$GLOBALS['fail_query'] = false;
// A new ID inserted during the pass must not move the keyset.
$GLOBALS['posts_ids'][] = 126;
$steps = 0;
do {
    $result = DAA_Job::advance(false, $id);
    verify_job($result['error'] === '', 'lot sans erreur');
    verify_job(++$steps < 50, 'fin du parcours');
} while (!$result['done']);
$state = DAA_Job::state();
verify_job($result['progress'] === 100 && $state['checked'] === 125 && $state['images'] === 85, 'inventaire au-delà de 100 contenus, tous lots terminés');
verify_job($state['failed'] === 1 && $state['found'] === 124, 'échecs individuels comptés sans interrompre');
$ids = array();
for ($i = 1; $i <= $state['post_pages']; ++$i) {
    $report = DAA_Job::report($state, 'posts', $i);
    $ids = array_merge($ids, array_column($report['posts'], 'id'));
}
verify_job($ids === range(125, 1), 'aucun doublon ou saut entre lots');
verify_job(DAA_Job::report($state, 'media', 3)['report_page'] === 3, 'navigation des lots média');
unset($GLOBALS['transients']['daa_report_' . $id . '_posts_1']);
verify_job(!empty(DAA_Job::report($state, 'posts', 1)['report_missing']), 'cache expiré signalé');
$new = DAA_Job::advance(true);
verify_job($new['id'] !== $id, 'nouvelle analyse distincte');
try {
    DAA_Job::advance(false, $id);
    throw new LogicException('ancienne session acceptée');
} catch (RuntimeException $error) {
    verify_job(str_contains($error->getMessage(), 'remplacée'), 'session périmée rejetée');
}
add_option('daa_scan_lock', array('token' => 'busy', 'until' => time() + 600));
try {
    DAA_Job::advance(false, $new['id']);
    throw new LogicException('verrou ignoré');
} catch (RuntimeException $error) {
    verify_job(str_contains($error->getMessage(), 'autre requête'), 'verrou actif respecté');
}
delete_option('daa_scan_lock');
echo "Inventaire et reprise : tests OK\n";
