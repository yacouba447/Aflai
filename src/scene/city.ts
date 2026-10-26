import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cityObstacles } from "./walk";
import { seamlessCanvas, canvasTex, bumpTex } from "./textures";

/**
 * Ville et sol, dans le repère local de la mosquée (sol de la ville à y = −3).
 * Remplace l'ancienne boîte instanciée « Minecraft » : chaque maison est un
 * volume de banco à murs en pente douce (fruit), pied de mur plus brut, porte
 * et fenêtres en retrait sombre, poutres de palmier saillantes, parapet de
 * terrasse et merlons d'angle — le tout fondu par prototype et instancié le
 * long d'anneaux d'habitat séparés par des ruelles radiales. Les arbres sont
 * des acacias ombrelles et des neems aux houppiers bruités.
 */

// pseudo-random fixe : la ville est identique d'un chargement à l'autre
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ─── Textures procédurales, motifs wraps aux bords = tuilage invisible ───

function sandTexture(): THREE.CanvasTexture {
  return canvasTex(seamlessCanvas(1024, (g, wr) => {
    g.fillStyle = "#c69a69";
    g.fillRect(0, 0, 1024, 1024);
    // grandes ondulations de dune plate
    for (let i = 0; i < 26; i++) {
      const r = 60 + rnd() * 240;
      wr(rnd() * 1024, rnd() * 1024, r, (x, y) => {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, rnd() < 0.5 ? "rgba(214,176,120,0.32)" : "rgba(146,108,64,0.2)");
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
    // traînées de vent
    g.globalAlpha = 0.05;
    for (let i = 0; i < 130; i++) {
      const x0 = rnd() * 1024, y0 = rnd() * 1024;
      const l = 30 + rnd() * 190, a = rnd() * Math.PI, bow = (rnd() - 0.5) * 30;
      const col = rnd() < 0.5 ? "#e8d6ae" : "#96713f";
      const lw = 0.8 + rnd() * 2.6;
      wr(x0, y0, l + 40, (x, y) => {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + bow, x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      });
    }
    g.globalAlpha = 1;
    // grains de sable et menus cailloux
    for (let i = 0; i < 5200; i++) {
      const v = rnd();
      g.fillStyle = v < 0.45 ? "rgba(96,68,38,0.13)" : v < 0.8 ? "rgba(230,210,172,0.15)" : "rgba(120,96,70,0.3)";
      const s = v > 0.97 ? 2.4 + rnd() * 2 : 1 + rnd();
      g.fillRect(rnd() * 1024, rnd() * 1024, s, s);
    }
    // fines craquelures sèches
    g.strokeStyle = "rgba(104,72,40,0.15)";
    for (let i = 0; i < 40; i++) {
      const lw = 0.7 + rnd();
      const pts: number[] = [];
      let x = rnd() * 1024, y = rnd() * 1024;
      pts.push(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 70; y += (rnd() - 0.5) * 70;
        pts.push(x, y);
      }
      wr(pts[0], pts[1], 120, (ox, oy) => {
        const dx = ox - pts[0], dy = oy - pts[1];
        g.lineWidth = lw;
        g.beginPath();
        for (let k = 0; k < pts.length; k += 2) {
          if (k === 0) g.moveTo(pts[k] + dx, pts[k + 1] + dy);
          else g.lineTo(pts[k] + dx, pts[k + 1] + dy);
        }
        g.stroke();
      });
    }
  }));
}

function houseCanvas(): HTMLCanvasElement {
  return seamlessCanvas(512, (g, wr) => {
    g.fillStyle = "#d3ab7d";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 34; i++) {
      const r = 30 + rnd() * 120;
      wr(rnd() * 512, rnd() * 512, r, (x, y) => {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, rnd() < 0.5 ? "rgba(224,188,140,0.28)" : "rgba(150,110,64,0.16)");
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
    // reprises d'enduit et courtes coulures de pluie (des traits pleine
    // hauteur donnaient un effet « planches de bois » de trop près)
    for (let i = 0; i < 70; i++) {
      const alpha = 0.04 + rnd() * 0.07, lw = 1 + rnd() * 4;
      const x0 = rnd() * 512, sway = (rnd() - 0.5) * 14, drift = (rnd() - 0.5) * 8;
      const col = rnd() < 0.5 ? "#a3763f" : "#e3c496";
      const y0 = rnd() * 400, len = 40 + rnd() * 110;
      wr(x0, y0, 40, (x, y) => {
        g.globalAlpha = alpha;
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + sway, y + len * 0.5, x + drift, y + len);
        g.stroke();
      });
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 1900; i++) {
      g.fillStyle = "rgba(90,62,32,0.1)";
      g.fillRect(rnd() * 512, rnd() * 512, 1.5, 1.5);
    }
  });
}

// ─── Matériaux ────────────────────────────────────────────────

const sandTex = sandTexture();
const groundMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, metalness: 0 });
const houseCv = houseCanvas();
const houseMat = new THREE.MeshStandardMaterial({
  map: canvasTex(houseCv),
  bumpMap: bumpTex(houseCv, 1.4), // relief des reprises d'enduit sous lumière rasante
  bumpScale: 0.25,
  vertexColors: true,
  roughness: 0.96,
  metalness: 0,
});

