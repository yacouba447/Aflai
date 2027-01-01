import * as THREE from "three";
import { propMaterial, type LightUniforms } from "./material";
import { Shape, rgb, worn, type V3 } from "./shape";
import { STALLS, TOWN_Y, zone, ZONES, type Stall } from "./town-plan";
import { rng } from "./torons";
import { standalone } from "../device";

/**
 * Marché du lundi (26dea74d, 755c0870, fb8d2a47) : bâches bleu-gris tendues
 * sur des perches, nattes, sacs, bassines, ballots d'étoffes.
 */
const TARPS = [0x7488a0, 0x93a9bb, 0x5a7088, 0x5f6a74, 0x3e464f, 0xb4b6b0, 0x46688a, 0x948a78, 0x4b545d, 0x6d7780].map((c) => rgb(c, 0.85));
const VIVID = [0xb23a2a, 0xd98a1f, 0x2f6d8f, 0x3f8a5b, 0xe3c04a, 0x7a3f86, 0xefe6d2, 0xc7527a, 0x26406e].map((c) => worn(c));
const FOOD = [0xb8321f, 0xd9721e, 0x6f8f35, 0xe0b84e, 0x8a4a2a, 0xead9b0, 0x5a3a22].map((c) => worn(c));
/** Sacs : jute, polypropylène blanc ou jauni, réemploi rayé. */
const SACKS = [0xb59b72, 0xa58a62, 0xc2ad86, 0xd9d6cb, 0xcfc8b4, 0x9db0b8].map((c) => rgb(c));
const SACK = rgb(0xb59b72), POLE = rgb(0x786a58), MAT = rgb(0xb59a6a), GOURD = rgb(0xc08b4a);

