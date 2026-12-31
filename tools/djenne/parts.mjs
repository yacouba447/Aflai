// Écrit les scripts Sculta de la Grande Mosquée de Djenné à partir du plan
// tracé sur le relevé (src/scene/djenne/plan.ts).
// Sculta est en Z vertical : (x, y, z) Sculta = (x, −z, y) de la scène.
import plan from "./load-plan.mjs";

const {
  H, HALL, WALL_T, TOWERS, FACADE_COLUMNS, STAIR_TOWERS, PORCH, PORCH_BAYS, AISLES, ARCADES, PILLAR_T, VENTS,
  COURT, GALLERY_OUT, ENCLOSURE, PLATFORM, STAIRS, TOMB, LOW_WALLS,
  NORTH_OPENINGS, SOUTH_OPENINGS, COURT_OPENINGS,
} = plan;

const n = (v) => String(+v.toFixed(3));
const S = ([x, z]) => [x, -z]; // plan → sol Sculta
const xy = (pts) => `[${pts.map(([x, y]) => `(${n(x)},${n(y)})`).join(",")}]`;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const len = (a) => Math.hypot(a[0], a[1]);
const area = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;
const ccw = (p) => (area(p) < 0 ? [...p].reverse() : p);
const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

const DEFS = `# Fichier généré par tools/djenne/build.mjs : modifier plan.ts ou parts.mjs, pas ce script.
def col(r, h, c) = revolve([(0,0),(r*1.12,0),(r*1.03,h*0.25),(r*0.9,h),(r*0.86,h+c*0.2),(r*0.66,h+c*0.55),(r*0.36,h+c*0.84),(r*0.12,h+c*0.97),(0,h+c)], segs=16)
def bulb(r, h) = revolve([(0,0),(r*1.15,0),(r*1.05,h*0.3),(r*0.88,h*0.6),(r*0.62,h*0.82),(r*0.3,h*0.96),(0,h)], segs=18)
def spindle(r, h) = revolve([(0,0),(r,0),(r*0.9,h*0.2),(r*0.66,h*0.5),(r*0.42,h*0.76),(r*0.2,h*0.94),(0,h)], segs=20)
def ogive(w, h, t) = extrude2d([(-w/2,-0.02),(w/2,-0.02),(w/2,h*0.62),(w*0.42,h*0.76),(w*0.24,h*0.9),(0,h),(-w*0.24,h*0.9),(-w*0.42,h*0.76),(-w/2,h*0.62)], -t, t, plane="xz")
def slot(w, h, t) = box(w, 2*t, h, z0=0)
`;

/** Mur entre a et b (plan), épaisseur t du côté `inner`, avec fruit. */
function wall(a, b, inner, t, h, { z0 = 0, batter = 0.25 } = {}) {
  const A = S(a), B = S(b), C = S(inner);
  const d = sub(B, A), L = len(d), u = [d[0] / L, d[1] / L];
  let m = [-u[1], u[0]];
  if (m[0] * (C[0] - A[0]) + m[1] * (C[1] - A[1]) < 0) m = [-m[0], -m[1]];
  const q = (p, k) => [p[0] + m[0] * k, p[1] + m[1] * k];
  const base = ccw([A, B, q(B, t), q(A, t)]);
  const top = ccw([q(A, batter), q(B, batter), q(B, t), q(A, t)]);
  return `loft([(${n(z0)},${xy(base)}),(${n(h)},${xy(top)})])`;
}
const angle = (a, b) => { const d = sub(S(b), S(a)); return (Math.atan2(d[1], d[0]) * 180) / Math.PI; };
const cutOpening = (o, ang, t = 2.2) => {
  const [x, y] = S(o.at);
  return `${o.arched ? "ogive" : "slot"}(${n(o.w)},${n(o.h)},${t}) | rot(0,0,${n(ang)}) | move(${n(x)},${n(y)},${n(o.sill)})`;
};
/** Points régulièrement espacés de a à b (extrémités exclues de `pad`). */
function along(a, b, step, pad = step / 2) {
  const L = len(sub(b, a)), k = Math.max(1, Math.round((L - 2 * pad) / step));
  return Array.from({ length: k + 1 }, (_, i) => mix(a, b, (pad + ((L - 2 * pad) * i) / k) / L));
}
const at = (pts, z = 0) => `at=[${pts.map((p) => { const [x, y] = S(p); return `(${n(x)},${n(y)},${n(z)})`; }).join(",")}]`;

