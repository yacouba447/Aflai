import * as THREE from "three";
import { surfaceMaterial, propMaterial, type BancoMaps, type LightUniforms } from "./material";
import type { Pt } from "./plan";
import { Shape, contour, rgb, wobble, type V3 } from "./shape";
import { outside, PARCELS, TOWN_Y, type Parcel } from "./town-plan";
import { rng } from "./torons";
import { standalone } from "../device";

/**
 * La ville de terre : maisons mitoyennes à cour, murs épais aux arêtes
 * usées, acrotères, gargouilles, portes et fenêtres de bois. Tout est fondu
 * par secteur : une trentaine d'appels de dessin pour 800 maisons.
 */

const enc = (sky: number, bounce: number) => [Math.sqrt(sky), Math.sqrt(bounce), Math.sqrt(bounce), Math.sqrt(bounce)];
const WOOD = [0x5f4c3a, 0x6c5846, 0x4a3a2c, 0x3f5a52, 0x4d6470].map((c) => rgb(c));
const DARK = rgb(0x1c130c), FRAME = rgb(0x75624e), CLAY = rgb(0x8f7154);

/** Un corps de bâtiment : murs évasés au pied, acrotère arrondi, terrasse. */
function mass(s: Shape, q: Pt[], y0: number, y1: number, near: boolean) {
  const ring = contour(q, near ? 0.32 : 0.25, near ? 2.3 : 0), h = y1 - y0;
  // [décalage vers l'extérieur, hauteur, ciel vu, soleil renvoyé]
  const rows = near
    ? [[0.16, 0, 0.34, 0.3], [0.05, 0.5, 0.42, 0.34], [0, h * 0.55, 0.56, 0.3], [-0.05, h - 0.16, 0.74, 0.22], [-0.16, h, 0.95, 0.1], [-0.33, h - 0.07, 0.95, 0.1], [-0.4, h - 0.5, 0.8, 0.16]]
    : [[0.1, 0, 0.36, 0.3], [-0.05, h - 0.1, 0.72, 0.24], [-0.2, h, 0.95, 0.1], [-0.38, h - 0.45, 0.85, 0.14]];
  s.loft(
    rows.map(([off, y], j) => ring.map(([x, z, nx, nz]): V3 => {
      const n = near ? wobble(x, y0 + y, z) : 0, top = j >= rows.length - 3;
      const o = off + n * 0.07;
      return [x + nx * o, y0 + y + (top && j < rows.length - 1 ? n * 0.07 : 0), z + nz * o];
    })),
    { cap: true, colors: rows.map((r) => enc(r[2], r[3])) }
  );
}

/** Repère d'un mur : point à s mètres, à la hauteur y, en saillie de o. */
function wallFrame(a: Pt, b: Pt) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  return { L, yaw: Math.atan2(-tz, tx), at: (s: number, y: number, o: number): V3 => [a[0] + tx * s - tz * o, y, a[1] + tz * s + tx * o] };
}
type Wall = ReturnType<typeof wallFrame>;

function door(w: Shape, f: Wall, s: number, r: () => number, near: boolean) {
  const y = TOWN_Y, hw = 0.52 + r() * 0.12, h = 1.95 + r() * 0.2, wood = WOOD[Math.floor(r() * WOOD.length)];
  w.paint(FRAME);
  w.box(f.at(s, y + h + 0.08, 0.1), [hw + 0.22, 0.09, 0.14], f.yaw);
  for (const k of [-1, 1]) w.box(f.at(s + k * (hw + 0.06), y + h / 2, 0.09), [0.07, h / 2, 0.1], f.yaw);
  w.paint(wood);
  w.box(f.at(s, y + h / 2, 0.06), [hw, h / 2, 0.07], f.yaw);
  if (!near) return;
  w.paint([wood[0] * 0.6, wood[1] * 0.6, wood[2] * 0.6]);
  for (const k of [-0.5, 0, 0.5]) w.box(f.at(s + k * hw, y + h / 2, 0.075), [0.012, h / 2, 0.07], f.yaw);
  for (const k of [0.25, 0.78]) w.box(f.at(s, y + h * k, 0.1), [hw, 0.05, 0.06], f.yaw);
}

