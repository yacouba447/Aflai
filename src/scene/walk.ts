/**
 * Physique de la marche à pied, généralisée multi-sites.
 *
 * Deux structures, pas de « liberté totale » :
 * 1. un champ de hauteur groundY() — le piédroit suit toujours le sol réel
 *    (place, escalier monumental, terrasse, cuvette du sahn…), on ne
 *    peut jamais se retrouver sous le monument ou dans le rocher ;
 * 2. une liste de collisions (murs en boîtes AABB + cercles dynamiques)
 *    résolue axe par axe : on glisse le long d'un mur au lieu de le
 *    traverser.
 */

export interface WallBox { x0: number; z0: number; x1: number; z1: number }
export interface Obstacle { x: number; z: number; r: number }

export interface WalkSpaceConfig {
  /** Murs en AABB (repère local du site). */
  walls: WallBox[];
  /** Champ de hauteur du sol sous les pieds. */
  groundY: (lx: number, lz: number) => number;
  /** Rayon au-delà duquel la marche est bornée (plaine large = grand). */
  maxR: number;
  /** Zones infranchissables par pente (optionnel : pentes du terrain). */
  slopeLimit?: { maxSlope: number; sample: (lx: number, lz: number) => number };
}

export interface WalkSpace {
  readonly obstacles: Obstacle[];
  readonly walls: WallBox[];
  readonly maxR: number;
  groundY(lx: number, lz: number): number;
  step(lx: number, lz: number, dx: number, dz: number): [number, number];
  unstick(lx: number, lz: number): [number, number];
  /** Remise à zéro des obstacles dynamiques (au rebuild de scène). */
  reset(): void;
}

const PERSON_R = 0.42;