/**
 * Pierre de Tombouctou : moellons de grès assemblés au banco, joints clairs
 * (photos `cour-mahdar` : maisons de pierre à un étage autour de la mosquée).
 */
function stoneCanvas(): HTMLCanvasElement {
  return seamlessCanvas(512, (g, wr) => {
    g.fillStyle = "#b5a692";
    g.fillRect(0, 0, 512, 512);
    // appareil irrégulier de blocs
    for (let i = 0; i < 240; i++) {
      const bw = 26 + rnd() * 46, bh = 16 + rnd() * 22;
      const x = rnd() * 512, y = rnd() * 512;
      const v = 0.9 + rnd() * 0.28;
      g.fillStyle = `rgb(${(170 * v) | 0},${(153 * v) | 0},${(131 * v) | 0})`;
      wr(x, y, Math.max(bw, bh) / 2 + 4, (px, py) => {
        g.fillRect(px - bw / 2, py - bh / 2, bw, bh);
        g.strokeStyle = "rgba(222,208,184,0.5)";
        g.lineWidth = 1.4;
        g.strokeRect(px - bw / 2, py - bh / 2, bw, bh);
      });
    }
    // salissures et taches d'enduit
    for (let i = 0; i < 60; i++) {
      const r = 20 + rnd() * 70;
      wr(rnd() * 512, rnd() * 512, r, (x, y) => {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, rnd() < 0.5 ? "rgba(205,184,152,0.18)" : "rgba(96,80,60,0.12)");
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = "rgba(80,66,50,0.1)";
      g.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6);
    }
  });
}
const stoneCv = stoneCanvas();
const stoneMat = new THREE.MeshStandardMaterial({
  map: canvasTex(stoneCv),
  bumpMap: bumpTex(stoneCv, 1.8),
  bumpScale: 0.32,
  vertexColors: true,
  roughness: 0.97,
  metalness: 0,
});
// fondu radial : sans ça, les disques de patch laissent des arêtes dures
// « semi-transparentes » qui bavent sur les marches quand on les regarde
// en perspective (place, pied de l'escalier)
const softAlpha = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grd.addColorStop(0, "#fff");
  grd.addColorStop(0.62, "#fff");
  grd.addColorStop(1, "#000");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
})();
const patchMat = (color: string, alpha: number) =>
  new THREE.MeshStandardMaterial({
    color, roughness: 1, transparent: true, opacity: alpha,
    alphaMap: softAlpha, depthWrite: false,
  });

const thatchMat = new THREE.MeshStandardMaterial({ color: 0xa08050, vertexColors: true, roughness: 1 });

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 1 });
const leafMats = [0x6d7a41, 0x607039, 0x77824a, 0x56653a].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 })
);

// ─── Petits outils de géométrie ───────────────────────────────

/** Tronc de pyramide à murs fruit (pente de banco), UV projetés en mètres. */
function frustumGeo(wB: number, dB: number, h: number, taper: number, uvScale = 7): THREE.BufferGeometry {
  const wT = Math.max(0.4, wB - 2 * taper), dT = Math.max(0.4, dB - 2 * taper);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const b = [V(-wB / 2, 0, -dB / 2), V(wB / 2, 0, -dB / 2), V(wB / 2, 0, dB / 2), V(-wB / 2, 0, dB / 2)];
  const t = [V(-wT / 2, h, -dT / 2), V(wT / 2, h, -dT / 2), V(wT / 2, h, dT / 2), V(-wT / 2, h, dT / 2)];
  const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, "x" | "z"][] = [
    [b[3], b[2], t[2], t[3], "x"], [b[1], b[0], t[0], t[1], "x"],
    [b[2], b[1], t[1], t[2], "z"], [b[0], b[3], t[3], t[0], "z"],
    [t[3], t[2], t[1], t[0], "x"], [b[0], b[1], b[2], b[3], "x"],
  ];
  const pos: number[] = [], uv: number[] = [];
  const push = (p: THREE.Vector3, axis: "x" | "z") => {
    pos.push(p.x, p.y, p.z);
    uv.push((axis === "x" ? p.x : p.z) / uvScale, p.y / uvScale);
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

/**
 * UV aplatis sur un texel : les petites pièces (poutres, portes, parapets,
 * merlons) doivent une couleur plate, pas une texture entière étalée sur
 * 15 cm de bois — sinon la ville a des toits noirs « caisse en plastique ».
 */
function flatUV(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.5);
  return geo;
}

