# FIDÉLITÉ DOCUMENTAIRE — Grande Mosquée de Djenné

**Règle de construction : tout élément visible dans la scène 3D est attesté par au
moins une photographie du corpus de référence ou par le relevé
photogrammétrique.** Ce que ni l'un ni l'autre ne montre n'est pas modélisé, ou
figure au § « Parts estimées ». Les éléments inventés détectés lors de l'audit ont été retirés
(voir § Retraits).

- Corpus : 52 photographies, inspectées une à une.
- Méthode : chaque élément du modèle est rattaché à 1–3 photos ci-dessous ; les
  contradictions sont listées au § Prudences.
- Orientation réelle : pignon qibla vers l'ENE (azimut ~71°), place devant ce pignon
  (confirmée par la vue aérienne © George Steinmetz 2018, référence documentaire).

## Refonte sur le relevé (31/12/2026) — état actuel du modèle

Le modèle a été **entièrement refait**. Le plan est tracé sur la vue en plan du
scan (`djenne_mosque_Filled`, `djenne_mosque_xrayblack00`, 0,0912 m par pixel)
et superposé au scan pour contrôle. **Là où cette section contredit les
suivantes, c'est elle qui fait foi** ; les sections plus anciennes sont gardées
comme journal des décisions. Fabrication : `tools/djenne/README.md`.

| Élément | Modèle précédent | Modèle actuel (mesuré sur le scan) |
|---|---|---|
| Salle de prière | 56 × 42 m, rectangle | **53,3 m (qibla) / 50,0 m (cour) × ~28,5 m**, trapèze |
| Cour | 48 × 22 m, sol à −1,4 m | **~47,5 × 21 m**, en biais, **de plain-pied** (aucune marche visible sur le scan ni sur les photos) |
| Galeries autour de la cour | un mur haut | **trois galeries couvertes** ; fermées à la visite, intérieur non documenté |
| Piliers | absents | **90 piliers, 9 rangées de 10**, positions relevées une à une |
| Façade qibla | contreforts tous les 3,4 m | **22 colonnes engagées** aux positions relevées, 3 tours en saillie |
| Accès à la terrasse | un escalier | **six escaliers** relevés, l'escalier est restant l'accès principal |
| « Escalier de bois » de la cour | descente de la terrasse dans la cour | relu comme un **escalier de toiture** des galeries (`33179580…`) : retiré du parcours |

### Parts estimées (ni photo ni relevé ne donnent la cote)

- **Hauteur des ogives intérieures et du plafond** (8,7 m) : estimée d'après
  `1c6016dc…` et `1cfd6bf5…`, à l'échelle des piliers relevés.
- **Hauteurs extérieures** : salle 9,4 m, tour centrale 13 m hors fuseau, tours
  latérales 11,8 m — proportions des photos, pas un relevé d'altitude.
- **Évents de toiture** : 100, en grille régulière ; ce n'est pas un comptage.
- **Nattes** : attestées par `1c6016dc…` ; leur disposition est indicative.
- **Matière du banco** : texture calculée, aucune photo du monument n'y figure.
  Fissures, paille et traces de mains sont vraisemblables, pas relevées.
- **Murs de la salle** : clairs jusqu'à l'imposte, ocre au-dessus, d'après
  `1c6016dc…` ; la hauteur exacte du badigeon est estimée.
- **Portail, vantaux et panneaux d'information** : présents dans l'ancien
  modèle, **pas encore refaits** dans celui-ci.

### La ville et le marché : une restitution

Seule la mosquée est tracée sur le relevé. **Tout ce qui l'entoure est
restitué**, d'après les vues aériennes et de rue du corpus (lignes 12 et 13 du
tableau ci-dessous) :

- **Maisons** (817) : le type est attesté (toits plats, parapets, gouttières,
  quelques façades à pilastres), pas l'emplacement ni la forme de chacune. Les
  rues ne sont pas celles de Djenné.
- **Place et marché** : place dégagée à l'est, étals bâchés et nattes attestés ;
  leur nombre et leur disposition sont indicatifs. Le marché est toujours
  dressé, alors qu'il se tient surtout le lundi.
- **Personne n'est représenté** : ni passants, ni marchands, ni fidèles. Les
  étals sont donc dressés mais déserts, ce qui n'arrive pas dans la réalité.
- **Denrées et objets** (sacs, paniers, calebasses, étoffes, bidons) :
  génériques, sans relevé.
- **Arbres, oiseaux, nuages** : vraisemblables, non relevés.
- **Sons** : synthétisés (vent, oiseaux, pas), pas enregistrés sur place.
- **Nuit** : plus claire qu'en réalité, pour rester lisible.

Le **plan de navigation** montre donc la mosquée telle que relevée, dans une
ville restituée : il ne sert pas à se repérer dans la vraie Djenné.

### Intérieur

La salle est désormais visitable. Son accès réel est réservé aux musulmans : la
fiche « La forêt de piliers » le dit, et précise qu'il s'agit d'une
reconstitution. Les photographies d'intérieur ont servi de référence de travail
et ne sont pas embarquées.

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
