import * as THREE from "three";
import { buildCity } from "./city";
import { makeWalkSpace, cityObstacles, type WallBox, type WalkSpace } from "./walk";
import {
  frustum, mesh, ogiveGeo, Instancer,
  merlonGeo, bulbGeo,
  bancoMat, texRepeat, toronMat, woodMat, eggMat, darkMat,
} from "./mosque";

/**
 * Reconstruction procédurale LOD0 de la Grande Mosquée de Sankoré
 * (Tombouctou, site UNESCO n° 119), guidée par la planche de référence du
 * client (/home/yacouba/Téléchargements/Mosquée Sankoré _ plan et
 * reconstitution 3D.png : vue satellite, plan, reconstitution 3D) et par
 * le corpus photographique (voir FIDELITE.md).
 *
 * Disposition conforme à la planche — enceinte CARRÉE ~56 × 56 :
 *   - grand minaret pyramidal WIDE (22 m N-S × 15 m E-O) au coin
 *     NORD-OUEST, débordant dehors sur la rue ouest ; son flanc est est
 *     ENCASTRÉ dans le flanc ouest de la salle : les deux volumes
 *     communiquent, aucun mur entre eux (demande client), le minaret
 *     ferme l'enceinte à cet endroit ;
 *   - salle de prière CONTINUE occupant toute la largeur du flanc NORD
 *     (24 m de profondeur, agrandie pour coïncider avec le minaret), un
 *     seul toit-terrasse sans séparation ;
 *   - cour centrale ouverte (réduite), sans arbres ;
 *   - entrée principale au SUD : passage libre, arche AJOURÉE (on entre
 *     en marchant) ;
 *   - ailes hautes continues ouest / sud / est.
 *
 * Repère LOCAL (rotations appliquées par viewer.placeGroup à az 83°) :
 *   +X = nord, −X = sud, +Z = qibla (est-NE), −Z = ouest.
 * Sol de la ville à y = −3 ; sol de la mosquée à y = −2,4 (dalle
 * affleurante 0,6 m).
 */

export interface SankoreBuild {
  group: THREE.Group;
  occluders: THREE.Object3D[];
}

const GROUND = -3;
const TERR = -2.4;

// Enceinte carrée (axes des murs, repère local)
const XN = 28, XS = -28, ZE = 28, ZW = -28;
const WALL_H = 5.2;
const WALL_T = 1.7;

// Porte principale au SUD (flanc −X) : passage libre le long de l'axe X
const GATE_Z0 = -3, GATE_Z1 = 3;

// Salle de prière : UN volume continu le long du flanc nord (demande
// client : pas de séparation visible sur le toit), AGRANDIE à 24 m de
// profondeur pour que son flanc ouest coïncide avec le minaret.
const HX0 = 4.0, HX1 = XN;   // profondeur (x) : 24 m
const HZ0 = -27, HZ1 = 27;   // longueur (z, E-O) : son flanc ouest reçoit le minaret
const HH = 8.4;

// ─── Matériaux : enduits beige-ocre de Tombouctou (photos du corpus) ──
const skSoft = bancoMat("#c8b28a", "#9a8156", "#665130", 2.4); // volumes lissés
texRepeat(skSoft, 3, 1.4);
const skWall = bancoMat("#c1ab82", "#8f7a52", "#5b4830", 2.3); // murs courants
texRepeat(skWall, 4, 1.8);
const skRoof = bancoMat("#bfa87e", "#8a734a", "#554227", 1.5, false); // toits battus
texRepeat(skRoof, 7, 5);
const skFloor = bancoMat("#c2a97e", "#8a734a", "#5b4830", 1.4, false); // terre battue
texRepeat(skFloor, 6, 6);
const skDark = bancoMat("#5a4830", "#3c2f1e", "#231a0e", 2, false); // alcôves sombres

// Toron de palmier de Sankoré : pieu effilé qui traverse le mur et ressort en
// pointe (photos de rue du corpus + planche « poutres en bois apparentes »).
// Géométrie distincte de celle de Djenné : on ne touche pas à Djenné.
const beamGeo = new THREE.CylinderGeometry(0.05, 0.14, 1, 5);

/**
 * Rangée de torons réguliers le long d'une face plane : de `from` à `to`
 * (coordonnée le long de la face), à la cote y, normale sortante `out`.
 * Utilisée sur la salle, les ailes et l'enceinte (rangées de la photo
 * `rue-nord` : poutres sous la crête).
 */
function toronRow(
  inst: Instancer, from: number, to: number, fixed: number, along: "x" | "z",
  y: number, out: "x+" | "x-" | "z+" | "z-", step = 1.8, len = 1.15
) {
  const [nx, nz] =
    out === "x+" ? [1, 0] : out === "x-" ? [-1, 0] : out === "z+" ? [0, 1] : [0, -1];
  const n = Math.max(1, Math.round((to - from) / step));
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n;
    const px = along === "x" ? t : fixed;
    const pz = along === "x" ? fixed : t;
    inst.addSpike({ x: px, y, z: pz }, { x: nx, y: 0, z: nz }, len);
  }
}