/** Fenêtre à claire-voie, comme les menuiseries « marocaines » de Djenné. */
function window_(w: Shape, f: Wall, s: number, y: number, hw: number, hh: number, near: boolean, lit: boolean) {
  w.color = [...DARK, lit ? 0 : 1];
  w.box(f.at(s, y, 0.03), [hw, hh, 0.07], f.yaw);
  if (!near) { w.paint(FRAME); w.box(f.at(s, y - hh, 0.08), [hw + 0.08, 0.05, 0.08], f.yaw); return; }
  w.paint(FRAME);
  for (const k of [-1, 1]) {
    w.box(f.at(s + k * hw, y, 0.07), [0.05, hh + 0.05, 0.08], f.yaw);
    w.box(f.at(s, y + k * hh, 0.07), [hw + 0.08, 0.05, 0.08], f.yaw);
  }
  for (const k of [-0.5, 0, 0.5]) w.box(f.at(s + k * hw, y, 0.08), [0.02, hh, 0.04], f.yaw);
  for (const k of [-0.33, 0.33]) w.box(f.at(s, y + k * hh, 0.08), [hw, 0.02, 0.04], f.yaw);
}

/** Façade à pilastres et pinacles des grandes maisons de la place. */
function nobleFront(m: Shape, f: Wall, h: number) {
  const n = Math.max(3, Math.round(f.L / 2.1)), y = TOWN_Y;
  for (let i = 0; i <= n; i++) {
    const s = 0.4 + ((f.L - 0.8) * i) / n, [x, , z] = f.at(s, 0, 0.1), tall = i % 2 ? 0.75 : 1.25;
    const rows: [number, number, number][] = [[y, 0.3, 0.36], [y + 0.5, 0.24, 0.42], [y + h * 0.6, 0.22, 0.6], [y + h, 0.2, 0.9], [y + h + tall * 0.6, 0.15, 0.95], [y + h + tall, 0.05, 0.95]];
    m.loft(rows.map(([yy, r]) => Array.from({ length: 7 }, (_, k): V3 => { const a = (-k / 7) * 6.2832; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; })), { cap: true, colors: rows.map((r) => enc(r[2], 0.24)) });
  }
  // bandeau d'étage
  m.color = enc(0.6, 0.3);
  m.box(f.at(f.L / 2, y + h * 0.56, 0.05), [f.L / 2 - 0.3, 0.1, 0.14], f.yaw);
}

function house(p: Parcel, m: Shape, w: Shape) {
  const r = rng(9000 + p.id), near = p.d < 46, y = TOWN_Y;
  // du gris du crépi ancien à l'ocre du crépi frais
  const v = 0.84 + r() * 0.26, warm = r();
  m.extra = [v * (0.98 + warm * 0.06), v * (0.95 - warm * 0.03), v * (0.92 - warm * 0.16)];
  for (const b of p.volumes) mass(m, b.q, y + b.base, y + b.h, near);

  p.open.forEach((open, i) => {
    const f = wallFrame(p.q[i], p.q[(i + 1) % 4]);
    // l'étage n'occupe que la façade ; ailleurs le mur est bas
    const h = i === 0 && p.upper ? p.h + p.upper : p.h - (i === 0 ? 0 : 0.5);
    if (!open) return;
    if (i === 0) {
      const s = f.L * (0.3 + r() * 0.4);
      if (p.noble) nobleFront(m, f, h);
      door(w, f, p.noble ? f.L / 2 : s, r, near);
      if (p.upper) {
        const n = f.L > 9 ? 3 : 2;
        for (let k = 0; k < n; k++) window_(w, f, (f.L * (k + 0.5)) / n, y + p.h + p.upper * 0.42, k === 1 && n === 3 ? 0.52 : 0.34, k === 1 && n === 3 ? 0.62 : 0.42, near, r() < 0.4);
      } else if (r() < 0.6) window_(w, f, s > f.L / 2 ? s - 2.4 : s + 2.4, y + 1.95, 0.26, 0.32, near, r() < 0.4);
    } else if (r() < 0.5) window_(w, f, f.L * (0.25 + r() * 0.5), y + 2.1, 0.22, 0.28, near, r() < 0.4);
    // gargouilles : elles rejettent la pluie loin du mur (e4de095d)
    w.paint(CLAY).skin("dust");
    for (let s = 1.4 + r() * 1.5; s < f.L - 1; s += near ? 2.6 + r() * 1.6 : 5 + r() * 2) {
      const l = 0.6 + r() * 0.35;
      w.tube(f.at(s, y + h - 0.5, -0.25), f.at(s + (r() - 0.5) * 0.1, y + h - 0.6, l), 0.075, 0.07, near ? 6 : 4);
    }
    w.skin("wood");
    // quelques bouts de solives
    if (near && i === 0 && r() < 0.5) {
      w.paint(FRAME);
      for (let s = 0.9; s < f.L - 0.6; s += 0.95) w.tube(f.at(s, y + p.h - 0.72, -0.2), f.at(s, y + p.h - 0.72, 0.3 + r() * 0.12), 0.05, 0.05, 5);
    }
  });
  // banquette de terre au pied de la façade
  if (near && r() < 0.55) {
    const f = wallFrame(p.q[0], p.q[1]);
    m.color = enc(0.6, 0.3);
    m.box(f.at(f.L * (r() < 0.5 ? 0.18 : 0.82), y + 0.2, 0.3), [f.L * 0.13, 0.21, 0.24], f.yaw);
  }
}