/** Teinte par sommet — multipliée par la texture et la couleur d'instance. */
function paint(geo: THREE.BufferGeometry, r: number, g: number, b: number): THREE.BufferGeometry {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

type Tint = [number, number, number];
type Part = [geo: THREE.BufferGeometry, x: number, y: number, z: number, tint?: Tint];

function assemble(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map(([geo, x, y, z, tint]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    paint(g, ...(tint ?? [1, 1, 1]));
    g.translate(x, y, z);
    return g;
  });
  const merged = mergeGeometries(geos, false)!;
  return merged;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg);
const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

const WALL_T: Tint = [1, 0.985, 0.94];
const DARK_T: Tint = [0.3, 0.22, 0.15];
const WOOD_T: Tint = [0.52, 0.38, 0.24];
const BASE_T: Tint = [0.8, 0.72, 0.62];

/**
 * Décor d'une maison de banco : fruit des murs, pied plus brut, porte en
 * retrait, petites fenêtres, poutres de palmier sortant des deux files,
 * parapet de terrasse et merlons d'angle. Face avant = +Z.
 */
function houseParts(w: number, d: number, h: number): Part[] {
  const p: Part[] = [];
  p.push([frustumGeo(w, d, h, 0.34), 0, 0, 0, WALL_T]);
  p.push([flatUV(box(w + 0.34, 0.55, d + 0.34)), 0, 0.22, 0, BASE_T]); // pied de mur
  // porte + linteau de poutre
  p.push([flatUV(box(1.0, 1.75, 0.1)), 0, 0.88, d / 2 - 0.12, DARK_T]);
  p.push([flatUV(box(1.5, 0.18, 0.34)), 0, 1.86, d / 2 - 0.16, WOOD_T]);
  // fenêtres hautes en retrait
  for (const ox of [-w * 0.3, w * 0.3]) p.push([flatUV(box(0.48, 0.6, 0.08)), ox, h * 0.72, d / 2 - 0.12, DARK_T]);
  for (const ox of [-w * 0.32, w * 0.32]) p.push([flatUV(box(0.08, 0.5, 0.44)), ox, h * 0.6, -d * 0.2, DARK_T]);
  // poutres de palmier saillantes, deux files
  for (const bz of [-1, 1]) for (let i = 0; i < 3; i++) {
    p.push([flatUV(box(0.13, 0.13, 1.15)), (-0.5 + i) * w * 0.36, h * 0.58, bz * (d / 2 + 0.42), WOOD_T]);
  }
  for (const bx of [-1, 1]) for (let i = 0; i < 2; i++) {
    p.push([flatUV(box(1.15, 0.13, 0.13)), bx * (w / 2 + 0.42), h * 0.58, (-0.5 + i) * d * 0.4, WOOD_T]);
  }
  // parapet de terrasse
  for (const s of [-1, 1]) {
    p.push([flatUV(box(w - 0.3, 0.42, 0.16)), 0, h + 0.2, s * (d / 2 - 0.15), [1.06, 1.02, 0.96]]);
    p.push([flatUV(box(0.16, 0.42, d - 0.3)), s * (w / 2 - 0.15), h + 0.2, 0, [1.06, 1.02, 0.96]]);
  }
  // merlons d'angle
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.push([flatUV(cone(0.24, 0.8)), sx * (w / 2 - 0.42), h + 0.78, sz * (d / 2 - 0.42), [1.04, 1, 0.94]]);
  }
  return p;
}

/** A — maison basse de plain-pied. */
function protoHouse(): THREE.BufferGeometry {
  return assemble(houseParts(7.6, 6.4, 3.1));
}