/**
 * Grand cadre ogival AJOURÉ : arche extérieure + arche intérieure
 * renversée, fermée sur le sol — le passage reste franchissable à la
 * marche et lisible « porte ouverte », contrairement à un plan plein.
 */
function ogiveOutline(p: THREE.Path | THREE.Shape, w: number, h: number) {
  p.moveTo(-w / 2, 0);
  p.lineTo(-w / 2, h * 0.42);
  p.quadraticCurveTo(-w / 2, h * 0.86, 0, h);
  p.quadraticCurveTo(w / 2, h * 0.86, w / 2, h * 0.42);
  p.lineTo(w / 2, 0);
}

function ogiveFrameGeo(w: number, h: number, frame = 0.4): THREE.ShapeGeometry {
  const iw = w - 2 * frame, ih = h - frame - 0.1;
  const s = new THREE.Shape();
  ogiveOutline(s, w, h);
  s.lineTo(iw / 2, 0);
  s.lineTo(iw / 2, ih * 0.42);
  s.quadraticCurveTo(iw / 2, ih * 0.86, 0, ih);
  s.quadraticCurveTo(-iw / 2, ih * 0.86, -iw / 2, ih * 0.42);
  s.lineTo(-iw / 2, 0);
  s.closePath();
  return new THREE.ShapeGeometry(s, 8);
}

/**
 * Tronc de pyramide à CAPS indépendants en x et z (le grand minaret de
 * Sankoré est nettement plus long N-S que profond E-W). Winding et
 * normales identiques à mosque.frustum.
 */