/** Un script = des volumes `_s0.._sn` unis, percés, puis passés au « banco ». */
function banco(name, solids, cuts, { voxel, keep = 0.5, noise = 0.05, scale = 0.8, seed = 1, trim = "" }) {
  let s = DEFS;
  solids.forEach((e, i) => { s += `_s${i} = ${e}\n`; });
  cuts.forEach((e, i) => { s += `_c${i} = ${e}\n`; });
  s += `${name} = _s0`;
  for (let i = 1; i < solids.length; i++) s += ` | add(_s${i})`;
  for (let i = 0; i < cuts.length; i++) s += ` | cut(_c${i})`;
  s += ` | remesh(voxel_size=${voxel})`;
  if (noise) s += ` | deform("noise", amount=${noise}, scale=${scale}, octaves=3, seed=${seed})`;
  if (keep < 1) s += ` | decimate(ratio=${keep})`;
  return s + trim + ` | smooth(50)\n`;
}

/**
 * `remesh` plafonne à ~128 cellules par pièce : un long mur est donc coupé
 * en tronçons, sculptés 1 m plus longs que nécessaire avec la même graine
 * de bruit, puis tranchés net (`bisect`) : les surfaces se rejoignent.
 */
function pieces(a, b, maxLen, at) {
  // `at` : coupes imposées (fractions), sinon tronçons égaux
  const L = len(sub(b, a)), k = at ? at.length + 1 : Math.ceil(L / maxLen);
  const T = at ? [0, ...at, 1] : Array.from({ length: k + 1 }, (_, i) => i / k), e = 1 / L, m = 1.8 / L;
  const u = sub(b, a);
  return Array.from({ length: k }, (_, i) => {
    const t0 = T[i], t1 = T[i + 1];
    return {
      a: mix(a, b, i ? t0 - e : 0),
      b: mix(a, b, i < k - 1 ? t1 + e : 1),
      /** Le point p se projette-t-il sur ce tronçon (à une marge près) ? */
      has: (p) => { const t = ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / (L * L); return (t >= t0 - m || i === 0) && (t <= t1 + m || i === k - 1); },
      first: i === 0, last: i === k - 1,
      trim: (i ? slice(mix(a, b, t0), [-u[0], -u[1]]) : "") + (i < k - 1 ? slice(mix(a, b, t1), u) : ""),
    };
  });
}

/** Coupe verticale au point p (plan) ; garde le côté opposé à la direction d. */
function slice(p, d) {
  const D = S(d), L = len(D), u = [D[0] / L, D[1] / L], q = S(p);
  return ` | bisect(normal=(${u[0].toFixed(6)},${u[1].toFixed(6)},0), offset=${(u[0] * q[0] + u[1] * q[1]).toFixed(4)})`;
}

const parts = {};
const hallC = centroid([HALL.ne, HALL.se, HALL.sw, HALL.nw]);
const wallTop = H.hall + 0.35;

// ── Façade de la qibla : mur, colonnes engagées, piliers d'angle à fuseau ──
pieces(HALL.ne, HALL.se, 14).forEach((p, i) => {
  const cols = FACADE_COLUMNS.map((c, k) => ({ c, k })).filter(({ c }) => p.has(c));
  const corner = p.first ? [HALL.ne[0] + 0.1, HALL.ne[1] + 0.2] : p.last ? [HALL.se[0] - 0.1, HALL.se[1] + 0.2] : null;
  parts[`facade_${i}`] = banco(`facade_${i}`, [
    wall(p.a, p.b, hallC, WALL_T, wallTop),
    ...cols.map(({ c: [x, z], k }) => `col(${n(0.56 + 0.025 * ((k * 7) % 3))}, ${n(9.4 + 0.08 * ((k * 5) % 4))}, 1.9) | move(${n(x)},${n(-z - 0.05)},0)`),
    ...(corner ? [`col(0.95, 10.2, 1.0) | add(spindle(0.55, 2.4) | move(0,0,10.6)) | move(${n(corner[0])},${n(-corner[1])},0)`] : []),
  ], [], { voxel: 0.13, keep: 0.2, noise: 0.05, seed: 3, trim: p.trim });
});

