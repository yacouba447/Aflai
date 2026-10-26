# Sécurité

## Signaler une vulnérabilité

**N'ouvre pas d'issue publique.** Utilise le signalement privé de GitHub :
onglet **Security** du dépôt → **Report a vulnerability**. Si tu ne peux pas,
écris aux mainteneurs à l'adresse indiquée dans
[MAINTAINERS.md](./MAINTAINERS.md).

Donne si possible :

- la version ou le commit concerné ;
- les étapes de reproduction ;
- l'impact estimé (fuite de données, exécution de code, déni de service) ;
- une preuve de concept minimale.

## Ce à quoi tu peux t'attendre

| Étape | Délai indicatif |
|---|---|
| Accusé de réception | 72 heures |
| Première évaluation | 7 jours |
| Correctif ou plan | 30 jours |
| Publication (avec ton accord) | après le correctif |

Tu es crédité dans les notes de version si tu le souhaites. Nous ne
divulguerons pas ton identité sans ton accord.

## Périmètre

Le site est une application statique : pas de serveur, pas de base de
données, pas de compte, pas de collecte de données personnelles.

Sont concernés :

- l'injection de code via le contenu (XSS, `innerHTML`, liens profonds) ;
- les dépendances (`three`, `suncalc`, `vite`) ;
- le chargement d'assets (chemins, types, tailles) ;
- le déni de service par un fichier ou une URL malformée ;
- la fuite d'information dans le build (secrets, chemins internes).

Ne sont **pas** concernés :

- l'exactitude historique ou géométrique d'un monument (→ issue « Erreur de
  contenu ») ;
- les signalements automatisés sans reproduction ;
- les en-têtes HTTP du serveur d'hébergement, hors du dépôt.

## Versions prises en charge

Le projet est en `0.x` : seule la dernière version de la branche `main` reçoit
des correctifs de sécurité.

## Bonnes pratiques pour les contributeurs

- Aucun secret, aucune clé, aucun `.env` dans le dépôt.
- Pas de `innerHTML` avec des données qui ne viennent pas du dépôt.
- Pas de `eval`, pas de `new Function`.
- Liens externes en `rel="noopener noreferrer"`.
- Une dépendance nouvelle est examinée (licence, maintenance, taille).