function taperBox(bx: number, bz: number, tx: number, tz: number, h: number, uvScale = 5): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const b = [V(-bx / 2, 0, -bz / 2), V(bx / 2, 0, -bz / 2), V(bx / 2, 0, bz / 2), V(-bx / 2, 0, bz / 2)];
  const t = [V(-tx / 2, h, -tz / 2), V(tx / 2, h, -tz / 2), V(tx / 2, h, tz / 2), V(-tx / 2, h, tz / 2)];
  const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, "x" | "z" | "xz"][] = [
    [b[3], b[2], t[2], t[3], "x"], // +Z
    [b[1], b[0], t[0], t[1], "x"], // −Z
    [b[2], b[1], t[1], t[2], "z"], // +X
    [b[0], b[3], t[3], t[0], "z"], // −X
    [t[3], t[2], t[1], t[0], "xz"],
    [b[0], b[1], b[2], b[3], "xz"],
  ];
  const pos: number[] = [], uv: number[] = [];
  const push = (p: THREE.Vector3, axis: "x" | "z" | "xz") => {
    pos.push(p.x, p.y, p.z);
    if (axis === "xz") uv.push(p.x / uvScale, p.z / uvScale);
    else uv.push((axis === "x" ? p.x : p.z) / uvScale, p.y / uvScale);
  };
  for (const [a, bb, cc, dd, axis] of faces) {
    push(a, axis); push(bb, axis); push(cc, axis);
    push(a, axis); push(cc, axis); push(dd, axis);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// ─── Grand minaret : masse pyramidale collée au flanc OUEST de la salle ───
// Planche : base LARGE (~22 m N-S × 15 m E-O), déborde de l'enceinte au
// coin nord-ouest. Décalé côté nord (x 6..28) pour que son flanc est
// coïncide PLEINEMENT avec le flanc ouest de la salle (demande client :
// les deux volumes communiquent) ; 0,2 m d'encastrement = aucune face
// double, aucun mur entre eux.
const MIN = {
  baseX: 22, baseZ: 15,   // x = N-S, z = E-O
  midX: 14, midZ: 9.8,
  topX: 6.5, topZ: 5.0,
  h1: 11.2, h2: 4.6,
};
const MIN_BODY = MIN.h1 + MIN.h2; // 15,8 m
const MXC = 17, MZC = -31.8;      // centre de la base : x 6..28, z −39,3..−24,3

/** Largeur du fût (cote complète) à la hauteur y, selon l'axe. */
function minW(y: number, axis: "x" | "z"): number {
  const c = THREE.MathUtils.clamp(y, 0, MIN_BODY);
  if (c <= MIN.h1) {
    return THREE.MathUtils.lerp(MIN[axis === "x" ? "baseX" : "baseZ"], MIN[axis === "x" ? "midX" : "midZ"], c / MIN.h1);
  }
  return THREE.MathUtils.lerp(MIN[axis === "x" ? "midX" : "midZ"], MIN[axis === "x" ? "topX" : "topZ"], (c - MIN.h1) / MIN.h2);
}

function buildMinaret(): THREE.Group {
  const g = new THREE.Group();
  const torons = new Instancer(g, beamGeo, toronMat);
  const cones = new Instancer(g, merlonGeo, skSoft);

  // socle battu qui ancre la masse dans la dalle (aucun « décollage »)
  g.add(mesh(frustum(MIN.baseX + 1.4, MIN.baseZ + 1.6, 1.1, 0.3, 5), skFloor, 0, 0, 0));

  // fût : deux troncs de pyramide (une seule cassure visible) — géométrie
  // construite de 0 à h : on la pose à sa COTE DE BASE (mesh n'est pas centré)
  g.add(mesh(taperBox(MIN.baseX, MIN.baseZ, MIN.midX, MIN.midZ, MIN.h1), skSoft, 0, 0, 0));
  g.add(mesh(taperBox(MIN.midX, MIN.midZ, MIN.topX, MIN.topZ, MIN.h2), skSoft, 0, MIN.h1, 0));

  // bourrelet au sommet (photos : lèvre fine au-dessus du retrait haut)
  g.add(mesh(new THREE.BoxGeometry(MIN.topX + 0.5, 0.3, MIN.topZ + 0.5), skSoft, 0, MIN_BODY + 0.15, 0));

  // merlons pointus aux angles des deux retraits (vue 3D de référence)
  for (const yy of [MIN.h1, MIN_BODY]) {
    const hx = minW(yy, "x") / 2 - 0.3, hz = minW(yy, "z") / 2 - 0.3;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cones.add({ x: sx * hx, y: yy + 0.6, z: sz * hz }, undefined, 1.9);
    }
  }

  // torons en faisceaux réguliers sur les quatre faces : traversent le mur
  // et ressortent en pointes, du haut du socle au sommet (photos + planche)
  for (let yy = 1.7; yy < MIN_BODY - 0.5; yy += 1.0) {
    const hx = minW(yy, "x") / 2 - 0.16, hz = minW(yy, "z") / 2 - 0.16;
    const nx = Math.max(4, Math.round((2 * hx) / 1.25));
    const nz = Math.max(4, Math.round((2 * hz) / 1.25));
    for (let i = 0; i <= nx; i++) {
      const u = -hx + (2 * hx * i) / nx;
      torons.addSpike({ x: u, y: yy, z: hz }, { x: 0, y: 0, z: 1 }, 1.15);
      torons.addSpike({ x: u, y: yy, z: -hz }, { x: 0, y: 0, z: -1 }, 1.15);
    }
    for (let i = 0; i <= nz; i++) {
      const w = -hz + (2 * hz * i) / nz;
      torons.addSpike({ x: hx, y: yy, z: w }, { x: 1, y: 0, z: 0 }, 1.15);
      torons.addSpike({ x: -hx, y: yy, z: w }, { x: -1, y: 0, z: 0 }, 1.15);
    }
  }

  // fenêtres sombres éparpillées (plan : petits percements)
  const winGeo = new THREE.PlaneGeometry(0.5, 0.7);
  const wins: [number, number, number, number][] = [
    [-1.4, MIN.h1 - 1.4, minW(MIN.h1 - 1.4, "z") / 2 + 0.04, 0],
    [1.2, MIN.h1 + 1.5, minW(MIN.h1 + 1.5, "z") / 2 + 0.04, 0],
    [-0.3, MIN.h1 + 2.5, minW(MIN.h1 + 2.5, "z") / 2 + 0.04, 0],
    [minW(MIN.h1 - 1.8, "x") / 2 + 0.04, MIN.h1 - 1.8, -0.9, Math.PI / 2],
    [-0.9, MIN.h1 + 2.1, -minW(MIN.h1 + 2.1, "z") / 2 - 0.04, Math.PI],
  ];
  for (const [wx, wy, wz, ry] of wins) {
    const win = new THREE.Mesh(winGeo, darkMat);
    win.position.set(wx, wy, wz);
    win.rotation.y = ry;
    g.add(win);
  }

  // porte côté rue (ouest −Z), niche côté est (salle) — ogives AJOURÉES
  const door = new THREE.Mesh(ogiveFrameGeo(1.9, 3.0, 0.35), skSoft);
  door.position.set(0.8, 0.15, -minW(2, "z") / 2 - 0.05);
  door.rotation.y = Math.PI;
  g.add(door);
  const niche = new THREE.Mesh(ogiveFrameGeo(2.2, 3.4, 0.35), skSoft);
  niche.position.set(-0.6, 0.05, minW(4, "z") / 2 + 0.05);
  g.add(niche);

  // couronne : bulbes ENRACINÉS dans le sommet (aucun élément flottant)
  const crown = (cx: number, cz: number, sx: number, sy: number) => {
    const c = new THREE.Mesh(bulbGeo, skSoft);
    c.scale.set(sx, sy, sx);
    c.position.set(cx, MIN_BODY + sy * 0.33, cz); // base sous le sommet
    c.castShadow = true;
    g.add(c);
  };
  crown(-1.7, 0.4, 1.15, 2.3);
  crown(0.4, -1.1, 0.9, 1.65);
  crown(1.4, 1.0, 1.05, 2.75);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 5), toronMat);
  stick.position.set(1.4, MIN_BODY + 2.98, 1.0); // base dans le gros bulbe
  g.add(stick);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), eggMat);
  ball.position.set(1.4, MIN_BODY + 3.98, 1.0);
  g.add(ball);

  torons.flush();
  cones.flush();
  return g;
}

