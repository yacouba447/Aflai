# FIDÉLITÉ DOCUMENTAIRE — Grande Mosquée de Djenné (LOD0)

**Règle de construction : tout élément visible dans la scène 3D est attesté par au
moins une photographie du corpus de référence.** Ce que les photos ne montrent pas
n'est pas modélisé. Les éléments inventés détectés lors de l'audit ont été retirés
(voir § Retraits).

- Corpus : 52 photographies, inspectées une à une.
- Méthode : chaque élément du modèle est rattaché à 1–3 photos ci-dessous ; les
  contradictions sont listées au § Prudences.
- Orientation réelle : pignon qibla vers l'ENE (azimut ~71°), place devant ce pignon
  (confirmée par la vue aérienne © George Steinmetz 2018, référence documentaire).

## Éléments modélisés → photos d'attestation

| # | Élément de la scène | Photos attestant (préfixe SHA) |
|---|---|---|
| 1 | Trois tours du pignon qibla, effilées par gradins décroissants, tour centrale plus haute | `1a22ef28…`, `2cd15a31…`, `9e496cfb…` |
| 2 | Cadran d'horloge, **tour centrale uniquement** | `623b31ab…`, `637266ca…`, `d1e5dbd0…` |
| 3 | Niche ogivale à la base de chaque tour / saillies à mihrab | `d1e5dbd0…`, `637266ca…`, `1a22ef28…` |
| 4 | Cap en fuseau conique + traverses de bois + œuf terminal (barra) | `1340c707…`, `83700148…`, `637266ca…` |
| 5 | Torons en quinconce dense sur façade et tours | `d1e5dbd0…`, `1a22ef28…`, `ef6c6c9a…` |
| 6 | Longues poutres d'échafaudage horizontales sur les murs gouttereaux | `26dea74d…`, `6bd892f9…`, `3da166f2…` |
| 7 | Contreforts arrondis saillants, épais, espacés ~3,4 m sur toutes les faces, couronnés d'un long cap pointu | `1aae43ed…`, `0af3f3dc…`, `88a51860…`, scan textured `003745` |
| 8 | Terrasse-toit plate, quadrillage de ventilations coniques + cadres rectangulaires bas | `1e22465d…`, `83700148…`, `3da166f2…`, `88a51860…` |
| 9 | **Escalier monumental côté pignon qibla**, encadré de deux gros bulbes lisses géants | `63d797a4…`, `40e46478…`, `acf02dd6…` |
| 10 | Enceinte basse **lisse et nue** — bulbes aux seuls angles, paires aux escaliers ; portail central en bois clair, panneaux d'information | `a5e545d6…`, `e9eb9ed5…`, `6ea7f575…`, `e53e6432…`, `33094882…`, scan textured `003745` |
| 11 | Façade arrière : deux tours à fuseaux + escalier de bois central | `33179580-30682202.jpg`, `e53e6432…`, `e15ada39…` |
| 12 | Étals du marché : bâches bleues/grises sur perches, sacs de grains, nattes, jerrycans jaunes | `755c0870…`, `26dea74d…`, `fb8d2a47…`, `e327b18d…` |
| 13 | Ville : maisons plates à poutres saillantes, quelques-unes à étage | `3e2aebdf…`, `e4de095d…`, `3da166f2…`, `2f3d9a7e…` (aérienne, documentaire) |
| 14 | Texture banco : enduit lissé vs mur grenu craquelé | `d3f2c3c8…`, `3e2aebdf…`, `1340c707…` |
| 15 | Portes ogivales à vantaux de bois sombre au pied des murs, bulbes de part et d'autre | `636d6965…`, `40e46478…` |
| 16 | Enclos crénelé à grille de bois sur la terrasse | `807b2d31…`, `acf02dd6…`, `d3245265…`, `aac6b261…` |

## Relevé photogrammétrique (ajouté le 11/10/2026)

Le corpus s'est enrichi de ~38 captures d'un **modèle 3D photogrammétrique de haute
précision** de la mosquée réelle (`djenne_mosque_*.png/jpg` — vues isolé, plan,
coupe « xray », snaps « 3mio ») et de captures navigateur correspondantes
(`Screenshot_20261007_*`). Ce ne sont pas des photographies du monument, mais le
relevé d'un scan de l'édifice réel : elles font foi pour la **géométrie** (plans,
volumes, proportions), pas pour l'authenticité de détails qui n'existeraient que
dans le scan.

Corrections apportées grâce à ce relevé :