// ── Tours de la qibla ──
for (const t of TOWERS) {
  const h = t.central ? H.towerC : H.towerS;
  const w = t.w / 2, y0 = -t.z0, y1 = -t.z1; // y1 = face avant
  const r = (hw, front, back) => xy(ccw([[t.x - hw, front], [t.x + hw, front], [t.x + hw, back], [t.x - hw, back]]));
  const solids = [
    `loft([(0,${r(w, y1, y0)}),(${n(h * 0.5)},${r(w * 0.93, y1 + 0.22, y0)}),(${n(h)},${r(w * 0.8, y1 + 0.55, y0 - 0.05)})])`,
  ];
  const yc = (y1 + 0.55 + y0) / 2;
  const cuts = [];
  if (t.central) {
    solids.push(`loft([(${n(h - 0.4)},${r(1.75, yc - 1.25, yc + 1.25)}),(${n(h + 2.3)},${r(1.35, yc - 1.0, yc + 1.0)})])`);
    solids.push(`spindle(0.95, 3.7) | move(${n(t.x)},${n(yc)},${n(h + 2.0)})`);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      solids.push(`spindle(0.42, 2.5) | move(${n(t.x + sx * (w * 0.8 - 0.45))},${n(yc + sy * 1.05)},${n(h - 0.35)})`);
    }
    cuts.push(`ogive(1.25, 6.0, 0.42) | move(${n(t.x)},${n(y1 + 0.02)},0.9)`);
    for (const dx of [-0.95, 0.95]) cuts.push(`slot(0.42, 0.55, 0.7) | move(${n(t.x + dx)},${n(y1 + 0.5)},8.7)`);
    cuts.push(`slot(0.36, 0.5, 0.7) | move(${n(t.x)},${n(yc - 1.1)},${n(h + 0.7)})`);
  } else {
    solids.push(`loft([(${n(h - 0.4)},${r(1.5, yc - 1.2, yc + 1.2)}),(${n(h + 1.5)},${r(1.15, yc - 0.95, yc + 0.95)})])`);
    solids.push(`spindle(0.85, 3.5) | move(${n(t.x)},${n(yc)},${n(h + 1.25)})`);
    cuts.push(`slot(0.36, 0.5, 0.7) | move(${n(t.x)},${n(yc - 1.1)},${n(h + 0.3)})`);
  }
  parts[t.id] = banco(t.id, solids, cuts, { voxel: 0.12, keep: 0.28, noise: 0.055, seed: 7 });
}

