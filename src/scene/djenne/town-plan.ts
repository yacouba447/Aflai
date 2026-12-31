import type { Pt } from "./plan";
import { rng } from "./torons";

/**
 * Plan de la ville autour de la mosquée : îlots, maisons, marché et
 * arbres. Données pures (sans three.js), partagées par la scène, les
 * collisions et le contrôle tools/djenne/check-walk.mjs.
 *
 * La trame (place à l'est, rues au ras de l'enceinte sur les trois autres
 * côtés, bâti continu à cours, ruelles étroites et sinueuses) est lue sur
 * les vues aériennes 2f3d9a7e et 3da166f2 et sur les vues de rue 3e2aebdf et
 * e4de095d. Le dessin de chaque maison est une RESTITUTION, pas un relevé.
 */

/** Espace public autour de l'enceinte : place (z > 40) et rues. */
export const OPEN = { x0: -55, x1: 58, z0: -52, z1: 106 };
export const TOWN_Y = -3;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Distance à l'espace public (0 dedans). */
export const outside = (x: number, z: number) => Math.hypot(Math.max(OPEN.x0 - x, 0, x - OPEN.x1), Math.max(OPEN.z0 - z, 0, z - OPEN.z1));

/** Les rues ne sont pas droites : la trame est tordue par un champ doux. */
function warp(x: number, z: number): Pt {
  const a = 1.3 + 5 * smooth(0, 70, outside(x, z));
  return [
    x + a * (0.6 * Math.sin(z * 0.041 + 1.3) + 0.4 * Math.sin(x * 0.027 + z * 0.083)),
    z + a * (0.6 * Math.sin(x * 0.037 + 4) + 0.4 * Math.sin(z * 0.031 - x * 0.076)),
  ];
}

/** Lisière irrégulière : Djenné est une ville-île. */
const edge = (x: number, z: number) => { const t = Math.atan2(z, x); return 222 + 20 * Math.sin(3 * t + 1) + 12 * Math.sin(7 * t); };