| Élément | Avant | Après (scan) | Preuve |
|---|---|---|---|
| Profondeur de la salle de prière | 84 m | **42 m** (56×42, toiture à ventilations quasi carrée) | plan `djenne_mosque_Filled`, `3mioFinalSnap01` |
| Cour (sahn) | absente (terrasse pleine) | **cour rectangulaire évidée** (~48×22 m, sol −1,4 m) derrière la salle, ceinturée d'un **mur haut presque à la hauteur de la salle** (correction 15/10/2026, retour terrain : ce mur est distinct du mur d'enceinte bas de la terrasse — le relevé « pointes » lisait les émergences supérieures du mur) | `Filled`, `3mioFinalSnap01/02` + correction utilisateur |
| Escalier de bois rouge | grimpant le mur arrière | **descendant de la terrasse dans la cour** | `3mioFinalSnap02` |
| Escalier monumental + place | — | **confirmés côté pignon qibla**, à deux bulbes géants | `3mioFinalSnap00/01` |
| Quadrillage des ventilations | sur toute la terrasse | **sur le toit de la salle uniquement** (~60 évents) | `Filled` |
| Tours arrière | 2 tours sur le mur du fond | confirmées, aux angles de la salle côté cour | `Filled`, `33179580-30682202.jpg` |

## Retraits (éléments inventés supprimés après audit)

- **Tours d'angle plates de l'enceinte** : aucune photo ne les montre ; l'enceinte
  est partout lisse à mamelons (`a5e545d6…`, `e9eb9ed5…`). Supprimées.
- **« Quinze portes » de la façade** : chiffre issu de la littérature, non
  vérifiable sur le corpus photo. Non modélisé comme détail compté ; la façade
  porte des contreforts et des saillies, comme sur les photos.

## Accès et circulation (ajouté le 12/10/2026)

