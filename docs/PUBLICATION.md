# Liste de contrôle — ouverture publique et publication

## GitHub public (code source)

- [x] Licence incluse et documentation de sécurité disponible.
- [x] README et `readme.txt` mentionnent explicitement le statut **alpha** et les principales fonctionnalités réellement implémentées.
- [x] CI PHP présente ; le paquet WordPress est généré manuellement et ne remplace pas les sources.
- [ ] Faire une revue finale du dépôt **et de son historique**, notamment secrets, fichiers privés, exports, identifiants personnels, licences de dépendances. La seule présence de `.gitignore` ne garantit rien.
- [ ] Passer volontairement la visibilité GitHub à *public* depuis les paramètres du dépôt.

## WordPress en production / WordPress.org — étapes distinctes

- [ ] Installer l'archive **construite** sur un WordPress pilote isolé ; tester activation, désactivation, PHP, WordPress, rôles et erreurs PHP.
- [ ] Vérifier chaque fonction annoncée sur des pages réelles, au clavier, sur mobile et avec un lecteur d'écran.
- [ ] Tester les interactions avec l'hébergement, le cache, les constructeurs de pages et leurs versions ciblées.
- [ ] Auditer les permissions, les nonces, le stockage et les protections contre les abus.
- [x] Intégrer WordPress Plugin Check à une CI indépendante des ZIP de test, sans effacer les problèmes de métadonnées.
- [ ] Obtenir un résultat Plugin Check acceptable pour la publication dans le répertoire WordPress.org.
- [ ] Revoir `readme.txt` (section principale `Description`) pour rendre visibles les fonctionnalités effectivement disponibles avant chaque nouvelle version.
- [ ] Préparer la procédure de support, de correction et de déploiement de sécurité.

**Un dépôt GitHub public ne signifie ni plugin référencé sur WordPress.org, ni version stable, ni compatibilité garantie.**

## Mode de lecture public

Le mode visiteur est facultatif, désactivé par défaut, sans collecte ni service extérieur. Le choix de présentation reste dans le stockage local du navigateur ; tester le thème et le cache avant activation. Le diagnostic administrateur permet un aperçu local de la lecture, avec distinction des rapports par présentation et fournisseur, sans modifier la préférence visiteur. Ne pas déclarer une conformité globale à partir de cette aide.

## Pilote local et confidentialité

Le navigateur est lancé sur une page explicitement autorisée par une capacité administrateur et un nonce. Aucun envoi de rapport, collecte de saisie, service externe, serveur d'audit ou hébergement HDS n'est nécessaire. L'export est local. Le workflow de pilote doit utiliser une instance WordPress éphémère, des comptes et contenus entièrement fictifs, et produire le ZIP après tests. La fiche anglaise indique Tested up to: 7.2 sur la base du pilote WordPress 7.2 (run 51402677242, 23 décembre 2026) et Stable tag: 0.2.1-alpha correspondant au paquet ; l'alpha n'est pas déclarée stable pour la production. L'en-tête Update URI a été retiré pour la préparation aux règles du répertoire ; aucune publication ni système de mise à jour personnalisé n'est configuré. Les tests de licences Elementor Pro et Divi restent distincts.

## Traductions WordPress.org

La version 0.2.3-alpha utilise l'anglais comme langue source. Les fichiers
`languages/dendrila-accessibility-assistant-fr_FR.po`, `.mo` et les sept
catalogues JSON fournissent le français dans le ZIP, même sans paquet distant.
Les valeurs techniques (rôles, règles, actions, identifiants) ne sont pas traduites.
Le test `python3 tests/i18n.py` vérifie la correspondance des catalogues et du code.

Après acceptation de l'extension par WordPress.org et import du premier tag SVN,
ouvrir le projet sur translate.wordpress.org. Importer le PO dans le projet
Stable (et Development si nécessaire), puis faire approuver les chaînes par
un éditeur de traduction français (PTE/GTE). Le paquet linguistique officiel
requiert au moins 90 % de chaînes approuvées. Traduire également le projet
Stable Readme à partir des chaînes exactes extraites du readme anglais.
Une traduction de travail est fournie dans `docs/wordpress-org/readme-fr_FR.txt`
et `readme-fr_FR-draft.po` ; vérifier les correspondances après l’import SVN.
La présence du MO/JSON dans SVN ne suffit pas à modifier l'indicateur de langue
du répertoire. Ne pas modifier un ancien tag SVN pour contourner ce processus.