// ── Murs latéraux de la salle ──
{
  const ang = angle(HALL.ne, HALL.nw);
  const a = HALL.ne, b = HALL.nw;
  const pa = PORCH.a, pb = PORCH.b;
  const cols = [0.05, 0.1, 0.19, 0.255, 0.565, 0.635, 0.705].map((t) => mix(a, b, t));
  const bays = PORCH_BAYS.map((t) => mix(pa, pb, t));
  // coupe au-delà du porche, pour ne pas le trancher
  pieces(a, b, 0, [0.565]).forEach((p, i) => {
    const near = (q) => p.has(q);
    const porch = near(mix(pa, pb, 0.5));
    parts[`wall_n_${i}`] = banco(`wall_n_${i}`, [
      wall(p.a, p.b, hallC, WALL_T, wallTop),
      ...(porch ? [wall(pa, pb, hallC, PORCH.depth + 0.4, 9.9, { batter: 0.12 })] : []),
      ...cols.filter(near).map((c) => `col(0.42, 9.3, 1.6) | move(${S(c).map(n).join(",")},0)`),
      ...(porch ? along(pa, pb, 0.95, 0.35).map((c) => `bulb(0.3, 1.3) | move(${S(mix(c, hallC, 0.02)).map(n).join(",")},9.7)`) : []),
    ], [
      // deux hautes baies en retrait, puis portes et fenêtres au fond
      ...(porch ? bays.map((c) => `slot(2.0, 7.4, 1.35) | rot(0,0,${n(ang)}) | move(${S(c).map(n).join(",")},0)`) : []),
      ...(porch ? bays.flatMap((c) => [
        cutOpening({ at: c, w: 1.5, h: 3.1, sill: 0, arched: true }, ang, 5),
        cutOpening({ at: c, w: 0.8, h: 1.1, sill: 4.9, arched: false }, ang, 5),
      ]) : []),
      ...NORTH_OPENINGS.filter((o) => near(o.at)).map((o) => cutOpening(o, ang)),
    ], { voxel: 0.14, keep: 0.22, seed: 11, trim: p.trim });
  });

  const sa = HALL.se, sb = HALL.sw, angS = angle(sa, sb);
  const colsS = [0.05, 0.21, 0.295, 0.385, 0.475, 0.595, 0.69].map((t) => mix(sa, sb, t));
  pieces(sa, sb, 15).forEach((p, i) => {
    parts[`wall_s_${i}`] = banco(`wall_s_${i}`, [
      wall(p.a, p.b, hallC, WALL_T, wallTop),
      ...colsS.filter(p.has).map((c) => `col(0.4, 9.3, 1.6) | move(${S(c).map(n).join(",")},0)`),
    ], SOUTH_OPENINGS.filter((o) => p.has(o.at)).map((o) => cutOpening(o, angS)), { voxel: 0.13, keep: 0.2, seed: 12, trim: p.trim });
  });

  const ca = [HALL.nw[0] + 0.6, HALL.nw[1]], cb = [HALL.sw[0] - 0.6, HALL.nw[1]];
  // colonnes engagées côté cour, entre les baies (vue xray)
  const bx = COURT_OPENINGS.map((o) => o.at[0]).sort((p, q) => p - q);
  const crest = bx.slice(1).map((x, i) => [(x + bx[i]) / 2, HALL.nw[1]]);
  pieces(ca, cb, 17).forEach((p, i) => {
    parts[`wall_court_${i}`] = banco(`wall_court_${i}`, [
      wall(p.a, p.b, hallC, WALL_T, wallTop, { batter: 0.1 }),
      ...crest.filter(p.has).map((c) => `col(0.36, 9.3, 1.5) | move(${S(c).map(n).join(",")},0)`),
    ], COURT_OPENINGS.filter((o) => p.has(o.at)).map((o) => cutOpening(o, 0)), { voxel: 0.15, keep: 0.25, seed: 13, trim: p.trim });
  });
}

// ── Tours d'escalier ──
for (const t of STAIR_TOWERS) {
  const p = ccw(t.pts.map(S)), c = centroid(p);
  const k = (f) => xy(p.map((q) => mix(c, q, f)));
  parts[t.id] = banco(t.id, [
    `loft([(0,${k(1.03)}),(${n(H.stairTower)},${k(0.92)})])`,
  ], [
    `slot(0.5, 0.7, 4) | move(${n(c[0])},${n(c[1])},8.61)`,
    `box(8, 0.5, 0.7, z0=0) | move(${n(c[0])},${n(c[1])},8.6)`,
  ], { voxel: 0.14, keep: 0.25, noise: 0.055, seed: 21 });
}

