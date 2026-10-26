/**
 * Visites guidées scénarisées (§7.4) : une suite de stations qui réutilise
 * les fiches POI (même texte, même source, mêmes statuts fait/tradition).
 * Aucun contenu nouveau n'est écrit ici : la narration est le texte court
 * de la fiche, dans la langue active.
 *
 * `view` est exprimé dans le repère LOCAL du site (comme les ancres POI) :
 *   target = point regardé, r = distance, theta = azimut de la caméra
 *   (0 = est, π/2 = nord, π = ouest, −π/2 = sud), phi = élévation
 *   polaire (petit = vue du dessus, ~1.5 = rasante).
 * Le Viewer convertit ces coordonnées dans le monde (rotation qibla).
 *
 * `rPortrait` : en portrait le champ horizontal est étroit ; pour les vues
 * extérieures on recule un peu pour ne pas couper le monument. Les vues
 * intérieures (cour, salle, porte) gardent leur distance : reculer sortirait
 * des murs, on accepte un cadrage plus serré — c'est le sujet qui prime.
 */
export interface TourView {
  target: [number, number, number];
  r: number;
  theta: number;
  phi: number;
  /** Distance en portrait (téléphone) ; sinon `r`. Voir la note ci-dessous. */
  rPortrait?: number;
}

export interface TourStation {
  /** Id de la fiche POI qui porte le texte de la station. */
  poi: string;
  view: TourView;
  /** Pause après la fin de la narration avant d'enchaîner (s). */
  hold?: number;
}

export interface TourDef {
  id: string;
  stations: TourStation[];
}

export const TOURS: Record<string, TourDef> = {
  // Sankoré : dehors (les murs, le minaret) → le seuil → la cour → la salle
  // → la cour encore, du côté de l'entretien annuel.
  tombouctou: {
    id: "tombouctou",
    stations: [
      {
        // Arrivée par la rue ouest : la silhouette d'ensemble, les murs, le
        // minaret, et la ville autour — on situe avant de détailler.
        poi: "murs",
        view: { target: [14, 5, -24], r: 44, rPortrait: 62, theta: -2.95, phi: 1.12 },
      },
      {
        // Le minaret, depuis la rue, à hauteur de tour : socle, fruit,
        // torons, couronnement, piton.
        poi: "minaret",
        view: { target: [17, 9, -33], r: 30, rPortrait: 44, theta: 3.0, phi: 1.46 },
      },
      {
        // Le monument dans la ville (UNESCO, les trois mosquées, les
        // mausolées) : vue large depuis le sud.
        poi: "patrimoine",
        view: { target: [0, 6, 0], r: 48, rPortrait: 70, theta: -1.15, phi: 1.0 },
      },
      {
        // La cour : on entre, la salle et le minaret se répondent.
        poi: "universite",
        view: { target: [8, 4, -10], r: 32, theta: -1.57, phi: 1.42 },
      },
      {
        // La salle de prière : la façade côté cour, le porche, la ligne de
        // toit et les torons — le volume du hall se lit d'un seul regard.
        poi: "qibla",
        view: { target: [4, 6, -2], r: 26, theta: -2.4, phi: 1.2 },
      },
      {
        // Retour cour, face à la porte : l'entretien, la communauté, le
        // crépi — la mosquée vivante plutôt que le monument figé.
        poi: "crepissage",
        view: { target: [-27, 2, 0], r: 26, theta: 1.57, phi: 1.42 },
      },
    ],
  },

  // Djenné : la ville et le monument (histoire) → on arrive sur la place →
  // les trois tours → la façade des mihrabs → le flanc et ses torons →
  // retour à la place, du côté du chantier annuel.
  // Le repère local a la qibla vers +Z : θ 0 = face au pignon, θ ±π/2 = les
  // flancs ; la place s'étend devant le pignon (z > 52).
  djenne: {
    id: "djenne",
    stations: [
      {
        // Sept siècles d'histoire : le monument dans la ville, vu de la
        // place — le bâti, le marché, l'étendue de banco autour.
        poi: "histoire",
        view: { target: [0, 10, 8], r: 86, rPortrait: 104, theta: 0.62, phi: 1.33 },
      },
      {
        // La place : l'escalier monumental, ses bulbes, le portail et la
        // façade qui se dresse au fond.
        poi: "place",
        view: { target: [0, 5.5, 44], r: 50, rPortrait: 70, theta: 0.06, phi: 1.44 },
      },
      {
        // Les trois tours : les gradins, les torons, les œufs — de plain-pied
        // avec la façade.
        poi: "tours",
        view: { target: [0, 18, 25], r: 62, rPortrait: 87, theta: 0.1, phi: 1.38 },
      },
      {
        // Le mur de la qibla, de trois quarts : les saillies des trois
        // mihrabs se lisent en profondeur.
        poi: "qibla",
        view: { target: [6, 10, 24], r: 55, rPortrait: 77, theta: -0.35, phi: 1.44 },
      },
      {
        // Le flanc et ses torons : le mur dans la lumière, les faisceaux de
        // palmier, les portes ogives, le fruit du banco.
        poi: "torons",
        view: { target: [26, 7, -2], r: 40, rPortrait: 56, theta: 1.42, phi: 1.47 },
      },
      {
        // Retour à la place : le chantier annuel, la ville qui remonte
        // l'enduit — le monument vivant, jamais fini.
        poi: "crepissage",
        view: { target: [0, 9, 26], r: 56, rPortrait: 78, theta: -0.55, phi: 1.34 },
      },
    ],
  },
};
