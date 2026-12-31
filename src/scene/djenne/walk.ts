import {
  ARCADES, COURT, COURT_OPENINGS, ENCLOSURE, GALLERY_OUT, H, HALL, LOW_WALLS, NORTH_OPENINGS, PILLAR_T,
  PLATFORM, PORCH, PORCH_BAYS, SOUTH_OPENINGS, STAIRS, STAIR_TOWERS, TOMB, TOWERS, WALL_T, type Opening, type Pt,
} from "./plan";
import { townSegs } from "./town-plan";
import { makeWalkSpace, type WallBox, type WallSeg } from "../walk";

/** Collisions et sol de Djenné, tirés du même plan que le modèle 3D. */

const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const segs: WallSeg[] = [];
const seg = (a: Pt, b: Pt, r: number, top?: number) => segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, top });

/** Mur de a à b, décalé de `inset` vers `inner`, ouvert au droit des portes. */
function wall(a: Pt, b: Pt, inner: Pt, thick: number, doors: Pt[], width: number) {
  const L = dist(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  let mx = -uz, mz = ux;
  if (mx * (inner[0] - a[0]) + mz * (inner[1] - a[1]) < 0) { mx = -mx; mz = -mz; }
  const r = thick / 2;
  const at = (s: number): Pt => [a[0] + ux * s + mx * r, a[1] + uz * s + mz * r];
  const cuts = doors.map((d) => (d[0] - a[0]) * ux + (d[1] - a[1]) * uz).sort((p, q) => p - q);
  let from = 0;
  for (const c of cuts) {
    // la capsule déborde de son rayon : on la raccourcit d'autant
    seg(at(from), at(Math.max(from, c - width / 2 - r)), r);
    from = c + width / 2 + r;
  }
  seg(at(from), at(L), r);
}
const doorsOf = (o: Opening[]) => o.filter((x) => x.sill === 0).map((x) => x.at);
const hallC: Pt = [0, 8];
const courtC: Pt = [(COURT[0][0] + COURT[2][0]) / 2, (COURT[0][1] + COURT[2][1]) / 2];

const bays = PORCH_BAYS.map((t) => mix(PORCH.a, PORCH.b, t));
wall(HALL.ne, HALL.se, hallC, WALL_T, [], 0);
wall(HALL.ne, HALL.nw, hallC, WALL_T, [...doorsOf(NORTH_OPENINGS), ...bays], 1.6);
wall(HALL.se, HALL.sw, hallC, WALL_T, doorsOf(SOUTH_OPENINGS), 1.6);
wall(HALL.nw, HALL.sw, hallC, WALL_T, doorsOf(COURT_OPENINGS), 1.7);
// jambages du porche nord
for (const t of [0.02, (PORCH_BAYS[0] + PORCH_BAYS[1]) / 2, 0.9]) {
  const p = mix(PORCH.a, PORCH.b, t);
  seg([p[0] - 0.4, p[1]], [p[0] - PORCH.depth, p[1]], 0.35);
}
// galeries et cour (galeries fermées à la visite : intérieur non documenté)
wall(GALLERY_OUT[0], GALLERY_OUT[1], courtC, 0.95, [], 0);
wall(GALLERY_OUT[1], GALLERY_OUT[2], courtC, 0.95, [], 0);
wall(GALLERY_OUT[2], GALLERY_OUT[3], courtC, 0.95, [], 0);
for (const [a, b] of [[COURT[0], COURT[3]], [COURT[3], COURT[2]], [COURT[2], COURT[1]]]) seg(a, b, 0.4);
for (const t of STAIR_TOWERS) t.pts.forEach((p, i) => seg(p, t.pts[(i + 1) % 4], 0.15));
TOMB.forEach((p, i) => seg(p, TOMB[(i + 1) % 4], 0.45, 1.6));
for (const [a, b] of LOW_WALLS) seg(a, b, 0.5, 1.2);
// enceinte : bourrelet infranchissable, ouvert aux escaliers
for (const line of ENCLOSURE) for (let i = 0; i < line.length - 1; i++) seg(line[i], line[i + 1], 0.55, H.enclosure);

const boxes: WallBox[] = TOWERS.map((t) => ({ x0: t.x - t.w / 2, z0: t.z0, x1: t.x + t.w / 2, z1: t.z1 }));
for (const row of ARCADES) for (const [x0, x1] of row.pillars) {
  boxes.push({ x0, x1, z0: row.z - PILLAR_T / 2, z1: row.z + PILLAR_T / 2 });
}

// escaliers : repère (le long de la descente, en travers)
const stairs = STAIRS.map((s) => {
  const L = Math.hypot(...s.dir), u: Pt = [s.dir[0] / L, s.dir[1] / L], v: Pt = [-u[1], u[0]];
  const q = (a: number, b: number): Pt => [s.at[0] + u[0] * a + v[0] * b, s.at[1] + u[1] * a + v[1] * b];
  for (const g of [-1, 1]) seg(q(0, g * (s.w / 2 + 0.38)), q(s.run - 0.3, g * (s.w / 2 + 0.38)), 0.38, 1.6);
  return { s, u, v };
});

// ville, marché, arbres
for (const t of townSegs()) seg(t.a, t.b, t.r, t.top);

function inPlatform(x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = PLATFORM.length - 1; i < PLATFORM.length; j = i++) {
    const [xi, zi] = PLATFORM[i], [xj, zj] = PLATFORM[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function groundY(x: number, z: number): number {
  for (const { s, u, v } of stairs) {
    const dx = x - s.at[0], dz = z - s.at[1];
    const a = dx * u[0] + dz * u[1], b = dx * v[0] + dz * v[1];
    if (Math.abs(b) < s.w / 2 + 0.5 && a > -0.4 && a < s.run + 0.2) return -3 * Math.min(1, Math.max(0, a / s.run));
  }
  return inPlatform(x, z) ? 0 : -3;
}

/** 1 au cœur de la salle, 0 dehors : pilote l'adaptation de l'œil. */
export function indoors(x: number, z: number): number {
  const t = (HALL.ne[1] - z) / (HALL.ne[1] - HALL.nw[1]);
  if (t < 0 || t > 1) return 0;
  const xN = HALL.ne[0] + (HALL.nw[0] - HALL.ne[0]) * t, xS = HALL.se[0] + (HALL.sw[0] - HALL.se[0]) * t;
  const d = Math.min(xN - x, x - xS, z - HALL.nw[1], HALL.ne[1] - z);
  return Math.min(1, Math.max(0, d / 2.5));
}

export const djenneWalk = makeWalkSpace({ walls: boxes, segs, groundY, maxR: 262 });
