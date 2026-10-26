# Photographies, plans et relevés

Ce document dit quelles images sont utiles, dans quel format, et surtout
**dans quelles conditions de droits**. Une photo mal documentée ne peut pas
entrer dans le projet, même si elle est belle.

## 1. Les droits d'abord

Avant d'envoyer une image, tu dois pouvoir répondre « oui » à ces questions :

- [ ] Je suis **l'auteur** de la photo (ou je détiens une autorisation écrite
      du photographe).
- [ ] J'accepte de la publier sous **CC BY 4.0** (réutilisation libre, y
      compris commerciale, avec crédit).
- [ ] Aucune personne **identifiable** n'y figure sans son accord.
- [ ] Elle n'a pas été prise dans un lieu où la photographie est interdite,
      ni avec un drone sans autorisation.
- [ ] Elle n'est pas issue d'un site web, d'un réseau social, de Google
      Images ou de Street View.
- [ ] Elle n'a pas de filigrane, de signature incrustée ni de cadre.

Si une seule réponse est « non », n'envoie pas l'image : ouvre plutôt une
issue pour poser la question.

> Les mosquées de Djenné et de Sankoré sont des lieux de culte **en
> activité**. Demande l'accord du gardien ou du responsable du site quand
> c'est possible, et ne photographie pas les personnes en prière.

## 2. Ce qui est vraiment utile

Pour reconstruire un monument, il faut des vues **complètes et régulières**,
pas seulement les cartes postales.

| Type de vue | Nombre | À quoi ça sert |
|---|---|---|
| Plan large depuis les quatre côtés | 4 | proportions, implantation, silhouette |
| Trois quarts (deux angles opposés) | 2 | volumes, saillies, épaisseurs |
| Détails de façade | 3–5 | torons, enduit, merlons, contreforts, portes |
| Détail d'un angle et d'une arête | 1–2 | fruit des murs, épaisseur, couronnement |
| Toit / terrasse (si visible) | 1–2 | évents, parapet, pentes |
| Échelle humaine | 1 | hauteur réelle (une personne, une porte) |
| Plan, croquis, relevé, image satellite | si disponible | dimensions et orientation |

Ce qui aide aussi :

- la **date** de prise de vue (l'enduit et les abords changent) ;
- le **lieu précis** (nom du quartier, coordonnées GPS si possible) ;
- l'**orientation** (ex. « façade qibla, vers l'est-nord-est ») ;
- une **série continue** autour du bâtiment (pour recouper les volumes) ;
- une photo à **lumière rasante** (matin ou fin d'après-midi) : elle révèle
  les reliefs que midi aplatit.

Ce qui est inutile : les selfies, les foules, les images floues, les filtres
colorés, les recadrages serrés sans contexte.

## 3. Format technique

| Critère | Exigence |
|---|---|
| Résolution | **≥ 3000 px** de grand côté (idéalement l'original, pas une vignette) |
| Format | JPEG de bonne qualité, ou PNG/TIFF pour les plans |
| Poids | ≤ 20 Mo par fichier pour une PR ; au-delà, lien externe |
| Retouche | luminosité et contraste légers acceptés ; pas de HDR extrême, pas de recadrage qui coupe le bâtiment |
| Métadonnées | EXIF conservé (date, appareil) ; pas de géolocalisation si tu ne veux pas la partager |
| Nommage | `<site>-<sujet>-<AAAAMMJJ>-<auteur>.jpg` (ex. `djenne-facade-qibla-20260214-atraore.jpg`) |

Les originaux **ne sont pas versionnés** dans Git au-delà de la vignette
utile. Conserve-les dans une archive partagée (Wikimedia Commons, dossier
d'archive du projet) et référence-la dans l'issue.

## 4. Comment envoyer

1. Ouvre une issue **« Photos »** (formulaire) avec : le monument, le lieu,
   la date, l'auteur, la licence (CC BY 4.0), le nombre d'images et le lien
   vers les originaux si tu ne les joins pas.
2. Un mainteneur vérifie les droits et l'intérêt documentaire.
3. Pour les fichiers retenus :
   - **< 20 Mo** : ajoute-les dans une PR, dans
     `public/assets/<site>/`, avec la ligne de crédit correspondante ;
   - **au-delà** : dépose-les sur Wikimedia Commons (ou une archive
     partagée) et donne le lien ; la PR n'ajoute que la vignette 1600 px.
4. Ajoute la ligne dans [`public/assets/CREDITS.md`](../public/assets/CREDITS.md) :

```md
| `djenne-facade-qibla-20260214-atraore.jpg` | Aïssa Traoré | 2026-02-14 | CC BY 4.0 | [original](https://…) |
```

## 5. Ce qu'on fait des images

- **Vignette de fiche** : 1600 px de large, ≤ 300 Ko, JPEG qualité 82.
- **Référence de modélisation** : l'original reste hors du dépôt ; il sert à
  établir la fiche de fidélité (`FIDELITE.md`).
- **Crédit** : visible dans les mentions du site et dans `CREDITS.md`.
- **Retrait** : à la demande de l'auteur ou en cas de doute sur les droits, le
  fichier est retiré le temps de la vérification.

## 6. Cas particuliers

- **Photos anciennes** (archives, cartes postales) : le droit d'auteur court
  encore souvent ; vérifie la date, l'auteur et la source avant d'envoyer.
- **Images d'archive institutionnelle** (UNESCO, CNPM, musée) : demande une
  autorisation écrite, elle est souvent possible pour un usage patrimonial
  non commercial.
- **Captures 3D / nuages de points** : bienvenues, mais précise le logiciel,
  l'échelle et la date ; elles ne remplacent pas les photos.
- **Images générées par IA** : refusées comme documentation. Elles peuvent
  servir de croquis de travail, jamais de preuve.