- **Seule entrée du site : l'escalier monumental** de la façade qibla. Le mur
  d'enceinte est plein partout, percé d'un portail unique au débouché de la
  montée (`63d797a4…`, `40e46478…` : la montée aboutit dans l'ouverture).
  vantaux de bois blanchi **ouverts**, rabattus contre la face interne ; seuil
  paleWood. En marche à pied, le bourrelet de la terrasse est infranchissable
  hors de cet axe (`walk.ts`).
- **Porte du sahn** : le mur haut de la cour s'ouvre face à l'escalier de bois
  qui descend de la terrasse (`33179580-30682202.jpg`, relevé snap02) ;
  montants à bulbes + linteau de poutre, mur au-dessus du linteau, descente
  lissée 0 → −1,4 m.
- **Portes monumentales** (correction 15/10/2026) : portes latérales et
  arrière à ~5 m sous l'ogive (2,4 m de large), niches-portails des tours à
  ~6 m — hauteur d'ogive réelle, pas des hublots.

## Prudences et contradictions documentées

1. `af7614c1…` (photo ancienne) : galerie d'arcades latérale et massifs de tours
   multiples sans fuseaux modernes → document historique, **non** utilisé comme
   référence de l'état actuel.
2. `cb5eaf09…` et `d066fdcf…` : **une autre mosquée**, plus petite (3 tours à
   fuseaux autour d'une cour, ventilations en terre cuite). Exclues de toute
   référence dimensionnelle ou de détail.
3. `e9eb9ed5…` semble montrer trois masses à gradins côté arrière ; lecture la plus
   sûre : portail d'entrée couronné entre deux tours → le modèle garde 2 tours +
   escalier de bois (`33179580-30682202.jpg`).
4. Intérieurs (`117b1c6c…`, `1c6016dc…`, `1cfd6bf5…` © Alice Mutasa) : arcades
   ogivales intérieures — non utilisées pour les niches extérieures.
5. Panneaux d'information : verts (`e9eb9ed5…`, `6ea7f575…`, `e53e6432…`) mais un
   panneau brun/bois existe (`623b31ab…`, « retirer les chaussures ») → les deux
   variantes sont modélisées de part et d'autre du portail.
6. Toitures : **aucune** photo ne montre de toit en pente → terrasse strictement plate.
7. Images sous copyright (© 2018 George Steinmetz ; © Alice Mutasa) : références de
   travail uniquement, **jamais embarquées** dans l'application.

## Chiffres à recouper avant le dossier CNPM (banner « needsVerification »)

- Azimut exact de la qibla (~71° calculé) ; dates Koi Konboro / achèvement ~1907 ;
  fiche UNESCO 116 (1988) ; nombre de ventilations de la terrasse (grille
  régulière approximative, pas un comptage) ; hauteur réelle des tours.

---

# FIDÉLITÉ DOCUMENTAIRE — Grande Mosquée de Sankoré (Tombouctou)

- **Corpus limité, fidélité proportionnée.** Contrairement à Djenné (52 photos +
  relevé photogrammétrique), le dossier Tombouctou (`/home/yacouba/diraa-inc/
  Toumbouctou/`, ~25 vignettes web, copie interne dans
  `public/assets/tombouctou/`) apporte **une vue aérienne riche, deux vues de
  rue exploitables, quelques gros plans du minaret et de la cour** — et rien
  pour les faces arrière, l'intérieur et la moitié ouest. La règle reste « tout
  élément visible est attesté par au moins une photo », avec un niveau de
  détail proportionné aux angles disponibles.

## Reconstruction guidée par la planche de référence du client (22/10/2026)

La disposition v1 (déduite des photos seules) a été jugée « très loin de la
réalité » par le client, qui a fourni sa **planche de référence** :
(vue satellite + plan + reconstitution 3D). La scène `sankore.ts` a été
**réécrite à partir de cette planche**, qui fait foi ; le corpus photo sert
désormais pour les détails de surface, plus pour la disposition :

- **Enceinte carrée ~56 × 56** (axes ±28), dalle affleurante 0,6 m.
- **Grand minaret pyramidal au coin NORD-OUEST, collé au flanc OUEST de
  la salle** : base large 22 (N-S) × 15 (E-O) en x 6..28 / z −39,3..−24,3.
  Son flanc est est **encastré de 2,7 m dans la salle** (recouvrement : au
  niveau du toit les deux masses se touchent encore) : **aucune face
  double, aucun mur entre eux — les deux volumes communiquent** (demande
  client). Son flanc nord affleure le mur d'enceinte, sa masse **déborde
  de ~11 m hors enceinte à l'ouest** ; socle battu + **talus en pente
  douce** (30×22 m au sol) sous le liseré : la masse est visiblement
  posée depuis la rue, plus aucun effet de tour flottante. Le **mur
  d'enceinte ouest s'arrête dans le minaret** (x 6,5) : c'est le minaret
  qui ferme l'enceinte à cet endroit (demande client : « enlever le mur
  de ce côté »).
- **Salle de prière CONTINUE le long du mur NORD** (x 4..28 × z −27..27,
  h 8,4), **agrandie à 24 m de profondeur** pour que son flanc ouest
  coïncide exactement avec l'emprise du minaret (demande client) : un seul
  volume, toit-terrasse unique avec rehausse périphérique continue —
  **aucune séparation, aucun merlon sur le toit** ; son toit vient
  buter dans la masse du minaret (aucun jeu visible en vue aérienne) ;
  évents × 2 posés sur la dalle, fenêtres hautes face qibla (+Z).
- **Entrée du hall praticable** : maisons-passage en saillie (montants
  0,8 m, toit, grande ogive AJOURÉE côté cour) jusqu'au vantail sombre
  sur la face de la salle — on entre en marchant (demande client).
- **Entrée principale au SUD** : passage libre z ±3, portail à blocs,
  **arche ogivale AJOURÉE sur les deux faces** (cadre traversant, plus de
  plan plein « fermé »), tête pleine alignée sur les blocs,
  contreforts-doigts, vantail clouté rabattu ; l'axe de la porte, la cour
  et l'entrée du hall sont alignés (z 0).
- **Ailes hautes CONTINUES** à la hauteur et aux proportions de la salle
  (h 8,4, un volume par aile, dalle unique + rehausse périphérique,
  évents, portes ogivales côté cour) le long des flancs SUD (deux
  tronçons séparés par le passage de la porte) et EST — l'aile est vient
  buter sur la salle à son nouveau flanc (x 4) : **plus de « petites
  chambres »**, tout le bâti fait corps avec la salle (demande client).
- **Cour centrale entièrement ouverte** (terre battue), **sans arbres**
  (demande client : la salle occupe l'emprise).
- **Poutres de palmier (torons)** : faisceaux réguliers qui **traversent les
  murs et ressortent en pointes** — quatre faces du minaret (rangées tous
  1,0 m, pointes tous ~1,25 m, longueur ~1,15 m) et rangées sous la crête
  des murs d'enceinte (une pointe tous ~1,9 m, longueur 1,1 m) et sur les
  faces cour de la salle et des ailes. Géométrie proprement effilée
  (`CylinderGeometry` 0,05→0,14), distincte de celle de Djenné qui reste
  inchangée. Attestation : planche (« poutres en bois apparentes ») +
  photos `rue-nord`, `cour-mahdar`, `tombouctou`.
- **Contreforts extérieurs** sur l'enceinte : pilastres réguliers tous
  ~4,2 m, saillie 0,25 m, tête ronde dépassant la crête — planche
  (« contreforts sur les murs et le minaret »), reconstitution 3D de la
  planche et photo `rue-nord`. Les torons évitent ces pilastres ; le flanc
  ouest ne porte plus que le tronçon sud (x −28..6,5), le reste étant
  remplacé par la masse du minaret.
- **Ville de Tombouctou** : le générateur de ville est **paramétré**
  (`buildCity("tombouctou")`) ; Djenné conserve le style par défaut,
  inchangé. Bâti de Tombouctou : volumes **rectangulaires à toit plat**,
  **majoritairement R+1** (deux niveaux, bandeau de plancher), **banco ocre
  ou pierre gréseuse** (moellons à joints clairs, texture dédiée), parapet
  plein **sans merlons**, petites fenêtres, poutres de palmier, **pas de
  silos de chaume ni de façades à tourelles** (bâti djennéen). Le bâti est
  resserré (rues ~2,4 m) et vient **au ras de l'enceinte** comme sur la vue
  satellite de la planche. Attestation : planche (satellite), photos
  `cour-mahdar` (maisons de pierre R+1 à l'arrière-plan), `minaret-rue`.

**Éléments retirés** du modèle antérieur faute d'attestation dans la planche :
arcades/lèvre d'enduit lisse intérieur, mur intérieur à contreforts continu,
muret + escalier à parapet, panneau d'information bleu, abreuvoir à
bourrelets, grillage de passage, arbres de cour, merlons segmentant le toit
du hall, plans pleins d'ogive (remplacés par des cadres traversants), portes
de salles remplacées par les deux entrées praticables, bandes d'annexes
basses (remplacées par les ailes hautes), bâti djennéen du pourtour.
**Ajoutés** : évents de toit, ogives ajourées, porche du hall,
socle+talus+liseré du minaret, torons traversants sur le minaret et les murs,
contreforts extérieurs de l'enceinte, ville de Tombouctou paramétrée.

Limites assumées : la planche fixe la disposition mais pas les hauteurs
précises (minaret ~16 m de fût + couronne, hall/ailes 8,4 m — cohérence
photographique et demande client de proportions identiques). La planche
montre des annexes basses le long des flancs ; le client a demandé
qu'elles fassent partie de la salle aux mêmes proportions : elles sont
donc modélisées en ailes hautes. Faces arrière/intérieur toujours non
modélisées.

## Identification

- Toutes les photos du corpus montrent la **Grande Mosquée de Sankoré**
  (minaret pyramidal à couronnement de dômes ronds, murs à contreforts
  « pains de sucre », merlons coniques) — pas la Sidi Yahia, pas Djinguereber.
- Fiche UNESCO : **Tombouctou (n° 119, 1988)** — Sankoré, Djinguereber, Sidi
  Yahia + 16 mausolées.
- Coordonnées posées : 16.8097 N, −3.0069 E ; qibla calculée ~83° ENE
  (needsVerification).

## Éléments modélisés → photos d'attestation

| # | Élément | Photos (copie interne) |
|---|---|---|
| 1 | Minaret : grande masse tronquée à cassure unique (~62–73 % de la hauteur), BASE LARGE 22×15 au coin NORD-OUEST, **encastrée dans le flanc ouest de la salle (aucun mur entre eux)**, débordant ~11 m hors enceinte (socle + talus + liseré au sol), sommet tronqué ~6,5×5 à bourrelet, couronne de 3 bulbes pointus ENRACINÉS + aiguille | planche de référence (gouverne) + `tombouctou`, `unesco`, `screen-1` |
| 2 | Poutres de palmier (torons) traversant les murs et ressortant en POINTES : faisceaux réguliers sur les quatre faces du minaret + rangées sous la crête des murs d'enceinte (une pointe tous ~1,9 m) et sur les faces cour de la salle et des ailes | planche (« poutres en bois apparentes ») + `rue-nord`, `cour-mahdar`, `tombouctou`, `unesco` |
| 3 | Merlons pointus aux angles des deux retraits, fenêtres sombres éparpillées, porte/niche ogivales AJOURÉES en pied | planche + `tombouctou`, `screen-1`, `unesco` |
| 4 | Salle de prière CONTINUE le long du mur NORD (24×54, h 8,4), agrandie pour coïncider avec l'emprise du minaret : un seul toit-terrasse à rehausse continue (sans merlons, sans séparation), 2 évents posés sur la dalle, fenêtres hautes face qibla | planche + `aerienne`, `tombouctou` |
| 4b | Entrée du hall praticable : maisons-passage en saillie (montants 0,8, toit) + grande ogive AJOURÉE côté cour + vantail sombre sur la face de la salle | planche (composition) + demande client ; pas de photo d'un porche de salle dans le corpus |
| 5 | Enceinte CARRÉE ~56×56 : crête à merlons coniques + bourrelets de banco (« pains de sucre »), cornes d'angle, **contreforts extérieurs réguliers** (pilastres à tête ronde tous ~4,2 m) et rangée de torons sous la crête | planche (« contreforts sur les murs ») + `rue-nord` (979d), `cour-mahdar` |
| 6 | Portail d'entrée au SUD : blocs à fruit de part et d'autre du passage, ARCHE OGIVALE AJOURÉE traversant le mur (deux faces), tête pleine alignée sur les blocs, 4 contreforts-doigts à pointe, merlons, vantail clouté rabattu ouvert | planche + `rue-nord` |
| 7 | Ailes HAUTES continues (h 8,4, proportions de la salle) le long des flancs SUD (deux tronçons autour du passage) et EST (butant sur la salle) : un volume par aile, dalle + rehausse continue, évents, portes ogivales côté cour | planche (emprises) + demande client (hauteurs/proportions) |
| 8 | Cour centrale ouverte (terre battue affleurante 0,6 m), sans arbres | planche (vue 3D) + demande client |
| 9 | Ville de Tombouctou alentour : maisons RECTANGULAIRES à toit plat, majoritairement R+1, en banco ocre ou en pierre gréseuse (moellons à joints clairs), parapet plein sans merlons, poutres et petites fenêtres ; pas de silos de chaume ni de façades à tourelles | planche (vue satellite : bâti au ras de l'enceinte) + `cour-mahdar` (maisons de pierre R+1 à l'arrière-plan), `minaret-rue` |

⚠ identification : la photo AFP « mausolées » (taxée `mur-rue.jpg`) montre une
tour à **œuf unique** et merlons quadrangulaires — vraisemblablement
**Djinguereber ou Sidi Yahia**, pas Sankoré : retirée des attestations du
minaret, laissée pour les murs génériques.

## Hypothèses à confirmer sur plans (aucune photo ne les montre)

- **Structure intérieure** de la salle (rangées de piliers, sahn réel) : non
  modélisée — le vantail sombre rend la profondeur, les volumes restent
  extérieurs ; l'entrée à pied s'arrête sous le porche (demande client :
  « entre en marchant possible » s'applique à la traversée de l'enceinte
  et à l'approche de la salle).
- **Portail du hall (porche)** : la planche n'a pas de plan du porche de
  salle ; la saillie de mt 4,6 (profondeur), montants 0,8 et ogive large
  suit la composition de la même maison-passage du portail sud.
  needsVerification (profondeur/proportions exactes du porche).
- **Portail sud** : la planche montre l'entrée percée avec vantail clouté ;
  la scène l'ouvre rabattu contre le montant ; l'arche ajourée laisse
  voir la cour depuis la rue. needsVerification (sens d'ouverture réel).
- **Faces arrière et intérieur** : non modélisées au-delà des volumes — aucune
  photo ni plan d'intérieur dans la planche et le corpus ; les détails
  (salle intérieure, bâtiments adjacents hors enceinte) resteront
  volontairement hors scène tant qu'ils ne sont pas documentés.

## Contraintes des images POI

Les photos embarquées dans les fiches (`assets/tombouctou/*.jpg`) sont des
vignettes web de travail — **à remplacer avant publication** par des images de
 crédit convenable (UNESCO/Wikimedia/photos libres), comme pour le lot
 Djenephotos.

## Narration (ajouté le 24/10/2026)

- Le parcours guidé (`src/content/tours.ts`) **n'écrit aucun texte** : chaque
  station lit le texte court de sa fiche, avec sa source et son statut
  fait/tradition. Le commentaire ajouté est un **commentaire de cadrage**
  (« ce qu'on regarde »), pas un fait nouveau.
- Tant qu'aucun enregistrement n'est livré, la lecture utilise la synthèse du
  navigateur ; sans voix, les sous-titres défilent au rythme estimé. Aucun
  contenu sonore n'est donc « inventé » : c'est le texte des fiches qui est lu.
- Voir `NARRATION.md` pour la spec de livraison de la voix (formats, niveaux,
  nommage, WEBVTT) et les règles d'interface (§7.4).