// ── Neuf rangées d'arcades : ogives hautes, imposte en léger retrait ──
{
  const sideX = (a, b, z) => mix(a, b, (z - a[1]) / (b[1] - a[1]))[0];
  ARCADES.forEach((row, r) => {
    const xN = sideX(HALL.ne, HALL.nw, row.z) - WALL_T + 0.25;
    const xS = sideX(HALL.se, HALL.sw, row.z) + WALL_T - 0.25;
    const p = [...row.pillars].sort((a, b) => a[0] - b[0]);
    const all = [[xS - 0.3, xS], ...p, [xN, xN + 0.3]];
    const top = H.ceiling + 0.2;
    const y = -row.z, t = PILLAR_T / 2;
    // coupes au milieu des piliers 4 et 7
    [[0, 4], [4, 7], [7, all.length - 1]].forEach(([i0, i1], k) => {
      const edges = all.slice(i0, i1 + 1);
      const mid = (e, s) => (e[0] + e[1]) / 2 + s * Math.min(0.5, (e[1] - e[0]) / 2 - 0.02);
      const first = i0 === 0 ? edges[0][0] : mid(edges[0], -1);
      const last = i1 === all.length - 1 ? edges[edges.length - 1][1] : mid(edges[edges.length - 1], 1);
      const pts = [[first, 0]];
      for (let i = 0; i < edges.length - 1; i++) {
        const x0 = edges[i][1], x1 = edges[i + 1][0], w = x1 - x0;
        if (w < 0.7) continue; // pilier accolé au mur
        const m = (x0 + x1) / 2, hw = w / 2, kk = hw + 0.13;
        const sp = 4.7, ap = Math.min(7.5, sp + 0.9 + w * 0.95);
        const f = (dx, u) => [m + dx * kk, sp + 0.12 + (ap - sp - 0.12) * u];
        pts.push([x0, 0], [x0, sp], [m - kk, sp + 0.12], f(-0.93, 0.3), f(-0.74, 0.58), f(-0.4, 0.84), f(0, 1),
          f(0.4, 0.84), f(0.74, 0.58), f(0.93, 0.3), [m + kk, sp + 0.12], [x1, sp], [x1, 0]);
      }
      pts.push([last, 0], [last, top], [first, top]);
      const cutAt = (e, d) => slice([(e[0] + e[1]) / 2, row.z], d);
      const trim = (i0 ? cutAt(edges[0], [-1, 0]) : "") + (i1 < all.length - 1 ? cutAt(edges[edges.length - 1], [1, 0]) : "");
      const name = `arcade_${r}_${k}`;
      parts[name] = banco(name, [
        `extrude2d(${xy(pts)}, ${n(y - t)}, ${n(y + t)}, plane="xz")`,
      ], [], { voxel: 0.15, keep: 0.16, noise: 0.045, scale: 0.7, seed: 30 + r, trim });
    });
  });
}

// ── Toiture percée de ses évents ──
{
  const inset = (p) => mix(p, hallC, 0.018);
  const slab = ccw([HALL.ne, HALL.se, HALL.sw, HALL.nw].map(inset).map(S));
  const inside = VENTS.filter(([x, z]) => z < 20.6 && z > -4.6);
  const chunks = (a, k) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
  let s = DEFS + `roof = extrude2d(${xy(slab)}, ${n(H.ceiling)}, ${n(H.hall)})`;
  for (const c of chunks(inside, 50)) s += ` | cut(cyl(0.17, 3, segs=12), ${at(c, H.hall - 0.3)})`;
  parts.roof = s + " | flat()\n";
  parts.vents = DEFS + `_cap = revolve([(0.2,0),(0.4,0),(0.36,0.16),(0.24,0.3),(0.2,0.3)], segs=14)
` +
    `vents = _cap | move(${S(inside[0]).map(n).join(",")},${n(H.hall - 0.04)})` +
    chunks(inside.slice(1), 50).map((c) => ` | add(_cap, ${at(c, H.hall - 0.04)})`).join("") + " | smooth(50)\n";
}

// ── Plafond : rondins de palmier serrés, posés d'une arcade à l'autre ──
AISLES.forEach((z, r) => {
  const depth = r === 0 ? HALL.ne[1] - WALL_T - ARCADES[0].z : r === 9 ? ARCADES[8].z - HALL.nw[1] - WALL_T : ARCADES[r - 1].z - ARCADES[r].z;
  const f = (HALL.ne[1] - z) / (HALL.ne[1] - HALL.nw[1]);
  const xN = HALL.ne[0] + (HALL.nw[0] - HALL.ne[0]) * f - WALL_T, xS = HALL.se[0] + (HALL.sw[0] - HALL.se[0]) * f + WALL_T;
  const pts = [];
  // les rondins s'écartent sous chaque évent pour laisser passer le jour
  const holes = VENTS.filter(([, vz]) => Math.abs(vz - z) < 1.2).map(([x]) => x);
  for (let x = xS + 0.2, i = 0; x < xN - 0.1; x += 0.27, i++) {
    if (holes.some((h) => Math.abs(h - x) < 0.25)) continue;
    pts.push([x + 0.03 * Math.sin(i * 2.3), z]);
  }
  parts[`beams_${r}`] = DEFS + `beams_${r} = cyl(0.075, ${n(depth)}, segs=6, axis=y)` +
    ` | move(${S(pts[0]).map(n).join(",")},${n(H.ceiling - 0.08)}) | add(cyl(0.075, ${n(depth)}, segs=6, axis=y), ${at(pts.slice(1), H.ceiling - 0.08)}) | flat()\n`;
});

