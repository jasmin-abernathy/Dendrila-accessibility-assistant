<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/**
 * Builders are read ONLY. Structures, presets and Elementor/Divi postmeta are never rewritten.
 * Based on the already verified read-only strategy in Dendrila Simple Edit.
 */
final class DAA_Builders
{
    public static function elementor(int $postId): array
    {
        $raw = get_post_meta($postId, '_elementor_data', true);
        if (!is_string($raw) || $raw === '') {
            return array('detected' => false, 'issues' => array(), 'notes' => array());
        }
        if (strlen($raw) > 1500000) {
            return array('detected' => true, 'issues' => array(), 'notes' => array((__('Elementor: data is too large for this analysis.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        $tree = json_decode($raw, true);
        if (!is_array($tree)) {
            return array('detected' => true, 'issues' => array(), 'notes' => array((__('Elementor: unreadable JSON structure.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        $issues = array(); $visited = 0;
        $notes = array();
        $partial = false;
        $stack = array(array($tree, 0));
        while ($stack && $visited < 500 && count($issues) < 60) {
            [$nodes, $depth] = array_pop($stack);
            if (!is_array($nodes)) { continue; }
            if ($depth > 18) {
                $partial = true;
                continue;
            }
            ++$visited;
            if (isset($nodes['widgetType']) && is_string($nodes['widgetType'])) {
                $kind = $nodes['widgetType'];
                $settings = is_array($nodes['settings'] ?? null) ? $nodes['settings'] : array();
                $widgetId = is_string($nodes['id'] ?? null) ? preg_replace('/[^a-zA-Z0-9_-]/', '', substr($nodes['id'], 0, 40)) : '';
                $source = 'Elementor · ' . $kind . ($widgetId ? ' #' . $widgetId : '');
                if (!empty($settings['__dynamic__'])) { $partial = true; }
                // Template/global widgets are resolved in the rendered browser audit.
                if (in_array($kind, array('global','template','loop-grid','loop-carousel','shortcode'), true)) {
                    $notes[] = $source . (' ' . __(': dynamic template/content; audit the rendered page to inspect its actual elements.', 'dendrila-accessibility-assistant'));
                    $partial = true;
                }
                if (!in_array($kind, array('text-editor','heading','image','button','html','icon-box','image-box','accordion','toggle','tabs','form'), true)) { $partial = true; }
                if ($kind === 'html') {
                    self::fragment($settings['html'] ?? null, $source . ' · HTML', $issues, $notes, $partial);
                }
                if (in_array($kind, array('icon-box','image-box'), true)) {
                    self::fragment($settings['description_text'] ?? null, $source . ' · description', $issues, $notes, $partial);
                    $partial = true; // Icons, images and links need rendered context.
                }
                if (in_array($kind, array('accordion','toggle','tabs'), true)) {
                    $items = $settings['tabs'] ?? null;
                    foreach (array_slice(is_array($items) ? $items : array(), 0, 60) as $index => $item) {
                        if (!is_array($item)) { continue; }
                        $itemSource = $source . (' ' . __('· item', 'dendrila-accessibility-assistant') . ' ') . ($index + 1);
                        if (isset($item['tab_title']) && self::blank($item['tab_title'])) {
                            $issues[] = DAA_Analyzer::issue('elementor_item_title', 'review', $itemSource, (__('Empty label.', 'dendrila-accessibility-assistant')), (__('Give this tab or panel a descriptive label.', 'dendrila-accessibility-assistant')));
                        }
                        self::fragment($item['tab_content'] ?? null, $itemSource, $issues, $notes, $partial);
                        if (count($issues) >= 60) { break; }
                    }
                    $partial = true; // Keyboard, ARIA and alternate widget schemas remain unverified.
                }
                if ($kind === 'form') {
                    if (isset($settings['button_text']) && self::blank($settings['button_text'])) {
                        $issues[] = DAA_Analyzer::issue('elementor_button_text', 'review', $source . (' ' . __('· Submit button', 'dendrila-accessibility-assistant')), (__('Form button label is empty.', 'dendrila-accessibility-assistant')), (__('Enter the button text and check the rendered result.', 'dendrila-accessibility-assistant')));
                    }
                    $fields = $settings['form_fields'] ?? null;
                    foreach (array_slice(is_array($fields) ? $fields : array(), 0, 60) as $index => $field) {
                        if (!is_array($field)) { continue; }
                        $type = $field['field_type'] ?? '';
                        if (in_array($type, array('hidden','html','step','recaptcha','recaptcha_v3','honeypot'), true)) { continue; }
                        if (self::blank($field['field_label'] ?? '') || ($settings['show_labels'] ?? null) === '') {
                            $issues[] = DAA_Analyzer::issue('elementor_form_label', 'review', $source . (' ' . __('· field', 'dendrila-accessibility-assistant') . ' ') . ($index + 1),
                                (__('Field label is missing or may be hidden in the settings.', 'dendrila-accessibility-assistant')),
                                (__('Check the accessible name in the rendered form; a placeholder alone is not enough.', 'dendrila-accessibility-assistant')));
                        }
                        if (count($issues) >= 60) { break; }
                    }
                    $partial = true;
                }
                if ($kind === 'text-editor' && is_string($settings['editor'] ?? null)) {
                    $fragment = DAA_Analyzer::analyze($settings['editor'], $source);
                    self::append($issues, $fragment['issues']);
                    if ($fragment['status'] !== 'ok') {
                        $partial = true;
                        $reason = match ($fragment['status']) {
                            'too_large' => (__('text too long for this check', 'dendrila-accessibility-assistant')),
                            'limited' => (__('too many findings to display', 'dendrila-accessibility-assistant')),
                            'unsupported' => (__('HTML analysis unavailable', 'dendrila-accessibility-assistant')),
                            default => (__('unreadable HTML content', 'dendrila-accessibility-assistant')),
                        };
                        $notes[] = $source . ' : ' . $reason . (__('. Check this widget in the editor.', 'dendrila-accessibility-assistant'));
                    }
                }
                if ($kind === 'heading') {
                    $title = $settings['title'] ?? null;
                    if (is_string($title) && trim(wp_strip_all_tags($title)) === '') {
                        $issues[] = DAA_Analyzer::issue('elementor_empty_heading', 'review', $source,
                            (__('Heading widget has no visible text.', 'dendrila-accessibility-assistant')), (__('Enter a useful heading or remove this widget.', 'dendrila-accessibility-assistant')));
                    }
                }
                if ($kind === 'image') {
                    $image = is_array($settings['image'] ?? null) ? $settings['image'] : array();
                    $id = filter_var($image['id'] ?? null, FILTER_VALIDATE_INT);
                    if ($id && $id > 0 && get_post_type($id) === 'attachment'
                        && str_starts_with((string) get_post_mime_type($id), 'image/')) {
                        $alt = get_post_meta($id, '_wp_attachment_image_alt', true);
                        if (!is_string($alt) || trim($alt) === '') {
                            $issues[] = DAA_Analyzer::issue('elementor_image_alt', 'review', $source,
                                (__('Media library image has no alternative text (media #', 'dendrila-accessibility-assistant')) . $id . ').',
                                (__('Check whether the image is informative; enter its alternative text in the media library or confirm that it is decorative.', 'dendrila-accessibility-assistant'))) + array('media_id' => (int) $id);
                        }
                    } elseif (is_string($image['url'] ?? null) && $image['url'] !== '') {
                        $issues[] = DAA_Analyzer::issue('elementor_external_image', 'review', $source,
                            (__('Image cannot be matched to the media library.', 'dendrila-accessibility-assistant')),
                            (__('Inspect the widget and manually check its rendered alternative text.', 'dendrila-accessibility-assistant')));
                    }
                }
                if ($kind === 'button' && is_string($settings['text'] ?? null) &&
                    trim(wp_strip_all_tags($settings['text'])) === '') {
                    $issues[] = DAA_Analyzer::issue('elementor_button_text', 'review', $source,
                        (__('Button has no visible text in its settings.', 'dendrila-accessibility-assistant')),
                        (__('Check the accessible name of the button (text or ARIA label).', 'dendrila-accessibility-assistant')));
                }
            }
            if (isset($nodes['elements']) && is_array($nodes['elements'])) {
                $stack[] = array($nodes['elements'], $depth + 1);
            }
            if (array_is_list($nodes)) {
                foreach ($nodes as $node) {
                    if (is_array($node)) { $stack[] = array($node, $depth + 1); }
                }
            }
        }
        array_unshift($notes, (__('Elementor: known editorial settings (image, text, heading, button, HTML, blocks, tabs and form). Templates, behavior and dynamic data require a rendered-page check.', 'dendrila-accessibility-assistant')));
        if ($stack || $partial || count($issues) >= 60) {
            $notes[] = (__('Elementor: analysis is incomplete (unsupported widget or setting, size, findings, depth or element count limit).', 'dendrila-accessibility-assistant'));
        }
        return array('detected' => true, 'issues' => array_slice($issues, 0, 60),
            'notes' => array_slice($notes, 0, 12), 'partial' => $partial || (bool) $stack || count($issues) >= 60);
    }

    /** Read known D4 module syntax and D5 text attributes used by Dendrila Privacy. */
    public static function divi(string $content): array
    {
        $issues = array(); $notes = array(); $partial = false;
        $detected = (bool) preg_match('/\[et_pb_|<!--\s+wp:(?:divi|et)\//i', $content);
        if (strlen($content) > 1500000) {
            return array('detected' => $detected, 'issues' => array(),
                'notes' => array((__('Divi: content is too large.', 'dendrila-accessibility-assistant'))), 'partial' => true);
        }
        // Parse attributes without executing any shortcode. Quoted ']' is accepted.
        $pattern = '~(?<!\[)\[(et_pb_[a-z0-9_]+)\b((?:"[^"]*"|\'[^\']*\'|[^\]"\'])*)\]~i';
        $count = preg_match_all($pattern, $content, $matches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
        if ($count === false) { $partial = $detected; }
        if ($count) {
            $detected = true;
            $notes[] = (__('Divi 4: Image, Text, Button, Blurb, Toggle, Accordion, Tab and Contact modules (partial detection).', 'dendrila-accessibility-assistant'));
            $structural = array('et_pb_section','et_pb_row','et_pb_row_inner','et_pb_column','et_pb_column_inner','et_pb_accordion','et_pb_tabs');
            $bodyTags = array('et_pb_text','et_pb_blurb','et_pb_toggle','et_pb_accordion_item','et_pb_tab','et_pb_code');
            foreach (array_slice($matches, 0, 350) as $index => $match) {
                if (count($issues) >= 60) { $partial = true; break; }
                $tag = strtolower($match[1][0]);
                if (in_array($tag, $structural, true)) { continue; }
                $source = 'Divi 4 · ' . substr($tag, 6) . ' #' . ($index + 1);
                $attrs = shortcode_parse_atts($match[2][0]);
                if (!is_array($attrs)) { $partial = true; continue; }
                if (isset($attrs['module_id']) && is_string($attrs['module_id']) && $attrs['module_id'] !== '') {
                    $source .= ' (' . substr($attrs['module_id'], 0, 60) . ')';
                }
                if ($tag === 'et_pb_image') {
                    if (self::blank($attrs['alt'] ?? '')) {
                        $issues[] = DAA_Analyzer::issue('divi_image_alt', 'review', $source,
                            (__('Image module has no explicit alternative text in the shortcode.', 'dendrila-accessibility-assistant')),
                            (__('Check the rendered result and the media used: Divi may retrieve its alternative from WordPress.', 'dendrila-accessibility-assistant')));
                    }
                } elseif ($tag === 'et_pb_button') {
                    if (self::blank($attrs['button_text'] ?? '')) {
                        $issues[] = DAA_Analyzer::issue('divi_button_text', 'review', $source, (__('Button label is missing from the settings.', 'dendrila-accessibility-assistant')), (__('Check the button text and accessible name.', 'dendrila-accessibility-assistant')));
                    }
                } elseif ($tag === 'et_pb_contact_field') {
                    if (self::blank($attrs['field_title'] ?? '')) {
                        $issues[] = DAA_Analyzer::issue('divi_contact_label', 'review', $source, (__('Field label is missing from the settings.', 'dendrila-accessibility-assistant')), (__('Check the accessible name and visible field label.', 'dendrila-accessibility-assistant')));
                    }
                    $partial = true;
                } elseif ($tag === 'et_pb_contact_form') {
                    $partial = true;
                } elseif (in_array($tag, $bodyTags, true)) {
                    $start = $match[0][1] + strlen($match[0][0]);
                    $end = stripos($content, '[/' . $tag . ']', $start);
                    $seen = array();
                    if ($end !== false && !str_ends_with(rtrim($match[2][0]), '/')) {
                        $body = substr($content, $start, $end - $start);
                        $seen[hash('sha256', $body)] = true;
                        self::fragment($body, $source, $issues, $notes, $partial);
                    } else { $partial = true; }
                    foreach (array('content_tablet','content_phone') as $key) {
                        $variant = $attrs[$key] ?? null;
                        if (!is_string($variant)) { continue; }
                        $variant = self::decode_legacy_html($variant);
                        if (isset($seen[hash('sha256', $variant)])) { continue; }
                        $seen[hash('sha256', $variant)] = true;
                        self::fragment($variant, $source . ' · ' . $key, $issues, $notes, $partial);
                    }
                    if (in_array($tag, array('et_pb_toggle','et_pb_accordion_item','et_pb_tab'), true) && self::blank($attrs['title'] ?? '')) {
                        $issues[] = DAA_Analyzer::issue('divi_panel_title', 'review', $source, (__('Panel label is missing from the settings.', 'dendrila-accessibility-assistant')), (__('Give it a descriptive label and check keyboard behavior.', 'dendrila-accessibility-assistant')));
                    }
                    if ($tag !== 'et_pb_text') { $partial = true; }
                } else { $partial = true; }
            }
            if ($count > 350) { $partial = true; }
        } elseif ($detected && str_contains(strtolower($content), '[et_pb_')) { $partial = true; }

        if (function_exists('parse_blocks')) {
            $blocks = parse_blocks($content);
            $found = 0; $stack = array(array($blocks, 0)); $steps = 0;
            while ($stack && $steps < 500 && count($issues) < 60) {
                [$nodes, $depth] = array_pop($stack);
                if (!is_array($nodes) || $depth > 18) { $partial = $partial || $detected; continue; }
                foreach ($nodes as $node) {
                    if (++$steps > 500 || count($issues) >= 60) { $partial = $partial || $detected; break; }
                    if (!is_array($node)) { continue; }
                    $name = is_string($node['blockName'] ?? null) ? $node['blockName'] : '';
                    if (str_starts_with($name, 'divi/') || str_starts_with($name, 'et/')) {
                        ++$found; $detected = true;
                        $source = 'Divi 5 · ' . $name . ' #' . $found;
                        if ($name === 'divi/text') {
                            $variants = $node['attrs']['content']['innerContent'] ?? null;
                            if (!is_array($variants) || !is_string($variants['desktop']['value'] ?? null)) {
                                $partial = true;
                                $notes[] = $source . (' ' . __(': unrecognized text structure.', 'dendrila-accessibility-assistant'));
                            } else {
                                $seen = array();
                                foreach (array('desktop','tablet','phone') as $device) {
                                    $value = $variants[$device]['value'] ?? null;
                                    if (!is_string($value) || isset($seen[hash('sha256', $value)])) { continue; }
                                    $seen[hash('sha256', $value)] = true;
                                    self::fragment($value, $source . ' · ' . $device, $issues, $notes, $partial);
                                }
                            }
                        } elseif (in_array($name, array('divi/image','divi/button','divi/contact-field','divi/contact-form','divi/heading','divi/blurb'), true)) {
                            self::divi_native($name, is_array($node['attrs'] ?? null) ? $node['attrs'] : array(), $source, $issues, $notes, $partial);
                        } elseif (!in_array($name, array('divi/placeholder','divi/section','divi/row','divi/column'), true)) {
                            $partial = true; // Never guess unverified native module attributes.
                        }
                    }
                    if (!empty($node['innerBlocks']) && is_array($node['innerBlocks'])) {
                        $stack[] = array($node['innerBlocks'], $depth + 1);
                    }
                }
            }
            if ($stack || $steps > 500) { $partial = $partial || $detected; }
            if ($found > 0) {
                $notes[] = (__('Divi 5: text, image, button, heading, blurb and contact field checks cover known settings; presets, unknown modules and rendering still need review.', 'dendrila-accessibility-assistant'));
            } elseif (preg_match('/<!--\s+wp:(?:divi|et)\//i', $content)) { $partial = true; }
        } elseif ($detected) { $partial = true; }
        if ($detected && ($partial || count($issues) >= 60)) {
            $partial = true;
            array_unshift($notes, (__('Divi: incomplete analysis (unsupported modules, structure or processing limit).', 'dendrila-accessibility-assistant')));
        }
        return array('detected' => $detected, 'issues' => array_slice($issues, 0, 60),
            'notes' => array_slice($notes, 0, 12), 'partial' => $partial);
    }

    /** Known Divi 5 native paths; absence/defaults are review items, never automatic failures. */
    private static function divi_native(string $name, array $attrs, string $source, array &$issues, array &$notes, bool &$partial): void
    {
        $label = $attrs['module']['meta']['adminLabel']['desktop']['value'] ?? null;
        if (is_string($label) && trim($label) !== '') { $source .= ' (' . substr(wp_strip_all_tags($label), 0, 60) . ')'; }
        $groups = match ($name) {
            'divi/image' => array('image' => 'image'),
            'divi/button' => array('button' => 'button'),
            'divi/contact-field' => array('fieldItem' => 'label'),
            'divi/contact-form' => array('button' => 'submit'),
            'divi/heading' => array('title' => 'title'),
            'divi/blurb' => array('imageIcon' => 'image', 'title' => 'title', 'content' => 'html'),
            default => array(),
        };
        // Always indicate context-dependent coverage; presets can supply missing values.
        $partial = true;
        foreach ($groups as $group => $kind) {
            $breakpoints = $attrs[$group]['innerContent'] ?? null;
            if (!is_array($breakpoints)) {
                if ($kind !== 'submit') { $notes[] = $source . (' ' . __(': setting', 'dendrila-accessibility-assistant') . ' ') . $group . (' ' . __('missing or inherited.', 'dendrila-accessibility-assistant')); }
                continue;
            }
            $seen = array();
            foreach ($breakpoints as $device => $entry) {
                if (!is_string($device) || !is_array($entry) || !array_key_exists('value', $entry)) { continue; }
                $value = $entry['value'];
                $key = hash('sha256', serialize($value));
                if (isset($seen[$key])) { continue; }
                $seen[$key] = true;
                $where = $source . ' · ' . $group . ' · ' . substr($device, 0, 30);
                if ($kind === 'html') {
                    self::fragment($value, $where, $issues, $notes, $partial);
                } elseif ($kind === 'image' && is_array($value)) {
                    if (($value['useIcon'] ?? '') === 'on') { continue; }
                    if (!array_key_exists('alt', $value) || self::blank($value['alt'])) {
                        $issues[] = DAA_Analyzer::issue('divi5_image_alt', 'review', $where,
                            (__('Explicit alternative is missing or empty in native settings.', 'dendrila-accessibility-assistant')),
                            (__('In Content > Image, check alternative text and associated media. A decorative image may have an empty alternative; check the published DOM.', 'dendrila-accessibility-assistant')));
                    }
                } elseif (in_array($kind, array('button','submit','title','label'), true)) {
                    $text = is_array($value) ? ($value['text'] ?? null) : $value;
                    if (self::blank($text)) {
                        $rule = $kind === 'label' ? 'divi5_field_label' : ($kind === 'title' ? 'divi5_title' : 'divi5_button_text');
                        $issues[] = DAA_Analyzer::issue($rule, 'review', $where, (__('Empty label or title in native settings.', 'dendrila-accessibility-assistant')),
                            (__('In Content, enter a descriptive label and check its accessible name in the rendered result.', 'dendrila-accessibility-assistant')));
                    }
                } else { $notes[] = $where . (' ' . __(': unrecognized structure.', 'dendrila-accessibility-assistant')); }
                if (count($issues) >= 60) { return; }
            }
        }
        if ($name === 'divi/contact-form') {
            $notes[] = $source . (' ' . __(': check fields, errors and dynamic announcements in the rendered result.', 'dendrila-accessibility-assistant'));
        }
    }

    /** Actual Divi export: responsive HTML serializes attribute delimiters as %22. */
    private static function decode_legacy_html(string $html): string
    {
        if (!str_contains($html, '%22')) { return $html; }
        // Decode only the delimiters of attributes inside opening tags; leave URL escapes alone.
        return preg_replace_callback('~<[a-z][^<>]*>~i', static function (array $tag): string {
            return preg_replace_callback('~(\b[a-z_:][a-z0-9_.:-]*\s*=\s*)%22(.*?)%22(?=\s|/?>)~is',
                static fn(array $attr): string => $attr[1] . '"' . $attr[2] . '"', $tag[0]) ?? $tag[0];
        }, $html) ?? $html;
    }

    /** Remove builder tokens, not their bodies, before the general stored-HTML pass. */
    public static function legacy_html(string $content): ?string
    {
        return preg_replace('~(?<!\[)\[/?et_pb_[a-z0-9_]+\b(?:"[^"]*"|\'[^\']*\'|[^\]"\'])*\]~i', '', $content);
    }

    private static function blank($value): bool
    {
        return !is_string($value) || trim(html_entity_decode(wp_strip_all_tags($value), ENT_QUOTES | ENT_HTML5, 'UTF-8')) === '';
    }

    private static function fragment($value, string $source, array &$issues, array &$notes, bool &$partial): void
    {
        if (!is_string($value)) { $partial = true; return; }
        if ($value === '') { return; }
        $result = DAA_Analyzer::analyze($value, $source);
        if ($result['status'] !== 'ok' || count($issues) + count($result['issues']) > 60) {
            $partial = true;
            $notes[] = $source . (' ' . __(': HTML fragment is limited or unreadable.', 'dendrila-accessibility-assistant'));
        }
        self::append($issues, $result['issues']);
    }

    private static function append(array &$target, array $issues): void
    {
        foreach ($issues as $issue) {
            if (count($target) >= 60) { break; }
            $target[] = $issue;
        }
    }
}
