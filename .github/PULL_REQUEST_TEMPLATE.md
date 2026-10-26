## Ce que fait cette pull request

<!-- Une phrase claire : le problème résolu, pas seulement la solution. -->

Ferme #

## Type de changement

- [ ] Bug
- [ ] Interface / expérience
- [ ] Scène 3D / fidélité
- [ ] Contenu / fiches / sources
- [ ] Audio / narration
- [ ] Traduction
- [ ] Outils / documentation
- [ ] Assets (photos, plans)

## Comment je l'ai vérifié

<!-- Commandes lancées, navigateurs, tailles d'écran, captures. -->

```bash
npm run typecheck
npm run build
```

## Captures

<!-- Avant / après, desktop et mobile. Obligatoire pour un changement visuel. -->

## Fidélité et sources

<!-- Pour tout contenu ou toute géométrie : sources, ce qui reste incertain. -->

- Source(s) :
- Éléments estimés ou incertains :

## Assets (si la PR en ajoute)

- [ ] Je suis l'auteur, ou je détiens une autorisation écrite.
- [ ] La licence est déclarée (CC BY 4.0) et la ligne ajoutée dans `public/assets/CREDITS.md`.
- [ ] Aucune personne identifiable sans accord ; pas de filigrane ; pas d'image générée par IA présentée comme documentaire.
- [ ] Chaque fichier fait moins de 5 Mo (sinon : lien vers l'original).

## Checklist

- [ ] `npm run typecheck` et `npm run build` passent.
- [ ] Les textes visibles existent en **FR et EN**.
- [ ] Testé en 1280 × 800 et en 390 × 844.
- [ ] Clavier et `prefers-reduced-motion` vérifiés (si interface).
- [ ] Aucune erreur console, aucun `console.log` oublié.
- [ ] Aucun secret, aucun fichier temporaire, aucun fichier lourd.
- [ ] Commits signés (`git commit -s`).