// ─── Mur d'enceinte ─────────────────────────────────────────────

/**
 * Segment d'enceinte (x0,z0)→(x1,z1) : murs fruit, crête à merlons
 * coniques, bourrelets de banco sur la face extérieure, cornes
 * d'angle. ox/oz = direction de la face extérieure du flanc.
 */
function enceinteWall(
  group: THREE.Group, occluders: THREE.Object3D[],
  x0: number, z0: number, x1: number, z1: number,
  ox: number, oz: number, h = WALL_H,
  skip?: (x: number, z: number) => boolean
) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const along = Math.abs(dx) >= Math.abs(dz) ? "x" : "z";
  const wB = along === "x" ? len : WALL_T;
  const dB = along === "x" ? WALL_T : len;
  const m = mesh(frustum(wB, dB, h, 0.35, 4), skWall, (x0 + x1) / 2, TERR, (z0 + z1) / 2);
  group.add(m);
  occluders.push(m);

  const nx = dx / len, nz = dz / len;
  const cones = new Instancer(group, merlonGeo, skWall);
  const studs = new Instancer(group, bulbGeo, skSoft);
  const n = Math.floor(len / 1.3);
  for (let i = 0; i <= n; i++) {
    const t = (len * i) / n;
    cones.add({ x: x0 + nx * t, y: TERR + h + 0.25, z: z0 + nz * t }, undefined, 0.9);
  }
  // bourrelets de crête côté extérieur (bosses rondes des photos de rue)
  const nB = Math.floor(len / 4.6);
  for (let i = 0; i < nB; i++) {
    const t = (len * (i + 0.6)) / nB;
    // à la crête le mur a perdu taper (=0.35) par côté : on encastre le bulbe
    studs.addScaled(
      { x: x0 + nx * t + ox * (WALL_T / 2 - 0.42), y: TERR + h + 0.35, z: z0 + nz * t + oz * (WALL_T / 2 - 0.42) },
      0.6, 0.9, 0.6
    );
  }
  // cornes d'angle aux deux extrémités
  for (const f of [0.15, 0.985]) {
    const t = len * f;
    studs.addScaled(
      { x: x0 + nx * t + ox * (WALL_T / 2 - 0.1), y: TERR + h + 0.6, z: z0 + nz * t + oz * (WALL_T / 2 - 0.1) },
      1.1, 1.25, 1.1
    );
  }
  cones.flush();
  studs.flush();

  // ── contreforts extérieurs réguliers (planche : « contreforts sur les
  //    murs » ; photo `rue-nord` : pilastres à tête ronde) ──
  const pilas = new Instancer(group, frustum(0.95, 0.5, h + 0.1, 0.12, 4), skWall);
  const caps = new Instancer(group, bulbGeo, skSoft);
  const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  const quat = along === "x" ? undefined : rot;
  const nP = Math.max(2, Math.round(len / 4.2));
  const pT: number[] = [];
  for (let i = 1; i < nP; i++) {
    const t = (len * i) / nP;
    pT.push(t);
    const px = x0 + nx * t + ox * (WALL_T / 2 - 0.02);
    const pz = z0 + nz * t + oz * (WALL_T / 2 - 0.02);
    if (skip?.(px, pz)) continue;
    pilas.add({ x: px, y: TERR, z: pz }, quat);
    caps.addScaled(
      { x: px + ox * 0.16, y: TERR + h + 0.12, z: pz + oz * 0.16 },
      along === "x" ? 1.0 : 0.62, 0.85, along === "x" ? 0.62 : 1.0
    );
  }
  pilas.flush();
  caps.flush();

  // ── torons de palmier sous la crête, face extérieure (photo `rue-nord`) ──
  const beams = new Instancer(group, beamGeo, toronMat);
  const yb = h - 1.2;
  const off = WALL_T / 2 - 0.35 * (yb / h) - 0.12;
  const b0 = 0.3, b1 = len - 0.3;
  const nT = Math.max(1, Math.round((b1 - b0) / 1.9));
  for (let i = 0; i <= nT; i++) {
    const t = b0 + ((b1 - b0) * i) / nT;
    if (pT.some((v) => Math.abs(v - t) < 0.62)) continue; // pas dans un contrefort
    const px = x0 + nx * t + ox * off;
    const pz = z0 + nz * t + oz * off;
    if (skip?.(px, pz)) continue;
    beams.addSpike({ x: px, y: TERR + yb, z: pz }, { x: ox, y: 0, z: oz }, 1.1);
  }
  beams.flush();
}

