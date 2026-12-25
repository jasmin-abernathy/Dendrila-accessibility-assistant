<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Read-only Gutenberg references. Do not render blocks, execute shortcodes or read private patterns. */
final class DAA_Blocks
{
    public static function analyze(int $postId, string $content): array
    {
        $result = array('detected' => false, 'issues' => array(), 'notes' => array(), 'partial' => false);
        if (!str_contains($content, '<!-- wp:')) { return $result; }
        $result['detected'] = true;
        if (strlen($content) > 1500000 || !function_exists('parse_blocks')) {
            $result['partial'] = true;
            $result['notes'][] = (__('Gutenberg: blocks are too large or analysis is unavailable.', 'dendrila-accessibility-assistant'));
            return $result;
        }
        $stack = array(array(parse_blocks($content), 0, array($postId => true)));
        $seen = array();
        $visited = 0;
        $bytes = 0;
        $dynamic = false;
        while ($stack && $visited < 500 && count($result['issues']) < 60) {
            [$nodes, $depth, $ancestors] = array_pop($stack);
            if (!is_array($nodes) || $depth > 12) { $result['partial'] = true; continue; }
            foreach ($nodes as $node) {
                if (++$visited > 500 || count($result['issues']) >= 60) { $result['partial'] = true; break; }
                if (!is_array($node)) { continue; }
                $name = $node['blockName'] ?? null;
                if ($name === 'core/block') {
                    if (!empty($node['attrs']['content'])) {
                        $result['partial'] = true;
                        $result['notes'][] = (__('Gutenberg: pattern overrides need review in the rendered context.', 'dendrila-accessibility-assistant'));
                    }
                    $ref = filter_var($node['attrs']['ref'] ?? null, FILTER_VALIDATE_INT);
                    if (!$ref || $ref < 1 || isset($ancestors[$ref])) {
                        $result['partial'] = true;
                        $result['notes'][] = (__('Gutenberg: invalid or cyclic synced pattern reference.', 'dendrila-accessibility-assistant'));
                        continue;
                    }
                    if (isset($seen[$ref])) { continue; }
                    if (count($seen) >= 50) { $result['partial'] = true; continue; }
                    $seen[$ref] = true;
                    $target = get_post($ref);
                    if (!$target || ($target->post_type ?? '') !== 'wp_block'
                        || ($target->post_status ?? '') !== 'publish' || !empty($target->post_password)
                        || !is_string($target->post_content ?? null)) {
                        $result['partial'] = true;
                        $result['notes'][] = (__('Gutenberg: synced pattern is not public or cannot be found.', 'dendrila-accessibility-assistant'));
                        continue;
                    }
                    $size = strlen($target->post_content);
                    if ($size > DAA_Analyzer::MAX_BYTES || $bytes + $size > 640000) {
                        $result['partial'] = true;
                        continue;
                    }
                    $bytes += $size;
                    $source = (__('Gutenberg · synced pattern #', 'dendrila-accessibility-assistant')) . $ref;
                    $fragment = DAA_Analyzer::analyze($target->post_content, $source);
                    if ($fragment['status'] !== 'ok' || count($result['issues']) + count($fragment['issues']) > 60) {
                        $result['partial'] = true;
                    }
                    $result['issues'] = array_slice(array_merge($result['issues'], $fragment['issues']), 0, 60);
                    $path = $ancestors;
                    $path[$ref] = true;
                    $stack[] = array(parse_blocks($target->post_content), $depth + 1, $path);
                } elseif (is_string($name) && !str_starts_with($name, 'divi/') && !str_starts_with($name, 'et/')) {
                    if (in_array($name, array('core/template-part','core/shortcode','core/query','core/navigation','core/latest-posts','core/pattern'), true)) {
                        $dynamic = true;
                    } elseif (class_exists('WP_Block_Type_Registry')) {
                        $type = WP_Block_Type_Registry::get_instance()->get_registered($name);
                        if (!$type || $type->is_dynamic()) { $dynamic = true; }
                    }
                }
                if (!empty($node['innerBlocks']) && is_array($node['innerBlocks'])) {
                    $stack[] = array($node['innerBlocks'], $depth + 1, $ancestors);
                }
            }
        }
        if ($stack || $visited > 500 || count($result['issues']) >= 60 || $dynamic) { $result['partial'] = true; }
        if ($seen) {
            array_unshift($result['notes'], (__('Gutenberg: public synced patterns read once per scan, without changing blocks.', 'dendrila-accessibility-assistant')));
        }
        if ($dynamic) { $result['notes'][] = (__('Gutenberg: dynamic or unrecognized blocks need review in the public rendering.', 'dendrila-accessibility-assistant')); }
        if ($result['partial']) { array_unshift($result['notes'], (__('Gutenberg: partial analysis (references, limits or dynamic rendering).', 'dendrila-accessibility-assistant'))); }
        $result['notes'] = array_slice(array_values(array_unique($result['notes'])), 0, 8);
        return $result;
    }
}
