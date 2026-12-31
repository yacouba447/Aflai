import { FACADE_COLUMNS, H, HALL, STAIR_TOWERS, TOWERS, type Pt } from "./plan";

/** Un faisceau de palmier : point d'ancrage, direction sortante, longueur. */
export interface Toron { p: [number, number, number]; d: [number, number, number]; len: number }

/** Aléa déterministe : le monument est le même à chaque visite. */
export function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Implantation des torons, lue sur les photos de face (d3f2c3c8, 33179580)
 * et sur le scan (vue 01) : la tour centrale en porte de bas en haut, les
 * tours latérales seulement au-dessus de ~4,5 m.
 */
export function layTorons(): Toron[] {
  const r = rng(1907);
  const out: Toron[] = [];
  const add = (x: number, y: number, z: number, dx: number, dz: number, len: number) => {
    const tilt = (r() - 0.5) * 0.12;
    out.push({ p: [x - dx * 0.25, y, z - dz * 0.25], d: [dx, tilt, dz], len: len * (0.85 + r() * 0.3) + 0.25 });
  };

  for (const t of TOWERS) {
    const h = t.central ? H.towerC : H.towerS;
    // mêmes fruits que le modèle (tools/djenne/parts.mjs)
    const k = (y: number, a: number, b: number, c: number) => (y < h / 2 ? a + ((b - a) * y) / (h / 2) : b + ((c - b) * (y - h / 2)) / (h / 2));
    const hw = (y: number) => (t.w / 2) * k(y, 1, 0.93, 0.8);
    const front = (y: number) => t.z1 - k(y, 0, 0.22, 0.55);
    const y0 = t.central ? 1.5 : 4.7, rows = t.central ? 10 : 7;
    const cols = t.central ? 5 : 4;
    for (let i = 0; i < rows; i++) {
      const y = y0 + ((h - 0.9 - y0) * i) / (rows - 1);
      const w = hw(y);
      for (let c = 0; c < cols; c++) {
        const u = -1 + (2 * (c + 0.5)) / cols;
        if (t.central && y < 7.2 && Math.abs(u) < 0.3) continue; // niche ogivale
        add(t.x + u * w * 0.94 + (r() - 0.5) * 0.08, y + (r() - 0.5) * 0.1, front(y), 0, 1, 0.5);
      }
      if (y > 3) for (const s of [-1, 1]) for (const f of [0.25, 0.7]) {
        add(t.x + s * w, y, t.z0 + (front(y) - t.z0) * f + 0.3, s, 0, 0.62);
      }
    }
    // traverses des fuseaux
    const zc = (t.z0 + t.z1 - 0.55) / 2, base = h + (t.central ? 2.0 : 1.25), sh = t.central ? 3.7 : 3.5;
    for (let i = 0; i < 3; i++) {
      const y = base + sh * (0.24 + i * 0.2);
      const rad = 0.72 - i * 0.17;
      for (let q = 0; q < 4; q++) add(t.x + Math.cos((q * Math.PI) / 2) * rad, y, zc + Math.sin((q * Math.PI) / 2) * rad, Math.round(Math.cos((q * Math.PI) / 2)), Math.round(Math.sin((q * Math.PI) / 2)), 0.42);
    }
  }

  // colonnes engagées de la façade : cinq rangs
  for (const [x, z] of FACADE_COLUMNS) {
    for (const y of [4.2, 5.4, 6.6, 7.8, 8.9]) add(x, y + (r() - 0.5) * 0.12, z + 0.52, 0, 1, 0.38);
  }
  // piliers d'angle, hérissés sur leurs deux faces libres
  for (const [c, s] of [[HALL.ne, 1], [HALL.se, -1]] as [Pt, number][]) {
    for (let y = 2.6; y < 11; y += 1.05) {
      add(c[0] + s * 0.9, y, c[1] + 0.2, s, 0, 0.5);
      add(c[0] + s * 0.1, y + 0.5, c[1] + 0.95, 0, 1, 0.5);
    }
  }
  // flancs nord et sud : deux rangs hauts
  const row = (a: Pt, b: Pt, s: number, t0: number, t1: number, ys: number[], n: number, off: number) => {
    for (const y of ys) for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * (i + 0.5)) / n;
      add(a[0] + (b[0] - a[0]) * t + s * off, y, a[1] + (b[1] - a[1]) * t, s, 0, 0.55);
    }
  };
  row(HALL.ne, HALL.nw, 1, 0.03, 0.3, [7.2, 8.6], 7, -0.18);
  row(HALL.ne, HALL.nw, 1, 0.56, 0.74, [7.2, 8.6], 5, -0.18);
  row(HALL.se, HALL.sw, -1, 0.03, 0.72, [7.2, 8.6], 15, -0.18);
  // tours d'escalier : rangs sur la face libre et la face est
  for (const t of STAIR_TOWERS) {
    const s = t.id === "stair_n" ? 1 : -1;
    const xs = t.pts.map((p) => p[0]), zs = t.pts.map((p) => p[1]);
    const xo = s > 0 ? Math.max(...xs) : Math.min(...xs), zf = Math.max(...zs);
    for (let y = 5; y < 11; y += 1.15) {
      for (let i = 0; i < 4; i++) add(xo - s * (0.12 + y * 0.022), y, Math.min(...zs) + 0.8 + i * 1.1, s, 0, 0.5);
      for (let i = 0; i < 3; i++) add(xo - s * (0.9 + i * 1.3), y, zf - 0.08 - y * 0.02, 0, 1, 0.5);
    }
  }
  return out;
}
