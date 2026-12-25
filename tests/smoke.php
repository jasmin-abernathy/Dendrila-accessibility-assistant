<?php
declare(strict_types=1);
define('ABSPATH', __DIR__ . '/');
require __DIR__ . '/i18n-test-bootstrap.php';
// WordPress-function stubs required by the standalone PHP smoke tests.
function wp_parse_url($url, $component = -1) { return parse_url($url, $component); }
function wp_strip_all_tags($value) { return strip_tags((string) $value); }
function verify(bool $ok, string $label): void {
    if (!$ok) { throw new RuntimeException('Échec du test : ' . $label); }
}
$GLOBALS['meta'] = array(
    100 => array('_elementor_data' => json_encode(array(
        array('elType' => 'widget', 'widgetType' => 'image', 'settings' => array('image' => array('id' => 12))),
        array('elType' => 'container', 'elements' => array(
            array('elType' => 'widget', 'widgetType' => 'text-editor',
                'settings' => array('editor' => '<p><img src="exemple.jpg"></p>')),
            array('elType' => 'widget', 'widgetType' => 'heading', 'settings' => array('title' => ''))
        ))
    ))),
    101 => array('_elementor_data' => 'not-json'),
);
$GLOBALS['posts'] = array(
    100 => (object) array('ID' => 100, 'post_content' => '<h2>Présentation</h2><h4>Détails</h4><img src="photo.jpg">'),
    101 => (object) array('ID' => 101, 'post_content' => '[et_pb_image src="image.jpg" /]'),
);
function get_post_meta($id, $key, $single = false) { return $GLOBALS['meta'][$id][$key] ?? ''; }
function get_post_type($id) { return $id === 12 ? 'attachment' : ''; }
function get_post_mime_type($id) { return $id === 12 ? 'image/jpeg' : ''; }
function shortcode_parse_atts($raw) {
    preg_match_all('/([a-z_]+)="([^"]*)"/', $raw, $matches, PREG_SET_ORDER);
    $out = array();
    foreach ($matches as $m) { $out[$m[1]] = $m[2]; }
    return $out;
}
function get_post($id) { if (!empty($GLOBALS['throw_post']) && (int)$id === (int)$GLOBALS['throw_post']) { throw new RuntimeException('Contenu temporairement inaccessible'); } return $GLOBALS['posts'][$id] ?? null; }
function get_post_types($args, $mode) { return array('post', 'page', 'attachment'); }
function get_posts($args) { return array_slice(array_keys($GLOBALS['posts']), 0, (int) $args['numberposts']); }
function get_the_title($id) { return 'Article ' . $id; }
function get_post_mime_type_placeholder() { return ''; }
function parse_blocks($content) {
    if (isset($GLOBALS['blocks_by_content'][$content])) { return $GLOBALS['blocks_by_content'][$content]; }
    if (isset($GLOBALS['blocks_fixture'])) { return $GLOBALS['blocks_fixture']; }
    if ($content === 'Un bloc Gutenberg') { return array(array('blockName' => 'divi/contact-form', 'innerBlocks' => array())); }
    return array();
}
require dirname(__DIR__) . '/includes/class-daa-rules.php';
require dirname(__DIR__) . '/includes/class-daa-analyzer.php';
require dirname(__DIR__) . '/includes/class-daa-builders.php';
require dirname(__DIR__) . '/includes/class-daa-blocks.php';
require dirname(__DIR__) . '/includes/class-daa-inventory.php';
require dirname(__DIR__) . '/includes/class-daa-scanner.php';

