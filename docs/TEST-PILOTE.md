# Protocole de validation — Dendrila Accessibility Assistant (alpha)

**Statut : à exécuter sur un WordPress isolé, jamais en production.**
Ce protocole est un plan de test, pas un compte-rendu d'essais déjà réalisés.
Le plugin aide à corriger des contenus, mais ne produit pas de certificat RGAA/WCAG.

## Préparer le pilote

- WordPress 6.5 ou plus récent, PHP 8.1 ou 8.3 avec DOM/XML ; activer les journaux d'erreurs de test sans exposer les données des utilisateurs.
- Utiliser uniquement des pages, photos et comptes **fictifs** ; effectuer une sauvegarde de l'instance avant l'installation.
- Construire le ZIP via **Actions → ZIP WordPress installable → Run workflow** depuis la branche de cette PR ; télécharger l'artifact puis extraire le fichier `dendrila-accessibility-assistant.zip`.
- Les tests PHP doivent réussir pour fabriquer ce ZIP. **Plugin Check reste un contrôle indépendant** de préparation WordPress.org ; ses avertissements de métadonnées ne bloquent pas les essais privés, et aucun de ses résultats ne vaut autorisation de publier.
- Noter les versions exactes du WordPress, du constructeur (Elementor / Divi 4 / Divi 5), du navigateur et de l'extension.

## Parcours à effectuer

| ID | Préparation et action | Résultat attendu | Résultat |
| --- | --- | --- | --- |
| P01 | Installer/activer le ZIP en compte administrateur | Menu « Accessibilité » visible ; pas d'erreur PHP | Non testé |
| P02 | Enregistrer une page avec image sans attribut alt, champ sans label et saut h2→h4 | Observations compréhensibles, liens vers l'éditeur ; aucun changement automatique de la page | Non testé |
| P03 | Insérer une image avec `alt=""` volontairement décorative | Pas d'alerte « attribut alt absent » sur cette image | Non testé |
| P04 | Enregistrer plus de 70 images sans `alt` sur une même page de test | Les 70 premières observations restent visibles dans le diagnostic local ; contrôle indiqué comme incomplet, jamais « sain » | Non testé |
| P05 | Insérer une page avec contenu HTML trop volumineux (> 160 Ko) et une page ordinaire | Le passage continue sur les autres pages, comptabilise l'analyse incomplète, termine à 100 % sans promettre une couverture complète | Non testé |
| P06 | Créer un widget Elementor Texte dont le HTML dépasse 160 Ko | L'analyse du widget est explicitement incomplète ; aucun contenu Elementor modifié | Non testé |
| P07 | Créer une structure Elementor au-delà de 18 niveaux (fixture de test) | L'analyse limitée est signalée ; pas de fausse absence de problèmes | Non testé |
| P08 | Créer des widgets Elementor Image/Titre/Bouton, puis corriger l'alternative dans la médiathèque | L'observation évolue après enregistrement et nouvelle analyse ; aucune écriture dans `_elementor_data` par le plugin | Non testé |
| P09 | Construire une page Divi 4 avec module Image sans alt explicite | Avertissement **à vérifier** et non « non conforme » ; contenu Divi inchangé | Non testé |
| P10 | Construire une page Divi 5 avec Image et Texte | Détection expérimentale signalée sans revendiquer une lecture complète des attributs ; contenu inchangé | Non testé |
| P11 | Importer une nouvelle image informative puis passer par « Accessibilité » | Image marquée « à compléter » ; validation sans texte alternatif refusée ; alternative renseignée acceptée | Non testé |
| P12 | Déclarer une nouvelle image décorative | Alternative vide acceptée après choix explicite ; l'import d'autres médias n'est pas bloqué | Non testé |
| P13 | Examiner une ancienne image sans texte alternatif et une ancienne avec alternative | Aucun blocage rétroactif ; possibilité de les compléter sans altérer les autres métadonnées | Non testé |
| P14 | Effectuer la même analyse avec un compte ne possédant pas `manage_options` | Pas d'accès au diagnostic global ; respect des capacités d'édition et des nonces | Non testé |
| P15 | Naviguer dans l'interface d'administration au clavier, zoom 200 %, lecteur d'écran | Titres, boutons, radios, erreurs et progression utilisables ; documenter toute difficulté | Non testé |
| P16 | Désactiver l'extension, recharger les pages de test et leurs éditeurs | Aucune donnée de constructeur perdue ou modifiée ; aucune dépendance introduite | Non testé |

