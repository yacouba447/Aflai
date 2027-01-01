# Contribuer à Aflai

Aflai est une visite 3D du patrimoine malien qui tourne dans un navigateur,
sans installation, et dans un casque VR : la Grande Mosquée de Djenné, à toute
heure du jour. Le projet est open source et
pensé pour les connexions faibles.

Trois choses font sa valeur, et tout ce qui suit en découle : **la fidélité
aux monuments**, **la légèreté** et **le respect** des lieux et des gens.

> Ce guide est en français, la langue de travail du projet. Un résumé en
> anglais se trouve [à la fin](#english-summary).

**Sommaire**

1. [Les trois règles](#1-les-trois-règles)
2. [Ce que tu peux apporter](#2-ce-que-tu-peux-apporter)
3. [Ce qu'on n'accepte pas](#3-ce-quon-naccepte-pas)
4. [Démarrer en dix minutes](#4-démarrer-en-dix-minutes)
5. [Comprendre le code](#5-comprendre-le-code)
6. [Règles techniques](#6-règles-techniques)
7. [La fidélité documentaire](#7-la-fidélité-documentaire)
8. [Photos et assets](#8-photos-et-assets)
9. [Ajouter un monument](#9-ajouter-un-monument)
10. [Traductions](#10-traductions)
11. [Avant d'ouvrir une pull request](#11-avant-douvrir-une-pull-request)
12. [Branches, commits, pull requests](#12-branches-commits-pull-requests)
13. [Droits, licences et crédits](#13-droits-licences-et-crédits)
14. [Devenir mainteneur](#14-devenir-mainteneur)
15. [Où poser ses questions](#15-où-poser-ses-questions)
16. [English summary](#english-summary)

---

## 1. Les trois règles

### 1.1 Ne rien inventer

Chaque forme, chaque couleur, chaque phrase doit pouvoir être reliée à une
source : une photo datée, un relevé, un plan, une publication. Si tu ne peux
pas citer la source, tu ne l'ajoutes pas — ou tu l'ajoutes explicitement
comme **hypothèse** et tu le signales dans la pull request.

- Une affirmation est soit un **fait documenté** (`kinds: ["fact"]`), soit une
  **tradition orale** (`kinds: ["tradition"]`). Les deux sont utiles ; les
  confondre ne l'est pas.
- Ce que les photos ne montrent pas n'est pas modélisé. On préfère un
  monument incomplet et honnête à un monument spectaculaire et faux.
- Les images générées par IA (textures, « reconstitutions », vues
  imaginées) ne sont **jamais** acceptées comme documentation.
- Le doute se déclare : `needsVerification: true` sur une fiche, et une
  ligne dans `FIDELITE.md`.

### 1.2 Ne pas alourdir

Le site doit s'ouvrir sur un téléphone d'entrée de gamme, en 3G, sans
consommer un forfait. Les budgets sont des engagements, pas des souhaits :

| Élément | Budget |
|---|---|
| JavaScript compressé (gzip) | **< 200 Ko** (≈ 199 Ko aujourd'hui : il reste ~1 Ko) |
| Un site en LOD0 | **< 5 Mo** (Djenné : ≈ 4,9 Mo, modèle et textures compris) |
| Une visite guidée complète | **< 30 Mo** (0 octet d'audio aujourd'hui) |
| Une image de fiche | ≤ 300 Ko, 1600 px de large |
| Un clip de narration | 20–40 s, ≤ 200 Ko |

Toute nouvelle dépendance, tout nouveau fichier binaire doit être justifié
dans l'issue ou la PR. Le détail des techniques (instanciation, textures
procédurales, pas de post-traitement) est en [§6.1](#61-poids-et-performance).

### 1.3 Respecter le lieu et les gens

- **Pas de musique** dans la mosquée, **pas de lecture automatique** : le son
  part d'un geste, et la visite est silencieuse par défaut.
- **L'accès est un sujet** : à Djenné, l'intérieur est réservé aux musulmans.
  La salle y est montrée comme une **reconstitution** tracée sur le relevé 3D,
  et la fiche le dit. Un intérieur ne se modélise que s'il est documenté, avec
  ses parts estimées listées dans `FIDELITE.md` ; on n'y met ni personne, ni
  scène de prière. Ne « visite » pas ce que les habitants ne montrent pas.
- **Les personnes** : pas de portrait identifiable sans accord écrit. Pas de
  photo de drone sans autorisation. Pas de commentaire qui juge une
  croyance ou une communauté.
- **Le ton** : on décrit, on ne met pas en scène. Pas de superlatifs
  publicitaires, pas de vocabulaire exotisant.

Le [code de conduite](./CODE_OF_CONDUCT.md) s'applique à tous les espaces du
projet (issues, PR, discussions, ateliers).

---

## 2. Ce que tu peux apporter

| Contribution | Comment | Qui valide |
|---|---|---|
| Signaler un bug | Issue « Bug » | un mainteneur |
| Proposer une idée, une amélioration d'interface | Issue « Idée » | un mainteneur (le fondateur si c'est une refonte) |
| Corriger du code (scène, interface, outils) | Pull request | un mainteneur |
| Traduire ou corriger le français / l'anglais | Pull request | un relecteur bilingue |
| Proposer un texte, une source, une correction historique | Issue ou PR | **revue de fidélité** |
| Envoyer des photos, des plans, des relevés | Issue « Photos » | le fondateur (droits et qualité) |
| Proposer un nouveau monument | Issue « Monument » | le fondateur (périmètre et faisabilité) |
| Améliorer ce guide ou la documentation | Pull request | un mainteneur |

Tu n'as pas besoin de savoir coder pour contribuer : une photo bien
documentée, une correction de source ou une traduction valent autant qu'une
scène 3D.

---

## 3. Ce qu'on n'accepte pas

- Des photos ou des textures **copiées du web**, filigranées, capturées sur
  Google Images / Street View / réseaux sociaux, ou dont les droits ne sont
  pas clairs.
- Des **assets générés par IA** présentés comme documentaires.
- Une **géométrie inventée** (« ce serait plus joli avec… ») sans source.
- Des **dépendances lourdes** (framework UI, bibliothèque d'animation,
  moteur de particules) ou des **trackers** (analytics, cookies publicitaires,
  polices supplémentaires).
- De l'**audio automatique**, de la musique, des effets sonores non demandés.
- Une **refonte visuelle** non discutée : la palette banco, la typographie et
  la hiérarchie de l'interface sont validées.
- Des **fichiers volumineux** dans Git (RAW, vidéos, PSD, `.blend` de
  plusieurs centaines de Mo). Voir [§8](#8-photos-et-assets).
- Des commits « fourre-tout », du code mort, des `console.log` oubliés, des
  `TODO` sans issue associée.
- Du contenu politique, prosélyte ou polémique.

---

## 4. Démarrer en dix minutes

### 4.1 Prérequis

- **Node.js 20 ou plus** (testé avec Node 22) et npm.
- **Chrome** (facultatif) pour les captures et les tests headless. Les outils
  cherchent `/usr/bin/google-chrome` ; sur macOS ou Windows, indique le
  chemin avec `CHROME_PATH`.
- Aucun compte, aucune clé d'API, aucune base de données.

### 4.2 Installation

```bash
git clone https://github.com/yacouba447/Aflai.git
cd aflai
npm ci                 # installation reproductible (package-lock.json)
npm run dev            # http://localhost:5173
```

Si le port 5173 est occupé :

```bash
npm run dev -- --port 5174
```

### 4.3 Les scripts

| Commande | Ce qu'elle fait |
|---|---|
| `npm run dev` | serveur de développement avec rechargement à chaud |
| `npm run typecheck` | vérification TypeScript stricte, sans émission |
| `npm run build` | typecheck **puis** bundle de production dans `dist/` |
| `npm run preview` | sert `dist/` localement (test du build réel) |
| `node tools/shot.mjs <url> <sortie.png>` | capture headless (diagnostic de rendu) |
| `node tools/tour-check.mjs` | test fonctionnel de la visite guidée |
| `SITE=djenne node tools/tour-check.mjs` | idem pour Djenné |
| `node tools/net-check.mjs` | ouverture du site quand le réseau coupe (après `npm run build`) |
| `npm run djenne` | refabrique le modèle de Djenné ([détail](./tools/djenne/README.md)) |
| `npm run djenne:check` | la visite à pied passe toutes les portes |

Les outils de `tools/` ne sont pas livrés avec le site. Ils utilisent
`puppeteer-core` et le Chrome du système : sur macOS, par exemple,
`CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

### 4.4 Vérifier que tout marche

```bash
npm run typecheck && npm run build
```

Le build doit afficher une taille proche de **199 Ko gzip** (203 300 octets, plafond 204 800) pour le JS. Si
elle bondit de plus de 10 %, c'est le signe d'une dépendance ou d'un asset en
trop. `vite.config.ts` vide, à la compilation, les shaders de three.js que le
site n'emploie pas : si tu ajoutes un nouveau type de matériau, retire-le de
cette liste et vérifie la **version compilée** (`npm run preview`).

---

## 5. Comprendre le code

### 5.1 Arborescence

```
src/
  main.ts            point d'entrée : câble la scène, l'interface, la narration
  narration.ts       moteur audio (fichier > synthèse vocale > sous-titres)
  i18n.ts            sélection de la langue
  i18n/fr.ts, en.ts  toutes les chaînes de l'interface, typées
  content/           données pures — aucun import de three.js ici
    types.ts         SiteData, Poi, Narration
    sites.ts         registre des sites visitables
    djenne.ts        fiches de Djenné (9 points d'intérêt)
    tours.ts         parcours guidés : stations et cadrages
  scene/             géométrie et rendu
    siteBundle.ts    assemblage par site (scène, marche, orbite, aérien)
    djenne/          Djenné : plan relevé, matière (material.ts, skins.ts,
                     ground.ts), torons, marche, et la ville : town-plan.ts
                     (parcelles), town.ts, market.ts, life.ts (arbres,
                     oiseaux, poussière), clouds.ts
    sky.ts           soleil et lune réels (SunCalc)
    viewer.ts        caméra, modes, vols, liens profonds, rendu des couleurs
    vr.ts            visite au casque : déplacement, mains, carnet
    device.ts        casque autonome ? le décor est alors plus léger
    walk.ts          marche à pied, collisions, itinéraires, hauteur du sol
  ui/                DOM natif, pas de framework
    sheet.ts         fiche POI (trois hauteurs)
    plan.ts          plan vivant : rondelle et grand plan
    player.ts        fil du parcours : étapes, lecteur, sous-titres
    ambience.ts      sons d'ambiance, synthétisés (aucun fichier)
    tour.ts          conducteur de la visite
    timebar.ts       heure du jour : moments et rail solaire
  styles.css         verre des commandes, mise en page, états
tools/               scripts de développement (non livrés)
public/assets/       images des fiches — voir public/assets/CREDITS.md
```

### 5.2 Le repère local (à lire avant de toucher à la 3D)

Chaque site est construit dans un **repère local** :

- origine au centre du monument, unité = le mètre ;
- **+Z = la qibla** (la direction de La Mecque), **+X = le flanc nord**,
  **+Y = le haut** ;
- les ancres des fiches (`Poi.anchor`), les vues de visite (`TourView`) et
  les obstacles de marche sont exprimés dans ce repère ;
- le groupe est ensuite tourné de `180° − azimut qibla` et posé sur la carte
  (`src/scene/viewer.ts`). **Ne mélange jamais local et monde** : pour
  cadrer une caméra, utilise `Viewer.flyToLocal`.

Conventions angulaires : `theta` est l'azimut caméra (**0 = +Z**,
`π/2 = +X`), `phi` l'élévation polaire (petit = vue du dessus, ≈ 1,5 =
rasante). En portrait, chaque station peut fixer `rPortrait` pour reculer.

### 5.3 Où mettre quoi

- Une **fiche** (titre, texte, source) → `src/content/<site>.ts`, jamais
  dans le HTML ni dans la scène.
- Une **chaîne d'interface** → `src/i18n/fr.ts` **et** `en.ts`.
- Une **constante de monument** (hauteur, épaisseur, couleur) → en haut du
  fichier de scène, nommée, avec un commentaire qui cite la source.
- Une **station de visite** → `src/content/tours.ts`.
- Un **outil de développement** → `tools/`, jamais importé par `src/`.

### 5.4 Style de code

- TypeScript strict : pas de `any`, pas de `@ts-ignore` sans commentaire.
- Pas de framework : DOM natif, CSS natif, modules ES.
- Noms de code en anglais, **commentaires et contenu en français**.
- Un commentaire explique **pourquoi** et **d'où vient l'information**
  (« photo 63d797a4 », « relevé photogrammétrique snap02 »), pas ce que la
  ligne fait déjà.
- Pas de `console.log` : les hooks de mise au point passent par
  `import.meta.env.DEV` et sont retirés du build.
- Un module = une responsabilité ; au-delà de ~800 lignes, découpe.

---

## 6. Règles techniques

### 6.1 Poids et performance

- **Instanciation** pour tout ce qui se répète (torons, merlons, contreforts,
  maisons) : jamais une boucle de `Mesh` individuels pour des centaines
  d'objets.
- **Textures calculées** (`djenne/skins.ts` à l'exécution, `textures.py` à la
  fabrication) plutôt que des photos : aucun droit à établir, aucune couture.
- **Au casque**, l'image est dessinée deux fois : après tout ajout au décor,
  relance `node tools/vr-check.mjs` (et `QUEST=1` pour la version allégée).
  Ce faux casque vérifie le code ; seul un vrai dit le confort et la fluidité.
- Pas de post-traitement, pas de shadow map supplémentaire, pas d'ombres
  douces coûteuses : une seule lumière directionnelle + l'ambiance du ciel.
- Pas d'animation de géométrie par frame ; les vols de caméra sont des
  interpolations bornées.
- Cible : **60 i/s sur ordinateur**, **30 i/s sur mobile** ; en cas de doute,
  mesure avant/après et cite les chiffres dans la PR.
- Les textures générées sont mises en cache ; ne les recrée pas à chaque
  changement d'heure ou de langue.

### 6.2 Accessibilité

- Cibles tactiles **≥ 44 px**, focus visible au clavier.
- Tout contrôle a un `aria-label` ; le lecteur de narration utilise
  `aria-live="polite"`.
- Le contraste du texte respecte WCAG AA sur la palette banco.
- L'information n'est jamais portée par la seule couleur.
- `prefers-reduced-motion` supprime les voyages de caméra et raccourcit
  l'intro ; `navigator.connection.saveData` évite de télécharger l'audio.
- Navigation clavier complète : espace = lecture/pause, ← → = station,
  échap = quitter.

### 6.3 Internationalisation

- Toute chaîne visible existe **en français et en anglais**, dans
  `src/i18n/fr.ts` et `src/i18n/en.ts`. Le type `UIStrings` t'empêchera de
  l'oublier.
- Les fiches (`short`, `long`, `source`) sont bilingues aussi.
- Textes courts : **≤ 80 mots** par fiche ; ton concret, pas de superlatif.
- On ne traduit pas les noms propres (Djenné, Koi Konboro) ; on
  suit le glossaire du [§7.4](#74-vocabulaire).

### 6.4 Audio

- **Aucune lecture automatique.** Le son démarre sur un geste (bouton
  `Visite`, bouton d'écoute d'une fiche, ou lien explicite `?tour=1`).
- **Pas de musique**, pas d'ambiance sonore dans la mosquée.
- Trois sources, dans cet ordre : fichier enregistré → synthèse vocale du
  navigateur → minuteur silencieux avec sous-titres. La visite reste
  utilisable sans son.
- Les fichiers de production suivent `NARRATION.md` (mono, −16 LUFS, Opus ou
  MP3, sous-titres WEBVTT).

### 6.5 Compatibilité et mobile

- Navigateurs : Chrome, Edge, Firefox et Safari récents, WebGL2.
- Tester au minimum **1280 × 800** et **390 × 844** (iPhone 12/13/14).
- Pas de dépendance à un périphérique : la visite fonctionne à la souris, au
  clavier, au doigt.
- Les zones sûres (`env(safe-area-inset-*)`) sont respectées.

### 6.6 Sécurité

- Aucun secret, aucune clé, aucun `.env` dans le dépôt.
- Pas de `innerHTML` avec des données externes ; pas de `eval`.
- Liens externes en `rel="noopener noreferrer"`.
- Pas de collecte de données personnelles, pas d'analytics.
- Une faille se signale en privé : voir [SECURITY.md](./SECURITY.md).

---

## 7. La fidélité documentaire

C'est le cœur du projet. `FIDELITE.md` tient, pour chaque monument, le
tableau **élément modélisé → photo ou relevé d'attestation**. `JOURNAL.md`
garde la trace des décisions et des doutes. Lis-les avant de proposer une
forme.

### 7.1 Fait ou tradition

- `kinds: ["fact"]` : documenté par une source écrite, un relevé, une photo.
- `kinds: ["tradition"]` : transmis oralement, discuté localement — la fiche
  le dit explicitement.
- Une fiche peut porter les deux. Un chiffre non recoupé porte
  `needsVerification: true`.

### 7.2 Les documents de référence

- Une **planche de référence** validée par le fondateur fait foi pour la
  géométrie (proportions, implantation, nombre de tours, orientation).
- Les **photos** servent aux détails de surface (torons, enduit, merlons),
  pas à inventer des volumes.
- Les **sources écrites** (UNESCO, CNPM, publications) servent au texte.
- Un désaccord entre sources se documente, il ne se tranche pas en silence.

### 7.3 Signaler une erreur

Ouvre une issue « Erreur de contenu » avec :

1. la phrase ou l'élément fautif (copie exacte) ;
2. ce qui est correct ;
3. la source (lien, page, photo datée) ;
4. si possible, une capture d'écran annotée.

Une correction de texte sans source sera discutée, pas fusionnée.

### 7.4 Vocabulaire

| Terme | Sens retenu |
|---|---|
| **banco** | terre crue mêlée d'eau et de fibres, matériau des mosquées |
| **toron** | faisceau de bois de palmier traversant le mur, échafaudage permanent |
| **mihrab** | niche de prière qui indique la qibla |
| **qibla** | direction de La Mecque ; ici la façade qui la porte |
| **sahn** | cour intérieure |
| **merlon** | élément de couronnement crénelé, ici souvent conique |
| **barra** | œuf (d'autruche ou de plâtre) au sommet des tours de Djenné |
| **crépissage** | chantier annuel de remise en enduit, avant les pluies |

---

## 8. Photos et assets

Le guide complet est dans **[docs/PHOTOS.md](./docs/PHOTOS.md)**. L'essentiel :

- Tu dois être **l'auteur** de la photo (ou avoir une autorisation écrite) et
  l'accorder sous **CC BY 4.0**.
- Pas de filigrane, pas de capture d'écran, pas d'image d'agence, pas de
  photo de drone sans autorisation.
- **Consentement** des personnes identifiables ; pas de photo d'intérieur
  là où l'accès est réservé.
- Format : **≥ 3000 px** de grand côté, JPEG de bonne qualité, EXIF conservé.
- Dépôt : une issue « Photos » (formulaire) puis une PR pour les fichiers
  légers ; au-delà de 20 Mo, un lien (Wikimedia Commons, archive partagée).
- Chaque fichier ajouté a **une ligne dans `public/assets/CREDITS.md`**
  (auteur, licence, date, lien). Sans cette ligne, la PR est refusée.

---

## 9. Ajouter un monument

Le processus détaillé est dans
**[docs/AJOUTER-UN-MONUMENT.md](./docs/AJOUTER-UN-MONUMENT.md)**. En résumé :

1. issue « Monument » (lieu, intérêt, corpus disponible) ;
2. corpus photo daté + **planche de référence** validée ;
3. fiche de fidélité (élément → source) ;
4. scène procédurale (`src/scene/<site>.ts`) + entrée dans `siteBundle.ts` ;
5. fiches POI bilingues + sources (`src/content/<site>.ts`) ;
6. parcours de visite (`tours.ts`) et cadrages vérifiés en portrait ;
7. captures, tests, revue de fidélité.

Un monument sans planche de référence ni droits photos clairs ne sera pas
accepté — même s'il est magnifique.

---

## 10. Traductions

- Les chaînes d'interface vivent dans `src/i18n/fr.ts` et `en.ts` ; le type
  `UIStrings` impose la parité.
- Les fiches vivent dans `src/content/<site>.ts` (`fr` et `en` côte à côte).
- Ton : court, concret, au présent. Pas de « découvrez », pas de
  « exceptionnel ».
- Les noms propres et les termes du glossaire ne se traduisent pas.
- Une traduction est relue par une personne bilingue avant fusion ; dis-le
  dans la PR si tu peux relire toi-même.

---

## 11. Avant d'ouvrir une pull request

```bash
npm run typecheck
npm run build
node tools/shot.mjs "http://localhost:5173/?s=djenne&t=12" /tmp/avant.png
```

Puis vérifie :

- [ ] `typecheck` et `build` passent, la taille gzip reste sous 200 Ko ;
- [ ] les textes visibles existent en **FR et EN** ;
- [ ] une capture **desktop (1280×800)** et une **mobile (390×844)** ;
- [ ] pas d'erreur dans la console, pas de `console.log` oublié ;
- [ ] le clavier et `prefers-reduced-motion` fonctionnent ;
- [ ] la source de toute information nouvelle est citée ;
- [ ] chaque asset a sa ligne dans `public/assets/CREDITS.md` ;
- [ ] aucun fichier temporaire, aucun secret, aucun fichier > 5 Mo ;
- [ ] le commit est signé (`git commit -s`, voir §12.3).

---

## 12. Branches, commits, pull requests

### 12.1 Branches

Une branche par sujet, nommée `<type>/<sujet-court>` :

```
feat/tour-djenne
fix/lecteur-ios
docs/guide-contributeurs
content/djenne-sources
assets/djenne-photos-2026
```

### 12.2 Messages de commit

Format [Conventional Commits](https://www.conventionalcommits.org/), en
français, à l'impératif, ≤ 72 caractères pour la première ligne :

```
feat(tour): ajoute le parcours de Djenné
fix(ui): rend le lecteur utilisable au clavier
content(djenne): corrige la date de reconstruction (source UNESCO)
docs: explique le repère local
assets(djenne): ajoute quatre vues de la façade qibla
```

Types : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
`build`, `chore`, `content`, `assets`.
Portées usuelles : `scene`, `ui`, `content`, `i18n`, `audio`, `tour`,
`tools`, `docs`.

Un commit = un changement cohérent. Pas de « wip », pas de « fixes ».

### 12.3 DCO (Signed-off-by)

Le projet n'utilise **pas** de CLA : tu gardes ton copyright, tu accordes
simplement la licence du projet. Pour que ce soit traçable, chaque commit
doit être signé :

```bash
git commit -s -m "docs: précise le processus photo"
```

Cela ajoute une ligne :

```
Signed-off-by: Prénom Nom <email@exemple.org>
```

La CI vérifie cette ligne. Pour les **assets**, la déclaration de licence se
fait dans l'issue ou la PR (case à cocher du formulaire), en plus du
`Signed-off-by`.

### 12.4 Ce qu'on attend dans la PR

- **Quoi** et **pourquoi** (le problème, pas seulement la solution).
- **Comment tu as vérifié** (commandes, captures avant/après, navigateurs).
- Le lien vers l'issue quand il y en a une.
- Une capture ou un court GIF pour tout changement visuel.
- Pour un contenu historique : les sources, et ce qui reste incertain.
- Une PR = un sujet. Les grosses PR sont découpées.

### 12.5 La revue

- Un mainteneur approuve ; le fondateur valide en plus tout ce qui touche à
  la **fidélité**, aux **droits** ou à la **marque**.
- Les retours sont des propositions : discute, ne prends pas mal un « non »
  argumenté. Un refus cite toujours la règle concernée.
- Délai indicatif : 7 jours. Sans réponse, relance poliment dans la PR.
- Une PR sans activité pendant 30 jours peut être fermée ; elle reste
  rouvrable.

### 12.6 Après la fusion

Le merge se fait en **squash** pour garder un historique lisible. Tu es
ajouté à `CONTRIBUTORS.md` si tu le souhaites (dis-le dans la PR).

---

## 13. Droits, licences et crédits

| Quoi | Licence | Où |
|---|---|---|
| Code (`src/`, `tools/`, configuration) | **AGPL-3.0-only** | [LICENSE](./LICENSE) |
| Textes (fiches, visites, documentation) | **CC BY-SA 4.0** | [LICENSE-CONTENT.md](./LICENSE-CONTENT.md) |
| Photos, plans, relevés | **CC BY 4.0** | [LICENSE-CONTENT.md](./LICENSE-CONTENT.md) |
| Nom « Aflai », logo | réservés | [GOVERNANCE.md](./GOVERNANCE.md) |

Ce que cela veut dire concrètement :

- Tu **gardes** le copyright de ce que tu écris ou photographies.
- Tu autorises le projet (et tout le monde) à réutiliser ta contribution
  selon la licence ci-dessus.
- Les textes restent partagés à l'identique : personne ne peut fermer une
  version améliorée des fiches.
- Le code, s'il est déployé en ligne, doit offrir son code source
  (c'est la clause AGPL §13 — le site doit afficher un lien vers le dépôt).
- Une contribution faite dans le cadre de ton travail appartient peut-être à
  ton employeur : vérifie avant, et fais signer une autorisation si besoin.
- Les assets de tiers doivent être **compatibles** : CC BY, CC BY-SA,
  CC0/domaine public. Pas de CC BY-NC, pas de CC BY-ND, pas de « fair use ».

L'attribution type est décrite dans `LICENSE-CONTENT.md` ; les crédits
individuels sont dans `public/assets/CREDITS.md` et `CONTRIBUTORS.md`.

---

## 14. Devenir mainteneur

Un mainteneur peut relire, fusionner et trier les issues. On le devient par
nomination du fondateur, après :

- au moins **5 contributions substantielles** (code, contenu ou assets) sur
  une période de 3 mois ;
- une bonne compréhension des règles de fidélité et de poids ;
- un comportement conforme au code de conduite.

La nomination est annoncée dans `MAINTAINERS.md`. Un mainteneur peut se
retirer à tout moment ; il reste crédité.

---

## 15. Où poser ses questions

- **Une question d'usage ou d'architecture** : ouvre une issue « Question »
  ou une discussion GitHub.
- **Un doute sur les droits d'une photo** : issue « Photos », avant de
  l'envoyer.
- **Un signalement sensible** (contenu choquant, faille, conflit) : en privé,
  voir [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) et [SECURITY.md](./SECURITY.md).

Le projet est porté par des bénévoles : compte quelques jours pour une
réponse, et n'hésite pas à relancer.

---

## English summary

Aflai is an open-source 3D visit of Malian heritage (the Great Mosque of
Djenné) that runs in the browser on low bandwidth, and in VR headsets.

**Three rules.** (1) *Never invent*: every shape and sentence needs a dated
photo, survey or publication; documented facts and oral traditions are
labelled separately; AI-generated imagery is not accepted as documentation.
(2) *Keep it light*: JS under 200 kB gzip, a site under 5 MB, a full tour
under 30 MB. (3) *Respect the place*: no music, no autoplay, no interior
where access is restricted, consent for identifiable people.

**Stack.** Vite 6, TypeScript (strict), three.js, SunCalc, native DOM and
CSS — no UI framework. `npm ci && npm run dev`; `npm run typecheck`;
`npm run build`.

**Code layout.** `src/content` (pure data), `src/scene` (procedural
geometry), `src/ui` (DOM), `src/i18n` (FR/EN), `src/narration.ts` (audio),
`tools/` (dev scripts, not shipped).

**Process.** Issues for bugs, ideas, photos and new monuments; one topic per
pull request; Conventional Commits; DCO sign-off (`git commit -s`, no CLA).
Content, assets and geometry changes need a fidelity review. Photos must be
yours, licensed CC BY 4.0, at least 3000 px, without watermark, and listed in
`public/assets/CREDITS.md`.

**Licensing.** Code AGPL-3.0-only; texts CC BY-SA 4.0; photos CC BY 4.0; the
name and logo are reserved. See `LICENSE`, `LICENSE-CONTENT.md` and
`GOVERNANCE.md`.
