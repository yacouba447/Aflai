# Gouvernance d'Aflai

Aflai est un projet **open source dirigé par son fondateur**, avec des
mainteneurs nommés. Ce document dit qui décide quoi, comment une décision se
prend, et ce que « fondateur » veut dire concrètement — pour que le projet
puisse grandir sans se dissoudre ni se refermer.

## Principes

1. **Fidélité d'abord.** Un monument mal reconstitué n'a pas de valeur, même
   beau. La fidélité prime sur l'esthétique, la vitesse et les envies.
2. **Ouverture réelle.** Le code, les textes et les photos sont libres, les
   discussions se tiennent en public, les refus sont argumentés.
3. **Sobriété.** Le projet doit rester utilisable sur un téléphone modeste et
   une connexion faible ; c'est une contrainte de conception, pas un slogan.
4. **Respect.** Des lieux, des communautés, des contributeurs. Le
   [code de conduite](./CODE_OF_CONDUCT.md) s'applique à tous.

## Les rôles

### Fondateur

Le fondateur est la personne qui porte le projet et en garantit la ligne.

Il décide, en dernier ressort :

- de la **feuille de route** et des monuments retenus ;
- de la **fidélité** : validation des sources, des planches de référence et
  des contenus historiques ;
- des **droits** : acceptation des photos et assets, retrait en cas de doute ;
- de la **marque** (nom, logo, usages) ;
- de la **nomination et du retrait** des mainteneurs ;
- des **changements de licence** et de ce document.

Il ne décide pas seul du code courant : les mainteneurs fusionnent au
quotidien, et une décision technique motivée peut aller contre son avis s'il
n'y a pas d'enjeu de fidélité, de droits ou de marque.

### Mainteneurs

Un mainteneur peut :

- relire et fusionner les pull requests ;
- trier et fermer les issues ;
- préparer les versions ;
- nommer des relecteurs (traduction, accessibilité, fidélité) sans droit de
  fusion.

Il doit :

- respecter et faire respecter le code de conduite ;
- refuser une contribution qui enfreint les règles de fidélité, de poids ou
  de droits, en citant la règle ;
- ne pas fusionner seul un changement de contenu historique, d'asset ou de
  licence.

La liste à jour est dans [MAINTAINERS.md](./MAINTAINERS.md). Un mainteneur
inactif pendant 6 mois peut être remercié et retiré de la liste, sans perdre
ses crédits.

### Contributeurs

Toute personne qui ouvre une issue, une pull request, une traduction, une
photo. Les règles sont dans [CONTRIBUTING.md](./CONTRIBUTING.md).

### Relecteurs

Rôle sans droit de fusion, reconnu pour un domaine : anglais, arabe,
bambara, accessibilité, architecture de terre, photogrammétrie. Leur avis est
demandé avant fusion dans leur domaine.

## Comment se prend une décision

| Sujet | Décision | Délai |
|---|---|---|
| Correction de bug, petite amélioration | un mainteneur fusionne | — |
| Évolution d'interface, nouvelle dépendance | accord d'un mainteneur, commentaires publics | 7 jours |
| Contenu historique, source, géométrie | **revue de fidélité** + fondateur | 7 jours |
| Photo ou asset | fondateur (droits) | 7 jours |
| Nouveau monument | fondateur (périmètre, corpus) | 14 jours |
| Feuille de route | fondateur, après discussion publique | — |
| Licence, gouvernance, marque | fondateur + mainteneurs, commentaires publics | 30 jours |

**Consensus paresseux.** Une proposition sans objection argumentée pendant le
délai est acceptée. Une objection doit citer une règle ou une source ; « je
n'aime pas » n'est pas une objection.

**Veto de fidélité.** Le fondateur peut bloquer une contribution qui
introduit une information non sourcée ou une forme inventée. Le veto est
écrit, motivé, et peut être levé par une source.

**Traçabilité.** Les décisions structurantes sont consignées dans
`JOURNAL.md` (date, décision, raison). Les débats restent dans les issues.

## Devenir mainteneur

Voir [CONTRIBUTING.md §14](./CONTRIBUTING.md#14-devenir-mainteneur) : au
moins cinq contributions substantielles sur trois mois, une bonne
compréhension de la fidélité et du budget de poids, puis nomination par le
fondateur et annonce dans `MAINTAINERS.md`.

## Marque

Le nom **Aflai**, le logotype et l'identité visuelle ne sont pas couverts par
l'AGPL ni par les licences Creative Commons. C'est ce qui permet de garantir
qu'une « visite Aflai » est bien la visite officielle.

Sont autorisés sans demande :

- un fork qui se présente comme « basé sur Aflai » ou « fork d'Aflai », avec
  un lien vers le dépôt d'origine ;
- l'usage du nom pour **citer** le projet (article, cours, rapport) ;
- la mention « données Aflai » dans une recherche.

Sont interdits sans accord écrit :

- nommer un service, une application ou une exposition « Aflai » ;
- utiliser le logo comme identité d'un produit dérivé ;
- laisser croire qu'un fork est la version officielle.

Une demande s'écrit aux mainteneurs (voir `MAINTAINERS.md`).

## Forks et versions dérivées

Les forks sont bienvenus. Ils doivent :

- conserver les licences (AGPL pour le code, CC BY-SA pour les textes,
  CC BY pour les photos) ;
- conserver les crédits et la mention des sources ;
- ne pas utiliser la marque comme nom de produit ;
- offrir leur code source s'ils sont déployés en ligne (AGPL §13).

Un fork qui améliore la fidélité d'un monument est invité à proposer ses
changements ici plutôt qu'à diverger.

## Versions

Le projet est en `1.0` : l'interface et les formats internes peuvent encore
changer. Une version est un tag `v1.0.0` avec des notes qui disent :

- ce qui change pour les utilisateurs ;
- ce qui change pour les contributeurs (format de données, scripts) ;
- les assets ajoutés ou retirés, avec leurs licences.

## Conflits et sanctions

Les manquements au code de conduite sont traités par les mainteneurs ; le
fondateur tranche en dernier recours. Les mesures vont de la correction
privée à l'exclusion définitive, selon la gravité et la répétition. Voir
[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## Continuité

Si le fondateur ne peut plus assumer son rôle, il désigne par écrit un
mainteneur pour reprendre la direction, et l'annonce publiquement. À défaut,
les mainteneurs se concertent et désignent un intérimaire à la majorité
simple, jusqu'à ce qu'une direction soit établie.

## Modifier ce document

Toute modification passe par une pull request, reste ouverte aux commentaires
pendant **30 jours**, et doit être approuvée par le fondateur et au moins un
mainteneur. Les modifications de licence suivent la même procédure.