// ── Galeries autour de la cour ──
{
  const cc = centroid(COURT), g = H.gallery;
  const mk = (name, oa, ob, ca, cb, { doors, windows, step }, seed) => {
    const ang = angle(ca, cb), angO = angle(oa, ob);
    // mur côté cour : son épaisseur part vers la galerie, à l'opposé du centre
    const far = mix(cc, mix(ca, cb, 0.5), 3);
    const inCols = along(ca, cb, step), outCols = along(oa, ob, step);
    const K = Math.ceil(len(sub(ob, oa)) / 14);
    const po = pieces(oa, ob, len(sub(ob, oa)) / K + 0.01), pi = pieces(ca, cb, len(sub(cb, ca)) / K + 0.01);
    po.forEach((p, i) => {
      const q = pi[i], id = `${name}_${i}`;
      // coupe commune aux deux murs : le plan passe par leurs deux raccords
      const cut = (t, s) => {
        const A = mix(oa, ob, t), B = mix(ca, cb, t), d = sub(B, A), dir = sub(ob, oa);
        const v = [-d[1], d[0]], g0 = Math.sign(v[0] * dir[0] + v[1] * dir[1]) * s;
        return slice(A, [v[0] * g0, v[1] * g0]);
      };
      const trim = (i ? cut(i / po.length, -1) : "") + (i < po.length - 1 ? cut((i + 1) / po.length, 1) : "");
      const col = (c) => `col(0.36, ${n(g + 0.1)}, 1.35) | move(${S(c).map(n).join(",")},0)`;
      parts[id] = banco(id, [
        wall(p.a, p.b, cc, 0.95, g + 0.55),
        wall(q.a, q.b, far, 0.85, g + 0.55, { batter: 0.1 }),
        `extrude2d(${xy(ccw([p.a, p.b, q.b, q.a].map(S)))}, ${n(g - 0.55)}, ${n(g)})`,
        ...inCols.filter(q.has).map(col),
        ...outCols.filter(p.has).map(col),
        ...(p.last ? [`col(0.8, ${n(g + 0.7)}, 0.9) | add(spindle(0.42, 1.9) | move(0,0,${n(g + 1.1)})) | move(${S(ob).map(n).join(",")},0)`] : []),
      ], [
        ...doors.map((t) => mix(ca, cb, t)).filter(q.has).map((c) => cutOpening({ at: c, w: 1.2, h: 2.6, sill: 0, arched: true }, ang, 1.2)),
        ...windows.map((t) => mix(oa, ob, t)).filter(p.has).map((c) => cutOpening({ at: c, w: 0.6, h: 0.95, sill: 2.9, arched: false }, angO, 1.2)),
      ], { voxel: 0.15, keep: 0.14, noise: 0.045, seed, trim });
    });
  };
  const [o0, o1, o2, o3] = GALLERY_OUT, [cN, cS, cSW, cNW] = COURT;
  mk("gallery_n", o0, o1, cN, cNW, { doors: [0.2, 0.42, 0.64, 0.86], windows: [0.35, 0.5, 0.65, 0.8], step: 3.4 }, 41);
  mk("gallery_w", o1, o2, cNW, cSW, { doors: [0.3, 0.5, 0.7], windows: [], step: 3.4 }, 42);
  mk("gallery_s", o3, o2, cS, cSW, { doors: [0.2, 0.42, 0.64, 0.86], windows: [0.25, 0.4, 0.55, 0.7], step: 3.4 }, 43);
}

