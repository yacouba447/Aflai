# Fabriquer la mosquée de Djenné

Le modèle n'est pas dessiné à la main : il est **généré à partir du plan**
(`src/scene/djenne/plan.ts`), lui-même relevé sur la vue en plan du scan
photogrammétrique (0,0912 m par pixel). Le même plan sert aux collisions de la
marche : murs visibles et murs infranchissables coïncident donc toujours.

```
plan.ts ─► parts.mjs ─► Sculta ─► bake.py (Blender) ─► pack.mjs ─► mosquee.glb
           scripts      1 GLB      couture + lumière    compression
           .sculta      par pièce  cuite par sommet     meshopt
```

| Étape | Commande | Durée constatée (portable, 8 fils) |
|---|---|---|
| Sculpter | `node tools/djenne/build.mjs [filtre]` | ~80 s en entier, 2 à 5 s par pièce |
| Contrôler la géométrie | `blender -b -P tools/djenne/bake.py -- --geo` | ~15 s |
| Cuire la lumière | `blender -b -P tools/djenne/bake.py` | ~11 min (le calcul occupe tous les cœurs) |
| Emballer | `node tools/djenne/pack.mjs` | 1 s |
| **Tout** | `npm run djenne` | |

Il faut Node 20+ et Blender 5 (`blender` dans le PATH). Sculta et
meshoptimizer sont des dépendances de développement : **rien de tout cela
n'est livré au visiteur**, sauf le GLB et quatre textures.

## Ce que fait chaque fichier

- `parts.mjs` : le vocabulaire (mur à fruit, colonne, bulbe, fuseau, ogive) et
  les pièces de l'édifice, écrites en langage Sculta.
- `sculta/*.sculta` : scripts générés, versionnés pour être relisibles et
  ouvrables dans l'éditeur Sculta. Ne pas les modifier à la main.
- `build.mjs` : lance Sculta en `--strict` (maillage fermé, sans
  auto-intersection). Une pièce refusée est retentée avec une autre graine.
  Les pièces inchangées ne sont pas refaites.
- `bake.py` : retire les faces de coupe, **coud** les tronçons bord à bord,
  puis calcule la lumière avec Cycles. La dernière colonne affichée par
  `--geo` (arêtes ouvertes) doit rester à 0 ou presque.
- `textures.py` : textures du banco et du sol, **calculées** (bruit et brins
  de paille, fissures, passages de mains), sans photo ni image générée par IA.
  `blender -b -P tools/djenne/textures.py -- <dossier> [banco|sol]`, puis copier
  les quatre fichiers dans `public/assets/djenne/`.
- `check-walk.mjs` : vérifie que la visite passe toutes les portes et que les
  galeries restent fermées (`npm run djenne:check`).
- `views.mjs`, `tour-walk.mjs` : captures fixes, et visite jouée en temps réel.

## Modifier le modèle

1. Corriger la cote dans `plan.ts`, avec sa preuve dans `FIDELITE.md`.
2. `npm run djenne`, puis `npm run djenne:check`.
3. Regarder : `node tools/djenne/views.mjs <dossier>` (serveur `npm run dev`).

## Limites de Sculta rencontrées (0.6.0)

- `remesh` plafonne à environ 128 cellules par pièce : un mur de 50 m est
  sculpté en tronçons de 15 à 17 m, puis recousu.
- Un script identique peut être refusé en `--strict` selon la graine du bruit.
- Sculta exporte la forme, pas les textures ni la lumière : c'est la raison
  des étapes Blender et du shader (`src/scene/djenne/material.ts`).

## Lumière cuite

`COLOR_0` ne contient pas une couleur mais de la lumière, en racine carrée :
R = ciel visible ; V, B, A = rebonds du soleil le matin, à midi, l'après-midi
(×2). La scène les mélange selon l'heure choisie par le visiteur.
