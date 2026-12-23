# Feuille de route

## Fonctions implémentées (alpha)

- [x] Diagnostic du HTML stocké, observations et conseils, références WCAG/RGAA.
- [x] Scan reprenable, petits lots, compteurs, pagination, erreurs isolées, média à compléter.
- [x] Aide éditoriale en contexte Gutenberg ; compositions synchronisées publiques.
- [x] Lecture de structures Elementor (Image, Texte, Titre, Bouton, HTML, blocs, onglets, formulaires) ; contexte du DOM réellement rendu pour les modèles/données dynamiques.
- [x] Divi 4 (modules texte, image, bouton, panneaux, contact) ; export réel responsive encodé ; Divi 5 (textes et chemins documentés pour image, bouton, titre, blurb et contact).
- [x] Liens vers éditeurs, aides au niveau des champs reconnus dans Elementor et Divi Visual Builder, sans réécriture.
- [x] Validation explicite du rôle média depuis les champs natifs compatibles ; imports et anciens médias préservés.
- [x] Audit navigateur local du DOM affiché, contrastes simples, risques de reflow et de petites cibles ; localisation et filtrage ; export JSON.
- [x] Observation réelle de la navigation Tab/Maj+Tab, indices de focus et checklist humaine avec repères.
- [x] Mode de lecture public facultatif : œil, choix de côté, styles réversibles, préférence locale ; aperçu dans l'audit, rapports distincts et priorité au mode natif Retro ; lecture linéaire des lignes/colonnes Divi standard reconnues, à valider sur chaque thème.
- [x] Description principale anglaise pour le répertoire, fonctionnalité décrite sans promesse de conformité.

## Validation et limites avant distribution stable

- [x] Pilote automatisé WordPress 7.1.5 / PHP 8.3 / MySQL et Chromium ; activation, contrôles du rendu, parcours clavier, export et lots validés (run 47112842026). Le pilote du 23 décembre (run 51402677242) est également réussi sous WordPress 7.2 / Elementor Free 4.4.4 / WooCommerce 11.4.1. Les extensions propriétaires restent à tester.
- [ ] Vérifier versions réelles d'Elementor Free/Pro et Divi 4/5, interfaces natives et modèles dynamiques ; les deux derniers nécessitent les extensions propriétaires/licences.
- [ ] Vérifier visuellement les états desktop, 320/390/430 px, les aides techniques et le lecteur d'écran ; l'automatisation ne remplace pas un test humain.
- [ ] Contraste sur fonds complexes, composants fermés, contenu encapsulé et interactions : contrôle manuel guidé, pas de verdict automatique.
- [x] Métadonnées préparées pour le répertoire (Tested up to: 7.2 testé dans le pilote, Stable tag: 0.2.1-alpha identique au paquet, Update URI retiré). La compatibilité et la publication stable restent à valider.
- [ ] Publication stable après revue et accord.
