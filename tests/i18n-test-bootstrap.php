<?php
// Standalone test translation shim. Use the same binary catalog as WordPress.
function __($message, $domain = 'default') {
    static $catalog = null;
    if ($catalog === null) {
        $catalog = array();
        $data = file_get_contents(dirname(__DIR__) . '/languages/dendrila-accessibility-assistant-fr_FR.mo');
        $header = unpack('Vmagic/Vrevision/Vcount/Voriginal/Vtranslated', substr($data, 0, 20));
        for ($i = 0; $i < $header['count']; $i++) {
            $a = unpack('Vlength/Voffset', substr($data, $header['original'] + 8*$i, 8));
            $b = unpack('Vlength/Voffset', substr($data, $header['translated'] + 8*$i, 8));
            $catalog[substr($data, $a['offset'], $a['length'])] = substr($data, $b['offset'], $b['length']);
        }
    }
    return $domain === 'dendrila-accessibility-assistant' ? ($catalog[$message] ?? $message) : $message;
}
function esc_html__($message, $domain = 'default') { return htmlspecialchars(__($message, $domain), ENT_QUOTES, 'UTF-8'); }
function esc_attr__($message, $domain = 'default') { return esc_html__($message, $domain); }