export function makeWalkSpace(cfg: WalkSpaceConfig): WalkSpace {
  const obstacles: Obstacle[] = [];
  let walls = cfg.walls;

  function hitsWall(lx: number, lz: number, r: number): boolean {
    for (const w of walls) {
      const cx = Math.max(w.x0, Math.min(lx, w.x1));
      const cz = Math.max(w.z0, Math.min(lz, w.z1));
      const dx = lx - cx, dz = lz - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    // bourrelet de la plateforme de la mosquée : le talus de 3 m ne se
    // grimpe pas hors de l'escalier — sinon on « marche dans la mosquée »
    // par le bord. Configuré par le site via un mur dédié, pas en dur ici.
    for (const o of obstacles) {
      const dx = lx - o.x, dz = lz - o.z;
      const rr = r + o.r;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    // pente infranchissable (falaises et collines trop raides)
    if (cfg.slopeLimit) {
      const h = cfg.slopeLimit.sample(lx, lz);
      const gx = cfg.slopeLimit.sample(lx + 2, lz) - h;
      const gz = cfg.slopeLimit.sample(lx, lz + 2) - h;
      if (Math.hypot(gx, gz) / 2 > cfg.slopeLimit.maxSlope) return true;
    }
    return false;
  }

  return {
    obstacles,
    get walls() { return walls; },
    set walls(w: WallBox[]) { walls = w; },
    maxR: cfg.maxR,
    groundY: cfg.groundY,
    step(lx, lz, dx, dz) {
      let nx = lx + dx;
      if (hitsWall(nx, lz, PERSON_R)) nx = lx;
      let nz = lz + dz;
      if (hitsWall(nx, nz, PERSON_R)) nz = lz;
      const q = Math.hypot(nx, nz);
      if (q > cfg.maxR) { nx *= cfg.maxR / q; nz *= cfg.maxR / q; }
      return [nx, nz];
    },
    /** Extrait un point coincé dans un mur (arraché par un lien profond). */
    unstick(lx, lz) {
      if (!hitsWall(lx, lz, PERSON_R)) return [lx, lz];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        for (const d of [0.8, 1.6, 2.6]) {
          const nx = lx + Math.cos(a) * d, nz = lz + Math.sin(a) * d;
          if (!hitsWall(nx, nz, PERSON_R)) return [nx, nz];
        }
      }
      return [0, cfg.maxR * 0.4]; // au pire : en retrait du centre
    },
    reset() {
      obstacles.length = 0;
      walls = cfg.walls;
    },
  };
}

// ─── Configuration « mosquée de Djenné » (repère local historique) ───

const TX = 35.5; // enceinte, flancs
const TZ = 50.5; // enceinte, faces qibla / arrière
const GATE = 1.85; // demi-ouverture du portail principal (escalier monumental)

// Enceinte : quatre murs, ouverture seulement côté place (+Z), au sommet
// de l'escalier monumental — c'est là qu'est l'entrée principale.
const mosqueWalls: WallBox[] = [
  // mur qibla (+Z), coupé par le portail
  { x0: -TX - 0.8, z0: TZ - 0.5, x1: -GATE, z1: TZ + 0.5 },
  { x0: GATE, z0: TZ - 0.5, x1: TX + 0.8, z1: TZ + 0.5 },
  // mur arrière (−Z) et flancs, pleins
  { x0: -TX - 0.8, z0: -TZ - 0.5, x1: TX + 0.8, z1: -TZ + 0.5 },
  { x0: -TX - 0.5, z0: -TZ - 0.8, x1: -TX + 0.5, z1: TZ + 0.8 },
  { x0: TX - 0.5, z0: -TZ - 0.8, x1: TX + 0.5, z1: TZ + 0.8 },

  // salle de prière + saillies des trois mihrabs + tours arrière + annexe
  { x0: -29.3, z0: -22.3, x1: 29.3, z1: 22.3 },
  { x0: -19.1, z0: 22.3, x1: -8.9, z1: 26.9 },
  { x0: -6.5, z0: 22.3, x1: 6.5, z1: 29.0 },
  { x0: 8.9, z0: 22.3, x1: 19.1, z1: 26.9 },
  { x0: -18.2, z0: -26.8, x1: -9.8, z1: -20.0 },
  { x0: 9.8, z0: -26.8, x1: 18.2, z1: -20.0 },
  { x0: 26.3, z0: -41.0, x1: 35.6, z1: -35.0 },

  // balustrades de l'escalier monumental (on reste dans le couloir monté)
  { x0: 4.3, z0: 50.3, x1: 5.5, z1: 60.2 },
  { x0: -5.5, z0: 50.3, x1: -4.3, z1: 60.2 },

  // clôture du sahn — porte centrale côté terrasse (au droit de l'escalier de
  // bois) ; les saillies des tours arrière ferment les extrémités du mur
  { x0: -9.8, z0: -24.3, x1: -2.9, z1: -23.7 },
  { x0: 2.9, z0: -24.3, x1: 9.8, z1: -23.7 },
  { x0: -24.2, z0: -24.3, x1: -18.2, z1: -23.7 },
  { x0: 18.2, z0: -24.3, x1: 24.2, z1: -23.7 },
  { x0: -24.6, z0: -49.3, x1: 24.6, z1: -48.7 },
  { x0: -24.6, z0: -49.3, x1: -23.8, z1: -23.7 },
  { x0: 23.8, z0: -49.3, x1: 24.6, z1: -23.7 },

  // talus de la plateforme (le « bourrelet » de l'ancienne version en dur)
  { x0: -37.4, z0: -52.2, x1: -35.9, z1: 52.2 },
  { x0: 35.9, z0: -52.2, x1: 37.4, z1: 52.2 },
  { x0: -37.4, z0: -52.2, x1: 37.4, z1: -50.9 },
  { x0: -37.4, z0: 50.9, x1: 37.4, z1: 52.2 },
];

/**
 * Hauteur du sol sous les pieds en (lx, lz). Toujours cohérente avec le
 * décor : −3 place, lissage 0→−3 sur l'escalier, 0 terrasse, −1,4 sahn.
 */
function mosqueGroundY(lx: number, lz: number): number {
  // couloir de descente de l'escalier de bois, du seuil de porte au sol du sahn
  if (Math.abs(lx) < 2.9 && lz <= -23.2 && lz >= -25.2) {
    return -1.4 * Math.min(1, (-23.2 - lz) / 2);
  }
  // cuvette du sahn
  if (Math.abs(lx) < 24 && lz < -24 && lz > -49) return -1.4;
  // escalier monumental : rampe continue entre place et portail
  if (Math.abs(lx) < 4.3 && lz > 50.8 && lz < 59.8) {
    return -3 + 3 * Math.min(1, Math.max(0, (59.8 - lz) / 9));
  }
  // table de la terrasse (intérieur de l'enceinte et bord pris sur la ville)
  if (Math.abs(lx) < 36.4 && Math.abs(lz) < 51.2) return 0;
  return -3;
}

/** Espace de marche de Djenné — instance partagée par buildMosque. */
export const mosqueWalk = makeWalkSpace({
  walls: mosqueWalls,
  groundY: mosqueGroundY,
  maxR: 235,
});

/** Compatibilité : la ville de Djenné pousse ses obstacles ici. */
export const cityObstacles = mosqueWalk.obstacles;

export const groundY = (lx: number, lz: number) => mosqueWalk.groundY(lx, lz);
export const stepWalk = (lx: number, lz: number, dx: number, dz: number) =>
  mosqueWalk.step(lx, lz, dx, dz);
export const unstick = (lx: number, lz: number) => mosqueWalk.unstick(lx, lz);
