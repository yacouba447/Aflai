# NARRATION & VISITE GUIDÉE

Document de référence pour l'audio du site (§7.4 du cahier des charges).
Écrit après la mise en place du mode visite, pour que le contenu
sonore soit livré sans reprise de code.

## Principe

- **Une seule narration par fiche POI**, réutilisée par la visite guidée :
  la station 3 de la visite *est* la fiche « Les trois tours ». Même texte, même source, même statut (fait / tradition).
  La visite n'ajoute aucun contenu : elle **cadre** et **enchaîne**.
- **Trois sources, dans cet ordre** :
  1. **fichier enregistré** (`Poi.narration.src`) — production, voix humaine ;
  2. **synthèse vocale du navigateur** (`speechSynthesis`) — secours quand
     aucun fichier n'est encore livré ;
  3. **minuteur silencieux + sous-titres** — appareil sans voix, onglet muet,
     connexion coupée. La visite reste utilisable de bout en bout.
- **Poids actuel : 0 octet d'audio.** Le mode « travail » utilise la voix du
  téléphone : le poids de la visite reste dominé par la 3D (LOD0 < 5 Mo).
  Les clips de production s'ajouteront (~16 clips, 1,5–3,5 Mo) sans changer
  le code.

## Règles d'interface

- **Pas de lecture automatique** : la visite démarre sur un geste (bouton
  « Commencer la visite ») ou sur un lien qui la demande explicitement
  (`?tour=1`). L'entrée normale du site est silencieuse.
- **Pas de musique** dans la mosquée : voix + ambiance de la scène seulement.
- **Non bloquant** : mini-lecteur au-dessus de la scène ; on peut continuer à
  tourner, marcher, ouvrir une fiche. La croix arrête tout.
- **Sous-titres** toujours disponibles (le texte de la fiche est la
  transcription). `aria-live="polite"` sur le lecteur et le sous-titre.
- **Économie de données** : si `navigator.connection.saveData` est vrai, les
  fichiers ne sont pas téléchargés — synthèse ou sous-titres.
- **Mouvement réduit** : `prefers-reduced-motion` supprime les voyages de
  caméra (coupe franche) et raccourcit l'intro.
- **Verre** : seules les commandes flottantes sont en verre (`--glass` pour les
  petites, `--thick` pour les panneaux de texte), jamais les repères posés dans
  la scène ni un verre sur un autre. Texte à 4,5:1 au moins sur l'image réelle,
  de jour comme de nuit ; fond plein si l'appareil demande moins de transparence.
- **Écran compact** (téléphone, tablette debout) : au repos, cinq commandes —
  menu, heure, plan, visite, hauteur de vue. Le reste vit dans le menu.
- **Clavier** : espace = lecture/pause, ← → = station précédente/suivante,
  échap = quitter.
- **Portrait** : chaque station peut fixer `rPortrait` (recul) pour ne pas
  couper le monument ; les vues intérieures gardent leur distance (reculer
  sortirait des murs).

## Données

```ts
// src/content/types.ts
interface Narration {
  src?: { fr?: string; en?: string };   // ex. "assets/djenne/audio/tours-fr.mp3"
  script?: { fr: string; en: string };  // texte lu s'il diffère du texte court
  vtt?: { fr?: string; en?: string };   // sous-titres calés sur l'enregistrement
}
```

```ts
// src/content/tours.ts — repère LOCAL du site (comme les ancres POI)
interface TourStation {
  poi: string;                // fiche qui porte le texte
  view: { target: [number, number, number]; r: number; theta: number; phi: number; rPortrait?: number };
  hold?: number;              // pause après la narration avant d'enchaîner (défaut 1,3 s)
}
```

Convention angulaire : `target` en mètres locaux (+X nord, −Z ouest) ;
`theta` = azimut caméra (0 = +Z, π/2 = +X, π = −Z, −π/2 = −X) ; `phi` =
élévation polaire (petit = vue du dessus, 1,5 = rasante). Le `Viewer`
applique la rotation qibla et la conversion portrait.

## Parcours Djenné (9 stations, à pied)

| # | Fiche | Où l'on se tient |
|---|---|---|
| 1 | Sept siècles d'histoire | Au fond de la place, face au monument. |
| 2 | La place et le marché | Au pied de l'escalier monumental. |
| 3 | Les trois tours | Sur la terrasse, devant la façade. |
| 4 | Le mur de la qibla | Contre les saillies à mihrab. |
| 5 | Les torons | À l'angle nord, dans la lumière. |
| 6 | Les murs de banco | Le long du flanc nord, le nez au mur. |
| 7 | La forêt de piliers | Dans la salle (reconstitution). |
| 8 | La cour | Au milieu de la cour. |
| 9 | Le crépissage annuel | De retour sur la place. |

Une station à pied porte `walk: { path, look }` au lieu de `view` : le chemin
suivi, puis le point regardé. Au casque, on ne marche pas à la place du
visiteur : l'image fond au noir et il se retrouve à la station.

Un parcours se décrit dans `src/content/tours.ts` ; le bouton « Commencer la
visite » n'apparaît que pour les sites qui en ont un.

## Livraison de la voix (production)

Pour chaque fiche, et pour chaque langue :

- **Fichier** : mono, 48 kHz, **−16 LUFS**, crête ≤ −1 dBTP.
  - principal : Opus 24 kbps (`*.opus` dans un conteneur Ogg/WebM) ;
  - repli : AAC-LC 48 kbps (`*.m4a`) ou MP3 48 kbps (`*.mp3`) — MP3 est le
    plus simple à tester, Opus le plus léger.
- **Nommage** : `<poi>-<langue>.mp3` (ex. `tours-fr.mp3`,
  `qibla-en.mp3`), déposé dans `public/assets/djenne/audio/`.
- **Durée cible** : 20–40 s par fiche (le texte court fait 40–80 mots).
- **Sous-titres** : `*.vtt` même nom, une phrase par bloc, horodatage sur la
  voix réelle. Le lecteur les utilise s'ils sont présents ; sinon il découpe
  le texte et cale les phrases au prorata de la durée.
- **Branchement** (une ligne par fiche) :

```ts
narration: {
  src: { fr: "assets/djenne/audio/tours-fr.mp3", en: "assets/djenne/audio/tours-en.mp3" },
  vtt: { fr: "assets/djenne/audio/tours-fr.vtt", en: "assets/djenne/audio/tours-en.vtt" },
},
```

- **Voix** : une seule voix FR pour tout le site (et une EN), débit posé,
  pas d'effet, pas de fond musical. Les noms propres à prononcer :
  Djenné (djé-NÉ), Koi Konboro, banco, torons, qibla (ki-BLA).
- **Crédit** : voix et enregistrement crédités au générique / mentions
  (voir `source` des fiches pour les textes).

## Vérifications faites

- `npm run typecheck`, `npm run build` ✓.
- Captures desktop et portrait des stations ; trame de visite sans erreur console ; enchaînement automatique,
  suivant/précédent, pause, échap (`node tools/tour-check.mjs`).
- La narration de secours (sans voix système) déroule bien les sous-titres et
  n'avance pas trop vite : si `speechSynthesis` rend la main en moins de
  1,2 s, le minuteur silencieux prend le relais.