verify(DAA_Analyzer::available(), 'extension DOM obligatoire dans le test');
$checks = DAA_Analyzer::analyze(
    '<h2>Un titre</h2><h4>Titre éloigné</h4><img src="photo.jpg">' .
    '<img src="decor.svg" alt=""><a href="/quelque-part"></a>' .
    '<label for="ok">Nom</label><input id="ok"><input id="missing">' .
    '<button aria-label="Ouvrir"></button>'
);
verify($checks['status'] === 'ok', 'analyse HTML');
$rules = array_column($checks['issues'], 'rule');
verify(in_array('img_alt', $rules, true), 'image sans alt');
verify(in_array('heading_jump', $rules, true), 'saut de titres');
verify(in_array('field_label', $rules, true), 'champ non nommé');
verify(in_array('control_name', $rules, true), 'lien non nommé');
verify(count(array_filter($rules, fn($x) => $x === 'img_alt')) === 1, 'alternative décorative vide acceptée');
verify(DAA_Analyzer::analyze(str_repeat('a', DAA_Analyzer::MAX_BYTES + 1))['status'] === 'too_large', 'borne taille');
verify(DAA_Analyzer::analyze('<img alt="Image informative" src="a.jpg">')['issues'] === array(), 'image nommée');
$e = DAA_Builders::elementor(100);
verify($e['detected'] === true, 'Elementor détecté');
verify(in_array('elementor_image_alt', array_column($e['issues'], 'rule'), true), 'alt médiathèque Elementor');
verify(in_array('img_alt', array_column($e['issues'], 'rule'), true), 'texte Elementor HTML analysé');
verify(in_array('elementor_empty_heading', array_column($e['issues'], 'rule'), true), 'titre Elementor vide');
verify(DAA_Builders::elementor(101)['detected'] === true, 'JSON Elementor invalide signalé sans fausse assurance');
verify(DAA_Builders::elementor(101)['partial'] === true, 'structure illisible explicitement incomplète');
$d4 = DAA_Builders::divi('[et_pb_image src="image.jpg" /]');
verify($d4['detected'] === true, 'module Divi 4 détecté');
verify(in_array('divi_image_alt', array_column($d4['issues'], 'rule'), true), 'alt Divi 4 à vérifier');
$d5 = DAA_Builders::divi('Un bloc Gutenberg');
verify($d5['detected'] === true, 'namespace Divi 5 détecté');
verify(count($d5['issues']) === 0, 'pas de fausse alerte Divi 5');
$single = DAA_Scanner::post(100);
verify(count($single['issues']) >= 3, 'post et constructeur cumulés');
$batch = DAA_Scanner::batch();
verify($batch['total_checked'] === 2, 'inventaire borné');
verify(count($batch['posts']) === 2, 'résultats globaux');
verify(DAA_Scanner::post(101)['incomplete'] === true, 'audit partiel visible');
verify(DAA_Builders::divi(str_repeat('x', 1500001))['partial'] === true, 'limite de traitement Divi');
$GLOBALS['throw_post'] = 101;
$resilient = DAA_Scanner::batch();
verify($resilient['completed'] === true && $resilient['progress'] === 100,
    '100 pour cent décrit la fin du passage et non la couverture');
verify($resilient['failed'] === 1 && $resilient['total_checked'] === 2,
    'une page inaccessible est comptée sans arrêter le parcours');
verify(count($resilient['posts']) === 2 &&
    count(array_filter($resilient['posts'], static fn($row) => $row['status'] === 'ok')) === 1,
    'le contenu suivant reste analysé');
unset($GLOBALS['throw_post']);

// Aucune observation perdue silencieusement quand la limite est atteinte.
$tooMany = DAA_Analyzer::analyze(str_repeat('<img src="a.jpg">', DAA_Analyzer::MAX_ISSUES + 2));
verify($tooMany['status'] === 'limited', 'limite HTML explicitement signalée');
verify(count($tooMany['issues']) === DAA_Analyzer::MAX_ISSUES, 'observations HTML conservées jusque la limite');
$GLOBALS['posts'][102] = (object) array('ID' => 102,
    'post_content' => str_repeat('<img src="a.jpg">', DAA_Analyzer::MAX_ISSUES + 2));
$limitedPost = DAA_Scanner::post(102);
verify($limitedPost['status'] === 'limited' && $limitedPost['incomplete'],
    'la page à trop nombreuses observations reste incomplète');
verify(count($limitedPost['issues']) === DAA_Analyzer::MAX_ISSUES,
    'les observations déjà trouvées ne disparaissent pas');
$limitedBatch = DAA_Scanner::batch();
verify($limitedBatch['failed'] === 0 && $limitedBatch['incomplete'] >= 1,
    'la limite de détails ne compte pas comme une erreur fatale et le passage continue');
unset($GLOBALS['posts'][102]);

// Elementor : un widget de texte trop long doit rendre le contrôle incomplet.
$GLOBALS['meta'][103] = array('_elementor_data' => json_encode(array(
    array('elType' => 'widget', 'widgetType' => 'text-editor',
        'settings' => array('editor' => str_repeat('Texte ', DAA_Analyzer::MAX_BYTES)))
)));
$oversizedWidget = DAA_Builders::elementor(103);
verify($oversizedWidget['detected'] && $oversizedWidget['partial'],
    'widget HTML trop long signalé incomplet');
verify(str_contains(implode(' ', $oversizedWidget['notes']), 'trop long'),
    'note claire pour le widget texte ignoré');

// Elementor : ne pas ignorer silencieusement les éléments au-delà du niveau 18.
$deep = array('elType' => 'widget', 'widgetType' => 'heading',
    'settings' => array('title' => 'Titre profond'));
