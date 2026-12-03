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
- Les conteneurs sont parcourus ; les autres modules natifs (dont Image, Bouton et Contact) restent à valider avec des fixtures réelles. Un namespace seul ne prouve pas une compatibilité.
- Limites d'analyse explicites, aucune réécriture.

## Origine et tests

Les fixtures de tests/smoke.php sont synthétiques et anonymisées, reconstituées d'après les structures documentées lors des échanges d'août 2026 et le code Dendrila Privacy. Les exports originaux n'ont pas été relus lors de ce lot. Les tests isolés ne prouvent pas la compatibilité des versions réelles.

Tester sur un pilote avec exports avant/après, WordPress, Gutenberg, Elementor/Pro, Divi 4/5, clavier et lecteur d'écran ; comparer le DOM public aux observations. Ne pas modifier le contenu ou la mise en page. Les médias existants restent utilisables ; une image décorative peut avoir une alternative vide.
