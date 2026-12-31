import * as THREE from "three";
import type { Pt } from "./plan";
import { SKIN, SKIN_TILE } from "./skins";

export type V3 = [number, number, number];
/** Couleur sRGB → composantes linéaires pour les sommets. */
export const rgb = (hex: number, k = 1): V3 => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/** Étoffe ou peinture vécue : soleil et poussière en mangent l'éclat. */
export const worn = (hex: number, k = 1): V3 => {
  const c = rgb(hex), l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, dust = [0.42, 0.33, 0.23];
  return c.map((v, i) => ((v * 0.62 + l * 0.38) * 0.84 + dust[i] * 0.09) * k) as V3;
};

/** Bruit doux et déterministe, amplitude ~1. */
export const wobble = (x: number, y: number, z: number) =>
  0.5 * Math.sin(x * 0.9 + z * 0.55 + y * 0.4) + 0.3 * Math.sin(x * 1.7 - z * 2.1 + y * 1.3) + 0.2 * Math.sin(z * 3.3 + x * 2.6 - y * 2.2);

/** Petit atelier : on empile des formes, on rend une seule géométrie. */
export class Shape {
  private pos: number[] = [];
  private col: number[] = [];
  private ext: number[] = [];
  private idx: number[] = [];
  color: number[] = [1, 1, 1, 1];
  extra: number[] = [];
  /** Paires de sommets jumeaux : la couture d'un tour ne doit pas se voir. */
  private seams: [number, number][] = [];
  private layer = 0;
  /** Lumière du ciel reçue en ce point (0 → 1), rangée dans l'alpha. */
  shade?: (x: number, y: number, z: number) => number;

  /** `extraName` : « skin » (peau du décor), sinon un vec3 fourni par `extra`. */
  constructor(private extraName = "") {}
  get empty() { return !this.idx.length; }

  paint(c: V3) { this.color = [...c, 1]; return this; }
  /** Peau des formes suivantes. */
  skin(name: keyof typeof SKIN) { this.layer = SKIN[name]; return this; }
  /** u, v : mètres le long de la forme. */
  v(x: number, y: number, z: number, u = x + z, v = y): number {
    this.pos.push(x, y, z);
    this.col.push(...this.color);
    if (this.shade) this.col[this.col.length - 1] = this.shade(x, y, z);
    if (this.extraName === "skin") this.ext.push(u / SKIN_TILE[this.layer], v / SKIN_TILE[this.layer], this.layer);
    else if (this.extraName) this.ext.push(...this.extra);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }

