=== Dendrila Accessibility Assistant ===

Conseils d’accessibilité éditoriale et vérifications locales dans le navigateur pour WordPress, Elementor et Divi.

== Description ==

Dendrila Accessibility Assistant est un assistant expérimental d’accessibilité éditoriale qui analyse les contenus en lecture seule. Il aide les auteurs à repérer les problèmes, à comprendre leurs conséquences et à corriger le contenu d’origine. Il ne certifie pas la conformité aux WCAG ou au RGAA.

* Examinez le HTML enregistré pour repérer les alternatives d’images manquantes ou ressemblant à des noms de fichiers, les titres vides, leur hiérarchie, les libellés de formulaires apparemment manquants et les noms accessibles des commandes.
* Analysez les contenus publiés et les médias éligibles par lots de 10 publications et 40 images, avec une progression estimée, une possibilité de pause et de reprise et des rapports paginés. Les rapports peuvent expirer après sept jours, ou plus tôt avec un cache externe. 100 % indique l’achèvement de l’analyse prévue, et non l’accessibilité du contenu.
* Examinez les réglages Elementor connus, dont les images, titres, boutons, textes enrichis, HTML, onglets et libellés de formulaires. Examinez les codes courts Divi 4 et les réglages natifs connus de Divi 5 pour le texte, les images, boutons, titres, présentations et champs de contact. Suivez les compositions Gutenberg synchronisées publiques dans les limites prévues. Les données des constructeurs ne sont jamais réécrites.
* Consultez les rappels non bloquants concernant les images pendant l’édition Gutenberg et avant la publication, sélectionnez les blocs d’images concernés et consultez le dernier contenu enregistré depuis les panneaux d’édition Elementor et Divi reconnus. Le tableau de bord d’accessibilité affiche un décompte limité des médias récents et des liens de correction directs. Les images complexes nécessitent une alternative courte et une description détaillée accessible sur la page ; la validation du rôle ne vérifie pas cette description contextuelle.
* Recevez des conseils contextuels sur les blocs Gutenberg sélectionnés et les champs d’édition Elementor ou Divi reconnus. Ouvrez l’éditeur approprié depuis le rapport.
* Examinez les textes alternatifs, les légendes et les descriptions des images. Confirmez explicitement un rôle par défaut informatif, décoratif ou complexe dans les interfaces de médias prises en charge après l’enregistrement de l’alternative native ; les médias existants et les importations ne sont pas bloqués. Le rôle d’une image dépend de son utilisation.
* Ouvrez explicitement, en tant qu’utilisateur authentifié, un audit dans le navigateur de la page réellement affichée. Examinez les images, titres, liens, commandes, libellés (dont les associations de libellés rompues ou ambiguës), références ARIA manquantes ou ambiguës, liens d’évitement potentiels, régions, cadres, tableaux, médias, contrastes de texte calculables, petites cibles et débordements sur écran étroit. Repérez les constats dans la page et relancez l’audit après correction.
* Observez les transitions réelles du focus clavier pendant un parcours guidé. Complétez la liste de vérifications manuelles concernant le clavier, les technologies d’assistance, le zoom, les contrastes complexes et les comportements dynamiques. Les constats renvoient aux familles de tests WCAG 2.2 et RGAA 4.1.2 pertinentes.
* Activez facultativement un bouton compact en forme d’œil sur les pages publiques dans les réglages d’accessibilité. Les visiteurs peuvent choisir un style de lecture réversible avec un texte plus lisible, un contraste renforcé sur les surfaces prises en charge, la suppression des dégradés décoratifs, des commandes plus grandes, des liens textuels soulignés, un focus visible et des animations réduites. Les rangées et colonnes standard de contenu Divi reconnues sont disposées verticalement sans supprimer de liens, d’images ni de formulaires. La présentation de lecture adapte les en-têtes de blocs et les catalogues WooCommerce pris en charge aux petits écrans, présente les archives classiques prises en charge sous forme de cartes et améliore le contraste des icônes de commande SVG monochromes décoratives sans recolorer les illustrations multicolores. Les commandes de The Events Calendar bénéficient de styles de lecture ciblés. La préférence est mémorisée dans le navigateur, sans être envoyée à un serveur. Les administrateurs choisissent une position en bas à gauche ou à droite ; le bouton est désactivé par défaut. Il s’agit d’une aide à la lecture complémentaire, et non d’un substitut à la correction des problèmes d’accessibilité.
* Prévisualisez et auditez la présentation de lecture depuis le panneau d’audit administrateur, sans modifier les réglages publics ou les préférences des visiteurs. Le mode de lecture natif de Dendrila Retro a la priorité lorsqu’il est disponible ; l’extension évite de dupliquer le bouton public. Les rapports identifient la présentation et son fournisseur.
* Enregistrez et confirmez ensemble le rôle et l’alternative de l’image dans le tableau de bord guidé, en une seule action, avec un sélecteur natif de rôle et des métadonnées vérifiées. Les attributs alt déjà enregistrés dans des mises en page individuelles peuvent nécessiter des corrections distinctes.
* Exportez localement le rapport du navigateur au format JSON. Aucun service externe, aucune télémétrie, aucune transmission automatique, aucun serveur d’audit distant ni aucune modification automatique des contenus ne sont nécessaires.

