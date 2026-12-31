# Aflai

**La visite immersive du patrimoine malien, en 3D, dans le navigateur.**

Aflai reconstruit des monuments du Mali en trois dimensions et les donne à
voir à toute heure du jour, sans installation, sur un téléphone modeste et
une connexion faible. Un premier site est ouvert : la **Grande Mosquée de
Djenné**. D'autres suivront.

Chaque monument est reconstitué à partir de photos datées, de relevés et de
sources écrites. Les fiches signalent ce qui est **documenté** et ce qui
relève de la **tradition orale** ; rien n'est inventé pour faire joli.

> **État** : un site, pas encore de version stable.

## Ce que le projet fait

- **La mosquée, dehors et dedans**, générée à partir d'un relevé (aucun modèle
  3D téléchargé) : tours, torons, contreforts, salle aux piliers, cour.
- **Soleil et lune réels** : position calculée pour les coordonnées du site,
  curseur d'heure de 5 h à minuit, teintes crépusculaires.
- **On se déplace dans le lieu** : toucher le sol pour y marcher, glisser pour
  regarder (aussi : clavier, joystick en option sur écran tactile). Un **plan vivant**
  montre où l'on est et mène à n'importe quel point ; trois hauteurs de vue
  (au sol, autour, ciel). Les commandes sont
  en verre transparent ; à pied, elles s'effacent toutes seules.
- **Au casque VR** (WebXR) : le bouton « Entrer en VR » apparaît dans le
  navigateur du casque. On vise le sol pour se déplacer, ou l'on marche au
  stick ; un carnet porte la visite guidée, l'heure et la sortie. Mains nues
  acceptées. Le site doit être servi en HTTPS.
- **Une ville autour** : maisons, marché, arbres, oiseaux et sons d'ambiance,
  sans aucun personnage — une restitution, pas un relevé (voir `FIDELITE.md`).
- **Fiches bilingues** (FR/EN) : texte court ≤ 80 mots, source citée, statut
  fait / tradition.
- **Visite guidée** : neuf stations à pied, de la place à la cour en passant
  par la salle aux piliers, avec narration, sous-titres et un fil des étapes où l'on choisit la suivante.
- **Sobriété** : pas de compte, pas de cookies, pas d'analytics ; l'audio ne
  se télécharge pas en mode économie de données ; `prefers-reduced-motion`
  respecté.
- **Partage profond** : l'heure, la caméra et la langue tiennent dans l'URL.

## Ce que le projet ne fait pas

- Ce n'est pas un relevé scientifique : c'est une reconstitution visuelle
  documentée, avec ses incertitudes assumées (voir `FIDELITE.md`).
- Il ne remplace pas la visite : à Djenné, l'accès à la salle est réservé aux
  musulmans. Le site en montre une **reconstitution**, et le dit.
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
| Rendu | three.js 0.171, WebGL2, WebXR |
| Modèle de Djenné | [Sculta](https://github.com/wrong-nebula/sculta) et Blender, à la fabrication seulement |
| Astronomie | SunCalc |
| Interface | DOM natif et CSS, **sans framework** |
| Tests | `tsc --noEmit`, build, captures et parcours headless (puppeteer-core) |

Poids de référence : **≈ 197 Ko de JavaScript compressé**, plus ≈ 4,9 Mo de modèle
et de textures.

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
- Photographies : crédits individuels dans
  [`public/assets/CREDITS.md`](./public/assets/CREDITS.md).
- Contributeurs : [`CONTRIBUTORS.md`](./CONTRIBUTORS.md).

## Contact

Voir [MAINTAINERS.md](./MAINTAINERS.md). Pour une faille de sécurité,
utilise le signalement privé GitHub (onglet **Security**).