  /** Nappe entre des anneaux fermés (ou des files ouvertes) de même taille. */
  loft(rows: V3[][], o: { closed?: boolean; cap?: boolean; colors?: number[][] } = {}) {
    const closed = o.closed ?? true, twin = closed && this.extraName === "skin";
    if (twin) rows = rows.map((row) => [...row, row[0]]);
    const n = rows[0].length, gap = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    // u suit l'anneau le plus large, en un nombre entier de tuiles
    let around: number[] = [], deep = 0;
    if (this.extraName === "skin") {
      for (const row of rows) { const arc = [0]; for (let i = 1; i < n; i++) arc.push(arc[i - 1] + gap(row[i - 1], row[i])); if (arc[n - 1] > (around[n - 1] ?? -1)) around = arc; }
      const L = around[n - 1], tile = SKIN_TILE[this.layer], k = twin && L ? (Math.max(1, Math.round(L / tile)) * tile) / L : 1;
      around = around.map((a) => a * k);
    }
    const ids = rows.map((row, j) => {
      if (o.colors) this.color = o.colors[j];
      if (j) deep += gap(rows[j - 1][0], row[0]);
      const r = row.map((p, i) => (this.layer === SKIN.wood ? this.v(...p, deep, around[i]) : this.v(...p, around[i], deep)));
      if (twin) this.seams.push([r[0], r[n - 1]]);
      return r;
    });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < (closed && !twin ? n : n - 1); i++) {
      const a = ids[j][i], b = ids[j][(i + 1) % n], c = ids[j + 1][(i + 1) % n], d = ids[j + 1][i];
      this.tri(a, b, c); this.tri(a, c, d);
    }
    if (o.cap) {
      const top = rows[rows.length - 1], m = top.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
      const c = this.v(m[0], m[1], m[2], around[n >> 1], deep + 0.1), last = ids[ids.length - 1];
      for (let i = 0; i < (twin ? n - 1 : n); i++) this.tri(last[i], last[(i + 1) % n], c);
    }
  }

  /** Solide de révolution (ellipses) : lignes [y, rx, rz, dz]. */
  turn(x: number, z: number, rows: [number, number, number?, number?][], seg = 8, cap = true, ripple = 0) {
    this.loft(rows.map(([y, rx, rz = rx, dz = 0]) => Array.from({ length: seg }, (_, i): V3 => {
      const a = (-i / seg) * Math.PI * 2, k = 1 + ripple * Math.sin(a * 5) * Math.max(0, 1 - y);
      return [x + Math.cos(a) * rx * k, y, z + dz + Math.sin(a) * rz * k];
    })), { cap });
  }

  /** Tige de a à b. */
  tube(a: V3, b: V3, r0: number, r1 = r0, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u);
    const ring = (p: V3, r: number) => Array.from({ length: seg }, (_, i): V3 => {
      const t = (i / seg) * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r;
      return [p[0] + u.x * c + w.x * s, p[1] + u.y * c + w.y * s, p[2] + u.z * c + w.z * s];
    });
    this.loft([ring(a, r0), ring(b, r1)], { cap: true });
  }

  /** Boîte orientée : centre, demi-côtés, lacet (local +z → sin, cos). */
  box([x, y, z]: V3, [a, b, c]: V3, yaw = 0) {
    const s = Math.sin(yaw), k = Math.cos(yaw);
    const p = (i: number, j: number, l: number): V3 => [x + i * a * k + l * c * s, y + j * b, z - i * a * s + l * c * k];
    // le fil du bois suit le plus long côté
    const face = (q: V3[]) => {
      const w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), h = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1], q[2][2] - q[1][2]);
      const [m, n, o, r] = q.map((e, i) => { const s = x + (i % 3 ? w : 0), t = z + (i > 1 ? h : 0); return this.v(...e, ...((w > h ? [s, t] : [t, s]) as [number, number])); });
      this.tri(m, n, o); this.tri(m, o, r);
    };
    face([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)]);
    face([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)]);
    face([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)]);
    face([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)]);
    face([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)]);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 4));
    if (this.extraName) g.setAttribute(this.extraName, new THREE.Float32BufferAttribute(this.ext, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const N = g.getAttribute("normal"), p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const [a, b] of this.seams) {
      p.fromBufferAttribute(N, a).add(q.fromBufferAttribute(N, b)).normalize();
      N.setXYZ(a, p.x, p.y, p.z); N.setXYZ(b, p.x, p.y, p.z);
    }
    return g;
  }
}

/** Contour d'un quadrilatère aux angles usés : point et normale sortante. */
export function contour(q: Pt[], round: number, step: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  q.forEach((a, i) => {
    const z = q[(i + 3) % 4], b = q[(i + 1) % 4];
    const Lp = Math.hypot(a[0] - z[0], a[1] - z[1]) || 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const px = (a[0] - z[0]) / Lp, pz = (a[1] - z[1]) / Lp, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    const c = Math.min(round, L / 4, Lp / 4);
    out.push([a[0] - px * c, a[1] - pz * c, -pz, px]);
    if (step) {
      const nx = -pz - tz, nz = px + tx, k = Math.hypot(nx, nz) || 1;
      out.push([a[0] - (nx / k) * c * 0.42, a[1] - (nz / k) * c * 0.42, nx / k, nz / k]);
    }
    out.push([a[0] + tx * c, a[1] + tz * c, -tz, tx]);
    const n = step ? Math.floor((L - 2 * c) / step) : 0;
    for (let j = 1; j < n; j++) { const s = c + ((L - 2 * c) * j) / n; out.push([a[0] + tx * s, a[1] + tz * s, -tz, tx]); }
  });
  return out;
}
