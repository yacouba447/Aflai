import type { Pt } from "../scene/djenne/plan";

/** Plan d'un site, vu du dessus, dans son repère local (m). */
export interface PlanData {
  /** Terrasses et sols bâtis, masses du monument, cours à ciel ouvert, maisons. */
  base: Pt[][]; mass: Pt[][]; open: Pt[][]; town: Pt[][];
  /** Arbres et étals : [x, z, rayon]. */
  dots: [number, number, number][];
  /** Cadrage du grand plan : centre et demi-côté. */
  center: Pt; reach: number;
}
/** Visiteur (ou caméra) : position, direction du regard, nord — repère local. */
export interface Pose { x: number; z: number; hx: number; hz: number; north: Pt; foot: boolean }
/** Lieu à visiter ; `n` = numéro d'étape, 0 hors parcours. */
export interface Stop { poi: string; n: number; x: number; z: number }

/** Le fond reste vide : c'est le verre du bouton ou du panneau qui le porte. */
const C = { town: "rgba(255,255,255,.2)", base: "rgba(255,255,255,.34)", mass: "#ffffff", open: "#b9bcc6", dots: "rgba(150,226,184,.62)", hot: "#ff8a5b", ink: "#15171f" };

/**
 * Le plan vivant : une rondelle tournée dans le sens du regard, et le grand
 * plan, nord en haut, où l'on choisit où aller.
 */
export class Plan {
  private data!: PlanData;
  private layers: [string, Path2D][] = [];
  private stops: Stop[] = [];
  private last = "";
  /** Étape en cours ou lieu montré du doigt dans la liste. */
  focus = "";
  seen = new Set<string>();

  constructor(private mini: HTMLCanvasElement, private big: HTMLCanvasElement, onPick: (stop: Stop | null, at: Pt) => void) {
    big.addEventListener("click", (e) => {
      const r = big.getBoundingClientRect(), { center: [cx, cz], reach } = this.data;
      const s = Math.min(r.width, r.height) / 2 / reach, [ux, uz] = this.north;
      const sx = (e.clientX - r.left - r.width / 2) / s, sy = (e.clientY - r.top - r.height / 2) / s;
      const at: Pt = [cx - uz * sx - ux * sy, cz + ux * sx - uz * sy];
      const near = this.stops.map((o) => ({ o, d: Math.hypot(o.x - at[0], o.z - at[1]) * s })).sort((a, b) => a.d - b.d)[0];
      onPick(near && near.d < 20 ? near.o : null, at);
    });
  }
  private north: Pt = [1, 0];

  setSite(data: PlanData, stops: Stop[]) {
    this.data = data;
    this.stops = stops;
    this.last = "";
    const path = (polys: Pt[][]) => {
      const p = new Path2D();
      for (const q of polys) { q.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); p.closePath(); }
      return p;
    };
    const dots = new Path2D();
    for (const [x, z, r] of data.dots) { dots.moveTo(x + r, z); dots.arc(x, z, r, 0, 7); }
    this.layers = [[C.town, path(data.town)], [C.base, path(data.base)], [C.mass, path(data.mass)], [C.open, path(data.open)], [C.dots, dots]];
  }

  /** À appeler souvent : ne redessine que si quelque chose a bougé. */
  update(p: Pose, open: boolean) {
    this.north = p.north;
    const key = [p.x.toFixed(1), p.z.toFixed(1), p.hx.toFixed(2), p.hz.toFixed(2), p.foot, open, this.focus, this.seen.size, this.big.clientWidth].join();
    if (key === this.last) return;
    this.last = key;
    const { center, reach } = this.data;
    this.paint(this.mini, p.foot ? [p.x, p.z] : center, p.foot ? (this.mini.clientWidth < 80 ? 78 : 42) : reach, [p.hx, p.hz], p, true);
    if (open) this.paint(this.big, center, reach, p.north, p, false);
  }

  private paint(cv: HTMLCanvasElement, [cx, cz]: Pt, reach: number, [ux, uz]: Pt, p: Pose, round: boolean) {
    const dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight, g = cv.getContext("2d")!;
    if (!W || !H) return; // plan masqué
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const R = Math.min(W, H) / 2, s = R / reach;
    // écran : droite = (−uz, ux), haut = (ux, uz)
    const at = (x: number, z: number): Pt => [W / 2 + ((x - cx) * -uz + (z - cz) * ux) * s, H / 2 - ((x - cx) * ux + (z - cz) * uz) * s];
    const [ox, oy] = at(0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(-uz * s * dpr, -ux * s * dpr, ux * s * dpr, -uz * s * dpr, ox * dpr, oy * dpr);
    for (const [color, path] of this.layers) { g.fillStyle = color; g.fill(path); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rim = (q: Pt, m: number): Pt => {
      const dx = q[0] - W / 2, dy = q[1] - H / 2, d = Math.hypot(dx, dy);
      return round && d > R - m ? [W / 2 + (dx / d) * (R - m), H / 2 + (dy / d) * (R - m)] : q;
    };

    // le visiteur et son champ de vision
    const [vx, vy] = rim(at(p.x, p.z), 12), a = Math.atan2(-(p.hx * ux + p.hz * uz), p.hx * -uz + p.hz * ux);
    const cone = g.createRadialGradient(vx, vy, 0, vx, vy, R * 0.62);
    cone.addColorStop(0, "rgba(255,138,91,.75)");
    cone.addColorStop(1, "rgba(255,138,91,0)");
    g.fillStyle = cone;
    g.beginPath(); g.moveTo(vx, vy); g.arc(vx, vy, R * 0.62, a - 0.56, a + 0.56); g.fill();

    // les étapes ; sur la rondelle, seule l'étape visée reste au bord
    g.textAlign = "center"; g.textBaseline = "middle";
    const small = R < 40, r = !round ? 13 : p.foot && !small ? 8 : 3.5; // vu d'en haut, la rondelle n'a que des points
    for (const o of [...this.stops].sort((i, j) => +(i.poi === this.focus) - +(j.poi === this.focus))) {
      const q = at(o.x, o.z), hot = o.poi === this.focus;
      if (round && !hot && (small || Math.hypot(q[0] - W / 2, q[1] - H / 2) > R - r)) continue;
      const [x, y] = rim(q, r + 3);
      g.fillStyle = hot ? C.hot : this.seen.has(o.poi) ? C.mass : C.ink;
      g.strokeStyle = hot || this.seen.has(o.poi) ? C.ink : C.mass;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = g.strokeStyle;
      g.font = `700 ${round ? 10 : 14}px "DM Sans", sans-serif`;
      if (r > 4) g.fillText(o.n ? String(o.n) : "•", x, y + 0.5);
    }
    g.fillStyle = C.hot; g.strokeStyle = C.mass; g.lineWidth = 2;
    g.beginPath(); g.arc(vx, vy, small ? 4.5 : round ? 5.5 : 7, 0, 7); g.fill(); g.stroke();
    const [nx, ny] = rim([W / 2 + (p.north[0] * -uz + p.north[1] * ux) * 1e4, H / 2 - (p.north[0] * ux + p.north[1] * uz) * 1e4], 9);
    g.fillStyle = C.mass;
    g.font = '700 13px "DM Sans", sans-serif';
    if (small) return;
    if (round) g.fillText("N", nx, ny); else g.fillText("N", W / 2, 14);
  }
}
