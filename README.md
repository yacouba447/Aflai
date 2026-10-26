# Aflai

**La visite immersive du patrimoine malien, en 3D, dans le navigateur.**

Aflai reconstruit des monuments du Mali en trois dimensions et les donne à
voir à toute heure du jour, sans installation, sur un téléphone modeste et
une connexion faible. Deux sites sont ouverts :

- la **Grande Mosquée de Djenné** (site pilote) ;
- la **Grande Mosquée de Sankoré**, à Tombouctou.

Chaque monument est reconstitué à partir de photos datées, de relevés et de
sources écrites. Les fiches signalent ce qui est **documenté** et ce qui
relève de la **tradition orale** ; rien n'est inventé pour faire joli.

> **État** : Deux sites, pas encore de version stable.

## Ce que le projet fait

- **Deux mosquées en LOD0**, entièrement procédurales (aucun modèle 3D
  externe) : minarets, torons, contreforts, merlons, ville et marché.
- **Soleil et lune réels** : position calculée pour les coordonnées du site,
  curseur d'heure de 5 h à minuit, teintes crépusculaires.
- **Trois façons de regarder** : orbite, marche à pied (joystick, clavier,
  collisions), survol aérien.
- **Fiches bilingues** (FR/EN) : texte court ≤ 80 mots, source citée, statut
  fait / tradition.
- **Visite guidée** de six stations par site, avec narration, sous-titres et
  mini-lecteur non modal.
- **Sobriété** : pas de compte, pas de cookies, pas d'analytics ; l'audio ne
  se télécharge pas en mode économie de données ; `prefers-reduced-motion`
  respecté.
- **Partage profond** : l'heure, la caméra et la langue tiennent dans l'URL.

## Ce que le projet ne fait pas

- Ce n'est pas un relevé scientifique : c'est une reconstitution visuelle
  documentée, avec ses incertitudes assumées (voir `FIDELITE.md`).
- Il ne visite pas les intérieurs là où l'accès est réservé ; à Djenné, la
  visite s'arrête au seuil et le dit.
- Il ne collecte aucune donnée personnelle et n'affiche pas de publicité.

## Démarrer

Prérequis : **Node.js 20+** (testé avec 22).

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # typecheck + bundle de production dans dist/
npm run preview  # sert dist/ localement
```

Le détail des scripts, de l'architecture et des conventions est dans
**[CONTRIBUTING.md](./CONTRIBUTING.md)**.

## Stack

| Brique | Choix |
|---|---|
| Build | Vite 6, TypeScript 5.6 (strict) |
| Rendu | three.js 0.171, WebGL2 |
| Astronomie | SunCalc |
| Interface | DOM natif et CSS, **sans framework** |
| Tests | `tsc --noEmit`, build, captures et parcours headless (puppeteer-core) |

Poids de référence : **≈ 177 Ko de JavaScript compressé** pour l'ensemble du
site et des deux monuments.

## Structure

```
src/content/   fiches, sources, parcours (données pures)
src/scene/     géométrie procédurale, ville, ciel, caméra, marche
src/ui/        fiche, lecteur audio, visite, barre du temps
src/i18n/      chaînes FR et EN, typées
src/narration.ts  moteur audio (fichier > synthèse > sous-titres)
tools/         scripts de développement, non livrés
public/assets/ images des fiches (voir CREDITS.md)
```

## Contribuer

Le projet est open source et accueille les développeurs, les passionnés de
technologie, les photographes et les connaisseurs du patrimoine — au Mali et
ailleurs.

- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — le guide complet : règles,
  installation, conventions, fidélité, commits, pull requests.
- **[docs/PHOTOS.md](./docs/PHOTOS.md)** — envoyer des photos utilisables
  (droits, format, dépôt).
- **[docs/AJOUTER-UN-MONUMENT.md](./docs/AJOUTER-UN-MONUMENT.md)** — porter
  un nouveau monument, de la planche de référence à la visite.
- **[GOVERNANCE.md](./GOVERNANCE.md)** — qui décide quoi, et comment.
- **[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)** — les règles de respect.

Les débutants sont les bienvenus : une correction de source, une traduction
ou une photo bien documentée comptent autant qu'une scène 3D. Les issues
marquées « bonne première contribution » sont là pour commencer.

## Licences

| Quoi | Licence |
|---|---|
| Code | [AGPL-3.0-only](./LICENSE) |
| Textes, documentation | [CC BY-SA 4.0](./LICENSE-CONTENT.md) |
| Photos, plans, relevés | [CC BY 4.0](./LICENSE-CONTENT.md) |
| Nom « Aflai », logo | réservés (voir [GOVERNANCE.md](./GOVERNANCE.md)) |

Le code déployé doit offrir son code source (AGPL §13) : le site affiche un
lien vers ce dépôt.

## Sources et crédits

- UNESCO, *Vieille ville de Djenné* (fiche 116, 1988) —
  <https://whc.unesco.org/fr/list/116>
- UNESCO, *Tombouctou* (fiche 119, 1988) —
  <https://whc.unesco.org/fr/list/119>
- Photographies : crédits individuels dans
  [`public/assets/CREDITS.md`](./public/assets/CREDITS.md).
- Contributeurs : [`CONTRIBUTORS.md`](./CONTRIBUTORS.md).

## Contact

Voir [MAINTAINERS.md](./MAINTAINERS.md). Pour une faille de sécurité,
utilise le signalement privé GitHub (onglet **Security**).
