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
  /** Cadrage en orbite… */
  view?: TourView;
  /** … ou marche à hauteur d'yeux : chemin [x, z], puis point regardé. */
  walk?: { path: [number, number][]; look: [number, number, number] };
  /** Pause après la fin de la narration avant d'enchaîner (s). */
  hold?: number;
}

export interface TourDef {
  id: string;
  stations: TourStation[];
}

export const TOURS: Record<string, TourDef> = {
  // Djenné se visite à pied, d'un seul tenant : la place → l'escalier
  // monumental → les tours → le flanc nord → le porche → la salle aux
  // piliers → la cour. On ressort par une vue d'ensemble.
  djenne: {
    id: "djenne",
    stations: [
      { poi: "histoire", walk: { path: [[10.8, 121], [10.2, 108], [7, 93], [5, 78], [5, 66]], look: [0, 6, 26] } },
      { poi: "place", walk: { path: [[5, 66], [1, 58], [0, 51], [0, 46]], look: [0, 6, 26] } },
      { poi: "tours", walk: { path: [[0, 46], [0, 42], [0, 38.5], [3.5, 36]], look: [0, 11.5, 25] } },
      { poi: "qibla", walk: { path: [[3.5, 36], [-2, 35], [-7, 32.5]], look: [-14, 6.5, 25.5] } },
      { poi: "torons", walk: { path: [[-7, 32.5], [4, 34.5], [19, 34], [30, 31], [32.5, 26]], look: [26.5, 6.5, 19] } },
      { poi: "murs", walk: { path: [[32.5, 26], [32.5, 18], [31.8, 12.6]], look: [26, 2.9, 12.2] } },
      { poi: "piliers", walk: { path: [[31.8, 12.6], [28, 12.2], [24, 12.4], [20, 12.69], [8, 12.69], [0.4, 12.69]], look: [-0.6, 2.6, -6] } },
      { poi: "cour", walk: { path: [[0.4, 12.69], [-0.4, 10], [-0.6, 4], [-0.85, -3], [-0.9, -9], [-3, -19]], look: [4, 5, -6] } },
      { poi: "crepissage", walk: { path: [[-41, 57.3], [-28, 57.3], [-14, 57.3], [-9, 57.3]], look: [3, 6.5, 25] } },
    ],
  },
};
