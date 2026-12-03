# Divi et Elementor — compatibilité non destructive

Les constructeurs sont lus, jamais réécrits. Aucun shortcode ni rendu dynamique n'est exécuté pour le diagnostic.

## Elementor

- Lecture bornée de _elementor_data ; structures JSON invalides, profondeur, fragments trop longs, widgets non couverts et limites d'observations signalés.
- Image (ID média), Texte, Titre, Bouton, HTML, descriptions de blocs Image/Icon Box, onglets/accordéons/toggles (réglages historiques tabs, tab_title, tab_content) et libellés de formulaire (form_fields, field_label). Les derniers contrôles sont des observations de réglages, pas des constats du DOM final.
- Les identifiants de widgets permettent de retrouver plus facilement les éléments concernés.
- Modèles, variantes de widgets, contenu dynamique, comportements clavier et réglages Pro complets à confirmer sur pilote.
- Ne pas éditer _elementor_data.

## Divi 4

- Modules Image, Texte, Bouton, Blurb, Toggle, Accordéon, Onglet, Code et intitulés des champs Contact ; paramètres lus sans exécuter les shortcodes.
- Les modules textuels gardent leur corps entre les shortcodes ; variantes content_tablet/content_phone contrôlées quand présentes, copies identiques dédupliquées par module.
- L'absence d'alternative explicite ou de libellé de bouton/champ est à vérifier dans le rendu, pas une preuve d'échec.
- Les modules non couverts, structures illisibles et plafonds sont signalés. Les autres réglages, presets et contenus dynamiques nécessitent une vérification.

## Divi 5

- Lecture des blocs natifs divi/text ; chemin content.innerContent.desktop.value utilisé dans la méthode divi5_legal_page_content de Dendrila Privacy (fichier dendrila-privacy.php). Les variantes tablet/phone au même chemin sont lues quand présentes.
- Les conteneurs sont parcourus ; les réglages natifs Image, Bouton, Titre, Blurb et Contact sont également lus sur chemins documentés, avec fixtures fictives. Les versions propriétaires restent à valider sur leur installation réelle. Un namespace seul ne prouve pas une compatibilité.
- Limites d'analyse explicites, aucune réécriture.

## Gutenberg

Les compositions synchronisées publiques (core/block, ref) sont lues en profondeur, une fois par référence et dans des limites explicites. Les cycles, références manquantes ou non publiques et blocs dynamiques sont signalés ; aucun rendu de bloc ni shortcode n'est exécuté. Les problèmes du HTML stocké dans une composition sont localisés par son ID.

## Origine et tests

L'archive originale export divi.zip du 19 août 2026 a été relue : export Divi 4, clé data, 9 ouvertures de modules dont 3 Texte et 1 Menu ; variantes tablette/téléphone identiques et guillemets d'attributs HTML encodés en %22. Une sonde PHP a reconnu les 9 ouvertures sans erreur. Les tests publics reprennent cette forme avec données fictives, attributs longs et variantes encodées ; ils n'incluent aucun contenu de l'archive. Le JSON Elementor original n'a pas été retrouvé : fixtures historiques synthétiques issues des échanges et de Dendrila Privacy. Les tests isolés ne prouvent pas la compatibilité des versions réelles.

Tester sur un pilote avec exports avant/après, WordPress, Gutenberg, Elementor/Pro, Divi 4/5, clavier et lecteur d'écran ; comparer le DOM public aux observations. Ne pas modifier le contenu ou la mise en page. Les médias existants restent utilisables ; une image décorative peut avoir une alternative vide.

## Extension des chemins natifs et contrôle du rendu

Divi 5 : chemins image.innerContent.<breakpoint>.value (src/alt), button.innerContent.<breakpoint>.value.text, fieldItem.innerContent.<breakpoint>.value et bouton du contact-form. Références de structure : Dendrila Privacy pour le texte, documentation communautaire https://github.com/divilovewp/divi5-skill/blob/main/DIVI5-MODULES-CONTENT.md et https://github.com/divilovewp/divi5-skill/blob/main/DIVI5-MODULES-INTERACTIVE.md (exemples 5.9+). Les valeurs héritées ou dynamiques restent des points à vérifier ; les fixtures sont fictives. Le contrôle navigateur inspecte le DOM effectif indépendamment de la structure interne (modèles Elementor/Pro, modules Divi, thèmes et shortcodes rendus). Les aides JS reconnaissent des champs connus dans les panneaux constructeurs ; elles ne modifient jamais leur valeur.
