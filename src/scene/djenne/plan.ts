/**
 * Plan de la Grande Mosquée de Djenné, TRACÉ sur le relevé
 * photogrammétrique (djenne_mosque_Filled.jpg ramené à 1500 px de large ;
 * piliers : djenne_mosque_xrayblack00.png). Les points sont gardés en
 * pixels du relevé pour rester vérifiables ; `P()` les convertit en mètres.
 *
 * Données pures, sans three.js : partagées par le modeleur
 * (tools/djenne/build.mjs, qui écrit les scripts Sculta) et par la
 * scène (torons, collisions, visite).
 *
 * Échelle : enceinte de 75 m de côté pour 822 px, soit 0,0912 m/px. Elle
 * donne une salle de ~50 × 26 m, les dimensions publiées.
 * Repère local : +Z = qibla (est), +X = nord, y = 0 sur la terrasse.
 */
export type Pt = [number, number];

const PX = 0.0912;
const CX = 737;
const CY = 567;
export const P = (px: number, py: number): Pt => [-(px - CX) * PX, -(py - CY) * PX];
const poly = (pts: Pt[]): Pt[] => pts.map(([x, y]) => P(x, y));

/** Hauteurs (m), lues sur les élévations du scan (vues 01, 05, 07). */
export const H = {
  ground: -3,
  hall: 9.4, // dessus de la toiture
  ceiling: 8.7,
  gallery: 7.6,
  parapet: 1.0,
  enclosure: 1.05,
  towerC: 13.0,
  towerS: 11.8,
  stairTower: 11.6,
};

// ─── Salle de prière ───
/** Coins extérieurs : NE (nord-qibla), SE, SO, NO. */
export const HALL = {
  ne: P(438, 322), se: P(1022, 322),
  sw: P(1034, 630), nw: P(486, 632),
};
export const WALL_T = 1.1;

/** Tours du mur de la qibla : [x0, x1] px, avancée en px. */
export const TOWERS = [
  { id: "tower_n", x0: 549, x1: 609, y: 285, central: false },
  { id: "tower_c", x0: 697, x1: 773, y: 282, central: true },
  { id: "tower_s", x0: 859, x1: 921, y: 285, central: false },
].map((t) => {
  const [xa, z1] = P(t.x0, t.y);
  const [xb] = P(t.x1, t.y);
  return { id: t.id, central: t.central, x: (xa + xb) / 2, w: xa - xb, z0: P(0, 322)[1] - 0.6, z1 };
});

/** Colonnes engagées de la façade (px), entre et autour des tours. */
export const FACADE_COLUMNS = [
  458, 474, 490, 506, 522, 538,
  620, 636, 652, 668, 684,
  785, 801, 817, 833, 848,
  932, 948, 964, 980, 996, 1010,
].map((x) => P(x, 321));

/** Tours d'escalier carrées, au nord et au sud. */
export const STAIR_TOWERS = [
  { id: "stair_n", pts: poly([[428, 560], [484, 558], [488, 614], [434, 618]]) },
  { id: "stair_s", pts: poly([[1026, 550], [1079, 548], [1082, 598], [1030, 602]]) },
];

/** Porche nord : saillie à deux hautes baies (photo 40e46478, vue 05). */
export const PORCH = { a: P(431, 418), b: P(440, 492), depth: 2.0 };
/** Fraction de la ligne du porche où s'ouvrent ses deux baies (au droit des allées). */
export const PORCH_BAYS = [0.215, 0.6];

// ─── Piliers : 10 colonnes × 9 rangées (vue xray) ───
/** Conversion du calque xray (1660 px, tourné de 180°) vers le plan. */
const XR = (X: number, Y: number): Pt => P(1021 - (X - 290) * 0.7535, 322 + (1035 - Y) * 0.7535);
const ROW_Y = [995, 954, 914, 875, 835, 797, 757, 718, 682];
const COLS_FRONT: Pt[] = [[338, 372], [398, 450], [480, 512], [542, 584], [614, 648], [680, 716], [748, 804], [822, 856], [890, 942], [972, 1014]];
const COLS_BACK: Pt[] = [[316, 361], [390, 438], [470, 505], [538, 579], [605, 639], [670, 706], [738, 780], [815, 848], [882, 935], [953, 970]];
export interface ArcadeRow { z: number; pillars: Pt[] }
/** Rangées, de la qibla vers la cour ; piliers en [xMin, xMax]. */
export const ARCADES: ArcadeRow[] = ROW_Y.map((Y, r) => {
  const t = r / (ROW_Y.length - 1);
  return {
    z: XR(0, Y)[1],
    pillars: COLS_FRONT.map((f, c) => {
      const b = COLS_BACK[c];
      const x0 = XR(f[0] + (b[0] - f[0]) * t, 0)[0];
      const x1 = XR(f[1] + (b[1] - f[1]) * t, 0)[0];
      return [Math.min(x0, x1), Math.max(x0, x1)] as Pt;
    }),
  };
});
export const PILLAR_T = 1.1;