export function buildMarket(light: LightUniforms, skins: THREE.Texture): THREE.Group {
  const g = new THREE.Group(), mat = propMaterial(light, skins, { side: THREE.DoubleSide });
  g.name = "marche";
  // par zones : ce qui est hors du regard n'est pas dessiné
  for (let k = 0; k < ZONES; k++) {
    const s = new Shape("skin");
    for (const st of STALLS) if (zone(st.x, st.z) === k) stall(s, st);
    s.shade = undefined;
    const m = new THREE.Mesh(s.build(), mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

function stall(s: Shape, st: Stall) {
  const r = rng(300 + st.id), co = Math.cos(st.rot), si = Math.sin(st.rot);
  const at = (a: number, y: number, b: number): V3 => [st.x + a * co + b * si, TOWN_Y + y, st.z - a * si + b * co];
  const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const dim = (c: V3): V3 => { const k = 0.75 + r() * 0.4; return [c[0] * k, c[1] * k, c[2] * k]; };
  const cloth = () => s.skin(pick(["print", "print", "dots", "stripe", "dust"] as const));
  const hw = st.w / 2, hd = st.d / 2;

  s.shade = undefined;
  if (st.tarp) {
    const lift = [0, 1, 2, 3].map(() => st.h + (r() - 0.35) * 0.5), over = 0.35, N = standalone ? 6 : 10;
    s.skin("tarp").paint(dim(pick(TARPS)));
    const rows: V3[][] = [];
    for (let j = 0; j <= N; j++) rows.push(Array.from({ length: N + 1 }, (_, i): V3 => {
      const u = i / N, v = j / N, h = (lift[0] * (1 - u) + lift[1] * u) * (1 - v) + (lift[3] * (1 - u) + lift[2] * u) * v;
      // la toile pend au milieu, se tend vers les perches, et son bord flotte
      const sag = 0.24 * Math.sin(u * Math.PI) + 0.24 * Math.sin(v * Math.PI), edge = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)) ** 6;
      const pull = 0.05 * Math.sin((u + v) * 14 + st.id) * Math.sin((u - v) * 9) + 0.022 * Math.sin(u * 31 + v * 19 + st.id);
      const inX = 1 - 0.07 * Math.sin(v * Math.PI) * edge, inZ = 1 - 0.07 * Math.sin(u * Math.PI) * edge;
      return at((u * 2 - 1) * (hw + over) * inX, h - sag + pull - 0.05 * edge * (1 + Math.sin(u * 23 + v * 27)), (v * 2 - 1) * (hd + over) * inZ);
    }));
    s.loft(rows, { closed: false });
    s.skin("wood");
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => {
      // perche brute, un peu tordue
      const foot = at(a * hw * 0.98, -0.05, b * hd * 0.98), top = at(a * (hw + 0.12), lift[i] + 0.16, b * (hd + 0.12)), k = 0.45 + r() * 0.2;
      const bow = (r() - 0.5) * 0.12, mid: V3 = [foot[0] + (top[0] - foot[0]) * k + bow, foot[1] + (top[1] - foot[1]) * k, foot[2] + (top[2] - foot[2]) * k - bow];
      s.paint(dim(POLE)); s.tube(foot, mid, 0.034, 0.029, 7); s.tube(mid, top, 0.029, 0.021, 7);
      s.skin("jute").paint(SACK); s.tube(at(a * (hw + 0.1), lift[i] - 0.02, b * (hd + 0.1)), at(a * (hw + 0.11), lift[i] + 0.05, b * (hd + 0.11)), 0.036, 0.034, 7); s.skin("wood");
    });
  }
  // sous la bâche, au ras du sol et entre les tas, le ciel se voit moins
  const roof = st.tarp ? 0.72 : 1;
  s.shade = (_x, y) => roof * (0.42 + 0.58 * Math.min(1, Math.max(0, (y - TOWN_Y) / 0.34)));

  // natte ou toile au sol, posée à la main : ses bords gondolent
  const mat = r() < 0.6;
  s.skin(mat ? "basket" : "tarp").paint(mat ? dim(MAT) : dim(pick(TARPS)));
  s.shade = () => roof * 0.8;
  s.loft(Array.from({ length: 9 }, (_, j) => Array.from({ length: 11 }, (_, i): V3 => {
    const u = i / 5 - 1, v = j / 4 - 1, rim = Math.max(Math.abs(u), Math.abs(v)) ** 5;
    return at(u * hw * (0.94 + 0.02 * Math.sin(v * 5 + st.id)), 0.012 + 0.02 * rim * (1 + Math.sin(u * 9 + v * 7 + st.id)), 0.1 + v * hd * (0.86 + 0.02 * Math.sin(u * 6)));
  })), { closed: false });
  s.shade = (_x, y) => roof * (0.42 + 0.58 * Math.min(1, Math.max(0, (y - TOWN_Y) / 0.34)));

  // turn() travaille dans le repère du monde : la place vient de at()
  const pot = (a: number, b: number, rows: [number, number, number?][], seg = 12, ripple = 0) => {
    if (standalone) seg = 8;
    const [x, y, z] = at(a, 0, b);
    s.turn(x, z, rows.map(([h, rx, rz]) => [y + h, rx, rz]), seg, true, ripple);
  };
  /** Tas bosselé : `tall` au centre, posé sur un bord de rayon R. */
  const heap = (a: number, b: number, y: number, R: number, tall: number) =>
    pot(a, b, [[y - 0.02, R], [y + tall * 0.34, R * (0.8 + r() * 0.08)], [y + tall * 0.68, R * (0.5 + r() * 0.1)], [y + tall * 0.93, R * 0.22], [y + tall, R * 0.05]], 12);
  const load = (a: number, b: number, y: number, R: number, tall: number) => {
    const fruit = r() < 0.55;
    s.skin(fruit ? "fruit" : "grain").paint(dim(pick(fruit ? FOOD.slice(0, 4) : FOOD.slice(3)))); heap(a, b, y, R, tall);
  };
  /** Sac : panse affaissée, plis qui montent au lien, grain à ras bord. Aucun n'est droit. */
  const sack = (a: number, b: number, R: number, h: number, open: boolean, c: V3) => {
    s.skin(r() < 0.14 ? "stripe" : "jute").paint(c);
    const [x, y, z] = at(a, 0, b), lx = (r() - 0.5) * 0.24, lz = (r() - 0.5) * 0.24, p = r() * 6, q = r() * 6, belly = 0.06 + r() * 0.16, flat = 0.82 + r() * 0.18, n = standalone ? 10 : 18;
    const rows = [[0, 0.84], [0.05, 1.02], [0.3, 1.04 + belly], [0.6, 1 + belly * 0.7], [0.86, 0.92], ...(open ? [[0.97, 0.95], [1, 1.05], [0.95, 0.9]] : [[0.97, 0.6], [1.04, 0.25], [1.08, 0.2], [1.2, 0.46], [1.24, 0.3]])];
    s.loft(rows.map(([t, k]) => Array.from({ length: n }, (_, i): V3 => {
      const e = (-i / n) * 6.283, fold = t > 0.5 ? 0.05 * (open ? 1 : 1 + t) * Math.sin(e * 7 + q) : 0, g = R * k * (1 + 0.07 * Math.sin(e * 2 + p) + 0.05 * Math.sin(e * 3 + q + t * 5) + fold);
      return [x + Math.cos(e) * g + lx * h * t * t, y + h * t + 0.02 * Math.sin(e * 2 + q) * t, z + Math.sin(e) * g * flat + lz * h * t * t];
    })), { cap: true });
  };
  /** Sacs couchés, empilés comme sur fb8d2a47. */
  const pile = (a: number, b: number, c: V3) => {
    const turn = st.rot + (r() - 0.5) * 0.5;
    for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++) {
      const w = turn + (k % 2 ? 1.57 : 0) + (r() - 0.5) * 0.2, cs = Math.cos(w), sn = Math.sin(w), [x, y, z] = at(a + (r() - 0.5) * 0.08, 0.085 + k * 0.145, b), L = 0.34 + r() * 0.04;
      s.skin("jute").paint(dim(c));
      s.loft([-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((t) => { const g = Math.sqrt(1 - 0.9 * t ** 4); return Array.from({ length: 10 }, (_, i): V3 => { const e = (-i / 10) * 6.283, u = Math.cos(e) * 0.23 * (0.75 + 0.25 * g), v = Math.sin(e) * 0.088 * g - 0.02 * t * t; return [x + t * L * cs + u * sn, y + v, z - t * L * sn + u * cs]; }); }), { cap: true });
    }
  };
  const sort = pick(SACKS), kind = r(), cols = Math.floor(st.w / 0.62);
  for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) {
    if (r() < 0.12) continue;
    const a = -hw * 0.82 + ((i + 0.3 + r() * 0.4) / cols) * hw * 1.64, b = hd * (0.62 - j * 0.42) + (r() - 0.5) * 0.12;
    if (kind < 0.36) {
      // bassine émaillée ou panier, et son tas : tomates, piment, mil
      const R = 0.2 + r() * 0.08, woven = r() < 0.45;
      s.skin(woven ? "basket" : "dust").paint(woven ? dim(MAT) : dim(pick(VIVID)));
      pot(a, b, [[0.02, R * 0.62], [0.03, R * 0.7], [0.1, R * 0.88], [0.17, R], [0.182, R * 1.04], [0.176, R * 0.96], [0.13, R * 0.86]], 14);
      load(a, b, 0.15, R * 0.93, 0.1 + r() * 0.07);
    } else if (kind < 0.62) {
      const R = 0.19 + r() * 0.06, h = 0.38 + r() * 0.2;
      sack(a, b, R, h, true, dim(sort));
      s.skin("grain").paint(dim(pick(FOOD.slice(3)))); heap(a, b, h - 0.03, R * 0.95, 0.07);
    } else if (kind < 0.86) {
      // piles d'étoffes pliées
      let y = 0.045;
      for (let k = 0, n = 3 + Math.floor(r() * 6); k < n; k++) {
        const t = 0.014 + r() * 0.014, w = 0.19 + r() * 0.03, d = 0.15 + r() * 0.03, turn = (r() - 0.5) * 0.24, [cx, cy, cz] = at(a, y + t, b), cs = Math.cos(st.rot + turn), sn = Math.sin(st.rot + turn);
        cloth().paint(dim(pick(VIVID)));
        // le pli est rond devant, les bords un peu mous
        const slab = [[-1, 0.6], [-0.75, 1], [0.75, 1], [1, 0.6], [1, -0.6], [0.75, -1], [-0.75, -1], [-1, -0.6]];
        s.loft([-1, 1].map((e) => slab.map(([u, v]): V3 => { const p = u * d, l = e * w; return [cx + l * cs + p * sn, cy + v * t, cz - l * sn + p * cs]; })), { cap: true });
        y += t * 2;
      }
    } else {
      // calebasses, canaris
      const R = 0.13 + r() * 0.12;
      s.skin("dust").paint(dim(r() < 0.5 ? GOURD : rgb(0x8a4b30)));
      pot(a, b, [[0.0, R * 0.35], [R * 0.2, R * 0.72], [R * 0.7, R], [R * 1.1, R * 0.96], [R * 1.4, R * 0.72], [R * 1.56, R * 0.46], [R * 1.66, R * 0.44], [R * 1.76, R * 0.54], [R * 1.74, R * 0.42]], 14);
    }
  }
  // réserve à l'arrière : ballots, bidons
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
    const a = (r() * 2 - 1) * hw * 0.8, R = 0.22 + r() * 0.12;
    const what = r();
    if (what < 0.5) sack(a, -hd * 0.72, R, R * (1.7 + r() * 0.7), false, dim(pick(SACKS)));
    else if (what < 0.72) pile(a, -hd * 0.7, pick(SACKS));
    else if (what < 0.86) { s.skin("basket").paint(dim(MAT)); pot(a, -hd * 0.7, [[0, R * 0.7], [0.12, R * 0.92], [0.3, R * 1.05], [0.42, R * 1.1], [0.45, R * 1.14], [0.43, R * 1.02], [0.2, R * 0.9]], 14); }
    else {
      // bidon d'huile, poignée et bouchon
      const turn = st.rot + r(), c = rgb(0xc9a227);
      s.skin("dust").paint(c); s.box(at(a, 0.17, -hd * 0.7), [0.12, 0.17, 0.085], turn);
      s.box(at(a, 0.36, -hd * 0.7), [0.09, 0.025, 0.05], turn);
      s.paint(rgb(0x7a2a1c)); pot(a, -hd * 0.7, [[0.38, 0.022], [0.42, 0.022]], 8);
    }
  }
  // étoffes pendues au fond
  s.shade = undefined;
  if (st.tarp && kind >= 0.62 && r() < 0.75) {
    s.skin("wood").paint(POLE); s.tube(at(-hw * 0.95, st.h - 0.26, -hd * 0.96), at(hw * 0.95, st.h - 0.28, -hd * 0.96), 0.014, 0.014, 5);
    for (let i = 0; i < 4; i++) {
      const a = -hw * 0.85 + i * hw * 0.43, w = hw * 0.38, h = st.h - 0.26, drop = 0.95 + r() * 0.35;
      cloth().paint(dim(pick(VIVID)));
      s.loft([0, 0.35, 0.7, 1].map((t) => Array.from({ length: 13 }, (_, q): V3 => { const u = q / 12; return at(a + u * w * (0.94 + 0.06 * t), h - drop * (1 - t), -hd * 0.96 + (0.012 + 0.04 * (1 - t)) * Math.sin(u * 19 + i * 2)); })), { closed: false });
    }
  }
}
