<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Keyset pagination, bounded by the last visited ID; no offset drift when content is deleted. */
final class DAA_Inventory
{
    public static function posts_query(): array
    {
        $types = array_values(array_diff((array) get_post_types(array('public' => true), 'names'), array('attachment')));
        return array('post_type' => $types, 'post_status' => 'publish', 'has_password' => false);
    }

    public static function media_query(): array
    {
        return array('post_type' => 'attachment', 'post_status' => 'inherit', 'post_mime_type' => 'image');
    }

    public static function estimate(array $query): ?int
    {
        if (empty($query['post_type'])) { return 0; }
        try {
            $count = new WP_Query(array_merge($query, array(
                'posts_per_page' => 1, 'fields' => 'ids', 'no_found_rows' => false,
                'ignore_sticky_posts' => true, 'suppress_filters' => false,
            )));
            return max(0, (int) $count->found_posts);
        } catch (Throwable $error) {
            return null;
        }
    }

    public static function page(array $query, int $before, int $limit): array
    {
        if (empty($query['post_type'])) { return array('ids' => array(), 'more' => false, 'next' => 0); }
        $limit = max(1, min(100, $limit));
        // Scope the temporary filter to the marked WP_Query only, and always remove it.
        $where = static function (string $sql, $wpQuery) use ($before): string {
            if ($before > 0 && (int) $wpQuery->get('daa_before_id') === $before) {
                global $wpdb;
                $sql .= $wpdb->prepare(" AND {$wpdb->posts}.ID < %d", $before);
            }
            return $sql;
        };
        if ($before > 0) { add_filter('posts_where', $where, 10, 2); }
        try {
            $raw = get_posts(array_merge($query, array(
                'numberposts' => $limit + 1, 'orderby' => 'ID', 'order' => 'DESC',
                'fields' => 'ids', 'suppress_filters' => false, 'daa_before_id' => $before,
            )));
        } finally {
            if ($before > 0) { remove_filter('posts_where', $where, 10); }
        }
        if (!is_array($raw)) { throw new RuntimeException((esc_html__('Inventory unavailable.', 'dendrila-accessibility-assistant'))); }
        $ids = array();
        foreach ($raw as $value) {
            $id = filter_var($value, FILTER_VALIDATE_INT);
            if (!$id || $id < 1 || ($before > 0 && $id >= $before) || isset($ids[$id])) {
                throw new RuntimeException((esc_html__('Inconsistent inventory; a new request is needed to resume.', 'dendrila-accessibility-assistant')));
            }
            $ids[$id] = $id;
        }
        $ids = array_values($ids);
        rsort($ids, SORT_NUMERIC);
        $more = count($ids) > $limit;
        $ids = array_slice($ids, 0, $limit);
        return array('ids' => $ids, 'more' => $more, 'next' => $ids ? (int) end($ids) : 0);
    }
}