## Mode de lecture public (0.2.1-alpha)

- Désactivé par défaut ; absence de script et de bouton. Activer à gauche puis à droite via un POST administrateur protégé. Rejeter nonce invalide et abonné. Vérifier la purge de cache sur un site réel.
- Visiteur anonyme : bouton œil 44 px minimum à 320/390/430/768/1280 px, clavier, focus, état pressé, SVG intact, bascule aller/retour, conservation entre pages, stockage inaccessible et retour via historique.
- Vérifier le contraste de texte, des liens et CTA, la lisibilité des formulaires, l'absence de masquage de navigation et de débordement ; tester aussi sur Elementor Free/Pro et Divi 4/5 installés. Pour Divi, vérifier les lignes et colonnes standard (empilement dans l’ordre DOM), les CTA, formulaires et contenus masqués, les en-têtes et pieds de page, le retour au rendu d’origine et les modules complexes.
- Vérifier le contraste des textes avec style inline, la neutralisation des dégradés décoratifs, les cibles de 44 px, le titre du site sans mots fragmentés et l'absence de débordement horizontal aux cinq largeurs ; vérifier le retour aux couleurs et fonds d'origine.
- Comparer les deux rendus dans l'audit ; vérifier le mode natif Retro lorsqu'il existe, les exports par présentation, le clavier et la checklist séparés, l'absence de préférence modifiée et la restauration. Le mode de lecture ne change ni les données enregistrées ni les permissions. Vérifier humainement le lecteur d'écran et les contrastes non automatisables avant production.

## Données à relever

Pour chaque scénario : `ID | version WP/PHP/constructeur | appareil/navigateur | réussi/échoué/non testé | symptôme observé | capture expurgée | lien vers issue`.

Ne pas envoyer de captures de contenus clients, de jetons WordPress, ni d'extraits de bases de données personnelles.

## Conditions de sortie

- **Essais privés** : P01–P05, P11–P14 validés sans erreur fatale, et les limitations sont comprises par la personne qui teste.
- **Compatibilité Elementor/Divi annoncée plus largement** : P06–P10 exécutés sur les versions réellement ciblées, avec vérification visuelle du HTML public.
- **Publication WordPress.org** : ne pas confondre résultats PHP, test de pilote, Plugin Check et revue humaine ; la licence, les métadonnées de répertoire, les traductions et le support restent à finaliser.

Un résultat « 100 % » décrit uniquement la fin des contrôles programmés. Il n'indique ni pourcentage de pages accessibles, ni score de conformité.

## Parcours supplémentaire à valider (lot décembre)

- Créer au moins 125 contenus publiés et 85 images de test ; vérifier que le parcours traite tous les lots, affiche une progression avant 100 %, et que chaque ID apparaît une seule fois.
- Fermer la page ou mettre en pause pendant un lot, revenir et reprendre ; couper la connexion, vérifier le message de reprise et les résultats antérieurs. Sans JavaScript, cliquer sur Reprendre pour chaque lot.
- Faire échouer une requête d'inventaire, puis la rétablir : le curseur du dernier lot réussi doit rester inchangé. Vérifier deux onglets concurrents, le rejet d'une session ancienne et les erreurs individuelles.
- Consulter les lots précédents/suivants de contenus et d'images, corriger une image du dernier lot et vérifier son retrait de la liste sans relancer l'analyse. Simuler l'expiration du cache et vérifier le message explicite.
- Vérifier le bouton de validation dans les interfaces natives de média, la conservation de la position de navigation et l'absence de blocage des imports.
- Tester sur mobile et au clavier : progression annoncée, pause, reprise, navigation par lots et états d'erreur. Non testé sur pilote à ce jour.

