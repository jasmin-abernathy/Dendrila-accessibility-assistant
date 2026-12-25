<?php
declare(strict_types=1);
defined('ABSPATH') || exit;

/** Read-only, bounded checks on stored fragments, not a rendered-page/WCAG audit. */
final class DAA_Analyzer
{
    public const MAX_BYTES = 160000;
    public const MAX_ISSUES = 70;

    public static function available(): bool
    {
        return class_exists('DOMDocument') && class_exists('DOMXPath');
    }

    public static function issue(string $rule, string $severity, string $source, string $detail, string $help): array
    {
        // References describe the relevant test families, not a conformity verdict.
        $references = class_exists('DAA_Rules') ? DAA_Rules::references($rule) : array();
        return compact('rule', 'severity', 'source', 'detail', 'help', 'references');
    }

    public static function analyze(string $html, string $source = ''): array
    {
        if ($source === '') { $source = __('WordPress content', 'dendrila-accessibility-assistant'); }
        if (!self::available()) {
            return array('status' => 'unsupported', 'issues' => array());
        }
        if (strlen($html) > self::MAX_BYTES) {
            return array('status' => 'too_large', 'issues' => array());
        }
        $previous = libxml_use_internal_errors(true);
        $document = new DOMDocument('1.0', 'UTF-8');
        try {
            $ok = $document->loadHTML(
                '<?xml encoding="utf-8"?><div id="daa-root">' . $html . '</div>',
                LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING
            );
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }
        if (!$ok) {
            return array('status' => 'unreadable', 'issues' => array());
        }
        $xpath = new DOMXPath($document);
        $root = $xpath->query('//*[@id="daa-root"]')->item(0);
        if (!$root instanceof DOMElement) {
            return array('status' => 'unreadable', 'issues' => array());
        }
        $issues = array();
        $truncated = false;
        $add = static function (array $issue) use (&$issues, &$truncated): void {
            if (count($issues) < self::MAX_ISSUES) {
                $issues[] = $issue;
            } else {
                // L'analyse continue, mais il faut signaler que toutes les
                // observations n'ont pas pu être affichées.
                $truncated = true;
            }
        };
        foreach ($xpath->query('.//img', $root) as $image) {
            if (!$image instanceof DOMElement || $image->getAttribute('aria-hidden') === 'true'
                || in_array($image->getAttribute('role'), array('presentation', 'none'), true)) {
                continue;
            }
            $url = self::excerpt($image->getAttribute('src'));
            if (!$image->hasAttribute('alt')) {
                $add(self::issue('img_alt', 'problem', $source, (__('Image without an alt attribute:', 'dendrila-accessibility-assistant') . ' ') . $url,
                    (__('Provide its purpose or information. If it is decorative, deliberately use an empty alt attribute.', 'dendrila-accessibility-assistant'))));
            } elseif (trim($image->getAttribute('alt')) !== '' &&
                preg_match('/\.(jpe?g|png|gif|webp|svg)$/i', trim($image->getAttribute('alt')))) {
                $add(self::issue('img_filename', 'review', $source, (__('Alternative resembles a file name:', 'dendrila-accessibility-assistant') . ' ') . $url,
                    (__('Write useful, context-specific alternative text; do not automatically copy the file name.', 'dendrila-accessibility-assistant'))));
            }
        }

        $labels = array();
        $namedIds = array();
        foreach ($xpath->query('.//*[@id]', $root) as $node) {
            if ($node instanceof DOMElement && self::nodeName($node) !== '') {
                $namedIds[$node->getAttribute('id')] = true;
            }
        }
        $hasAriaName = static function (DOMElement $node) use ($namedIds): bool {
            if (trim($node->getAttribute('aria-label')) !== '') { return true; }
            $ids = preg_split('/\s+/u', trim($node->getAttribute('aria-labelledby')), -1, PREG_SPLIT_NO_EMPTY);
            foreach ($ids ?: array() as $id) {
                if (isset($namedIds[$id])) { return true; }
            }
            return false;
        };
        foreach ($xpath->query('.//label[@for]', $root) as $label) {
            if ($label instanceof DOMElement && $label->getAttribute('for') !== '' && self::nodeName($label) !== '') {
                $labels[$label->getAttribute('for')] = true;
            }
        }
        foreach ($xpath->query('.//input|.//select|.//textarea', $root) as $field) {
            if (!$field instanceof DOMElement) { continue; }
            $type = strtolower($field->getAttribute('type'));
            if (in_array($type, array('hidden', 'submit', 'reset', 'button', 'image'), true)
                || $field->getAttribute('aria-hidden') === 'true') {
                continue;
            }
            $id = $field->getAttribute('id');
            $nested = false;
            for ($node = $field->parentNode; $node instanceof DOMElement; $node = $node->parentNode) {
                if (strtolower($node->tagName) === 'label') { $nested = self::nodeName($node) !== ''; break; }
                if ($node->isSameNode($root)) { break; }
            }
            if (!$nested && ($id === '' || !isset($labels[$id]))
                && !$hasAriaName($field)) {
                $add(self::issue('field_label', $field->hasAttribute('aria-labelledby') ? 'review' : 'problem', $source,
                    (__('Form field with no accessible name detected in the fragment.', 'dendrila-accessibility-assistant')),
                    (__('Add a label linked to its ID, a wrapping label or a suitable accessible name.', 'dendrila-accessibility-assistant'))));
            }
        }

        foreach ($xpath->query('.//a[@href]|.//button', $root) as $link) {
            if (!$link instanceof DOMElement) { continue; }
            $name = trim(preg_replace('/\s+/u', ' ', $link->textContent ?? '') ?? '');
            $aria = $hasAriaName($link);
            $imageName = '';
            foreach ($xpath->query('.//img[@alt]', $link) as $image) {
                if ($image instanceof DOMElement) { $imageName .= trim($image->getAttribute('alt')); }
            }
            if ($name === '' && !$aria && $imageName === '') {
                $add(self::issue('control_name', 'review', $source,
                    (__('Link or button has no apparent accessible name.', 'dendrila-accessibility-assistant')),
                    (__('Check the name announced by a screen reader; add a label, image alternative or appropriate ARIA attribute.', 'dendrila-accessibility-assistant'))));
            }
        }

        $lastHeading = 0;
        foreach ($xpath->query('.//h1|.//h2|.//h3|.//h4|.//h5|.//h6', $root) as $heading) {
            if (!$heading instanceof DOMElement) { continue; }
            $level = (int) substr($heading->tagName, 1);
            if (trim($heading->textContent ?? '') === '') {
                $add(self::issue('empty_heading', 'problem', $source,
                    (__('Heading level', 'dendrila-accessibility-assistant') . ' ') . $level . (' ' . __('is empty.', 'dendrila-accessibility-assistant')), (__('Remove the empty heading or give it meaningful text.', 'dendrila-accessibility-assistant'))));
            }
            if ($lastHeading && $level > $lastHeading + 1) {
                $add(self::issue('heading_jump', 'review', $source,
                    (__('Heading jumps from h', 'dendrila-accessibility-assistant')) . $lastHeading . (' ' . __('to h', 'dendrila-accessibility-assistant')) . $level . '.',
                    (__('Check heading order on the full page; the theme or builder may add other headings.', 'dendrila-accessibility-assistant'))));
            }
            $lastHeading = $level;
        }
        return array('status' => $truncated ? 'limited' : 'ok', 'issues' => $issues);
    }

    private static function nodeName(DOMElement $node): string
    {
        $name = trim($node->textContent ?? '');
        if ($name !== '') { return $name; }
        foreach ($node->getElementsByTagName('img') as $image) {
            if ($image instanceof DOMElement && trim($image->getAttribute('alt')) !== '') {
                return trim($image->getAttribute('alt'));
            }
        }
        return '';
    }

    private static function excerpt(string $value): string
    {
        // Avoid storing arbitrary long URLs or query strings in the report.
        $path = (string) wp_parse_url($value, PHP_URL_PATH);
        return substr(basename($path), 0, 85);
    }
}
