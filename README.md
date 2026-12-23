# Dendrila Accessibility Assistant 🌱

Extension WordPress libre qui aide à **repérer et corriger** certains problèmes d'accessibilité éditoriale, sans prétendre certifier la conformité RGAA ou WCAG.

**0.2.1-alpha : expérimental, sans essai en production.**

## Première version

- Analyse locale du HTML enregistré : images sans `alt`, alternatives ressemblant à un nom de fichier, titres vides ou sauts de niveau, liens/boutons sans nom apparent, champs sans étiquette ou nom accessible.
- **Elementor** : lecture seule des widgets Image, Texte, Titre et Bouton, HTML, descriptions de blocs, onglets/accordéons/toggles et libellés de formulaires ; identifiants de widgets pour le repérage. Aucune modification du JSON ; compléter par l’audit du DOM dans le navigateur.
- **Divi 4** : lecture des modules Image, Texte, Bouton, Blurb, Toggle, Accordéon, Onglet et libellés Contact ; les observations de réglages restent à confirmer dans le rendu.
- **Divi 5** : analyse des modules Texte via le chemin natif documenté par Dendrila Privacy, y compris les variantes responsives distinctes ; lecture des réglages natifs Image, Bouton, Titre, Blurb et Contact.
- Diagnostic directement dans un panneau de l'éditeur WordPress (sur le **dernier enregistrement**, pas sur les changements en cours). Une analyse limitée ou illisible est explicitement signalée, jamais assimilée à un résultat sain.
- Tableau de bord : parcours des contenus publics publiés et des médias éligibles par lots de 10 contenus puis 40 images ; progression estimée, reprise après interruption, résultats paginés (cache de sept jours au maximum). Les échecs individuels sont comptés et le parcours continue. Le 100 % signifie seulement que les lots sont terminés.
- **Médiathèque** : explications sous les champs « texte alternatif », « légende » et « description » lorsque l’interface native le permet. Les nouvelles images sont marquées « à compléter » après leur import. Depuis le tableau de bord ou le lien de vérification proposé dans les champs natifs compatibles, la validation des informations impose de choisir « image informative » avec un texte utile, ou « décorative » avec une alternative volontairement vide.
- **Photos déjà présentes** : aucun blocage rétroactif. Toutes les images parcourues peuvent être retrouvées dans les lots depuis le tableau de bord, avec un lien direct pour compléter les anciennes sans alternative. L’import initial WordPress reste possible : le contrôle obligatoire concerne la **validation guidée de l’image**, et non tous les modes de sauvegarde des médias.
- Aucun service tiers, aucune requête HTTP extérieure, aucune modification automatique de contenu, aucun nouveau rôle.

**Le « 100 % » indique uniquement que le contrôle demandé est terminé, jamais que toutes les pages sont accessibles.** Les analyses partielles, erreurs et contenus hors limite sont présentés séparément.

Les résultats sont des **observations**, pas un score de conformité. Les gros contenus Divi (plus de 1,5 Mo), les JSON Elementor illisibles et les fragments HTML inanalysables sont marqués comme analyses incomplètes. L'absence d'observations ne signifie pas « page accessible » ; le thème, les CSS, les contenus dynamiques, les interactions clavier, les lecteurs d'écran, les contrastes réellement calculés et les pages finales sont à vérifier dans le navigateur ou manuellement selon les cas.

Le panneau d'édition permet de déplier les observations supplémentaires jusqu'au plafond conservé. Le bilan média est actualisé après validation guidée ; les plafonds combinés, widgets non couverts et références ARIA non résolues dans le fragment sont signalés. Aucune conformité certifiée.

Le parcours avance pendant que le tableau de bord reste ouvert ; le bouton de pause arrête le prochain lot. Fermer la page conserve le dernier lot enregistré. Sans JavaScript, le bouton Reprendre traite le lot suivant. Les nouvelles publications créées pendant le passage ne sont pas incluses ; un cache externe peut expirer avant sept jours. Aucun calcul de conformité.

Le scanner résout aussi les compositions Gutenberg synchronisées publiques, y compris les références imbriquées, dans des limites explicites. Les cycles, références privées/absentes et blocs dynamiques sont signalés. Les variantes Divi 4 encodées comme dans l'export réel d'août sont décodées en mémoire ; les observations du HTML desktop ne sont pas comptées deux fois.

