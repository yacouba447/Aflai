# Ajouter un monument

Porter un nouveau monument, de la première photo à la visite guidée. Ce
document suppose que tu as lu [CONTRIBUTING.md](../CONTRIBUTING.md) et
[docs/PHOTOS.md](./PHOTOS.md).

Un monument, c'est **une scène**, **des fiches**, **une visite** et **une
fiche de fidélité**. Compte 2 à 6 semaines selon le corpus disponible.

## 0. Avant tout : l'issue « Monument »

Ouvre une issue avec le formulaire **Monument**. Elle doit répondre à :

- **Quel monument**, où, et pourquoi lui ? (intérêt patrimonial, absence de
  représentation 3D existante, demande locale)
- **Quel corpus** as-tu ? (photos datées, plans, relevés, sources écrites)
- **Quels droits** ? (auteur des photos, licence, autorisation du site)
- **Quel accès** ? (le public peut-il entrer ? jusqu'où ?)
- **Quelle échelle** ? (dimensions connues, ou au moins une mesure de
  référence : une porte, une personne, un véhicule)

Le fondateur valide le périmètre avant que tu commences la géométrie. Un
monument sans planche de référence ni droits clairs sera refusé, même
superbe.

## 1. Le corpus et la planche de référence

La **planche de référence** est le document qui fait foi pour les volumes.
Elle contient :

- une vue d'ensemble annotée (orientation, entrées, parties du bâtiment) ;
- les dimensions connues ou estimées, avec la source de chaque mesure ;
- les photos de référence, **datées et créditées**, classées par face ;
- ce qui est incertain, écrit noir sur blanc.

Règles :

- une photo ne prouve pas une profondeur : si aucun document ne donne
  l'épaisseur d'un mur, on l'estime et on le dit ;
- les photos de cartes postales sont souvent retouchées : préférer les
  originaux ;
- la planche est validée par le fondateur **avant** la modélisation.

## 2. La fiche de fidélité

Ajoute une section dans `FIDELITE.md`, sur le modèle de Djenné :

```md
## Éléments modélisés → sources d'attestation

| Élément | Source | Certitude |
|---|---|---|
| Façade qibla, trois tours | photos 2026-02-14 (A. Traoré), vue 3/4 | attesté |
| Hauteur du minaret | plan UNESCO + mesure sur photo | estimé ± 1 m |
| Nombre de contreforts | photo façade est | attesté |
| Intérieur | non modélisé | — |
```

Trois niveaux : **attesté** (photo/relevé/texte), **estimé** (mesure
indirecte, à justifier), **inconnu** (non modélisé). Le doute se déclare
dans `needsVerification` des fiches.

## 3. Le repère local et l'implantation

Chaque site est construit dans son propre repère (voir
[CONTRIBUTING.md §5.2](../CONTRIBUTING.md#52-le-repère-local-à-lire-avant-de-toucher-à-la-3d)) :

- origine au centre du monument, **+Z = qibla**, +X = flanc, +Y = haut ;
- unité : le mètre ;
- le sol de référence est à `y = 0` (les parties basses descendent en
  négatif) ;
- la rotation réelle est appliquée par `src/scene/viewer.ts`
  (`180° − azimut qibla`).

Renseigne dans `src/content/<site>.ts` :

```ts
export const monSite: SiteData = {
  id: "mon-site",
  name: { fr: "…", en: "…" },
  lat: 0, lon: 0,
  tzOffset: 0,
  qiblaAzimuth: 0, // degrés depuis le nord, à confirmer sur plan
  pois: [],
};
```

Puis dans `src/scene/siteBundle.ts` : l'entrée du site (scène, marche, point
de départ à pied, vue orbitale par défaut, vue aérienne, hauteur du sol).
`plan` est obligatoire : ce sont les contours vus du dessus, dans le repère
local, que dessine le plan de navigation (`src/ui/plan.ts`).

Facultatifs, pour un site qui se visite à pied dès l'arrivée comme Djenné :
`arrival` (descente depuis le ciel, puis marche en touchant le sol), `update`
(décor animé), `haze` (distance de la brume).

## 4. La scène

Crée `src/scene/<site>/` sur le modèle de `src/scene/djenne/` :

```ts
export function buildMonSite(): { group: THREE.Group; occluders: THREE.Object3D[] } { … }
```

- **Tout est procédural** : la géométrie vient du code. Si un relevé existe, tu
  peux suivre la voie de Djenné (plan → Sculta → GLB généré, voir
  [tools/djenne/README.md](../tools/djenne/README.md)) ; jamais de modèle
  téléchargé. Les autres textures se calculent (`djenne/skins.ts`).
- Les constantes (largeur, hauteur, épaisseur, couleur) sont nommées en haut
  du fichier, avec la source en commentaire.
- Les éléments répétés passent par `InstancedMesh` (torons, arbres, cailloux).
- `occluders` sert à masquer les marqueurs derrière la matière.
- Budget : la scène complète doit rester **< 5 Mo** et se charger en moins de
  3 s sur une connexion 3G.

Vérifie ensuite que la marche à pied ne traverse pas les murs : ajoute les
obstacles dans le `walk` du site (`walk.ts`).

## 5. Les fiches

Dans `src/content/<site>.ts`, une fiche par point d'intérêt :

```ts
{
  id: "facade-qibla",
  anchor: [0, 8, 24],          // repère LOCAL, en mètres
  kinds: ["fact"],             // ou ["tradition"], ou les deux
  title: { fr: "…", en: "…" },
  short: { fr: "…", en: "…" }, // ≤ 80 mots
  long: { fr: "…", en: "…" },
  source: { fr: "…", en: "…" },
  image: "assets/<site>/facade.jpg",
  needsVerification: true,     // si un chiffre reste à recouper
}
```

- Chaque affirmation a une source ; la tradition orale est nommée comme
  telle.
- Pas de superlatif, pas de « mystérieux », pas de « incroyable ».
- L'image de fiche suit [docs/PHOTOS.md](./PHOTOS.md) et `CREDITS.md`.
- Les ancres doivent être **dans** la zone dégagée (pas dans un mur) : elles
  se vérifient à l'écran, en orbite et à pied.

## 6. La visite guidée

Dans `src/content/tours.ts`, ajoute un parcours de **5 à 7 stations** :

```ts
monSite: {
  id: "mon-site",
  stations: [
    { poi: "facade-qibla", view: { target: [0, 8, 24], r: 55, rPortrait: 77, theta: 0, phi: 1.44 } },
  ],
},
```

Règles de cadrage :

- `theta` = azimut local (0 = +Z, π/2 = +X), `phi` ≈ 1,2–1,5 (1,5 = rasante) ;
- la caméra reste **hors des murs** et au-dessus du sol ; vérifie chaque
  station en orbite libre ;
- `rPortrait` recule de 20 à 40 % pour le téléphone (390 × 844) ;
- une station = un sujet, pas un panorama de plus ;
- la visite ne raconte rien de nouveau : elle lit les fiches validées.

Teste avec `node tools/tour-check.mjs` (ou `SITE=mon-site`).

## 7. Tests et captures

```bash
npm run typecheck
npm run build
node tools/shot.mjs "http://localhost:5173/?s=mon-site&t=12" /tmp/site.png
node tools/shot.mjs "http://localhost:5173/?s=mon-site&t=12&tour=1&ts=1" /tmp/site-tour.png
SHOT_W=390 SHOT_H=844 REDUCED=1 node tools/shot.mjs "…" /tmp/site-mobile.png
SITE=mon-site node tools/tour-check.mjs
```

Vérifie : desktop 1280×800, mobile 390×844, les six stations, les fiches, la
langue EN, le clavier, `prefers-reduced-motion`, l'absence d'erreur console.

## 8. Revue et fusion

La PR est relue par un mainteneur **et** par le fondateur pour la fidélité.
Elle contient :

- la planche de référence (ou son lien) ;
- la fiche de fidélité ;
- des captures avant/après ;
- le poids du site (`du -sh dist/assets`) ;
- les sources des textes.

## 9. Checklist finale

- [ ] issue « Monument » validée ;
- [ ] planche de référence validée ;
- [ ] fiche de fidélité dans `FIDELITE.md` ;
- [ ] scène procédurale, budget < 5 Mo ;
- [ ] obstacles de marche cohérents ;
- [ ] fiches FR + EN, sources, `needsVerification` si besoin ;
- [ ] images de fiche + lignes dans `CREDITS.md` ;
- [ ] parcours de visite + cadrages portrait vérifiés ;
- [ ] typecheck, build, captures desktop/mobile, tour-check ;
- [ ] aucune erreur console, aucun secret, aucun fichier lourd ;
- [ ] commit signé (`git commit -s`).

## 10. Ce qui fait refuser un monument

- Pas de planche de référence, ou des dimensions inventées.
- Des photos sans auteur ni licence.
- Un intérieur modélisé alors que l'accès est réservé.
- Une scène qui dépasse le budget de poids.
- Des textes sans source, ou qui mélangent fait et légende.
- Un monument choisi pour l'esthétique sans demande ni ancrage local.
