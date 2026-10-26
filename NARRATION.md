# NARRATION & VISITE GUIDÉE

Document de référence pour l'audio du site (§7.4 du cahier des charges).
Écrit après la mise en place du mode visite (Sankoré), pour que le contenu
sonore soit livré sans reprise de code.

## Principe

- **Une seule narration par fiche POI**, réutilisée par la visite guidée :
  la station 3 de la visite *est* la fiche « Trois mosquées, seize
  mausolées ». Même texte, même source, même statut (fait / tradition).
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
  `Visite` du dock) ou sur un lien qui la demande explicitement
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
- **Clavier** : espace = lecture/pause, ← → = station précédente/suivante,
  échap = quitter.
- **Portrait** : chaque station peut fixer `rPortrait` (recul) pour ne pas
  couper le monument ; les vues intérieures gardent leur distance (reculer
  sortirait des murs).

## Données

```ts
// src/content/types.ts
interface Narration {
  src?: { fr?: string; en?: string };   // ex. "assets/tombouctou/audio/minaret-fr.mp3"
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

## Parcours Sankoré (6 stations, ~2 min)

| # | Fiche | Intention de cadrage |
|---|---|---|
| 1 | Les murs à pains de sucre | Arrivée par la rue ouest : la ville, l'enceinte, le minaret. |
| 2 | Le minaret pyramidal | Face ouest, à hauteur de tour : socle, fruit, torons, pitons. |
| 3 | Trois mosquées, seize mausolées | Le monument dans la ville, vu du sud (ensemble UNESCO). |
| 4 | Une université de terre et d'encres | La cour : la salle et le minaret se répondent. |
| 5 | La qibla de Sankoré | La façade de la salle côté cour : porche, contreforts, ligne de toit. |
| 6 | Plâtre, pluie et communautés | Retour à la porte : l'entretien, la communauté qui revient. |

La fiche « Les manuscrits qui ont fui » n'est pas dans le parcours (elle se
lit sur place, marqueur POI) ; on peut l'ajouter en 7ᵉ station sans toucher
au code.

## Parcours Djenné (6 stations, ~2 min)

Repère local : la qibla est vers +Z, la place s'étend devant le pignon
(z > 52) ; θ 0 = face au pignon, θ ±π/2 = les flancs.

| # | Fiche | Intention de cadrage |
|---|---|---|
| 1 | Sept siècles d'histoire | Le monument dans la ville, de trois quarts depuis la place. |
| 2 | La place et le marché | L'escalier monumental, ses bulbes, le portail, la façade au fond. |
| 3 | Les trois tours | Les gradins, les torons, les œufs — de plain-pied avec la façade. |
| 4 | Le mur de la qibla | Les trois saillies à mihrab lues en profondeur, de trois quarts. |
| 5 | Les torons | Le flanc dans la lumière : faisceaux de palmier, portes ogives. |
| 6 | Le crépissage annuel | Retour à la place : le chantier, la ville qui remonte l'enduit. |

Restent hors parcours (lisibles au marqueur) : « Les murs de banco »,
« La forêt de piliers » (l'intérieur, accès réservé) — et pour Sankoré,
« Les manuscrits qui ont fui ». Un parcours se décrit dans
`src/content/tours.ts` ; le bouton `Visite` du dock n'apparaît que pour les
sites qui en ont un.

## Livraison de la voix (production)

Pour chaque fiche, et pour chaque langue :

- **Fichier** : mono, 48 kHz, **−16 LUFS**, crête ≤ −1 dBTP.
  - principal : Opus 24 kbps (`*.opus` dans un conteneur Ogg/WebM) ;
  - repli : AAC-LC 48 kbps (`*.m4a`) ou MP3 48 kbps (`*.mp3`) — MP3 est le
    plus simple à tester, Opus le plus léger.
- **Nommage** : `<poi>-<langue>.mp3` (ex. `minaret-fr.mp3`,
  `qibla-en.mp3`), déposé dans `public/assets/tombouctou/audio/`.
- **Durée cible** : 20–40 s par fiche (le texte court fait 40–80 mots).
- **Sous-titres** : `*.vtt` même nom, une phrase par bloc, horodatage sur la
  voix réelle. Le lecteur les utilise s'ils sont présents ; sinon il découpe
  le texte et cale les phrases au prorata de la durée.
- **Branchement** (une ligne par fiche) :

```ts
narration: {
  src: { fr: "assets/tombouctou/audio/minaret-fr.mp3", en: "assets/tombouctou/audio/minaret-en.mp3" },
  vtt: { fr: "assets/tombouctou/audio/minaret-fr.vtt", en: "assets/tombouctou/audio/minaret-en.vtt" },
},
```

- **Voix** : une seule voix FR pour tout le site (et une EN), débit posé,
  pas d'effet, pas de fond musical. Les noms propres à prononcer :
  Sankoré (san-ko-RÉ), Tombouctou, Djenné (djé-NÉ), Djinguereber
  (djin-gué-ré-BÈR), Sidi Yahia (si-di ya-YA), Ahmed Baba, Askia, Mansa
  Musa, banco, torons, qibla (ki-BLA).
- **Crédit** : voix et enregistrement crédités au générique / mentions
  (voir `source` des fiches pour les textes).

## Vérifications faites

- `npm run typecheck`, `npm run build` ✓.
- Captures desktop et portrait des 6 stations, sur les deux parcours ;
  trame de visite sans erreur console ; enchaînement automatique,
  suivant/précédent, pause, échap (`node tools/tour-check.mjs`, ou
  `SITE=djenne` pour Djenné).
- La narration de secours (sans voix système) déroule bien les sous-titres et
  n'avance pas trop vite : si `speechSynthesis` rend la main en moins de
  1,2 s, le minuteur silencieux prend le relais.
