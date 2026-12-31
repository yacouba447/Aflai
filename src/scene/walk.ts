/**
 * Physique de la marche à pied, généralisée multi-sites.
 *
 * Deux structures, pas de « liberté totale » :
 * 1. un champ de hauteur groundY() — le piédroit suit toujours le sol réel
 *    (place, escalier monumental, terrasse, cuvette du sahn…), on ne
 *    peut jamais se retrouver sous le monument ou dans le rocher ;
 * 2. une liste de collisions (murs en boîtes AABB ou en biais) résolue
 *    axe par axe : on glisse le long d'un mur au lieu de le
 *    traverser.
 */

export interface WallBox { x0: number; z0: number; x1: number; z1: number }
/** Mur en biais : segment épaissi de r (capsule). */
export interface WallSeg {
  ax: number; az: number; bx: number; bz: number; r: number;
  /** Altitude du sommet : un muret se voit par-dessus. Défaut : sans fin. */
  top?: number;
}

export interface WalkSpaceConfig {
  /** Murs en AABB (repère local du site). */
  walls: WallBox[];
  /** Murs qui ne suivent pas les axes (optionnel). */
  segs?: WallSeg[];
  /** Champ de hauteur du sol sous les pieds. */
  groundY: (lx: number, lz: number) => number;
  /** Rayon au-delà duquel la marche est bornée (plaine large = grand). */
  maxR: number;
}

export interface WalkSpace {
  groundY(lx: number, lz: number): number;
  step(lx: number, lz: number, dx: number, dz: number): [number, number];
  unstick(lx: number, lz: number): [number, number];
  /** Altitude de l'obstacle en ce point ; −Infinity si on peut s'y tenir. */
  blockTop(lx: number, lz: number): number;
  /** Itinéraire à pied qui contourne les murs, au plus près du but. */
  route(from: [number, number], to: [number, number]): [number, number][];
}

const PERSON_R = 0.42;

