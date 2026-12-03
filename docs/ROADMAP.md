# Feuille de route

## Lot 0 — Aide éditoriale ✅
- [x] Plugin WordPress, tableau de bord français et panneau d'aide dans l'éditeur.
- [x] Analyse HTML bornée de quelques erreurs ou risques classiques.
- [x] Lectures partielles d'Elementor et Divi 4 ; présence de blocs Divi 5 avec niveau de confiance limité.
- [x] Aucune écriture dans les constructeurs.
- [x] Tests PHP 8.1 et 8.3.
- [x] Signaler distinctement les analyses impossibles ou tronquées, avec limite de traitement Divi.
- [x] Continuer l'analyse malgré les erreurs d'une page et terminer le passage à 100 %, sans confondre progression et couverture.
- [x] Aide à la médiathèque, suivi des images manquantes et validation explicite (informative / décorative) ; anciens fichiers non bloqués.
- [ ] Tester dans les différentes interfaces de la médiathèque et éditeurs Divi / Elementor les textes d’aide ajoutés.
- [ ] Étendre la validation des nouveaux médias aux autres parcours de sauvegarde, sans casser les imports WordPress et externes.
- [x] Préparer le [protocole d'essai pilote](TEST-PILOTE.md) et les cas limites du scanner.
- [x] Signaler la troncature des observations HTML et les fragments Elementor trop longs ou trop profonds.
- [ ] Essai sur un WordPress pilote réel.

## Lot 1 — Couverture et fiabilité
- [x] Parcours par curseur des contenus et médias au-delà de 100, pause et reprise, progression estimée et lots paginés (tests isolés ; pilote à effectuer).
- [x] Lien vers la validation média depuis les champs natifs compatibles pour les administrateurs, actualisation des états du lot consulté.
- [x] Première lecture du texte Divi 5 selon le chemin utilisé par Dendrila Privacy ; Divi 4 Texte/Bouton/Contact et widgets Elementor supplémentaires (fixtures anonymisées, pas de test pilote).
- [x] Signalement des limites combinées et Divi ; accès aux observations locales conservées ; signalement des labels vides et références ARIA non résolues dans le fragment.
- [x] Lecture bornée des références de compositions Gutenberg synchronisées publiques et imbriquées ; cycles et références non publiques signalés (fixtures, contexte rendu à valider).
- [ ] Résolution du contexte de rendu, des surcharges de compositions et des blocs dynamiques.
- [ ] Analyse précise des réglages Elementor Pro, templates, image alt réellement rendue.
- [ ] Fixtures de Divi 5 et de Divi 4 ; contrôles sur modules Texte, Bouton, Image et Contact.
- [ ] Repérage des contrôles de formulaire et des libellés dans le DOM final.
- [ ] Affichage d'une suggestion de correction directement au bon champ dans chaque constructeur.

## Lot 2 — Analyse de rendu
- [ ] Audit navigateur du DOM effectivement rendu, contrastes calculés et état du focus.
- [ ] Parcours assistés de navigation clavier et revue humaine.
- [ ] Références explicites à WCAG/RGAA pour chaque règle réellement vérifiée ; ne pas attribuer un score global trompeur.
- [ ] Tests d'accessibilité du plugin lui-même, mobile et lecteur d'écran.

## Lot 3 — Publication
- [ ] WordPress de test avec Elementor et Divi 4/5, sécurité et Plugin Check.
- [ ] Explications utilisateur validées et classification des faux positifs.
- [ ] Vérification de la description principale `readme.txt` avant publication WordPress.org.
- [ ] Documentation, retours de test et version stable.
