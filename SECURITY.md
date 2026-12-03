# Sécurité et limites — Dendrila Accessibility Assistant

**Alpha expérimentale — aucune promesse de conformité RGAA/WCAG ni de couverture exhaustive.**

- Aucun service externe d'audit, aucune télémétrie, aucune IA distante. L'inventaire et les contrôles stockés sont exécutés dans WordPress ; les contrôles du rendu sont exécutés dans le navigateur.
- Les contrôles HTML et des constructeurs sont bornés et en lecture seule. Les contenus publiés sans mot de passe et les images éligibles sont parcourus par lots de 10 et 40, avec reprise. Les rapports par lot peuvent expirer avant sept jours si un cache externe les évince ; la progression ne constitue pas un score de conformité.
- Le scan global nécessite manage_options, POST et nonce ; l'AJAX vérifie la capacité, le nonce et la session d'analyse. L'édition locale nécessite edit_post. Aucun rendu privé n'est automatiquement parcouru.
- Le panneau du rendu est réservé à une visite explicite par un administrateur authentifié, avec nonce et lien de même origine ; page non mise en cache par WordPress, noindex et Referrer-Policy no-referrer. Les caches tiers doivent respecter les en-têtes et exclure les sessions connectées. Aucun rapport n'est transmis ni enregistré automatiquement. L'export JSON local contient des observations et repères d'éléments, pas les valeurs des formulaires.
- Le parcours clavier écoute Tab et Maj+Tab et les déplacements de focus ; ne collecte ni caractères saisis ni valeurs. Il ne prouve pas l'absence de piège clavier, de problème d'ordre ou de masquage.
- Les contrastes sont des estimations sur fonds simples ; les fonds complexes, interactions, cadres, composants encapsulés et états non visibles nécessitent des tests séparés.
- Les actions explicites de validation média nécessitent edit_post sur l'image et un nonce. Le choix du rôle n'écrase pas l'alternative native ; l'assistant complet peut modifier l'alternative uniquement sur demande. Le rôle dépend de chaque usage. Les imports et anciens médias ne sont pas bloqués.
- Les conseils d'édition n'écrivent pas dans les données Divi, Elementor ou Gutenberg. Ils ne s'affichent que dans les interfaces d'édition reconnues, et l'audit du rendu sert de repli.
- Les rapports du site contiennent titres/IDs des contenus et observations ; ne pas partager de rapports issus de pages sensibles sans revue. L'installation sur un site contenant des données réglementées reste soumise aux obligations propres à ce site ; aucun hébergement supplémentaire n'est requis par le plugin.

Le pilote automatisé utilise exclusivement un WordPress éphémère, des comptes et des données fictives. Voir docs/TEST-PILOTE.md. Pour signaler une vulnérabilité, utiliser un avis GitHub Security Advisory privé si disponible ; ne pas joindre de données utilisateurs à une issue publique.