for ($level = 0; $level < 20; ++$level) {
    $deep = array('elType' => 'container', 'elements' => array($deep));
}
$GLOBALS['meta'][104] = array('_elementor_data' => json_encode(array($deep)));
verify(DAA_Builders::elementor(104)['partial'] === true,
    'arborescence Elementor trop profonde signalée incomplète');
unset($GLOBALS['meta'][103], $GLOBALS['meta'][104]);

// Sanitized structural fixtures based on Dendrila Privacy adapters and August exports.
$fixture = '[et_pb_section][et_pb_row][et_pb_column][et_pb_text]<img src="a.jpg"><h2>Texte</h2>[/et_pb_text][et_pb_button button_text=""][/et_pb_button][et_pb_contact_form][et_pb_contact_field field_title=""][/et_pb_contact_field][/et_pb_contact_form][/et_pb_column][/et_pb_row][/et_pb_section]';
$d4More = DAA_Builders::divi($fixture);
$rules4 = array_column($d4More['issues'], 'rule');
verify(in_array('img_alt', $rules4, true) && in_array('divi_button_text', $rules4, true) && in_array('divi_contact_label', $rules4, true), 'Divi 4 texte, bouton et contact');
verify($d4More['partial'], 'formulaire Divi à vérifier dans le rendu');
$GLOBALS['blocks_fixture'] = array(array('blockName' => 'divi/placeholder', 'innerBlocks' => array(
    array('blockName' => 'divi/text', 'attrs' => array('content' => array('innerContent' => array(
        'desktop' => array('value' => '<img src="b.jpg">'),
        'phone' => array('value' => '<img src="b.jpg">')
    ))), 'innerBlocks' => array()),
    array('blockName' => 'divi/image', 'attrs' => array(), 'innerBlocks' => array())
)));
$d5More = DAA_Builders::divi('<!-- wp:divi/text /-->');
verify(count(array_filter($d5More['issues'], static fn($i) => $i['rule'] === 'img_alt')) === 1, 'Divi 5 texte natif et copies responsive dédupliquées');
verify($d5More['partial'], 'Divi 5 module inconnu signalé');
unset($GLOBALS['blocks_fixture']);
verify(DAA_Builders::divi(str_repeat('[et_pb_image src="a.jpg" /]', 80))['partial'], 'plafond Divi signalé');
$GLOBALS['meta'][105] = array('_elementor_data' => json_encode(array(
    array('elType'=>'section','elements'=>array(array('elType'=>'column','elements'=>array(
        array('id'=>'abc123','widgetType'=>'html','settings'=>array('html'=>'<button></button>')),
        array('id'=>'tabs123','widgetType'=>'tabs','settings'=>array('tabs'=>array(array('tab_title'=>'','tab_content'=>'<img src="c.jpg">')))),
        array('id'=>'form123','widgetType'=>'form','settings'=>array('form_fields'=>array(array('field_type'=>'text','field_label'=>''))))
    ))))
)));
$eMore = DAA_Builders::elementor(105);
$eRules = array_column($eMore['issues'], 'rule');
verify(in_array('control_name', $eRules, true) && in_array('elementor_item_title', $eRules, true) && in_array('elementor_form_label', $eRules, true), 'Elementor structure historique, HTML, onglets, formulaire');
verify(str_contains(implode(' ', array_column($eMore['issues'], 'source')), '#abc123'), 'identifiant widget');
verify($eMore['partial'], 'comportements dynamiques non couverts');
unset($GLOBALS['meta'][105]);
$labels = DAA_Analyzer::analyze('<label for="blank"></label><input id="blank"><input aria-labelledby="absent"><span id="okname">Nom</span><input aria-labelledby="okname">');
verify(count(array_filter($labels['issues'], static fn($i) => $i['rule'] === 'field_label')) === 2, 'labels vides et références ARIA inexistantes signalés');
// Real August Divi 4 export: long attributes and %22-encoded responsive attribute delimiters.
$variant = '<img src=%22tablet.jpg%22 alt=%22tablet.jpg%22><img src=%22decor.jpg%22 alt=%22%22>';
$actualShape = '[et_pb_section][et_pb_row][et_pb_column][et_pb_text custom_css="' . str_repeat('x', 1400)
    . '" content_tablet="' . $variant . '" content_phone="' . $variant . '"]<img src="desktop.jpg">[/et_pb_text][/et_pb_column][/et_pb_row][/et_pb_section]';