L’interface est disponible en anglais et en français. La traduction française est incluse et suit la langue WordPress, indépendamment de la validation des paquets linguistiques par WordPress.org. Cette version alpha est destinée à des installations de test isolées. Les constats du navigateur sont heuristiques et dépendent de la taille de l’écran, de l’état de connexion et de l’état visible de la page. Les arrière-plans complexes, les iframes, les racines Shadow DOM et les états d’interaction nécessitent des vérifications supplémentaires. Aucun score global de conformité n’est fourni.

== Installation ==

Installez le ZIP de l’extension sur un site WordPress de test. Activez-la, ouvrez Accessibilité dans le menu d’administration et lancez l’analyse des contenus enregistrés. Utilisez les conseils dans l’éditeur et les liens explicites d’audit de la page affichée pour examiner et vérifier les corrections.

== Questions fréquentes ==

= L’extension certifie-t-elle la conformité aux WCAG ou au RGAA ? =

Non. Les vérifications automatisées et guidées ne couvrent qu’une partie des critères concernés.

= Réécrit-elle les mises en page des constructeurs ? =

Non. Seules les actions explicites de vérification des médias modifient les métadonnées d’accessibilité ; l’assistant ne réécrit jamais les données des constructeurs ni le contenu enregistré des pages.

= Utilise-t-elle un service externe ? =

Non. Les vérifications des contenus enregistrés s’exécutent localement sur WordPress. Les vérifications du rendu et les exports s’effectuent dans le navigateur de l’administrateur.

== Journal des modifications ==

= 0.2.3-alpha =
* Internationalisation native en anglais et français des interfaces d’administration, d’édition et du navigateur, avec catalogues de traduction inclus.

= 0.2.2-alpha =
* Rappels non bloquants sur les images Gutenberg et liste de vérification avant publication, avec sélection directe des blocs.
* Aide à la vérification des médias informatifs, décoratifs et complexes ; décompte des médias récents à vérifier et liens de correction directs.
* Rappels contextuels dans les constructeurs et vérification à la demande du contenu Elementor et Divi enregistré.

= 0.2.1-alpha =
* Restauration de la hiérarchie visuelle dans les archives classiques prises en charge et amélioration du contraste des icônes de commande monochromes, notamment les commandes de The Events Calendar.
* Affinement des contrôles du rendu pour les associations de libellés et les références ARIA rompues ou ambiguës, les commandes composites et les liens d’évitement potentiels.
* Affinement de la même version de test : sélecteur natif et libellé du rôle du média, sauvegarde unique ; amélioration de l’en-tête de blocs adaptatif, des catalogues, des fonds continus de boutons sur plusieurs lignes et de la typographie de lecture.
* Comparaison des vues originale et de lecture directement dans l’audit authentifié, même lorsque le bouton public est désactivé ; séparation des observations manuelles et au clavier, identification de la vue et du fournisseur dans le JSON.
* Reconnaissance des commandes de lecture natives de Dendrila Retro, priorité aux thèmes qui mémorisent nativement la préférence, conservation du choix local explicite sur les anciennes versions compatibles sans bouton supplémentaire et prévisualisation du mode du thème sans modifier le choix enregistré.
* Amélioration des vérifications visuelles des libellés de champs, du focus masqué potentiel et observé, des contrastes inconnus individuels et des repères DOM précis.
* Enregistrement et vérification explicites du texte alternatif et du rôle des médias, sans perdre le texte si la validation est incomplète.

= 0.2.0-alpha =
* Mode de lecture public facultatif et bouton en forme d’œil, disposition linéaire du contenu standard Divi, contraste renforcé du texte et des boutons, commandes agrandies, titres et navigation adaptatifs pour les thèmes de blocs ; gestion plus sûre des requêtes en lecture seule et protection de la reprise des analyses par nonce.

= 0.1.0-alpha =
* Diagnostics en lecture seule du contenu enregistré et des constructeurs ; analyse avec reprise et vérification des images.
* Vérifications du DOM et des contrastes dans le navigateur, observation du clavier, liste de vérifications manuelles et export local.
* Conseils contextuels dans l’éditeur et références WCAG/RGAA.