## Audit du rendu et correction guidée

- Depuis le tableau de bord, les résultats ou la barre d’administration, ouvrir « Auditer le rendu » : contrôle du DOM affiché, images, titres, libellés, noms accessibles apparents, références ARIA, cadres, tableaux, zones principales, liens d’évitement et risques de navigation.
- Les références ARIA incluent aussi les relations de contrôles composites ; les identifiants ambigus et les libellés HTML associés à un champ absent ou invalide sont signalés. Un lien de sommaire ou de pied de page ne suffit pas à identifier un lien d’évitement.
- Contrastes calculés sur fonds unis (avec traitement prudent des fonds translucides), signalement des fonds indéterminés et petits contrôles. Contrôle du défilement horizontal à largeur étroite ; pas de verdict automatique sur les exceptions.
- Repérage dans la page avec contexte Gutenberg/Divi/Elementor, actualisation après ouverture de composants ou changement de largeur, filtrage et export JSON local.
- Parcours clavier réel : observer Tab/Maj+Tab, indices visuels et masquage possible du focus. Checklist humaine pour les pièges clavier, lecteur d’écran, zoom, formulaires, multimédia et contrastes complexes. Références WCAG 2.2 et RGAA 4.1.2 comme repères, jamais comme score.
- L’assistant est chargé seulement sur une visite explicite d’un administrateur authentifié avec nonce. Aucun résultat n’est transmis à un service, ni sauvegardé automatiquement. La vue connectée peut différer de la vue anonyme.
- Gutenberg : conseils liés au bloc sélectionné ; Elementor et Divi Visual Builder : aide au niveau des champs reconnus et liens vers l’éditeur. Les variations d’interface inconnues restent couvertes par l’audit du rendu.
- Médias : validation explicite du rôle dans les interfaces natives compatibles après sauvegarde de l’alternative, sans réécriture automatique ni blocage d’import. Le rôle d’une image dans chaque page doit rester contextualisé.

## Mode de lecture des visiteurs

Dans Accessibilité, section « Mode de lecture pour les visiteurs », choisir le bouton œil en bas à gauche ou à droite (désactivé par défaut). Le visiteur choisit lui-même la présentation : typographie système lisible, interligne, fonds opaques sur surfaces reconnues, liens textuels soulignés, boutons contrastés, focus et animations réduites. La préférence locale est réversible et conservée sur les pages du site. Aucun service externe ni modification des contenus. Dans « Auditer ce rendu », les boutons **Rendu original** et **Mode de lecture** relancent l'analyse avec la présentation choisie, même si l'œil est désactivé. Réduire le panneau pour examiner la page. Avec Dendrila Retro, le vrai contrôle natif du thème est utilisé, sans superposition du CSS Dendrila ; le plugin n'ajoute pas un deuxième œil lorsque le mode natif est proposé. Les versions de Retro qui gèrent leur préférence fonctionnelle elles-mêmes en restent seules responsables. Pour les anciennes versions compatibles, le plugin mémorise le choix explicite dans le navigateur, même si son propre œil est désactivé. Sans choix sauvegardé, le réglage initial du thème est respecté ; l'audit n'écrit pas la préférence publique. Les réglages publics et préférences restent inchangés. Chaque vue conserve son propre parcours clavier et sa checklist ; le JSON contient `renderMode` et `readingProvider`. Tester les thèmes, menus, formulaires, CTA, contrastes complexes et widgets propriétaires avant production. Sur les pages Divi, les lignes et colonnes standard reconnues dans le contenu principal sont linéarisées, sans supprimer les images, liens, formulaires, navigation ou contenus masqués. Les modules interactifs restent en place ; les variantes propriétaires et compositions complexes doivent être validées sur site pilote. Le mode améliore également la navigation des thèmes blocs à petite largeur (titre complet, commandes sur une rangée repliable), les catalogues WooCommerce reconnus, les boutons multilignes et les espacements de lecture. Les archives classiques compatibles sont présentées sous forme de cartes, avec des bandeaux d’en-tête et de pied de page contrastés. Les pictogrammes de commande SVG décoratifs monochromes reprennent la couleur du texte du contrôle sans recolorer les illustrations multicolores ; les contrôles de The Events Calendar reçoivent des ajustements ciblés. Les caches de pages doivent être purgés après changement du réglage. Ce ZIP de test conserve le numéro 0.2.1-alpha ; seules les références de cache des assets modifiés changent.