- Tester l'export Divi 4 anonymisé reproduisant les attributs de plus de 1200 octets et les variantes encodées en %22 ; contrôler les doublons desktop et téléphone/tablette.
- Créer une composition synchronisée Gutenberg publique, l'imbriquer dans une autre, vérifier le repérage par ID et les limites sur les références privées ou invalides. Vérifier les surcharges et le rendu public séparément.

## Résultat de référence — 3 décembre 2026

Le run 47112842026 a construit et installé le ZIP dans WordPress 7.1.5 / PHP 8.3 avec MySQL. Chromium a validé : accès administrateur et refus d'un nonce invalide/visiteur, DOM rendu, contraste faible sur fond uni, fond complexe indéterminé, repérage de contextes Elementor/Divi sur fixtures DOM, navigation clavier observée, export JSON sans valeur de champ, scan multi-lots et géométrie à 320/390/430/768/1280 px. Captures inspectées à 390 et 1280 px et tableau de bord. Voir https://github.com/jasmin-abernathy/Dendrila-accessibility-assistant/actions/runs/47112842026. Ce pilote ne contient pas les extensions propriétaires ni une validation lecteur d'écran humaine.

## Enregistrement des alternatives

Tester le choix du rôle au clavier et sur mobile avec le sélecteur natif, le bouton unique, les choix manquants ou incompatibles, la conservation de la saisie, le rechargement et la présence des deux métadonnées, l'enregistrement via l'interface native et le rejet des nonces invalides. Vérifier séparément les alternatives stockées par les éditeurs dans le contenu.

## Retours du laboratoire : en-tête et boutique

Vérifier sur les cinq largeurs que le titre de site long ne recouvre pas le menu, le compte ou le panier ; que les commandes demeurent opérables et dans l'ordre DOM ; que le catalogue mobile est sur une colonne et le bouton de réservation multiligne forme un seul rectangle. Vérifier le retour au rendu d'origine et la navigation native. Ne pas assimiler les fixtures à la validation du site utilisateur. Le paquet de test reste à 0.2.1-alpha.

Le pilote ajoute WooCommerce réel après les parcours Elementor et le contrôle de deux catalogues de fixture. Il construit un en-tête à blocs natifs et des produits factices, vérifie les cinq largeurs, ouverture/fermeture du menu et du panier, sans achat réel. Le DOM et les destinations des actions restent inchangés.

## Persistance du mode natif Retro

Vérifier sur deux pages avec le fournisseur PHP natif (mode visitor puis responsive) que le choix explicite survit à la navigation, au rechargement, à l'historique et à la synchronisation entre onglets, y compris si l'œil du plugin est désactivé. Sans choix, respecter le défaut du thème. Le stockage bloqué ne doit pas rendre le contrôle inutilisable. Ne charger ni styles propres au plugin ni bouton concurrent dans ce mode. L'audit ne doit pas modifier le choix public. Conserver 0.2.1-alpha pour cette recette.

Pour la nouvelle version du thème qui expose dendrila_retro_manages_layout_preference(), vérifier que le plugin ne charge ni sa passerelle de stockage ni son œil. Le thème gère lui-même son cookie, l'audit reste séparé.

## Relations et liens d’évitement

Le pilote vérifie les associations label/for valides, absentes, non étiquetables et ambiguës, les références ARIA manquantes et ambiguës, les références valides vers du texte masqué, les contrôles composites sans nom et les liens candidats à l’évitement à 320 et 1280 px. Un sommaire interne, un lien de pied de page ou un lien retiré de la tabulation ne suffisent pas. Le lien masqué visuellement jusqu’au focus reste un candidat ; tester son activation réelle et le déplacement du focus au clavier.

## Présentation de lecture : surfaces et pictogrammes

Le pilote vérifie sur cinq largeurs les cartes d’archives, la bande d’en-tête, les pictogrammes remplis et tracés inspirés de The Events Calendar, les commandes désactivées et la préservation des SVG multicolores. Le retour au rendu d’origine retire les marqueurs de présentation.

Le pilote Hello Elementor vérifie aussi un véritable bloc Gutenberg Cover avec photo séparée du texte, groupes colorés à palette sûre et restauration du rendu normal à 320/390/430/768/1280 px.