/**
 * AILE HAUTE CONTINUE (proportions de la salle de prière) : un seul
 * volume fruité de hauteur HH, une seule dalle + rehausse périphérique
 * continue, évents sur la dalle, portes ogivales sombres côté cour.
 * Remplace les bandes de « petites chambres » (demande client : tout
 * doit faire partie de la salle, mêmes proportions).
 */
function wing(
  group: THREE.Group, occluders: THREE.Object3D[],
  x0: number, z0: number, x1: number, z1: number,
  face: "x+" | "z-", doorsAt: number[]
) {
  const w = x1 - x0, d = z1 - z0;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const H = HH;
  const body = mesh(frustum(w, d, H, 0.5, 5), skWall, cx, TERR, cz);
  group.add(body);
  occluders.push(body);
  const ry = TERR + H;
  group.add(mesh(new THREE.BoxGeometry(w - 1, 0.35, d - 1), skRoof, cx, ry + 0.05, cz));
  group.add(mesh(new THREE.BoxGeometry(0.35, 0.5, d - 1.2), skWall, x0 + 0.85, ry + 0.43, cz));
  group.add(mesh(new THREE.BoxGeometry(0.35, 0.5, d - 1.2), skWall, x1 - 0.85, ry + 0.43, cz));
  group.add(mesh(new THREE.BoxGeometry(w - 1.2, 0.5, 0.35), skWall, cx, ry + 0.43, z0 + 0.85));
  group.add(mesh(new THREE.BoxGeometry(w - 1.2, 0.5, 0.35), skWall, cx, ry + 0.43, z1 - 0.85));
  // évents ancrés sur la dalle (axe long)
  const ventGeo = new THREE.ConeGeometry(0.5, 1.4, 7);
  const longZ = d >= w;
  for (const t of [0.28, 0.72]) {
    const vent = new THREE.Mesh(ventGeo, skWall);
    vent.position.set(longZ ? cx : x0 + w * t, ry + 0.9, longZ ? z0 + d * t : cz);
    vent.castShadow = true;
    group.add(vent);
  }
  // portes ogivales sombres côté cour (léger retrait sous le fruit)
  for (const a of doorsAt) {
    const door = new THREE.Mesh(ogiveGeo(1.8, 3.2), skDark);
    if (face === "x+") {
      door.position.set(x1 - 0.28, TERR + 0.1, a);
      door.rotation.y = Math.PI / 2;
    } else {
      door.position.set(a, TERR + 0.1, z0 + 0.28);
      door.rotation.y = Math.PI;
    }
    group.add(door);
  }
}

// ─── Construction principale ─────────────────────────────────────