/** B — maison à étage, gradin en retrait. */
function protoHouseTall(): THREE.BufferGeometry {
  const lower = houseParts(8.6, 7.4, 3.3);
  const upper = houseParts(5.4, 4.8, 2.4).map(([g, x, y, z, t]) => [g, x, y + 3.5, z, t] as Part);
  return assemble([...lower, ...upper]);
}

/** C — concession : logis reculé derrière un mur de cour en U. */
function protoCompound(): THREE.BufferGeometry {
  const parts = houseParts(7.2, 6.0, 3.0).map(([g, x, y, z, t]) => [g, x, y, z - 2.2, t] as Part);
  const cw = 12, cd = 11;
  parts.push([flatUV(box(cw, 1.15, 0.32)), 0, 0.58, -cd / 2, [1.02, 0.99, 0.94]]);
  parts.push([flatUV(box(0.32, 1.15, cd * 0.4)), -cw / 2, 0.58, -cd * 0.3, [1.02, 0.99, 0.94]]);
  parts.push([flatUV(box(0.32, 1.15, cd * 0.4)), cw / 2, 0.58, -cd * 0.3, [1.02, 0.99, 0.94]]);
  parts.push([flatUV(box(0.32, 1.15, cd * 0.34)), -cw / 2, 0.58, cd * 0.33, [1.02, 0.99, 0.94]]);
  parts.push([flatUV(box(0.32, 1.15, cd * 0.34)), cw / 2, 0.58, cd * 0.33, [1.02, 0.99, 0.94]]);
  for (const sx of [-1, 1]) {
    parts.push([flatUV(box(0.6, 1.7, 0.6)), sx * 1.05, 0.85, cd / 2, [1.05, 1.01, 0.95]]);
    parts.push([flatUV(cone(0.22, 0.6)), sx * 1.05, 1.95, cd / 2, [1.05, 1.01, 0.95]]);
  }
  return assemble(parts);
}

// ─── Prototypes TOMBOUCTOU (photos `cour-mahdar`, planche satellite) ───
//  Maisons rectangulaires à toit plat, majoritairement R+1, banco ou pierre,
//  parapet plein (pas de merlons pointus, pas de gradins décoratifs) — le
//  bâti de Djenné (merlons, façades à tourelles) ne convient pas ici.

/** Corps de maison de Tombouctou : R+0 ou R+1 à toit-terrasse. */
function ttParts(w: number, d: number, h: number, levels: boolean): Part[] {
  const p: Part[] = [];
  const baseH = levels ? h * 0.55 : h;
  p.push([frustumGeo(w, d, baseH, 0.16), 0, 0, 0, WALL_T]);
  p.push([flatUV(box(w + 0.18, 0.4, d + 0.18)), 0, 0.14, 0, BASE_T]); // socle en pierre sèche
  if (levels) {
    p.push([frustumGeo(w * 0.9, d * 0.9, h * 0.45, 0.13), 0, baseH, 0, WALL_T]);
    // bandeau de plancher (poutres débordantes)
    p.push([flatUV(box(w * 0.9 + 0.28, 0.16, d * 0.9 + 0.28)), 0, baseH + 0.02, 0, WOOD_T]);
  }
  const wt = levels ? w * 0.9 : w, dt = levels ? d * 0.9 : d;
  // porte + fenêtres basses
  p.push([flatUV(box(1.05, 1.95, 0.1)), -w * 0.18, 0.98, d / 2 - 0.09, DARK_T]);
  for (const ox of [-w * 0.2, w * 0.24]) {
    p.push([flatUV(box(0.5, 0.55, 0.08)), ox, baseH * 0.72, d / 2 - 0.07, DARK_T]);
  }
  if (levels) {
    for (const ox of [-wt * 0.22, wt * 0.2]) {
      p.push([flatUV(box(0.55, 0.6, 0.08)), ox, baseH + h * 0.22, dt / 2 - 0.07, DARK_T]);
    }
  }
  // poutres de palmier sous le plancher et sous le toit
  const by = levels ? baseH - 0.45 : h - 0.55;
  for (let i = 0; i < 4; i++) {
    p.push([flatUV(box(0.12, 0.12, 0.85)), (-0.45 + i * 0.3) * w, by, d / 2 + 0.33, WOOD_T]);
    p.push([flatUV(box(0.85, 0.12, 0.12)), w / 2 + 0.33, by, (-0.4 + i * 0.3) * d, WOOD_T]);
  }
  // parapet plein continu (pas de merlons)
  const top = levels ? baseH + h * 0.45 : h;
  for (const s of [-1, 1]) {
    p.push([flatUV(box(wt - 0.05, 0.34, 0.2)), 0, top + 0.17, s * (dt / 2 - 0.1), [1.07, 1.03, 0.97]]);
    p.push([flatUV(box(0.2, 0.34, dt - 0.05)), s * (wt / 2 - 0.1), top + 0.17, 0, [1.07, 1.03, 0.97]]);
  }
  return p;
}