$GLOBALS['posts'][106] = (object) array('ID' => 106, 'post_content' => $actualShape);
$realShapeAudit = DAA_Scanner::post(106);
$actualRules = array_column($realShapeAudit['issues'], 'rule');
verify(count(array_filter($actualRules, static fn($rule) => $rule === 'img_alt')) === 1,
    'HTML desktop analysé une seule fois ; attribut vide décoratif encodé accepté');
verify(count(array_filter($actualRules, static fn($rule) => $rule === 'img_filename')) === 1,
    'guillemets Divi décodés et tablette/téléphone identiques dédupliqués');
verify(!str_contains((string) DAA_Builders::legacy_html($actualShape), 'content_tablet'), 'attributs de shortcode exclus du DOM brut');
unset($GLOBALS['posts'][106]);

// Gutenberg synced references: nested published blocks, cycles, and private patterns.
$main = '<!-- wp:block {"ref":200} /--><!-- wp:block {"ref":202} /-->';
$publicA = '<!-- wp:block {"ref":201} /--><img src="public.jpg">';
$publicB = '<!-- wp:block {"ref":200} /--><button></button>';
$private = '<img src="private-never-read.jpg">';
$GLOBALS['posts'][107] = (object) array('ID'=>107,'post_content'=>$main);
$GLOBALS['posts'][200] = (object) array('ID'=>200,'post_type'=>'wp_block','post_status'=>'publish','post_content'=>$publicA);
$GLOBALS['posts'][201] = (object) array('ID'=>201,'post_type'=>'wp_block','post_status'=>'publish','post_content'=>$publicB);
$GLOBALS['posts'][202] = (object) array('ID'=>202,'post_type'=>'wp_block','post_status'=>'private','post_content'=>$private);
$GLOBALS['blocks_by_content'] = array(
    $main=>array(array('blockName'=>'core/block','attrs'=>array('ref'=>200),'innerBlocks'=>array()),
        array('blockName'=>'core/block','attrs'=>array('ref'=>202),'innerBlocks'=>array())),
    $publicA=>array(array('blockName'=>'core/block','attrs'=>array('ref'=>201),'innerBlocks'=>array())),
    $publicB=>array(array('blockName'=>'core/block','attrs'=>array('ref'=>200),'innerBlocks'=>array())),
);
$g = DAA_Scanner::post(107);
verify($g['builders']['gutenberg'] && $g['incomplete'], 'compositions imbriquées et cycle signalés');
verify(count(array_filter($g['issues'], static fn($issue) => $issue['rule'] === 'img_alt')) === 1,
    'seule la composition publique est analysée');
verify(in_array('control_name', array_column($g['issues'],'rule'), true), 'composition imbriquée analysée');
verify(!str_contains(json_encode($g), 'private-never-read'), 'aucune lecture du contenu privé dans le rapport');
unset($GLOBALS['blocks_by_content'], $GLOBALS['posts'][107], $GLOBALS['posts'][200], $GLOBALS['posts'][201], $GLOBALS['posts'][202]);
// Divi 5 native paths documented for 5.9+ (synthetic fixtures).
$GLOBALS['blocks_fixture'] = array(array('blockName'=>'divi/placeholder','innerBlocks'=>array(
    array('blockName'=>'divi/image','attrs'=>array('image'=>array('innerContent'=>array('desktop'=>array('value'=>array('src'=>'demo.jpg','alt'=>''))))),'innerBlocks'=>array()),
    array('blockName'=>'divi/button','attrs'=>array('button'=>array('innerContent'=>array('desktop'=>array('value'=>array('text'=>'','linkUrl'=>'/contact'))))),'innerBlocks'=>array()),
    array('blockName'=>'divi/contact-form','attrs'=>array(),'innerBlocks'=>array(
        array('blockName'=>'divi/contact-field','attrs'=>array('fieldItem'=>array('innerContent'=>array('desktop'=>array('value'=>'')))),'innerBlocks'=>array())
    ))
)));
$native = DAA_Builders::divi('<!-- wp:divi/image /-->');
$nativeRules = array_column($native['issues'],'rule');
verify(in_array('divi5_image_alt',$nativeRules,true) && in_array('divi5_button_text',$nativeRules,true) && in_array('divi5_field_label',$nativeRules,true), 'Divi 5 image, bouton et contact natifs');
verify($native['partial'], 'les valeurs héritées et le rendu doivent rester à vérifier');
verify(DAA_Rules::references('img_alt')['wcag'] === '1.1.1', 'références de critères pour les images');
unset($GLOBALS['blocks_fixture']);
echo "Dendrila Accessibility Assistant : contrats OK\n";
