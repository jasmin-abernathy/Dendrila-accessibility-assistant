=== Dendrila Accessibility Assistant ===
Contributors: juliane16
Tags: accessibility, alt text, elementor, divi, content
Requires at least: 6.5
Requires PHP: 8.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

Aide à la correction éditoriale d'accessibilité sur WordPress, Elementor et Divi.

== Description ==

Dendrila Accessibility Assistant analyse en lecture seule des contenus WordPress enregistrés et fournit des conseils concrets en français.

La première version détecte certains attributs alt absents, textes alternatifs semblables à des fichiers, champs sans nom accessible apparent, titres vides, sauts de niveaux, et liens/boutons sans libellé. Un panneau dans l'éditeur et un tableau de bord permettent d'ouvrir rapidement les contenus à revoir. Les contenus publics et images sont parcourus par lots (10 contenus ou 40 images), avec progression estimée, pause, reprise et pagination des résultats conservés au maximum sept jours. Les échecs individuels ne bloquent pas le reste ; un bilan distinct précise les limites. Le 100 % signifie uniquement que les lots prévus sont terminés.

**Médiathèque** : explications supplémentaires pour texte alternatif, légende et description, et liste des images à compléter. Les nouvelles photos restent à vérifier après leur import ; un lien de validation est proposé aux administrateurs dans les champs natifs compatibles ; la validation guidée oblige à choisir entre informative (texte alternatif requis) et décorative (texte vide accepté). Les anciens médias ne sont pas bloqués et peuvent être complétés progressivement. Les analyses incomplètes (fichier de constructeur trop volumineux ou illisible) sont explicitement signalées.

**Elementor** : diagnostic partiel des widgets Image, Texte, Titre, Bouton, HTML, descriptions de blocs, onglets/accordéons et libellés de formulaires ; repérage par identifiant de widget (sans réécriture du JSON).
**Divi 4** : lecture des modules Image, Texte, Bouton, Blurb, Toggle, Accordéon, Onglet et libellés Contact. **Divi 5** : analyse du texte natif au chemin documenté par Dendrila Privacy, avec déduplication des variantes responsives identiques. Les autres modules et le rendu public restent à vérifier.

**Attention : alpha uniquement.** Ce plugin n'effectue pas d'audit complet RGAA/WCAG, ne vérifie pas le rendu public ni les contrastes calculés et ne garantit pas l'accessibilité d'un site. Aucun service distant nécessaire.

Le panneau d’édition affiche toutes les observations conservées dans une liste dépliable. Le bilan média est actualisé après validation guidée ; les limites et références ARIA non résolues sont signalées.

Gutenberg : lecture des compositions synchronisées publiques et imbriquées, avec signalement des cycles, références non publiques et blocs dynamiques. Les variantes responsives Divi 4 encodées sont analysées sans réécriture, et les observations desktop redondantes sont dédupliquées.

== Installation ==

Installer le ZIP produit par le workflow manuel GitHub Actions sur un WordPress de test. Ouvrir Accessibilité dans l'administration, puis analyser les contenus ou consulter le panneau d'un article.

== Frequently Asked Questions ==

= Est-ce une certification RGAA ou WCAG ? =

Non. Les constats automatisés couvrent une portion limitée des besoins.

= La mise en page Divi ou Elementor est-elle modifiée ? =

Non. Le plugin lit certaines données enregistrées et n'écrit ni dans les contenus ni dans les métadonnées des constructeurs.

== Changelog ==

= 0.1.0-alpha =
* Analyse éditoriale des attributs, titres, liens et champs.
* Diagnostics Elementor et Divi 4/5, avec périmètre limité.
* Tableau de bord et panneau d'aide en édition.
* Contrôle tolérant aux erreurs, progression terminée à 100 % avec couverture précisée.
* Aide à la médiathèque et validation guidée des images parcourues ; anciennes images préservées.