export interface Volume { q: Pt[]; h: number; base: number }
export interface Parcel {
  /** Coins, sens direct vu du dessus ; le côté 0→1 est la façade sur rue. */
  q: Pt[];
  /** Côtés donnant sur une rue. */
  open: boolean[];
  volumes: Volume[];
  h: number;
  upper: number; // hauteur de l'étage, 0 sans étage
  /** Distance à la place : règle le niveau de détail. */
  d: number;
  /** Façade à pilastres et pinacles, à la manière des grandes maisons. */
  noble: boolean;
  id: number;
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Point du quadrilatère : s le long de la façade, t vers le fond. */
export const inQuad = (q: Pt[], s: number, t: number): Pt => lerp(lerp(q[0], q[1], s), lerp(q[3], q[2], s), t);
const sub = (q: Pt[], s0: number, s1: number, t0: number, t1: number): Pt[] => [inQuad(q, s0, t0), inQuad(q, s1, t0), inQuad(q, s1, t1), inQuad(q, s0, t1)];

interface Rect { x0: number; z0: number; x1: number; z1: number }
/** Ruelles principales imposées : l'arrivée de la visite et trois passages. */
const FIRST_CUTS: [Rect, number][] = [
  [{ x0: -56, x1: 59, z0: OPEN.z1, z1: 262 }, 11],
  [{ x0: OPEN.x1, x1: 262, z0: -262, z1: 262 }, 24],
  [{ x0: -262, x1: OPEN.x0, z0: -262, z1: 262 }, 6],
  [{ x0: -52, x1: 56, z0: -262, z1: OPEN.z0 }, -8],
];

export const PARCELS: Parcel[] = [];
/** Terrains vagues laissés entre les maisons : on y plante des arbres. */
const LOTS: Pt[] = [];
{
  const r = rng(1240);
  const parcel = (b: Rect, open: boolean[]) => {
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    if (Math.max(w, d) > 15.5) {
      const t = 0.42 + r() * 0.16;
      // ordre des côtés : +z, +x, −z, −x
      if (w > d) {
        const m = b.x0 + w * t;
        parcel({ ...b, x1: m }, [open[0], false, open[2], open[3]]);
        parcel({ ...b, x0: m }, [open[0], open[1], open[2], false]);
      } else {
        const m = b.z0 + d * t;
        parcel({ ...b, z1: m }, [false, open[1], open[2], open[3]]);
        parcel({ ...b, z0: m }, [open[0], open[1], false, open[3]]);
      }
      return;
    }
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, rad = Math.hypot(cx, cz), lim = edge(cx, cz);
    if (rad > lim) return;
    const d0 = outside(cx, cz);
    if (r() < (rad > lim - 30 ? 0.3 : d0 > 14 ? 0.05 : 0)) { LOTS.push(warp(cx, cz)); return; }
    let q: Pt[] = [warp(b.x0, b.z1), warp(b.x1, b.z1), warp(b.x1, b.z0), warp(b.x0, b.z0)];
    // la façade est le côté ouvert le plus proche de la place
    let front = -1, near = Infinity;
    for (let i = 0; i < 4; i++) {
      if (!open[i]) continue;
      const m = lerp(q[i], q[(i + 1) % 4], 0.5), dm = outside(...m) + r() * 0.5;
      if (dm < near) { near = dm; front = i; }
    }
    if (front > 0) { q = [0, 1, 2, 3].map((i) => q[(i + front) % 4]); open = [0, 1, 2, 3].map((i) => open[(i + front) % 4]); }
    const h = 3.3 + r() * 0.8, upper = r() < (d0 < 26 ? 0.62 : 0.34) ? 2.7 + r() * 0.7 : 0;
    const volumes: Volume[] = [], add = (s0: number, s1: number, t0: number, t1: number, top: number, base = 0) => volumes.push({ q: sub(q, s0, s1, t0, t1), h: top, base });
    const kind = r();
    if (kind < 0.3) {
      add(0, 1, 0, 1, h);
      if (upper) add(r() < 0.5 ? 0 : 0.25, 1, 0, 0.5 + r() * 0.15, h + upper, h - 0.6);
    } else {
      // maison à cour : quatre ailes autour d'un vide
      const s0 = 0.26 + r() * 0.08, s1 = 0.68 + r() * 0.1, t0 = 0.36 + r() * 0.08, t1 = 0.74 + r() * 0.06;
      add(0, 1, 0, t0, upper ? h + upper : h);
      add(0, 1, t1, 1, h - 0.25);
      add(0, s0, t0 - 0.02, t1 + 0.02, h - 0.5);
      add(s1, 1, t0 - 0.02, t1 + 0.02, h - 0.12);
    }
    PARCELS.push({ q, open, volumes, h, upper, d: d0, noble: upper > 0 && d0 < 40 && r() < 0.45, id: PARCELS.length });
  };
  const block = (b: Rect, level: number, cut?: number) => {
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    if (cut === undefined && Math.max(w, d) < 33) { parcel(b, [true, true, true, true]); return; }
    const half = (level < 1 ? 5 : level < 3 ? 3.7 : 2.7) / 2;
    if (cut !== undefined ? w < 130 : w > d) {
      const m = cut ?? b.x0 + w * (0.4 + r() * 0.2);
      block({ ...b, x1: m - half }, level + 1); block({ ...b, x0: m + half }, level + 1);
    } else {
      const m = cut ?? b.z0 + d * (0.4 + r() * 0.2);
      block({ ...b, z1: m - half }, level + 1); block({ ...b, z0: m + half }, level + 1);
    }
  };
  for (const [rect, cut] of FIRST_CUTS) {
    // les bandes nord et sud passent devant les bandes est et ouest
    const gap = rect.x1 - rect.x0 < 130 ? 0 : 2.5;
    block({ ...rect, x0: rect.x0 + (rect.x0 > 0 ? gap : 0), x1: rect.x1 - (rect.x1 < 0 ? gap : 0) }, 0, cut);
  }
}

/** Découpage de l'espace public : rives nord et sud, quatre carrés de place. */
export const ZONES = 6;
export const zone = (x: number, z: number) => (z < 46 ? (x > 0 ? 4 : 5) : (x > 0 ? 1 : 0) + (z > 72 ? 2 : 0));

// ─── Marché ───
export interface Stall { x: number; z: number; w: number; d: number; rot: number; h: number; tarp: boolean; id: number }
export interface Tree { x: number; z: number; s: number; kind: number }

/** Bouquets au pied de l'enceinte et sur la place (26dea74d, 2f3d9a7e). */
export const TREES: Tree[] = [];
{
  const r = rng(77);
  for (const [x, z, s] of [
    [-24, 46.5, 1.15], [-31, 49, 1], [23, 47, 1.05], [34.5, 47.5, 1.2], [-47, 60, 1.1], [50, 71, 1.15], [-49, 88, 1.2],
    [47, 97, 1], [-24, 102, 1.1], [27, 101.5, 1.05], [51, 27, 1.1], [52, -14, 1], [-50.5, 22, 1.05], [-49.5, -30, 1.1], [22, -48, 1], [-30, -48.5, 1.1],
  ]) TREES.push({ x, z, s, kind: Math.floor(r() * 3) });
  for (const [x, z] of LOTS) if (r() < 0.75) TREES.push({ x, z, s: 0.75 + r() * 0.5, kind: Math.floor(r() * 3) });
}

/** L'axe de l'escalier, l'arrivée et les circulations restent dégagés. */
const lane = (x: number, z: number, m: number) =>
  Math.abs(x) < 7 + m || (x > 0 && x < 15 + m && z > 82 - m) || z > 101 - m;

export const STALLS: Stall[] = [];
{
  const r = rng(26);
  const put = (x: number, z: number, rot: number) => {
    const w = 2.8 + r() * 1.5, d = 2.3 + r() * 0.8;
    if (r() < 0.12) return;
    if (z > 40 && lane(x, z, w / 2)) return;
    if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) return;
    STALLS.push({ x, z, w, d, rot: rot + (r() - 0.5) * 0.16, h: 2.1 + r() * 0.45, tarp: r() < 0.78, id: STALLS.length });
  };
  // deux rangées se font face de part et d'autre d'une allée
  [53.5, 61, 68.5, 76.5, 84.5, 92.5].forEach((z, i) => {
    const rot = i % 2 ? Math.PI : 0;
    for (let x = 10; x < 47; x += 4.7 + r() * 1.3) put(x + r(), z + (r() - 0.5) * 1.2, rot);
    for (let x = -10; x > -44; x -= 4.7 + r() * 1.3) put(x - r(), z + (r() - 0.5) * 1.2, rot);
  });
  // rive nord, adossée aux maisons (fb8d2a47)
  for (let z = -40; z < 42; z += 5.6 + r() * 3) put(55 + r() * 0.4, z, -Math.PI / 2);
}

/** Maison (hauteur du toit) en ce point, −Infinity dans la rue. */
export const townSegs = () => {
  const out: { a: Pt; b: Pt; r: number; top?: number }[] = [];
  for (const p of PARCELS) p.q.forEach((a, i) => out.push({ a, b: p.q[(i + 1) % 4], r: 0.2, top: TOWN_Y + p.h + p.upper }));
  for (const s of STALLS) {
    const c = Math.cos(s.rot) * (s.w / 2 - 0.5), n = -Math.sin(s.rot) * (s.w / 2 - 0.5);
    out.push({ a: [s.x - c, s.z - n], b: [s.x + c, s.z + n], r: s.d / 2 - 0.25, top: TOWN_Y + 1 });
  }
  for (const t of TREES) out.push({ a: [t.x, t.z], b: [t.x, t.z], r: 0.35, top: TOWN_Y + 2 });
  return out;
};