export function makeWalkSpace(cfg: WalkSpaceConfig): WalkSpace {
  const { walls } = cfg;

  // Murs rangés par cases de 4 m : une ville entière compte des milliers de
  // murs, un pas n'en regarde que quelques-uns.
  const CELL = 4;
  const grid = new Map<number, WallSeg[]>();
  const key = (x: number, z: number) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);
  for (const s of cfg.segs ?? []) {
    const m = s.r + PERSON_R;
    for (let x = Math.floor((Math.min(s.ax, s.bx) - m) / CELL); x * CELL <= Math.max(s.ax, s.bx) + m; x++) {
      for (let z = Math.floor((Math.min(s.az, s.bz) - m) / CELL); z * CELL <= Math.max(s.az, s.bz) + m; z++) {
        const k = x * 8192 + z, list = grid.get(k);
        if (list) list.push(s); else grid.set(k, [s]);
      }
    }
  }

  function blockTop(lx: number, lz: number): number {
    const r = PERSON_R;
    for (const w of walls) {
      const cx = Math.max(w.x0, Math.min(lx, w.x1));
      const cz = Math.max(w.z0, Math.min(lz, w.z1));
      const dx = lx - cx, dz = lz - cz;
      if (dx * dx + dz * dz < r * r) return Infinity;
    }
    let top = -Infinity;
    for (const s of grid.get(key(lx, lz)) ?? []) {
      const ex = s.bx - s.ax, ez = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((lx - s.ax) * ex + (lz - s.az) * ez) / (ex * ex + ez * ez || 1)));
      const dx = lx - s.ax - ex * t, dz = lz - s.az - ez * t;
      if (dx * dx + dz * dz < (r + s.r) ** 2) top = Math.max(top, s.top ?? Infinity);
    }
    return top;
  }
  const hitsWall = (lx: number, lz: number) => blockTop(lx, lz) > -Infinity;

  /** Ligne droite praticable de a à b ? */
  function clear(a: [number, number], b: [number, number]): boolean {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let i = 1; i <= n; i++) if (hitsWall(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }

  /** A* sur une trame de 50 cm, puis redressement des zigzags. */
  function route(from: [number, number], to: [number, number]): [number, number][] {
    if (clear(from, to)) return [from, to];
    const S = 0.5, N = 320, H = N / 2; // ±80 m autour du départ
    const gi = Math.max(-H + 1, Math.min(H - 1, Math.round((to[0] - from[0]) / S)));
    const gj = Math.max(-H + 1, Math.min(H - 1, Math.round((to[1] - from[1]) / S)));
    const id = (i: number, j: number) => (i + H) * N + j + H;
    const at = (c: number): [number, number] => [from[0] + (Math.floor(c / N) - H) * S, from[1] + ((c % N) - H) * S];
    const cost = new Float32Array(N * N).fill(Infinity), back = new Int32Array(N * N).fill(-1);
    const wall = new Int8Array(N * N), shut = new Uint8Array(N * N);
    const far = (c: number) => Math.hypot(Math.floor(c / N) - H - gi, (c % N) - H - gj);
    // file de priorité : tas binaire [priorité, case]
    const heap: [number, number][] = [];
    const push = (e: [number, number]) => {
      let i = heap.push(e) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= e[0]) break;
        heap[i] = heap[p]; heap[p] = e; i = p;
      }
    };
    const pop = () => {
      const first = heap[0], e = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= e[0]) break;
          heap[i] = heap[c]; i = c;
        }
        heap[i] = e;
      }
      return first[1];
    };
    const start = id(0, 0), goal = id(gi, gj);
    let best = start;
    cost[start] = 0;
    push([far(start), start]);
    while (heap.length) {
      const c = pop();
      if (shut[c]) continue;
      shut[c] = 1;
      if (far(c) < far(best)) best = c;
      if (c === goal) break;
      const i = Math.floor(c / N) - H, j = (c % N) - H;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const a = i + di, b = j + dj;
        if ((!di && !dj) || Math.abs(a) >= H || Math.abs(b) >= H) continue;
        const n = id(a, b);
        if (shut[n]) continue;
        if (!wall[n]) wall[n] = hitsWall(...at(n)) ? 2 : 1;
        if (wall[n] === 2) continue;
        const g = cost[c] + (di && dj ? 1.4142 : 1);
        if (g < cost[n]) { cost[n] = g; back[n] = c; push([g + far(n), n]); }
      }
    }
    const pts: [number, number][] = [];
    for (let c = best; c >= 0; c = back[c]) pts.unshift(at(c));
    if (best === goal && !hitsWall(...to)) pts[pts.length - 1] = to;
    const out: [number, number][] = [from];
    for (let i = 0; i < pts.length - 1;) {
      let k = pts.length - 1;
      while (k > i + 1 && !clear(out[out.length - 1], pts[k])) k = k - i > 24 ? k - 6 : k - 1;
      out.push(pts[k]);
      i = k;
    }
    return out;
  }

  return {
    groundY: cfg.groundY,
    blockTop,
    route,
    step(lx, lz, dx, dz) {
      let nx = lx + dx;
      if (hitsWall(nx, lz)) nx = lx;
      let nz = lz + dz;
      if (hitsWall(nx, nz)) nz = lz;
      const q = Math.hypot(nx, nz);
      if (q > cfg.maxR) { nx *= cfg.maxR / q; nz *= cfg.maxR / q; }
      return [nx, nz];
    },
    /** Extrait un point coincé dans un mur (arraché par un lien profond). */
    unstick(lx, lz) {
      if (!hitsWall(lx, lz)) return [lx, lz];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        for (const d of [0.8, 1.6, 2.6]) {
          const nx = lx + Math.cos(a) * d, nz = lz + Math.sin(a) * d;
          if (!hitsWall(nx, nz)) return [nx, nz];
        }
      }
      return [0, cfg.maxR * 0.4]; // au pire : en retrait du centre
    },
  };
}
