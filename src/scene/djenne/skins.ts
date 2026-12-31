import * as THREE from "three";
import { rng } from "./torons";

/**
 * Peaux du décor : bois, jute, toile, graines… Dessinées au chargement,
 * tuilables, rangées dans un seul tableau de textures. Elles ne portent que
 * des nuances : la couleur vient des sommets.
 */
export const SKIN = { dust: 0, wood: 1, jute: 2, tarp: 3, grain: 4, fruit: 5, basket: 6, print: 7, dots: 8, stripe: 9 } as const;
/** Côté de la tuile (m). */
export const SKIN_TILE = [0.9, 0.55, 0.12, 1.3, 0.11, 0.34, 0.24, 0.42, 0.3, 0.36];
/** À partir de là, ce sont des étoffes ; `tarp` en est une aussi. */

const S = 256;
type Draw = (g: CanvasRenderingContext2D, r: () => number) => void;

/** Répète un tracé sur les bords pour que la tuile se referme. */
const wrap = (x: number, y: number, m: number, f: (x: number, y: number) => void) => {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -m && x + dx < S + m && y + dy > -m && y + dy < S + m) f(x + dx, y + dy);
};
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
const speckle = (n: number, lo: number, hi: number, size: number, a: number): Draw => (g, r) => {
  for (let i = 0; i < n; i++) {
    const s = size * (0.4 + r());
    g.fillStyle = grey(lo + r() * (hi - lo), a);
    wrap(r() * S, r() * S, s, (x, y) => { g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.5), r() * 3, 0, 6.283); g.fill(); });
  }
};
/** Bille éclairée d'en haut, cernée d'ombre : tomates, oignons, mil. */
const beads = (n: number, size: number, flat: number): Draw => (g, r) => {
  g.fillStyle = grey(52); g.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) {
    const s = size * (0.75 + r() * 0.5), t = r() * 3, k = 0.82 + r() * 0.36;
    wrap(r() * S, r() * S, s * 1.3, (x, y) => {
      const f = g.createRadialGradient(x - s * 0.25, y - s * 0.3, s * 0.1, x, y, s);
      f.addColorStop(0, grey(Math.min(255, 214 * k))); f.addColorStop(0.65, grey(152 * k)); f.addColorStop(1, grey(70 * k));
      g.fillStyle = f; g.beginPath(); g.ellipse(x, y, s, s * flat, t, 0, 6.283); g.fill();
    });
  }
};
const weave = (n: number, dark: number): Draw => (g, r) => {
  const c = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const over = (i + j) % 2, v = 150 + r() * 36;
    const f = over ? g.createLinearGradient(i * c, 0, (i + 1) * c, 0) : g.createLinearGradient(0, j * c, 0, (j + 1) * c);
    f.addColorStop(0, grey(dark)); f.addColorStop(0.3, grey(v)); f.addColorStop(0.7, grey(v)); f.addColorStop(1, grey(dark));
    g.fillStyle = f; g.fillRect(i * c, j * c, c + 0.5, c + 0.5);
  }
};

const DRAW: Draw[] = [
  speckle(900, 110, 200, 7, 0.12),
  // bois : le fil suit u
  (g, r) => {
    for (let i = 0; i < 420; i++) {
      const y = r() * S, x = r() * S, l = 40 + r() * 200, bend = (r() - 0.5) * 5;
      g.strokeStyle = grey(r() < 0.55 ? 78 + r() * 40 : 170 + r() * 50, 0.32); g.lineWidth = 0.6 + r() * 2.2;
      wrap(x, y, 260, (a, b) => { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + l / 2, b + bend, a + l, b); g.stroke(); });
    }
    for (let i = 0; i < 9; i++) { // gerces
      g.strokeStyle = grey(34, 0.7); g.lineWidth = 1 + r();
      wrap(r() * S, r() * S, 120, (a, b) => { g.beginPath(); g.moveTo(a, b); g.lineTo(a + 40 + i * 7, b + 1.5); g.stroke(); });
    }
  },
  weave(16, 70),
  // toile : trame fine, plis, poussière, reprises
  (g, r) => {
    for (let i = 0; i < S; i += 4) { g.fillStyle = grey(i % 8 ? 128 : 170, 0.16); g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); }
    for (let i = 0; i < 26; i++) {
      const l = 50 + r() * 120, a = r() * 6.283, v = r() < 0.5 ? 110 : 205;
      g.strokeStyle = grey(v, 0.13); g.lineWidth = 2 + r() * 6;
      wrap(r() * S, r() * S, 170, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); });
    }
    speckle(46, 90, 220, 22, 0.1)(g, r);
  },
  beads(1500, 6, 0.7),
  beads(150, 21, 0.92),
  weave(8, 46),
  // cotonnades : motif clair sur fond de couleur
  (g, r) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32, y = j * 64 + 32 + (i % 2) * 32;
      wrap(x, y, 40, (a, b) => {
        g.lineWidth = 6; g.strokeStyle = grey(245); g.beginPath(); g.arc(a, b, 21, 0.4, 5.6); g.stroke();
        g.fillStyle = grey(60); g.beginPath(); g.arc(a, b, 9, 0, 6.283); g.fill();
      });
    }
    speckle(200, 100, 200, 4, 0.12)(g, r);
  },
  (g, r) => {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const c = S / 6;
      g.fillStyle = grey((i + j) % 2 ? 248 : 66); g.beginPath(); g.ellipse((i + 0.5) * c, (j + 0.5) * c, 9 + r() * 2, 12, 0.7, 0, 6.283); g.fill();
    }
  },
  (g, r) => {
    let y = 0;
    while (y < S) { const h = 5 + r() * 22; g.fillStyle = grey(r() < 0.4 ? 232 : 90 + r() * 90); g.fillRect(0, y, S, h); y += h; }
    for (let i = 0; i < S; i += 3) { g.fillStyle = grey(120, 0.18); g.fillRect(i, 0, 1, S); }
  },
];

export function skinTexture(): THREE.DataArrayTexture {
  const c = document.createElement("canvas"), data = new Uint8Array(S * S * 4 * DRAW.length);
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  DRAW.forEach((draw, i) => {
    g.fillStyle = grey(152); g.fillRect(0, 0, S, S);
    draw(g, rng(700 + i));
    data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  const t = new THREE.DataArrayTexture(data, S, S, DRAW.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