/** Sol : terre battue en ville, plaine du Bani et ses eaux au-delà. */
function ground(): THREE.BufferGeometry {
  const line: number[] = [];
  for (let a = 0, d = 4; a < 2700; a += d) { line.push(a); if (a > 240) d *= 1.27; }
  const axis = [...line.slice(1).reverse().map((a) => -a), ...line], n = axis.length;
  const s = new Shape("tint");
  for (const z of axis) for (const x of axis) {
    const rad = Math.hypot(x, z), d = outside(x, z), t = Math.atan2(z, x);
    const plain = THREE.MathUtils.smoothstep(rad, 225 + 14 * Math.sin(3 * t + 1), 290);
    const patch = wobble(x * 0.021, 0, z * 0.021), wet = THREE.MathUtils.smoothstep(wobble(x * 0.0045 + 2, 1, z * 0.0062), 0.12, 0.3) * plain * THREE.MathUtils.smoothstep(rad, 330, 460);
    const worn = 0.06 * wobble(x * 0.09, 0, z * 0.09) - 0.05 * wobble(x * 0.31, 2, z * 0.27);
    let c: V3 = [1.0 + worn, 0.95 + worn, 0.88 + worn];
    const field: V3 = patch > 0.05 ? [0.62, 0.72, 0.4] : [0.92, 0.88, 0.66];
    c = c.map((a, i) => { const b = a + (field[i] - a) * plain; return b + ([0.62, 0.8, 0.95][i] - b) * wet; }) as V3;
    s.color = enc(d > 1 && !plain ? 0.62 : 1, d > 1 && !plain ? 0.2 : 0.02);
    s.extra = c;
    s.v(x, TOWN_Y, z);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i;
    s.tri(a, a + n, a + n + 1); s.tri(a, a + n + 1, a + 1);
  }
  return s.build();
}

export function buildTown(maps: BancoMaps, skins: THREE.Texture, light: LightUniforms, toLocal: THREE.Matrix3, aisles: number[]): THREE.Group {
  const g = new THREE.Group();
  g.name = "ville";
  const mud = surfaceMaterial("ville", maps, light, toLocal, aisles), wood = propMaterial(light, skins, {}, true);
  const sectors = new Map<string, [Shape, Shape]>();
  for (const p of PARCELS) {
    if (standalone && p.d > 62) continue; // la brume les cache
    const [x, z] = p.q[0], k = `${Math.floor((Math.atan2(z, x) / Math.PI + 1) * 5)}/${Math.hypot(x, z) < 130 ? 0 : 1}`;
    let s = sectors.get(k);
    if (!s) sectors.set(k, (s = [new Shape("tint"), new Shape("skin").skin("wood")]));
    house(p, ...s);
  }
  for (const [m, w] of sectors.values()) {
    for (const [s, mat] of [[m, mud], [w, wood]] as const) {
      if (s.empty) continue;
      const mesh = new THREE.Mesh(s.build(), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
  }
  const floor = new THREE.Mesh(ground(), surfaceMaterial("terrain", maps, light, toLocal, aisles));
  floor.receiveShadow = true;
  g.add(floor);
  return g;
}