export function buildSankore(): SankoreBuild {
  const group = new THREE.Group();
  const occluders: THREE.Object3D[] = [];

  // ── sol de la ville, faubourgs, végétation — générateur sahélien partagé ──
  group.add(buildCity("tombouctou"));

  // ── dalle affleurante sous l'enceinte + liseré sous le minaret ──
  {
    const slab = mesh(new THREE.BoxGeometry(58.8, TERR - GROUND, 58.8), skFloor, 0, (GROUND + TERR) / 2, 0);
    group.add(slab);
    occluders.push(slab);
    // ANCRAGE du minaret : talus en pente douce sous le liseré, du côté
    // rue (ouest) et nord — la masse est visiblement posée, pas flottante.
    const skirt = mesh(frustum(30, 22, TERR - GROUND, 3, 5), skFloor, MXC, GROUND, -38);
    group.add(skirt);
    occluders.push(skirt);
    // liseré du minaret (la masse déborde de l'enceinte). 2 cm au-dessus
    // du talus : évite le z-fighting sur le recouvrement.
    const apron = mesh(new THREE.BoxGeometry(30, TERR - GROUND + 0.02, 18), skFloor, MXC, (GROUND + TERR + 0.02) / 2, -37);
    group.add(apron);
    occluders.push(apron);
  }

  // ── grand minaret au NORD-OUEST, collé au flanc ouest de la salle ──
  const min = buildMinaret();
  min.position.set(MXC, TERR, MZC);
  group.add(min);
  occluders.push(min);

  // ── SALLE DE PRIÈRE : un seul volume continu le long du mur nord ──
  {
    const hall = mesh(frustum(HX1 - HX0, HZ1 - HZ0, HH, 0.5, 5), skWall, (HX0 + HX1) / 2, TERR, (HZ0 + HZ1) / 2);
    group.add(hall);
    occluders.push(hall);
    // toit-terrasse : une seule dalle + rehausse périphérique CONTINUE
    // (aucun merlon, aucune séparation — demande client)
    const ry = TERR + HH;
    group.add(mesh(new THREE.BoxGeometry(HX1 - HX0 - 1, 0.35, HZ1 - HZ0 - 1), skRoof, (HX0 + HX1) / 2, ry + 0.05, (HZ0 + HZ1) / 2));
    group.add(mesh(new THREE.BoxGeometry(0.35, 0.5, HZ1 - HZ0 - 0.4), skWall, HX0 - 0.15, ry + 0.43, (HZ0 + HZ1) / 2));
    group.add(mesh(new THREE.BoxGeometry(0.35, 0.5, HZ1 - HZ0 - 0.4), skWall, HX1 - 0.85, ry + 0.43, (HZ0 + HZ1) / 2));
    group.add(mesh(new THREE.BoxGeometry(HX1 - HX0 - 1.2, 0.5, 0.35), skWall, (HX0 + HX1) / 2, ry + 0.43, HZ0 + 0.85));
    group.add(mesh(new THREE.BoxGeometry(HX1 - HX0 - 1.2, 0.5, 0.35), skWall, (HX0 + HX1) / 2, ry + 0.43, HZ1 - 0.85));
    // deux évents coniques ancrés sur la dalle
    const ventGeo = new THREE.ConeGeometry(0.55, 1.5, 7);
    for (const vz of [-9, 9]) {
      const vent = new THREE.Mesh(ventGeo, skWall);
      vent.position.set((HX0 + HX1) / 2, ry + 0.95, vz);
      vent.castShadow = true;
      group.add(vent);
    }
    // fenêtres hautes sur la face qibla (est, +Z — bande x 8..28)
    for (let wx = HX0 + 2.5; wx <= HX1 - 2.5; wx += 3.2) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.85), darkMat);
      // face qibla à y 6,2 : recul de taper·y/h ≈ 0,37
      win.position.set(wx, TERR + HH - 2.2, HZ1 - 0.39);
      group.add(win);
    }

    // ENTRÉE DU HALL : maisons-passage en SAILLIE (comme le portail sud) —
    // montants épais + toit + grande ogive AJOURÉE côté cour ; on entre
    // en marchant jusqu'au vantail sombre de la salle
    const porch = new THREE.Group();
    const PY = TERR, PX0 = HX0 - 4.6, PW = 4.6, PZ = 3.0, PTH = 0.8, PHH = 5.85;
    const pw1 = mesh(new THREE.BoxGeometry(PW, PHH, PTH), skWall, PX0 + PW / 2, PY + PHH / 2, -PZ);
    const pw2 = mesh(new THREE.BoxGeometry(PW, PHH, PTH), skWall, PX0 + PW / 2, PY + PHH / 2, PZ);
    const proof = mesh(new THREE.BoxGeometry(PW + 0.4, 0.35, 2 * PZ + 0.8), skRoof, PX0 + PW / 2, PY + PHH + 0.17, 0);
    porch.add(pw1, pw2, proof);
    occluders.push(pw1, pw2, proof);
    // merlons d'angle sur le toit du porche (encastrés dans la dalle)
    const porchCones = new Instancer(porch, merlonGeo, skWall);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      porchCones.add({ x: PX0 + PW / 2 + sx * (PW / 2 - 0.55), y: PY + PHH + 0.52, z: sz * (PZ + PTH / 2 - 0.55) }, undefined, 0.5);
    }
    porchCones.flush();
    // grande ogive AJOURÉE couvrant toute la gueule du porche + seuil sombre
    const poring = new THREE.Mesh(ogiveFrameGeo(6.7, 4.7, 0.5), skSoft);
    poring.position.set(PX0 - 0.08, PY + 0.05, 0);
    poring.rotation.y = -Math.PI / 2;
    porch.add(poring);
    group.add(mesh(new THREE.BoxGeometry(0.55, 0.05, 5.2), skDark, PX0 + 0.35, TERR + 0.025, 0));
    // vantail sombre sur la face de la salle (on marche jusqu'à lui)
    const leaf2 = new THREE.Mesh(ogiveGeo(4.4, 4.1), skDark);
    leaf2.position.set(HX0 + 0.07, PY + 0.03, 0);
    leaf2.rotation.y = -Math.PI / 2;
    porch.add(leaf2);
    group.add(porch);
  }

  // ── enceinte carrée : crête merlonnée + bourrelets extérieurs ──
  //    Le flanc ouest s'arrête DANS le minaret (x 6) : le minaret ferme
  //    l'enceinte au nord-ouest, plus aucun mur entre lui et la salle
  //    (demande client : les deux communiquent).
  enceinteWall(group, occluders, XS, ZW, 6.5, ZW, 0, -1);       // ouest (−Z), jusqu'au minaret
  enceinteWall(group, occluders, XS, ZE, XN, ZE, 0, 1);         // est (+Z)
  enceinteWall(group, occluders, XN, ZW, XN, ZE, 1, 0);         // nord (+X)
  enceinteWall(group, occluders, XS, ZW, XS, GATE_Z0, -1, 0);   // sud, tronçon ouest
  enceinteWall(group, occluders, XS, GATE_Z1, XS, ZE, -1, 0);   // sud, tronçon est

  // ── porte principale au SUD : blocs + linteau + ARCHES AJOURÉES ──
  {
    const PH = 6.4;
    const px0 = XS - 3.4, px1 = XS + 3.4;
    for (const [az0, az1] of [[-5.6, GATE_Z0 - 0.4], [GATE_Z1 + 0.4, 5.6]] as [number, number][]) {
      const block = mesh(
        frustum(px1 - px0, az1 - az0, PH, 0.4, 4),
        skSoft, (px0 + px1) / 2, TERR, (az0 + az1) / 2
      );
      group.add(block);
      occluders.push(block);
    }
    // tête du portail : bande pleine d'un bout à l'autre des blocs
    // latéraux, DÉGAGÉE au-dessus de la clé de l'ogive (apex 4,75 < bas
    // 4,85) — le passage reste lisible « ouvert » sous l'arche
    group.add(mesh(
      new THREE.BoxGeometry(px1 - px0, PH - 4.85, GATE_Z1 - GATE_Z0 + 5.2),
      skSoft, (px0 + px1) / 2, TERR + (PH + 4.85) / 2, (GATE_Z0 + GATE_Z1) / 2
    ));
    // arche AJOURÉE sur chaque face (rue et cour) : on regarde au travers
    for (const sx of [-1, 1]) {
      const arch = new THREE.Mesh(ogiveFrameGeo(GATE_Z1 - GATE_Z0 + 0.8, 4.7, 0.45), skSoft);
      arch.position.set(sx > 0 ? px1 - 0.07 : px0 + 0.07, TERR + 0.05, (GATE_Z0 + GATE_Z1) / 2);
      arch.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(arch);
    }
    // doigts de contrefort à pointe aux angles (photos)
    for (const fx of [px0 + 0.5, px1 - 0.5]) {
      for (const fz of [GATE_Z0 - 1.45, GATE_Z1 + 1.45]) {
        const fh = PH + 1.1;
        const f = mesh(frustum(1.4, 1.4, fh, 0.55, 5), skWall, fx, TERR, fz);
        f.scale.set(0.55, 1, 0.55);
        f.castShadow = true;
        group.add(f);
        const tip = new THREE.Mesh(merlonGeo, skSoft);
        tip.scale.setScalar(1.3);
        tip.position.set(fx, TERR + fh + 0.35, fz); // encastré dans la pointe
        group.add(tip);
      }
    }
    // merlons sur la crête du portail
    const portMerlons = new Instancer(group, merlonGeo, skWall);
    for (let z = -4.8; z <= 4.8; z += 1.3) {
      portMerlons.add({ x: px0 + 0.75, y: TERR + PH + 0.35, z }, undefined, 0.8);
      portMerlons.add({ x: px1 - 0.75, y: TERR + PH + 0.35, z }, undefined, 0.8);
    }
    portMerlons.flush();
    // vantail clouté en bois sombre rabattu ouvert contre le montant
    const leaf = mesh(new THREE.BoxGeometry(0.14, 3.7, 1.8), woodMat, px0 - 0.5, TERR + 1.85, GATE_Z0 - 0.9);
    leaf.rotation.y = 0.5;
    group.add(leaf);
    for (let i = 0; i < 6; i++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), toronMat);
      stud.position.set(px0 - 0.62, TERR + 0.6 + i * 0.6, GATE_Z0 - 0.9 + 0.55);
      group.add(stud);
    }
  }

  // ── AILES HAUTES CONTINUES : toutes à la hauteur/proportion de la
  //    salle de prière, un seul volume par aile (demande client : plus de
  //    « petites chambres », tout fait partie de la salle) ──
  wing(group, occluders, XS + 0.6, -20.6, XS + 7.6, -3.7, "x+", [-17.5, -12, -6.5]);
  wing(group, occluders, XS + 0.6, 3.7, XS + 7.6, 27.4, "x+", [7, 12.5, 18, 23.5]);
  wing(group, occluders, -20.2, ZE - 7.4, HX0, ZE - 0.4, "z-", [-15, -8, -1]);

  // ── torons de palmier sur les grands murs (planche : « poutres en bois
  //    apparentes » ; photo `rue-nord`) : une rangée sous la corniche ──
  {
    const beams = new Instancer(group, beamGeo, toronMat);
    const y = TERR + 5.6;
    // face cour de la salle (fruit 0,5 sur 8,4) — de part et d'autre du porche
    const hx = HX0 + 0.5 * (5.6 / HH) - 0.12;
    toronRow(beams, HZ0 + 2.2, -4.8, hx, "z", y, "x-", 1.9, 1.0);
    toronRow(beams, 4.8, HZ1 - 2.2, hx, "z", y, "x-", 1.9, 1.0);
    // faces cour des ailes sud (x = x1)
    const wx = -20.4 - 0.5 * (5.6 / HH) + 0.12;
    toronRow(beams, -20.2, -3.9, wx, "z", y, "x+", 1.9, 1.0);
    toronRow(beams, 3.9, 27.2, wx, "z", y, "x+", 1.9, 1.0);
    // face cour de l'aile est (z = z0)
    const ez = ZE - 7.4 + 0.5 * (5.6 / HH) - 0.12;
    toronRow(beams, -19.8, HX0 - 0.2, ez, "x", y, "z-", 1.9, 1.0);
    beams.flush();
  }

  return { group, occluders };
}