/** Évents de toiture (px), sur la trame des bosses du plan. */
const VENT_X = [519, 580, 632, 689, 740, 792, 845, 891, 955, 1002];
const VENT_Y = [340, 371, 402, 432, 462, 491, 521, 553, 582, 612];
export const VENTS: Pt[] = VENT_Y.flatMap((y) => VENT_X.map((x) => P(x, y)));

// ─── Cour et galeries ───
export const COURT = poly([[524, 634], [1047, 632], [1075, 866], [554, 862]]);
/** Contour extérieur des galeries : départ nord, angle NO, angle SO, départ sud. */
export const GALLERY_OUT = poly([[486, 614], [520, 905], [1124, 903], [1082, 598]]);

// ─── Terrasse et enceinte ───
/** Tronçons de l'enceinte, entre les escaliers. */
export const ENCLOSURE: Pt[][] = [
  poly([[712, 137], [325, 137], [365, 445]]),
  poly([[335, 506], [372, 684]]),
  poly([[418, 724], [450, 1005], [795, 1003]]),
  poly([[840, 1002], [1145, 1002]]),
  poly([[1190, 1006], [1213, 1006], [1168, 470]]),
  poly([[1163, 428], [1147, 132], [758, 137]]),
];
export const PLATFORM = poly([
  [325, 137], [365, 445], [335, 506], [372, 684], [418, 724], [450, 1005],
  [1213, 1006], [1168, 470], [1163, 428], [1147, 132],
]);

/**
 * Escaliers de la terrasse. `at` = milieu du seuil, `dir` = sens de la
 * descente, `w` = largeur libre, `run` = longueur en plan.
 */
export const STAIRS: { id: string; at: Pt; dir: Pt; w: number; run: number }[] = [
  { id: "est", at: P(735, 137), dir: [0, 1], w: 3.5, run: 4.4 },
  { id: "nord1", at: P(366, 474), dir: [0.99, 0.1], w: 4.2, run: 4.4 },
  { id: "nord2", at: P(408, 702), dir: [0.97, 0.22], w: 3.4, run: 4.2 },
  { id: "sud", at: P(1166, 449), dir: [-0.99, 0.06], w: 3.2, run: 4.4 },
  { id: "ouest1", at: P(817, 1003), dir: [0, -1], w: 3.1, run: 4.6 },
  { id: "ouest2", at: P(1167, 1004), dir: [0, -1], w: 3.1, run: 6.4 },
];

/** Enclos funéraire au sud-est et les deux murets devant la façade. */
export const TOMB = poly([[1011, 160], [1089, 158], [1093, 254], [1016, 256]]);
export const LOW_WALLS: Pt[][] = [poly([[579, 229], [624, 227]]), poly([[579, 259], [624, 257]])];

// ─── Ouvertures ───
export interface Opening { at: Pt; w: number; h: number; sill: number; arched: boolean }
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const on = (a: Pt, b: Pt, t: number, w: number, h: number, sill = 0, arched = true): Opening => ({ at: lerp(a, b, t), w, h, sill, arched });
/** Portes de la salle : une par baie, au débouché des allées. */
export const NORTH_OPENINGS: Opening[] = [
  on(HALL.ne, HALL.nw, 0.147, 1.6, 3.0),
  ...[0.22, 0.6, 0.67, 0.74].flatMap((t) => [on(HALL.ne, HALL.nw, t, 0.7, 1.2, 2.2, false), on(HALL.ne, HALL.nw, t, 0.7, 1.2, 5.0, false)]),
];
export const SOUTH_OPENINGS: Opening[] = [
  on(HALL.se, HALL.sw, 0.147, 1.7, 3.2),
  on(HALL.se, HALL.sw, 0.536, 1.5, 2.8),
  ...[0.25, 0.34, 0.43, 0.64].flatMap((t) => [on(HALL.se, HALL.sw, t, 0.7, 1.5, 2.4), on(HALL.se, HALL.sw, t - 0.03, 0.7, 1.4, 5.0)]),
];
/** Baies du mur salle/cour : au droit des neuf travées entre piliers. */
export const COURT_OPENINGS: Opening[] = ARCADES[8].pillars.slice(1).map((p, i) => ({
  at: [(p[1] + ARCADES[8].pillars[i][0]) / 2, P(0, 632)[1]] as Pt,
  w: 1.7, h: 3.3, sill: 0, arched: true,
}));

/** Axe des dix allées qui courent nord-sud entre les rangées de piliers. */
export const AISLES: number[] = (() => {
  const z = ARCADES.map((a) => a.z);
  return [(HALL.ne[1] - WALL_T + z[0]) / 2, ...z.slice(1).map((v, i) => (v + z[i]) / 2), (z[8] + HALL.nw[1] + WALL_T) / 2];
})();