## Enregistrement des alternatives

L'assistant de la médiathèque utilise une liste native obligatoire pour choisir le rôle, et un seul bouton « Enregistrer et valider le rôle ». Le texte n'est pas effacé automatiquement lorsqu'un rôle est choisi. Une validation invalide est expliquée, sans perte de la saisie. Dans les interfaces natives reconnues, le bouton d'enregistrement transmet le texte effectivement saisi. Le serveur vérifie la métadonnée relue avant de confirmer l'enregistrement. Si un bloc ou un constructeur a stocké sa propre alternative dans le contenu d'une page, celle-ci doit être corrigée dans son éditeur ; aucune réécriture automatique de contenu.

## Installer sur un WordPress de test

WordPress 6.5+ et PHP 8.1+ (extension DOM/XML requise pour l'analyse HTML).

1. Depuis **GitHub Actions → ZIP WordPress installable → Run workflow**, produire l'archive (construction manuelle). Télécharger l'artefact terminé, puis **extraire le ZIP intérieur** `dendrila-accessibility-assistant.zip`.
2. Dans WordPress de test : **Extensions → Ajouter → Téléverser une extension**.
3. Ouvrir **Accessibilité** dans l'administration, cliquer sur **Analyser maintenant**.
4. Ouvrir une page avec observations ; consulter le panneau **Dendrila · Aide accessibilité**.
5. Corriger dans l'éditeur ou dans le constructeur concerné, enregistrer puis relancer l'analyse. Dans la section **Médiathèque : images à compléter**, choisir une image, préciser son rôle, puis valider son texte alternatif. Les anciennes images ne sont pas bloquées.
6. Ouvrir « Auditer le rendu », repérer les éléments, effectuer le parcours clavier, compléter les vérifications humaines et relancer après correction.

Le ZIP du pilote est produit après les tests sur une instance WordPress réelle ; le workflow indépendant « WordPress Plugin Check » vérifie les règles de publication. Les métadonnées indiquent la version alpha et la branche WordPress 7.2 testée (pilote du 23 décembre 2026). Le champ Stable tag du répertoire désigne le paquet, pas une certification de stabilité. Aucun dépôt WordPress.org ni déploiement client n'est effectué par ces workflows.

Voir le [protocole de test pilote](docs/TEST-PILOTE.md) avant d'annoncer une compatibilité réelle avec un constructeur.

**Ne pas installer d'abord en production.** Tester les versions spécifiques de Divi 4/5 et Elementor sur un pilote, notamment les modules natifs, les modèles globaux et la mise en cache.

## Développement

Exécuter `php tests/smoke.php`, `php tests/media.php` et `php tests/job.php` avec DOM/XML, puis `find . -name '*.php' -print0 | xargs -0 -n1 php -l`. La CI vérifie PHP 8.1 et 8.3. Les tests isolés ne remplacent pas une installation WordPress. Le workflow WordPress pilote et ZIP alpha installe le paquet construit, utilise Chromium sur cinq largeurs et produit un ZIP après réussite des parcours. Premier pilote réussi : WordPress 7.1.5, PHP 8.3, run 47112842026. Nouveau pilote réussi sur WordPress 7.2, PHP 8.3, Elementor Free 4.4.4 et WooCommerce 11.4.1 : [run 51402677242](https://github.com/jasmin-abernathy/Dendrila-accessibility-assistant/actions/runs/51402677242).

Avant de rendre le dépôt public, consulter [docs/PUBLICATION.md](docs/PUBLICATION.md) et [CONTRIBUTING.md](CONTRIBUTING.md).

Lire [docs/BUILDERS.md](docs/BUILDERS.md), [docs/ROADMAP.md](docs/ROADMAP.md), [SECURITY.md](SECURITY.md).

Licence GPL-2.0-or-later. Aucune dépendance à Dendrila Simple Edit.