/**
 * La ville (buildCity) sème ses obstacles dans le WalkSpace partagé de
 * Djenné ; on les transfère dans l'espace de marche de Sankoré.
 */
export function moveCityObstacles(walk: WalkSpace) {
  walk.obstacles.push(...cityObstacles);
  cityObstacles.length = 0;
}

// ─── Espace de marche : enceinte carrée, porte libre, hall pénétrable ──

const seg = (x0: number, z0: number, x1: number, z1: number): WallBox => ({
  x0: Math.min(x0, x1) - 0.45, z0: Math.min(z0, z1) - 0.45,
  x1: Math.max(x0, x1) + 0.45, z1: Math.max(z0, z1) + 0.45,
});

const sankoreWalls: WallBox[] = [
  // périmètre (flanc sud −X percé de la porte : passage z −3..3 LIBRE)
  seg(XN, ZW, XN, ZE),
  seg(XS, ZE, XN, ZE),
  seg(XS, ZW, 6.5, ZW),                 // ouest : s'arrête dans le minaret
  seg(XS, ZW, XS, GATE_Z0 - 0.6),
  seg(XS, GATE_Z1 + 0.6, XS, ZE),
  // portail : blocs côtés (le passage reste libre)
  seg(XS - 3.9, -5.6, XS + 3.9, GATE_Z0 - 0.4),
  seg(XS - 3.9, GATE_Z1 + 0.4, XS + 3.9, 5.6),
  // porche d'entrée du hall (x HX0−4,6..HX0, montants centres z ±3) :
  // montants latéraux + fond à la face du hall ; l'axe |z|<2,3 reste
  // praticable — on entre en marchant jusqu'aux deux ogives
  seg(HX0 - 4.6, -3.4, HX0, -2.6),
  seg(HX0 - 4.6, 2.6, HX0, 3.4),
  seg(HX0 - 1.0, HZ0 - 0.6, HX0 - 1.0, HZ1 + 0.6),
  // grande salle : flancs sud et est
  seg(HX0 - 0.6, HZ0 - 0.6, XN + 0.6, -1.5),
  seg(HX0 - 0.6, 1.5, XN + 0.6, HZ1 + 0.6),
  // grand minaret débordant
  seg(MXC - MIN.baseX / 2 - 0.4, MZC - MIN.baseZ / 2 - 0.4, MXC + MIN.baseX / 2 + 0.4, MZC + MIN.baseZ / 2 + 0.4),
  // ailes hautes continues (mêmes emprises que les volumes)
  seg(XS, -20.6, XS + 7.6, -3.7),
  seg(XS, 3.7, XS + 7.6, 27.4),
  seg(-20.2, ZE - 7.4, HX0, ZE),
];

/** Sol : −3 dans la rue, −2,4 dans la mosquée ; rampe dans la porte sud. */
function sankoreGroundY(lx: number, lz: number): number {
  // talus + liseré du minaret côté rue (le minaret déborde de l'enceinte)
  if (lx >= MXC - 15 && lx <= MXC + 15 && lz >= -46 && lz <= -27) return TERR;
  // couloir de la porte sud : lissage rue → cour
  if (Math.abs(lz) <= GATE_Z1 && lx <= XS + 0.9 && lx >= XS - 4.6) {
    const t = THREE.MathUtils.clamp((lx - (XS - 4.6)) / 4.4, 0, 1);
    return GROUND + (TERR - GROUND) * t;
  }
  if (lx >= -28.9 && lx <= XN + 0.9 && lz >= -28.9 && lz <= ZE + 0.9) return TERR;
  return GROUND;
}

export const sankoreWalk = makeWalkSpace({
  walls: sankoreWalls,
  groundY: sankoreGroundY,
  maxR: 235,
});