function protoTTFlat(): THREE.BufferGeometry {
  return assemble(ttParts(7.4, 6.2, 3.4, false));
}
function protoTTR1(): THREE.BufferGeometry {
  return assemble(ttParts(8.4, 7.0, 5.8, true));
}
function protoTTStone(): THREE.BufferGeometry {
  return assemble(ttParts(9.0, 7.6, 6.0, true));
}

function buildTown(group: THREE.Group, style: CityStyle) {
  const tt = style === "tombouctou";
  const protos = tt
    ? [protoTTFlat(), protoTTR1(), protoTTStone()]
    : [protoHouse(), protoHouseTall(), protoCompound()];
  const size = tt
    ? [[7.4, 6.2], [8.4, 7.0], [9.0, 7.6]]
    : [[8.2, 7.0], [9.8, 8.6], [12.6, 11.4]]; // emprise ≈ (w,d) max

  const placed: { x: number; z: number; r: number }[] = [];
  // clairières : quartiers denses entrecoupés de terrains vagues et de
  // champs (vue aérienne 2f3d9a7e) — la ville n'est pas une densité constante
  const pockets: [number, number, number][] = tt
    ? [[1.05, 120, 210], [3.95, 160, 280]]
    : [[0.7, 95, 200], [2.55, 150, 290], [4.35, 90, 170], [5.55, 210, 340]];
  const fits = (x: number, z: number, r: number) => {
    // emprise réservée : à Djenné la grande place ; à Tombouctou une rue
    // autour de l'enceinte (la planche satellite montre le bâti au ras)
    if (tt ? x > -40 && x < 40 && z > -58 && z < 40 : Math.abs(x) < 74 && Math.abs(z) < 74) return false;
    const d0 = Math.hypot(x, z);
    if (tt ? d0 < 46 || d0 > 410 : d0 < 82 || d0 > 430) return false;
    const a = ((Math.atan2(z, x) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    for (const [c, rmin, rmax] of pockets) {
      const da = Math.abs(a - c);
      if ((da < 0.42 || 2 * Math.PI - da < 0.42) && d0 > rmin && d0 < rmax) return false;
    }
    for (const p of placed) {
      if (Math.hypot(x - p.x, z - p.z) < p.r + r + 2.4) return false;
    }
    return true;
  };

  type Item = { x: number; z: number; rot: number; scale: number; proto: number };
  const items: Item[] = [];

  const pushItem = (x: number, z: number, proto: number) => {
    const scale = 0.8 + rnd() * 0.55;
    const r = (size[proto][0] + size[proto][1]) * 0.31 * scale;
    if (!fits(x, z, r)) return false;
    // façade orientée vers la mosquée : les maisons bordent la ruelle
    const rot = Math.atan2(-x, -z) + (rnd() - 0.5) * 0.45;
    items.push({ x, z, rot, scale, proto });
    placed.push({ x, z, r });
    cityObstacles.push({ x, z, r: r + 0.3 });
    return true;
  };

  const rings: [number, number, number][] = tt
    ? [
      [46, 58, 13], [58, 72, 13], [72, 88, 13], [88, 106, 13],
      [106, 128, 14], [128, 154, 15], [154, 186, 16], [186, 224, 18],
      [224, 270, 20], [270, 330, 24],
    ]
    : [
      [84, 104, 26], [104, 128, 24], [128, 158, 22], [158, 192, 21],
      [192, 235, 22], [235, 290, 26], [290, 350, 30], [350, 415, 34],
    ];
  for (let ri = 0; ri < rings.length; ri++) {
    const [r0, r1, gap] = rings[ri];
    const rm = (r0 + r1) / 2;
    const n = Math.floor((2 * Math.PI * rm) / (gap * 0.62));
    const alleys = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ri * 0.35 + (rnd() - 0.5) * (Math.PI / n);
      // trou de ruelle radiale tous les 2π/alleys
      const sector = (((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / ((2 * Math.PI) / alleys);
      if (Math.abs(sector - Math.round(sector)) < 0.055) continue;
      const rr = r0 + rnd() * (r1 - r0);
      let x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      let proto = tt
        ? rnd() < 0.3 ? 0 : rnd() < 0.6 ? 2 : 1
        : ri < 3 ? (rnd() < 0.32 ? 2 : rnd() < 0.3 ? 1 : 0) : (rnd() < 0.24 ? 2 : rnd() < 0.18 ? 1 : 0);
      for (let t = 0; t < 4; t++) {
        if (pushItem(x, z, proto)) break;
        x += (rnd() - 0.5) * 8;
        z += (rnd() - 0.5) * 8;
        if (t === 2) proto = 0;
      }
    }
  }
  // remplissage diffus : densifier la vallée
  const fillMax = tt ? 1250 : 440;
  for (let i = 0; i < (tt ? 2200 : 640) && items.length < fillMax; i++) {
    const a = rnd() * Math.PI * 2;
    const r = (tt ? 46 : 84) + Math.pow(rnd(), 0.85) * (tt ? 350 : 330);
    pushItem(
      Math.cos(a) * r, Math.sin(a) * r,
      tt ? (rnd() < 0.35 ? 0 : rnd() < 0.55 ? 2 : 1) : (rnd() < 0.45 ? 0 : rnd() < 0.6 ? 2 : 1)
    );
  }

  const col = new THREE.Color();
  for (let pi = 0; pi < protos.length; pi++) {
    const list = items.filter((it) => it.proto === pi);
    if (!list.length) continue;
    const mat = tt && pi === 2 ? stoneMat : houseMat;
    const im = new THREE.InstancedMesh(protos[pi], mat, list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    list.forEach((it, k) => {
      dummy.position.set(it.x, -3, it.z);
      dummy.rotation.set(0, it.rot, 0);
      dummy.scale.setScalar(it.scale);
      dummy.updateMatrix();
      im.setMatrixAt(k, dummy.matrix);
      // teintes : à Tombouctou, banco ocre ou pierre gréseuse ; à Djenné,
      // enduit allant de l'ocre roussi au presque blanc (chaulage)
      if (tt) {
        if (pi === 2) col.setHSL(0.085, 0.05 + rnd() * 0.06, 0.8 + rnd() * 0.14);
        else col.setHSL(0.075 + rnd() * 0.03, 0.18 + rnd() * 0.14, 0.62 + rnd() * 0.22);
      } else if (rnd() < 0.08) col.setHSL(0.1, 0.08 + rnd() * 0.06, 0.7 + rnd() * 0.12);
      else col.setHSL(0.082 + rnd() * 0.024, 0.2 + rnd() * 0.16, 0.58 + rnd() * 0.24);
      im.setColorAt(k, col);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  }

  // hangars et silos coniques à toit de chaume, près des concessions
  // (bâti de Djenné ; à Tombouctou le bâti est en dur, pas de silos)
  if (tt) return;
  const siloGeo = assemble([
    [cyl(1.15, 1.45, 1.9, 10), 0, 0.95, 0, [1, 0.97, 0.9]],
    [cone(1.7, 1.5, 10), 0, 2.6, 0, [0.72, 0.58, 0.36]],
  ]);
  for (let i = 0; i < 60; i++) {
    if (!placed.length) break;
    const p = placed[Math.floor(rnd() * placed.length)];
    const a = rnd() * Math.PI * 2;
    const x = p.x + Math.cos(a) * (p.r + 2.6 + rnd() * 2.4);
    const z = p.z + Math.sin(a) * (p.r + 2.6 + rnd() * 2.4);
    if (!fits(x, z, 1.6)) continue;
    const m = new THREE.Mesh(siloGeo, thatchMat);
    m.position.set(x, -3, z);
    m.rotation.y = rnd() * Math.PI;
    m.scale.setScalar(0.7 + rnd() * 0.5);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    placed.push({ x, z, r: 1.6 });
    cityObstacles.push({ x, z, r: 1.6 });
  }
}

// ─── Végétation sahélienne ────────────────────────────────────

/** Houppier organique : icosaèdre bruité, aplati (ombrelle) ou ballonné. */
function blobGeo(r: number, squash: number, s: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n =
      Math.sin(x * 1.9 + s) * Math.sin(y * 2.3 + s * 1.7) * Math.sin(z * 1.7 + s * 0.6) * 0.22 +
      Math.sin(x * 4.1 - s * 0.7) * Math.sin(z * 3.7 + s) * 0.09;
    const k = 1 + n;
    p.setXYZ(i, x * k, y * k * squash, z * k);
  }
  g.computeVertexNormals();
  return g;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];

/** Acacia : tronc tordu à rameaux, large ombrelle aplatie. */
function makeAcacia(): THREE.Group {
  const t = new THREE.Group();
  const mat = pick(leafMats);
  const trunk = new THREE.Mesh(cyl(0.16, 0.36, 2.9, 7), trunkMat);
  trunk.position.set(0.1, 1.45, 0);
  trunk.rotation.z = -0.06;
  trunk.castShadow = true;
  t.add(trunk);
  for (const [x, y, z, rz, rx, h, r] of [
    [0.5, 3.15, 0.1, -0.55, 0.1, 1.9, 0.12],
    [-0.45, 3.05, -0.2, 0.6, -0.15, 1.7, 0.1],
    [0.1, 3.3, 0.45, 0.1, 0.5, 1.5, 0.09],
  ] as [number, number, number, number, number, number, number][]) {
    const fork = new THREE.Mesh(cyl(r * 0.6, r, h, 6), trunkMat);
    fork.position.set(x, y, z);
    fork.rotation.set(rx, 0, rz);
    fork.castShadow = true;
    t.add(fork);
  }
  const s = rnd() * 10;
  const shades: [number, number][] = [[2.7, 0.2], [1.8, 3], [1.3, 7]];
  const off: [number, number, number][] = [[0.2, 4.6, 0], [-1.1, 4.95, 0.7], [1.35, 5.05, -0.6]];
  shades.forEach(([r, so], i) => {
    const c = new THREE.Mesh(blobGeo(r, 0.34, s + so), mat);
    c.position.set(off[i][0], off[i][1], off[i][2]);
    c.castShadow = true;
    t.add(c);
  });
  t.scale.setScalar(0.8 + rnd() * 0.6);
  return t;
}

/** Neem (margousier) : houppier ballonné dense. */
function makeNeem(): THREE.Group {
  const t = new THREE.Group();
  const mat = pick(leafMats);
  const trunk = new THREE.Mesh(cyl(0.14, 0.3, 2.5, 7), trunkMat);
  trunk.position.y = 1.25;
  trunk.castShadow = true;
  t.add(trunk);
  const s = rnd() * 10;
  const main = new THREE.Mesh(blobGeo(1.9, 1.0, s), mat);
  main.position.y = 3.6;
  main.castShadow = true;
  t.add(main);
  for (const [dx, dy, dz, r] of [[1.3, -0.4, 0.4, 1.1], [-1.1, -0.2, -0.8, 1.0], [0.2, 0.9, -0.9, 0.9]] as [number, number, number, number][]) {
    const b = new THREE.Mesh(blobGeo(r, 0.95, s + dx * 7), mat);
    b.position.set(dx, 3.6 + dy, dz);
    b.castShadow = true;
    t.add(b);
  }
  t.scale.setScalar(0.85 + rnd() * 0.6);
  return t;
}

function buildTrees(group: THREE.Group, style: CityStyle) {
  const tt = style === "tombouctou";
  const near = (x: number, z: number, r: number) => {
    for (const o of cityObstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + r) return true;
    return false;
  };
  for (let i = 0; i < (tt ? 24 : 38); i++) {
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 24 && !ok; t++) {
      const a = rnd() * Math.PI * 2;
      const r = (tt ? 52 : 78) + rnd() * (tt ? 300 : 310);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (tt ? (x > -44 && x < 44 && z > -62 && z < 44) : Math.abs(x) < 52 && Math.abs(z) < 68) continue;
      ok = !near(x, z, 3.2);
    }
    if (!ok) continue;
    const tree = rnd() < 0.55 ? makeAcacia() : makeNeem();
    tree.position.set(x, -3, z);
    tree.rotation.y = rnd() * Math.PI * 2;
    group.add(tree);
    cityObstacles.push({ x, z, r: 1.1 });
  }
  // broussailles çà et là, jamais sur la place
  const shrubGeo = blobGeo(0.8, 0.6, 4.2);
  for (let i = 0; i < (tt ? 50 : 80); i++) {
    const a = rnd() * Math.PI * 2;
    const r = (tt ? 48 : 70) + rnd() * (tt ? 330 : 370);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (tt ? (x > -40 && x < 40 && z > -58 && z < 40) : Math.abs(x) < 46 && Math.abs(z) < 62) continue;
    const b = new THREE.Mesh(shrubGeo, pick(leafMats));
    b.position.set(x, -2.55, z);
    b.scale.setScalar(0.6 + rnd() * 0.8);
    b.castShadow = true;
    group.add(b);
  }
}

// ─── Sol : dune ocre, place battue, traces piétinées ──────────

function buildGround(group: THREE.Group, style: CityStyle) {
  const tt = style === "tombouctou";
  sandTex.repeat.set(46, 46); // ≈ 70 m par carreau sur le disque r = 1600
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1600, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3;
  ground.receiveShadow = true;
  group.add(ground);

  const disc = (mat: THREE.Material, rx: number, rz: number, x: number, z: number, rot = 0) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mat);
    m.scale.set(rx, rz, 1);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(x, -2.97, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  if (!tt) {
    // place battue devant le pignon qibla : terre plus fine, plus dense
    disc(patchMat("#b8895a", 0.45), 128, 100, 0, 60);
    // traces piétinées : lueurs claires aux lieux de passage
    const worn = patchMat("#d9be90", 0.3);
    for (const [x, z, rx, rz, rot] of [
      [0, 69, 13, 11, 0],      // pied de l'escalier monumental (place, pas sur les marches)
      [46, 70, 30, 12, 0.35],  // lisière du marché est
      [-60, 58, 34, 14, -0.2], // parvis nord
      [14, 104, 8, 26, 0.42],  // départ de ruelle sud-est
      [-38, 106, 8, 28, 0.9],  // ruelle nord-ouest
    ] as [number, number, number, number, number][]) {
      disc(worn, rx, rz, x, z, rot);
    }
    // taches d'ombre sèche : cassent la régularité du tuilage
    const dark = patchMat("#8a6238", 0.2);
    for (let i = 0; i < 55; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 55 + rnd() * 380;
      disc(dark, 8 + rnd() * 26, 5 + rnd() * 18, Math.cos(a) * r, Math.sin(a) * r, rnd() * Math.PI);
    }
    // ruelles piétinées : traînées sombres radiales — buildTown perce les
    // anneaux de 5 passages tous les 2π/5, le sol doit les montrer
    const alley = patchMat("#8f6840", 0.26);
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5;
      // axe long = local x (après Rz de −a il pointe selon (cos a, −sin a) →
      // dir. radiale (cos a, sin a) au signe près, l'ellipse est symétrique)
      disc(alley, 205, 11, Math.cos(a) * 155, Math.sin(a) * 155, -a);
    }
    // plages d'herbe sèche çà et là (la plaine du Bani n'est pas un désert nu)
    const dry = patchMat("#a3925f", 0.16);
    for (let i = 0; i < 24; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 90 + rnd() * 340;
      disc(dry, 10 + rnd() * 30, 6 + rnd() * 20, Math.cos(a) * r, Math.sin(a) * r, rnd() * Math.PI);
    }
    return;
  }

  // ── Tombouctou : rue de l'entrée principale (sud, −X) et rue du minaret
  //    (ouest, −Z) battues par le passage ; pas de grande place (planche) ──
  const worn = patchMat("#d3b483", 0.28);
  disc(worn, 30, 26, -44, 0);
  disc(worn, 34, 20, -34, -36);
  disc(patchMat("#b8895a", 0.3), 60, 70, 0, 0);
  const dark = patchMat("#8a6238", 0.16);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 52 + rnd() * 300;
    disc(dark, 6 + rnd() * 18, 4 + rnd() * 14, Math.cos(a) * r, Math.sin(a) * r, rnd() * Math.PI);
  }
  // ruelles génériques : 5 passages radiaux percés par buildTown
  const alley = patchMat("#8f6840", 0.2);
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5;
    disc(alley, 170, 9, Math.cos(a) * 125, Math.sin(a) * 125, -a);
  }
}

// ─── Export ───────────────────────────────────────────────────

/** Style de ville : Djenné (défaut, inchangé) ou Tombouctou (banco/pierre R+1). */
export type CityStyle = "djenne" | "tombouctou";

export function buildCity(style: CityStyle = "djenne"): THREE.Group {
  seed = 7;
  cityObstacles.length = 0;
  const group = new THREE.Group();
  buildGround(group, style);
  buildTown(group, style);
  buildTrees(group, style);
  return group;
}
