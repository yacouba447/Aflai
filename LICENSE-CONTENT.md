# Licences des contenus

Le code est sous **AGPL-3.0-only** (voir [LICENSE](./LICENSE)). Ce fichier
couvre tout ce qui n'est pas du code : textes, photos, plans, relevés.

## Ce qui est couvert

| Contenu | Fichiers | Licence |
|---|---|---|
| Textes éditoriaux | `src/content/*.ts` (titres, `short`, `long`, `source`), `src/content/tours.ts`, scripts de narration | **CC BY-SA 4.0** |
| Documentation | `README.md`, `CONTRIBUTING.md`, `FIDELITE.md`, `NARRATION.md`, `docs/` | **CC BY-SA 4.0** |
| Photographies, plans, relevés | `public/assets/**` | **CC BY 4.0** |
| Interfaces et code | `src/**`, `tools/**` | **AGPL-3.0-only** |
| Nom, logotype | — | réservés (voir [GOVERNANCE.md](./GOVERNANCE.md)) |

Les crédits individuels (auteur, date, lieu, source) sont tenus dans
[`public/assets/CREDITS.md`](../public/assets/CREDITS.md).

## Textes — CC BY-SA 4.0

Vous pouvez lire, citer, adapter et rediffuser les textes, y compris
commercialement, à trois conditions :

1. **Attribution** : nommer Aflai et l'auteur du texte, avec un lien vers
   cette page.
2. **Partage à l'identique** : toute version modifiée ou adaptation doit
   rester sous CC BY-SA 4.0 (ou une licence compatible).
3. **Indiquer les modifications** : si vous avez changé le texte, dites-le.

Texte de la licence :
<https://creativecommons.org/licenses/by-sa/4.0/deed.fr>

## Photographies — CC BY 4.0

Les photos peuvent être réutilisées, y compris commercialement, à condition
de créditer l'auteur et la source. Aucune obligation de partage à
l'identique : une photo peut illustrer un article, un livre, un site, une
exposition.

Texte de la licence :
<https://creativecommons.org/licenses/by/4.0/deed.fr>

## Comment créditer

Format recommandé (TASL : *Titre, Auteur, Source, Licence*) :

```
« Torons de la façade qibla » — Aïssa Traoré, via Aflai,
CC BY 4.0, https://…/aflai
```

Pour un texte :

```
« Les trois tours » — Aflai (d'après UNESCO, Vieille ville de Djenné, 116),
CC BY-SA 4.0, https://…/aflai
```

Dans une application, un pied de page ou un écran « À propos » suffit, à
condition que le lien vers la licence soit visible.

## Ce que les licences ne couvrent pas

- **La marque** : « Aflai » et son logotype ne sont pas libres. Un fork peut
  se présenter comme « basé sur Aflai », pas comme « Aflai ».
- **Les photos de tiers** : si `CREDITS.md` indique une autre licence pour un
  fichier, c'est elle qui s'applique.
- **Les marques citées** (UNESCO, CNPM, noms de lieux protégés) : elles
  appartiennent à leurs titulaires.
- **Les données personnelles** : aucune n'est collectée par le site.

## Ajouter un contenu

- Pour un **texte** : ouvre une PR ; en la fusionnant, tu acceptes la
  licence CC BY-SA 4.0 (tu gardes ton copyright).
- Pour une **photo** : la licence CC BY 4.0 est déclarée dans le formulaire
  d'issue et rappelée dans la PR ; ajoute la ligne correspondante dans
  `public/assets/CREDITS.md`. Sans cette ligne, le fichier est retiré.
- Pour un **asset de tiers** : vérifie que sa licence est compatible
  (CC BY, CC BY-SA, CC0, domaine public). Les licences NC (pas d'usage
  commercial) et ND (pas de modification) ne sont pas acceptées.

## Retrait

Si vous êtes titulaire de droits sur un contenu présent ici et estimez qu'il
a été versé à tort, écrivez aux mainteneurs (voir
[MAINTAINERS.md](./MAINTAINERS.md)) : le fichier sera retiré le temps de la
vérification.