// ── Terrasse, enceinte, escaliers ──
{
  const p = ccw(PLATFORM.map(S)), c = centroid(p);
  parts.terrace = DEFS + `terrace = loft([(-3.3,${xy(p.map((q) => mix(c, q, 1.004)))}),(0,${xy(p.map((q) => mix(c, q, 0.996)))})]) | flat()\n`;
  const pc = centroid(PLATFORM);
  ENCLOSURE.forEach((line, i) => {
    for (let k = 0; k < line.length - 1; k++) {
      pieces(line[k], line[k + 1], 17).forEach((p, m) => {
        const name = `enclosure_${i}_${k}_${m}`;
        const post = (q, corner) => `bulb(${corner ? 0.75 : 0.6}, ${corner ? 5.6 : 5.3}) | move(${S(mix(q, pc, 0.008)).map(n).join(",")},-3.3)`;
        parts[name] = banco(name, [
          wall(p.a, p.b, pc, 0.75, H.enclosure, { z0: -3.3, batter: 0.3 }),
          ...(p.first ? [post(line[k], k > 0)] : []),
          ...(p.last ? [post(line[k + 1], k + 1 < line.length - 1)] : []),
        ], [], { voxel: 0.14, keep: 0.14, noise: 0.07, scale: 0.55, seed: 51, trim: p.trim });
      });
    }
  });
  STAIRS.forEach((s) => {
    const d = S(s.dir), L = len(d), u = [d[0] / L, d[1] / L], v = [-u[1], u[0]], o = S(s.at);
    const q = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b];
    const quad = (a0, a1, b0, b1) => xy(ccw([q(a0, b0), q(a1, b0), q(a1, b1), q(a0, b1)]));
    const hw = s.w / 2, N = 10, solids = [];
    for (let i = 0; i < N; i++) solids.push(`extrude2d(${quad(-0.4 - i * 0.03, ((i + 1) * s.run) / N, -hw - 0.2 - i * 0.011, hw + 0.2 + i * 0.011)}, -3.3, ${n(-(i + 1) * 0.3 + 0.02)})`);
    parts[`steps_${s.id}`] = banco(`steps_${s.id}`, solids, [], { voxel: 0.075, keep: 0.12, noise: 0.03, scale: 1.4, seed: 60 });
    const flank = [];
    for (const g of [-1, 1]) {
      const b0 = g * hw, b1 = g * (hw + 0.75);
      flank.push(`loft([(-3.3,${quad(-0.3, s.run, b0, b1)}),(${n(-0.6)},${quad(-0.3, s.run - 0.2, b0 + g * 0.06, b1 - g * 0.12)}),(0.75,${quad(-0.3, s.run * 0.42, b0 + g * 0.1, b1 - g * 0.18)})])`);
      flank.push(`bulb(0.72, 4.9) | move(${q(s.run - 0.35, g * (hw + 0.42)).map(n).join(",")},-3.3)`);
      flank.push(`bulb(0.62, 5.6) | move(${q(0.1, g * (hw + 0.42)).map(n).join(",")},-3.3)`);
    }
    parts[`flank_${s.id}`] = banco(`flank_${s.id}`, flank, [], { voxel: 0.13, keep: 0.22, noise: 0.07, scale: 0.6, seed: 70 });
  });
  const tomb = [];
  const tc = centroid(TOMB);
  TOMB.forEach((a, i) => {
    const b = TOMB[(i + 1) % 4];
    tomb.push(wall(a, b, tc, 0.55, 1.35, { batter: 0.08, z0: -0.2 }));
    tomb.push(`bulb(0.5, 2.7) | move(${S(mix(a, tc, 0.04)).map(n).join(",")},-0.2)`);
    tomb.push(`bulb(0.4, 2.3) | move(${S(mix(mix(a, b, 0.5), tc, 0.05)).map(n).join(",")},-0.2)`);
  });
  parts.tomb = banco("tomb", tomb, [], { voxel: 0.13, keep: 0.4, noise: 0.06, seed: 81 });
  LOW_WALLS.forEach(([a, b], i) => {
    parts[`low_wall_${i}`] = banco(`low_wall_${i}`, [
      wall(a, b, tc, 0.6, 0.9, { batter: 0.05, z0: -0.2 }),
      ...[a, b].map((q) => `bulb(0.55, 2.4) | move(${S(q).map(n).join(",")},-0.2)`),
    ], [], { voxel: 0.13, keep: 0.4, noise: 0.06, seed: 85 + i });
  });
}

// ── Sols de la salle et de la cour, toron type ──
parts.floor_hall = DEFS + `floor_hall = extrude2d(${xy(ccw([HALL.ne, HALL.se, HALL.sw, HALL.nw].map((p) => S(mix(p, hallC, 0.01)))))}, -0.1, 0.03) | flat()\n`;
parts.toron = DEFS + `toron = cyl(0.045, 1, segs=6, at=(0,0.05,0.5)) | add(cyl(0.05, 0.96, segs=6), at=[(0.085,0.03,0.47),(-0.085,0.045,0.48),(0.045,-0.045,0.5),(-0.05,-0.04,0.46)]) | flat()\n`;

export default parts;
