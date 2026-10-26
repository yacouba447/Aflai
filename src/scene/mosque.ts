import * as THREE from "three";
import { buildCity } from "./city";
import { seamlessCanvas, canvasTex, bumpTex } from "./textures";

/**
 * Reconstruction procédurale LOD0 de la Grande Mosquée de Djenné,
 * guidée par les photographies de référence (§10). Repère local :
 * façade qibla vers +Z (pignon ENE, les trois tours ET l'escalier
 * monumental — photos 63d797a4 / Steinmetz), la place du marché s'étend
 * devant ce pignon et le long du flanc nord (+X), sommet de la
 * plateforme à y = 0, sol de la ville à y = −3.
 *
 * Chaque élément visible ici est attesté par au moins une photo du
 * corpus /home/yacouba/diraa-inc/Djenephotos — voir FIDELITE.md.
 * Ce que les photos ne montrent pas n'est pas modélisé.
 */

export interface MosqueBuild {
  group: THREE.Group;
  /** Maillages utiles pour l'occultation des marqueurs. */
  occluders: THREE.Object3D[];
}

// Corps de la salle : pignon qibla court, gouttereaux longs (photos aériennes, ratio ≈ 1,5)
const WALL_W = 56; // largeur façade qibla (X)
// Profondeur de la SALLE de prière seule : le relevé photogrammétrique
// (djenne_mosque_Filled, snap01/02) montre 56×~40 de toiture à ventilations
// + une cour (sahn) d'environ 27 m de profondeur à l'arrière.
const WALL_D = 42; // profondeur de la salle voûtée (Z)
const WALL_H = 10; // hauteur des murs de la salle (échelle humaine, lots 1/3/4)
const TAPER = 1.4; // retrait par côté au sommet
const SLOPE = TAPER / WALL_H;

/** Coordonnée Z de la face qibla (+Z) à la hauteur y. */
const faceQibla = (y: number) => WALL_D / 2 - SLOPE * y;
const faceBack = (y: number) => -(WALL_D / 2 - SLOPE * y);
const faceSide = (y: number) => WALL_W / 2 - SLOPE * y;

// ─── Matériaux ────────────────────────────────────────────────

/**
 * Enduit banco crédible : le canvas couleur porte les strates de
 * rejointoiement annuel (bandes horizontales de teintes voisines séparées
 * d'un joint creusé), les taches d'humidité, les coulures brisées, les
 * craquelures et un grain par pixel ; la bump map dérivée de sa luminance
 * donne le relief sous lumière rasante — sans elle, le mur reste « peint ».
 */
export function bancoCanvas(base: string, streak: string, speck: string, strata = true): HTMLCanvasElement {
  const S = 1024;
  return seamlessCanvas(S, (g, wr) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);

    // strates d'enduit annuel (d3f2c3c8, 1340c707) : hauteurs irrégulières,
    // joints à PEINE visibles — trop marqués, le mur lit « rondins empilés ».
    // Les surfaces battues (toit, sol de cour) n'en ont pas : terre usée.
    if (strata) {
      const bounds: number[] = [0];
      for (let y = 0; y < S - 40; ) {
        y += 40 + Math.random() * 60;
        bounds.push(Math.min(S, y));
      }
      if (bounds[bounds.length - 1] !== S) bounds.push(S);
      for (let b = 0; b < bounds.length - 1; b++) {
        const y0 = bounds[b], h = bounds[b + 1] - y0;
        g.fillStyle = b % 2 === 0 ? "rgba(255,238,205,0.03)" : "rgba(70,45,18,0.035)";
        g.fillRect(0, y0, S, h);
        // joint ONDULÉ en bas de bande — le lissage à la main n'est jamais
        // rectiligne (fréquences entières → tuilage horizontal sans couture)
        g.strokeStyle = "rgba(55,34,14,0.05)";
        g.lineWidth = 1.5 + Math.random() * 1.5;
        const ph = Math.random() * Math.PI * 2;
        const f1 = Math.round(2 + Math.random() * 3), f2 = Math.round(7 + Math.random() * 5);
        const a1 = 1.5 + Math.random() * 2.5;
        g.beginPath();
        for (let x = 0; x <= S; x += 16) {
          const jy = y0 + h - 2 + Math.sin((x * f1 * 2 * Math.PI) / S + ph) * a1
            + Math.sin((x * f2 * 2 * Math.PI) / S + ph * 2) * 1.2;
          if (x === 0) g.moveTo(x, jy); else g.lineTo(x, jy);
        }
        g.stroke();
      }
    }

    // taches d'humidité et recouvrements (fondus doux, repliés aux bords)
    for (let i = 0; i < 240; i++) {
      const r = 10 + Math.random() * 46;
      const col = Math.random() < 0.5
        ? `rgba(${60 + Math.random() * 60},${40 + Math.random() * 40},${15 + Math.random() * 25},${0.03 + Math.random() * 0.05})`
        : `rgba(235,215,175,${0.02 + Math.random() * 0.045})`;
      wr(Math.random() * S, Math.random() * S, r, (x, y) => {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, col);
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }

    // coulures de pluie courtes et brisées, groupées par amas (trop denses,
    // le mur lisait « velours côtelé ») + lissages à la truelle
    for (let i = 0; i < 12; i++) {
      // un amas : 2–4 coulures voisines sous un point d'écoulement
      const cx = Math.random() * S, cy = Math.random() * (S - 200);
      const k = 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < k; j++) {
        g.strokeStyle = streak;
        g.globalAlpha = 0.04 + Math.random() * 0.06;
        g.lineWidth = 1 + Math.random() * 3;
        const x = cx + (Math.random() - 0.5) * 60;
        const len = 50 + Math.random() * 140;
        wr(x, cy + len / 2, len, (px, py) => {
          g.beginPath();
          g.moveTo(px, py - len / 2);
          g.quadraticCurveTo(px + (Math.random() - 0.5) * 16, py, px + (Math.random() - 0.5) * 10, py + len / 2);
          g.stroke();
        });
      }
    }
    for (let i = 0; i < 44; i++) {
      g.strokeStyle = streak;
      g.globalAlpha = 0.025 + Math.random() * 0.035;
      g.lineWidth = 3 + Math.random() * 9;
      const y = Math.random() * S;
      const x0 = Math.random() * S * 0.5;
      wr(x0 + S * 0.25, y, S * 0.3, (px, py) => {
        g.beginPath();
        g.moveTo(px - S * 0.25, py);
        g.lineTo(px + S * 0.25, py + (Math.random() - 0.5) * 24);
        g.stroke();
      });
    }

    // fines craquelures de séchage
    g.globalAlpha = 0.12;
    g.strokeStyle = "#5a3a18";
    for (let i = 0; i < 70; i++) {
      const lw = 0.6 + Math.random();
      const pts: number[] = [];
      let x = Math.random() * S, y = Math.random() * S;
      pts.push(x, y);
      for (let k = 0; k < 4; k++) {
        x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60;
        pts.push(x, y);
      }
      wr(pts[0], pts[1], 100, (ox, oy) => {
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
    g.globalAlpha = 1;

    // grain banco : bruit par pixel — granulosité de l'enduit à hauteur d'homme
    const img = g.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 22;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n * 0.8));
    }
    g.putImageData(img, 0, 0);

    // mouchetis final : grains grossiers sombres et clairs
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = speck;
      g.globalAlpha = 0.05 + Math.random() * 0.14;
      g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
    }
    g.globalAlpha = 1;
  });
}

export function bancoMat(base: string, streak: string, speck: string, bumpAmp = 1.8, strata = true): THREE.MeshStandardMaterial {
  const c = bancoCanvas(base, streak, speck, strata);
  return new THREE.MeshStandardMaterial({
    map: canvasTex(c),
    bumpMap: bumpTex(c, bumpAmp),
    bumpScale: 0.3,
    roughness: 0.97,
    metalness: 0,
  });
}

/** Répète map ET bumpMap ensemble — sinon le relief ne suit plus la couleur. */
export function texRepeat(m: THREE.MeshStandardMaterial, u: number, v: number) {
  (m.map as THREE.Texture).repeat.set(u, v);
  (m.bumpMap as THREE.Texture).repeat.set(u, v);
}

// banco ocre-jaune à orangé, lisse aux arêtes adoucies (tout le corpus)
// — matériaux partagés avec sankore.ts (mosquée de Sankoré, Tombouctou).
export const wallMat = bancoMat("#cfa06a", "#8a5f31", "#503216");
export const wallMatSoft = wallMat.clone(); // tours, saillies : enduit plus lissé, plus clair
wallMatSoft.color = new THREE.Color(0xe4d2b4);
// soubassement des murs : enduit plus brut et sombre (photos lot 1 #6, lot 3 #1)
export const plinthMat = bancoMat("#8a6a42", "#5e4324", "#33200e", 2);
// terrasse-toit : terre battue usée, sans strates d'enduit (photos 1e22465d, 88a51860)
export const roofMat = bancoMat("#cfa876", "#96703f", "#6e4a26", 1.4, false);
texRepeat(roofMat, 7, 5);
export const toronMat = new THREE.MeshStandardMaterial({ color: 0x64482b, roughness: 0.9 });
export const beamMat = new THREE.MeshStandardMaterial({ color: 0x8a6138, roughness: 0.9 }); // poutres rouge-brun
export const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.85 }); // vantaux
export const paleWoodMat = new THREE.MeshStandardMaterial({ color: 0xc8b088, roughness: 0.85 }); // portail blanchi
export const eggMat = new THREE.MeshStandardMaterial({ color: 0xe9e3d0, roughness: 0.85 });
export const darkMat = new THREE.MeshBasicMaterial({ color: 0x17100a });
const clockFaceMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.5 });

// ─── Tronc de pyramide (murs banco en pente), avec UV projetés ───

export function frustum(wB: number, dB: number, h: number, taper: number, uvScale = 8): THREE.BufferGeometry {
  const wT = Math.max(0.4, wB - 2 * taper);
  const dT = Math.max(0.4, dB - 2 * taper);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const b = [V(-wB / 2, 0, -dB / 2), V(wB / 2, 0, -dB / 2), V(wB / 2, 0, dB / 2), V(-wB / 2, 0, dB / 2)];
  const t = [V(-wT / 2, h, -dT / 2), V(wT / 2, h, -dT / 2), V(wT / 2, h, dT / 2), V(-wT / 2, h, dT / 2)];
  const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, "x" | "z" | "xz"][] = [
    [b[3], b[2], t[2], t[3], "x"], // +Z
    [b[1], b[0], t[0], t[1], "x"], // -Z
    [b[2], b[1], t[1], t[2], "z"], // +X
    [b[0], b[3], t[3], t[0], "z"], // -X
    [t[3], t[2], t[1], t[0], "xz"], // top — (x,z) : y constant → sinon on
    [b[0], b[1], b[2], b[3], "xz"], // bottom   échantillonne une ligne 1D = veinage
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  const push = (p: THREE.Vector3, axis: "x" | "z" | "xz") => {
    pos.push(p.x, p.y, p.z);
    if (axis === "xz") {
      uv.push(p.x / uvScale, p.z / uvScale);
      return;
    }
    const u = axis === "x" ? p.x : p.z;
    uv.push(u / uvScale, p.y / uvScale);
  };
  for (const [a, bb, cc, dd, axis] of faces) {
    push(a, axis); push(bb, axis); push(cc, axis);
    push(a, axis); push(cc, axis); push(dd, axis);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // Géométrie NON indexée → computeVertexNormals donne déjà des normales
  // plates par face (aucoyeur de moyenne sur les arêtes). Surtout, ne pas
  // recalculer les normales à la main : un produit vectoriel dans le
  // mauvais sens (c−a)×(b−a) au lieu de (b−a)×(c−a) les retourne toutes,
  // et le monument se rend noir (n'obtient plus que le reflet brun de la
  // lumière hémisphérique).
  geo.computeVertexNormals();
  return geo;
}

/**
 * Redimensionne les UV d'une boîte par face selon ses dimensions monde
 * (1 tuile de texture = texel mètres). Sans ça, la texture banco — dont
 * les stries imitent les coulures d'enduit — s'étire sur toute la face et
 * le mur ou la marche ressemble à une planche de bois.
 */
export function boxUV(geo: THREE.BoxGeometry, w: number, h: number, d: number, texel = 2.5): THREE.BoxGeometry {
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * du) / texel, (uv.getY(k) * dv) / texel);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Chapiteau conique lisse (fuseau des tours et évents du toit). */
export function dropCap(r: number, h: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(r, 0), new THREE.Vector2(r * 0.82, h * 0.22),
    new THREE.Vector2(r * 0.55, h * 0.5), new THREE.Vector2(r * 0.3, h * 0.75),
    new THREE.Vector2(r * 0.12, h * 0.93), new THREE.Vector2(r * 0.045, h),
  ];
  return new THREE.LatheGeometry(pts, 10);
}

/** Arc brisé (ogive) plat — niches et portes (lots 1 #8, 3 #4, 4 #1/10). */
export function ogiveGeo(w: number, h: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h * 0.42);
  s.quadraticCurveTo(-w / 2, h * 0.86, 0, h);
  s.quadraticCurveTo(w / 2, h * 0.86, w / 2, h * 0.42);
  s.lineTo(w / 2, 0);
  s.closePath();
  return new THREE.ShapeGeometry(s, 8);
}

// ─── Instanceurs : torons, merlons, caps de toiture ───────────

export class Instancer {
  private mats: THREE.Matrix4[] = [];
  constructor(private parent: THREE.Group, private geo: THREE.BufferGeometry, private mat: THREE.Material) {}
  add(pos: THREE.Vector3Like, quat?: THREE.Quaternion, scale = 1) {
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(pos.x, pos.y, pos.z),
      quat ?? new THREE.Quaternion(),
      new THREE.Vector3(scale, scale, scale)
    );
    this.mats.push(m);
  }
  /** Instance à échelle non uniforme (contreforts étirés en hauteur). */
  addScaled(pos: THREE.Vector3Like, sx: number, sy: number, sz: number) {
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(pos.x, pos.y, pos.z),
      new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz)
    );
    this.mats.push(m);
  }
  /**
   * Toron : faisceau horizontal sortant du mur selon la normale n.
   * Inclinaison et longueur aléatoires — posé au rang de fidèles, jamais
   * régulier comme un tampon.
   */
  addSpike(pos: THREE.Vector3Like, n: THREE.Vector3Like, len = 1.0, thick = 1) {
    const dir = new THREE.Vector3(n.x, n.y, n.z).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    q.multiply(
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler((Math.random() - 0.5) * 0.16, 0, (Math.random() - 0.5) * 0.16)
      )
    );
    const L = len * (0.75 + Math.random() * 0.5);
    const T = thick * (0.85 + Math.random() * 0.3);
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(pos.x, pos.y, pos.z).addScaledVector(dir, L / 2),
      q,
      new THREE.Vector3(T, L, T)
    );
    this.mats.push(m);
  }
  flush() {
    if (!this.mats.length) return;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.mats.length);
    this.mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true;
    im.receiveShadow = true;
    this.parent.add(im);
    this.mats = [];
  }
}

export const toronGeo = new THREE.CylinderGeometry(0.075, 0.095, 1, 5);
export const merlonGeo = new THREE.ConeGeometry(0.34, 1.15, 6); // merlon « larme » conique
export const buttressGeo = new THREE.CylinderGeometry(0.42, 0.78, 1, 9); // contrefort arrondi (scaled en hauteur)
const ventGeo = new THREE.ConeGeometry(0.38, 1.2, 7); // évent conique du toit-terrasse
export const bulbGeo = organo(new THREE.SphereGeometry(0.5, 12, 12), 0.045, 3.7); // pinacle bulbeux (mound de banco, pas du plastique)

/**
 * Displace les sommets d'une sphère le long de leur normale avec un bruit
 * sinusoïdal à deux octaves : les bulbes de banco sont moulés à la main,
 * jamais des ellipsoïdes parfaits.
 */
function organo(geo: THREE.BufferGeometry, amp: number, s: number): THREE.BufferGeometry {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const len = v.length();
    const w =
      Math.sin(v.x * 3.1 + s) * Math.sin(v.y * 2.6 + s * 1.3) * Math.sin(v.z * 3.4 + s * 0.7) * amp +
      Math.sin(v.x * 6.3 - s) * Math.sin(v.z * 5.7 + s * 2.1) * amp * 0.45;
    v.multiplyScalar(1 + w / len); // sphère : normale = radiale
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ─── Tours du pignon qibla ────────────────────────────────────
// Fût tronqué à retraits progressifs, couronne conique à 3 rangs de
// traverses, épi portant l'œuf ; niche ogivale à la base ; grille
// dense de torons en quinconce (8–10 rangs).

interface TowerOpts { clock?: boolean; }

function makeTower(scale: number, opts: TowerOpts = {}): THREE.Group {
  const g = new THREE.Group();
  const s = scale;
  const torons = new Instancer(g, toronGeo, toronMat);
  const merlons = new Instancer(g, merlonGeo, wallMatSoft);

  const stages: [w: number, h: number][] = [[8.4, 4.6], [6.6, 3.8], [5.0, 3.2]];
  let y = 0;
  for (const [w, sh] of stages) {
    g.add(mesh(frustum(w * s, w * s, sh * s, 0.85 * s, 6), wallMatSoft, 0, y, 0));
    // merlons d'angle à chaque gradin
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      merlons.add({ x: (sx * w * s) / 2 - sx * 0.3 * s, y: y + sh * s, z: (sz * w * s) / 2 - sz * 0.3 * s }, undefined, 0.9 * s);
    }
    // torons : grille dense en quinconce qui suit la pente — faisceaux
    // courts (30–40 cm à l'échelle), jamais des perches d'échafaudage
    const rows = Math.max(2, Math.floor((sh * s) / (0.65 * s)));
    for (let r = 0; r < rows; r++) {
      const yy = y + 0.55 * s + r * 0.65 * s;
      // inset mesuré depuis la base du GRADIN (yy − y), sinon les rangées
      // hautes ont un demi-large négatif et les torons flottent devant la tour
      const inset = (0.85 * s) * ((yy - y) / (sh * s)) + 0.1;
      const hw = (w * s) / 2 - inset;
      const off = (r % 2) * 0.55 * s;
      for (let i = -2; i <= 2; i++) {
        const u = i * hw * 0.42 + (i === 0 ? 0 : off * Math.sign(i) * 0.3);
        torons.addSpike({ x: u, y: yy, z: hw }, { x: 0, y: 0, z: 1 }, 0.8 * s);
        torons.addSpike({ x: u, y: yy, z: -hw }, { x: 0, y: 0, z: -1 }, 0.8 * s);
        torons.addSpike({ x: hw, y: yy, z: u }, { x: 1, y: 0, z: 0 }, 0.8 * s);
        torons.addSpike({ x: -hw, y: yy, z: u }, { x: -1, y: 0, z: 0 }, 0.8 * s);
      }
    }
    y += sh * s;
  }
  // fenêtres carrées non vitrées sur la face avant (2–4 par tour)
  for (const wy of [y * 0.42, y * 0.72]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * s, 0.5 * s), darkMat);
    win.position.set(0, wy, faceTower(y, wy) + 0.02);
    g.add(win);
  }
  // niche ogivale aveugle à la base, face avant (lots 2 #8, 4 #1/#10) —
  // portail monumental : presque la moitié de la hauteur de la tour
  const niche = new THREE.Mesh(ogiveGeo(3.1 * s, 6.0 * s), darkMat);
  niche.position.set(0, 0.4 * s, faceTower(y, 2.2) + 0.04);
  g.add(niche);
  const nicheFrame = new THREE.Mesh(ogiveGeo(3.8 * s, 6.7 * s), wallMatSoft);
  nicheFrame.position.copy(niche.position);
  nicheFrame.position.z -= 0.03;
  g.add(nicheFrame);
  // horloge (tour centrale uniquement — 3 photos la montrent)
  if (opts.clock) {
    const cy = y * 0.82;
    const cz = faceTower(y, cy) + 0.05;
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.05 * s, 24), clockFaceMat);
    face.position.set(0, cy, cz);
    g.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05 * s, 0.09 * s, 6, 24), toronMat);
    rim.position.set(0, cy, cz);
    g.add(rim);
    for (const [len, rot] of [[0.62, 0], [0.85, Math.PI / 2.4]] as [number, number][]) {
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, len * s, 0.05), darkMat);
      hand.position.set(0, cy, cz + 0.04);
      hand.rotation.z = rot;
      hand.translateY(len * s * 0.35);
      g.add(hand);
    }
  }
  // couronne : cône étagé + 3 rangs de traverses + épi à œuf
  const capR = 1.25 * s; // doit rester sous le demi-large du dernier gradin
  const capH = 3.0 * s;
  g.add(mesh(dropCap(capR, capH), wallMatSoft, 0, y, 0));
  for (let r = 0; r < 3; r++) {
    const yy = y + capH * (0.25 + r * 0.26);
    const rr = capR * (1 - (0.25 + r * 0.26)) + 0.35 * s;
    torons.addSpike({ x: 0, y: yy, z: 0 }, { x: 1, y: 0, z: 0 }, rr * 1.5, 0.9);
    torons.addSpike({ x: 0, y: yy, z: 0 }, { x: 0, y: 0, z: 1 }, rr * 1.5, 0.9);
  }
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0 * s, 5), toronMat);
  stick.position.y = y + capH + 0.4 * s;
  g.add(stick);
  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 10, 12), eggMat);
  egg.scale.y = 1.35;
  egg.position.y = y + capH + 0.95 * s;
  egg.castShadow = true;
  g.add(egg);

  torons.flush();
  merlons.flush();
  return g;
}

/** Demi-largeur de la face avant d'une tour à hauteur yy (pente globale du fût). */
function faceTower(totalH: number, yy: number): number {
  // fût ≈ 8.4 → 5.0 de large : approximation linéaire, retire l'épaisseur du retrait
  const wB = 8.4 / 2, wT = 5.0 / 2 - 0.85 / 2;
  return THREE.MathUtils.lerp(wB, wT, THREE.MathUtils.clamp(yy / totalH, 0, 1)) - 0.42;
}

// ─── Construction principale ──────────────────────────────────

export function buildMosque(): MosqueBuild {
  const group = new THREE.Group();
  const occluders: THREE.Object3D[] = [];

  const W = WALL_W / 2, D = WALL_D / 2, H = WALL_H;
  const torons = new Instancer(group, toronGeo, toronMat);
  // longues poutres d'échafaudage des murs courants (1,5–2 m, files espacées)
  const beams = new Instancer(group, new THREE.BoxGeometry(0.16, 0.16, 1.9), beamMat);
  const merlons = new Instancer(group, merlonGeo, wallMat);
  const butts = new Instancer(group, buttressGeo, wallMat);
  const vents = new Instancer(group, ventGeo, wallMatSoft);

  // ── plateforme-terrasse surélevée (~3 m, lots 1 #6/#12) ──
  const plat = mesh(frustum(78, 108, 3, 2.4), wallMat, 0, -3, 0);
  group.add(plat);
  occluders.push(plat);
  // soubassement plus brut au pied (enduit sombre, lot 1 #6)
  group.add(mesh(frustum(80, 110, 1.1, 0.2), plinthMat, 0, -3.05, 0));

  // ── corps de la salle ──
  const body = mesh(frustum(WALL_W, WALL_D, WALL_H, TAPER), wallMat);
  group.add(body);
  occluders.push(body);
  // terrasse-toit parfaitement plate
  group.add(mesh(new THREE.BoxGeometry(WALL_W - 2 * TAPER - 0.6, 0.4, WALL_D - 2 * TAPER - 0.6), roofMat, 0, WALL_H - 0.1, 0));

  // ── contreforts arrondis sur TOUTES les faces, chacun coiffé d'un merlon ──
  // Saillants de 0,5–0,7 m, espacés de ~3,4 m, du sol jusqu'au faîte (lots 1/2/3/4).
  const buttRow = (axis: "x" | "z", from: number, to: number, step: number, sgn: number) => {
    for (let t = from; t <= to; t += step) {
      const yMid = H / 2;
      const off = 0.28; // le demi-cylindre émerge du mur
      const pos =
        axis === "x"
          ? { x: t, y: yMid, z: sgn * (faceQibla(yMid) + off) } // façade qibla (+Z) / arrière (−Z)
          : { x: sgn * (faceSide(yMid) + off), y: yMid, z: t }; // flancs
      butts.addScaled(pos, 1, H + 0.7, 1); // cylindre unitaire étiré du sol au faîte
      // caps allongés « en doigt », plus hauts que larges (scan textured 003745)
      merlons.add({ x: pos.x, y: H + 0.75, z: pos.z }, undefined, 1.35);
    }
  };
  buttRow("x", -W + 2.5, W - 2.5, 3.4, 1);   // façade qibla
  buttRow("x", -W + 3, W - 3, 3.4, -1);      // mur arrière
  buttRow("z", -D + 4, D - 4, 3.4, 1);       // flanc sud (+X)
  buttRow("z", -D + 4, D - 4, 3.4, -1);      // flanc nord (−X, côté place)

  // ── merlons continus sur le faîte entre les contreforts ──
  const crest = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(len / 1.35);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      // éviter la superposition avec les merlons de contrefort
      merlons.add({ x, y: H + 0.05, z }, undefined, 0.85);
    }
  };
  crest(-W, D, W, D); crest(-W, -D, W, -D); crest(-W, -D, -W, D); crest(W, -D, W, D);

  // ── pignon qibla (+Z) : trois saillies à mihrab coiffées d'une tour ──
  // La saillie est plus large que la base de sa tour (photos : la tour
  // s'adosse au merlon géant, elle ne le surplombe pas).
  for (const bx of [-14, 0, 14]) {
    const central = bx === 0;
    const bz = D + (central ? 2.6 : 2.2);
    const bumpH = central ? 12.4 : 11.6;
    const bump = mesh(
      frustum(central ? 12.6 : 9.6, central ? 8.6 : 6.6, bumpH, central ? 1.5 : 1.1, 6),
      wallMatSoft, bx, 0, bz
    );
    group.add(bump);
    occluders.push(bump);
    const t = makeTower(central ? 1.35 : 1, { clock: central });
    t.position.set(bx, bumpH, bz);
    group.add(t);
    occluders.push(t);
  }
  // torons denses de la façade qibla (entre les saillies) — rangées serrées
  // tous les 0,65 m, faisceaux courts, souvent groupés par paires
  const bumpHalf = (bx: number) => (bx === 0 ? 6.6 : 5.1);
  for (let row = 1.3; row <= 9.1; row += 0.65) {
    for (let x = -W + 2; x <= W - 2; x += 1.4) {
      if ([-14, 0, 14].some((bx) => Math.abs(x - bx) < bumpHalf(bx))) continue;
      torons.addSpike({ x, y: row, z: faceQibla(row) }, { x: 0, y: 0, z: 1 }, 0.6);
      if (Math.random() < 0.4) {
        torons.addSpike({ x: x + 0.24, y: row + 0.05, z: faceQibla(row) }, { x: 0, y: 0, z: 1 }, 0.5);
      }
    }
  }
  // fenêtres hautes de la façade
  for (let x = -W + 4; x <= W - 4; x += 3.8) {
    if ([-14, 0, 14].some((bx) => Math.abs(x - bx) < bumpHalf(bx) + 0.4)) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.8), darkMat);
    win.position.set(x, 8.6, faceQibla(8.6) + 0.03);
    group.add(win);
  }

  // ── pignon opposé (−Z) : deux tours plus basses + escalier de bois central ──
  for (const bx of [-14, 14]) {
    const bump = mesh(frustum(8.0, 6.0, 9.5, 1.0, 6), wallMatSoft, bx, 0, -D - 1.8);
    group.add(bump);
    const t = makeTower(0.82);
    t.position.set(bx, 9.5, -D - 1.8);
    group.add(t);
    occluders.push(t);
  }
  {
    // escalier de bois rouge descendant de la terrasse vers la cour (lot 4 #8,
    // relevé photogrammétrique snap02 : il aboutit dans le sahn)
    const st = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.55), beamMat);
      step.position.set(0, -i * 0.2, -D - 1.2 - i * 0.5);
      step.castShadow = true;
      st.add(step);
    }
    for (const sx of [-1.35, 1.35]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 3.6), woodMat);
      rail.position.set(sx, 0.25, -D - 2.7);
      rail.rotation.x = 0.3;
      st.add(rail);
    }
    group.add(st);
    const door = new THREE.Mesh(ogiveGeo(2.3, 4.6), darkMat);
    door.position.set(0, 0.2, faceBack(0.2) - 0.04);
    door.rotation.y = Math.PI;
    group.add(door);
  }
  // torons du mur arrière : rangées alignées, pas plus clairsemées que la façade
  for (let row = 2.2; row <= 8.7; row += 1.1) {
    for (let x = -W + 2.5; x <= W - 2.5; x += 1.7) {
      torons.addSpike({ x, y: row, z: faceBack(row) }, { x: 0, y: 0, z: -1 }, 0.6);
    }
  }

  // ── murs latéraux : longues poutres d'échafaudage + petites portes ogives ──
  const beamQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  for (const sx of [-1, 1]) {
    for (const row of [2.6, 4.8, 7.0, 8.8]) {
      for (let z = -D + 6; z <= D - 6; z += 4.2) {
        const x = sx * (faceSide(row) + 0.1);
        beams.add({ x, y: row, z }, beamQuat, 1); // la poutre sort de la face, selon X
      }
    }
    // torons courts par paires sur les contreforts
    for (let z = -D + 4; z <= D - 4; z += 3.4) {
      for (const y of [3.2, 6.2]) {
        torons.addSpike({ x: sx * (faceSide(y) + 0.05), y, z }, { x: sx, y: 0, z: 0 }, 0.9);
      }
    }
    // fenêtres hautes
    for (let z = -D + 6; z <= D - 6; z += 3.4) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.75), darkMat);
      win.position.set(sx * (faceSide(8.6) + 0.03), 8.6, z);
      win.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(win);
    }
    // 2 portes ogives monumentales à escalier de terre + pinacles bulbeux
    // (lot 2 #4) — portes réelles ~5 m sous l'ogive, pas des hublots
    for (const dz of [-D * 0.45, D * 0.45]) {
      const x = sx * (faceSide(0) + 0.02);
      const door = new THREE.Mesh(ogiveGeo(2.4, 5.0), darkMat);
      door.position.set(x, 0.15, dz);
      door.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(door);
      const frame = new THREE.Mesh(ogiveGeo(3.2, 5.8), wallMatSoft);
      frame.position.set(x - sx * 0.02, 0.1, dz);
      frame.rotation.y = door.rotation.y;
      group.add(frame);
      for (let i = 0; i < 4; i++) {
        const step = mesh(new THREE.BoxGeometry(0.7, 0.3, 3.4), wallMat, sx * (faceSide(0) + 0.5 + i * 0.55), -0.45 + i * 0.3, dz);
        group.add(step);
      }
      for (const pz of [-2.5, 2.5]) {
        const b = new THREE.Mesh(bulbGeo, wallMatSoft);
        b.scale.set(0.9, 2.0, 0.9);
        b.position.set(sx * (faceSide(0) + 0.7), 1.1, dz + pz);
        b.castShadow = true;
        group.add(b);
      }
    }
  }

  // ── toit-terrasse : quadrillage d'évents coniques + cadres bas arrondis ──
  for (let x = -W + 6; x <= W - 6; x += 5.4) {
    for (let z = -D + 6; z <= D - 6; z += 5.6) {
      // évents irréguliers : hauteur et position varient, moulage à la main
      vents.add(
        { x: x + (Math.random() - 0.5) * 1.2, y: WALL_H + 0.3, z: z + (Math.random() - 0.5) * 1.2 },
        undefined,
        0.85 + Math.random() * 0.5
      );
    }
  }
  for (const fx of [-14, 0, 14]) {
    for (const fz of [-12, 0, 12]) {
      const frame = mesh(new THREE.BoxGeometry(7.5, 0.55, 3.6), wallMatSoft, fx, WALL_H + 0.28, fz);
      // cadre : bourrelet bas autour d'une ouverture sombre (lucarne de cour)
      group.add(frame);
      const inner = mesh(new THREE.BoxGeometry(6.3, 0.7, 2.4), plinthMat, fx, WALL_H + 0.3, fz);
      group.add(inner);
    }
  }

  // ── terrasse sommitale du monument : parapet à merlons déjà posé ──

  // ── escalier monumental de la façade qibla (+Z) : place → terrasse,
  //    nez de rondins, parapets lisses, et surtout les DEUX GÉANTS bulbes
  //    lisses qui encadrent la montée (photos 63d797a4, 40e46478, acf02dd6) ──
  {
    const st = new THREE.Group();
    const stepGeo = boxUV(new THREE.BoxGeometry(9, 0.34, 1.0), 9, 0.34, 1.0, 2.2);
    const logGeo = new THREE.CylinderGeometry(0.09, 0.09, 9, 6);
    for (let i = 0; i < 10; i++) {
      const z = 59.5 - i * 0.95; // du pied (59.5) au niveau de la plateforme (~52)
      const y = -3 + i * 0.3 + 0.17;
      st.add(mesh(stepGeo, wallMat, 0, y, z));
      const log = new THREE.Mesh(logGeo, toronMat);
      log.rotation.z = Math.PI / 2; // l'axe du rondin suit X (largeur de l'escalier)
      log.position.set(0, y + 0.19, z + 0.45);
      st.add(log);
    }
    for (const px of [-4.85, 4.85]) {
      st.add(mesh(new THREE.BoxGeometry(0.7, 1.5, 10), wallMatSoft, px, -1.5, 55.5));
      // bulbes moyens en haut de la montée, de part et d'autre du portail
      const b = new THREE.Mesh(bulbGeo, wallMatSoft);
      b.scale.set(0.85, 2.0, 0.85);
      b.position.set(px, 1.0, 51.5);
      b.castShadow = true;
      st.add(b);
    }
    // les deux bulbes géants lisses au pied de l'escalier (~5 m, ogive pleine)
    for (const px of [-5.6, 5.6]) {
      const g = new THREE.Mesh(buttressGeo, wallMatSoft);
      g.scale.set(2.1, 5.2, 2.1);
      g.position.set(px, -0.4, 57.6);
      g.castShadow = true;
      st.add(g);
      const tip = new THREE.Mesh(merlonGeo, wallMatSoft);
      tip.scale.setScalar(1.6);
      tip.position.set(px, 2.55, 57.6);
      st.add(tip);
    }
    group.add(st);
    occluders.push(st);
  }

  // ── mur d'enceinte de la terrasse : lisse et nu, bulbes aux seuls angles, portail ──
  const encWall = (x0: number, z0: number, x1: number, z1: number, bulbAt: "both" | "start" | "end" = "both") => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = mesh(boxUV(new THREE.BoxGeometry(len, 1.7, 0.7), len, 1.7, 0.7), wallMatSoft, (x0 + x1) / 2, 0.85, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    group.add(m);
    // Le scan textured (Screenshot_20261007_003745) montre le mur extérieur
    // LISSE et nu : bulbes uniquement aux angles, et en paires aux escaliers.
    const corners: [number, number][] = bulbAt === "both" ? [[x0, z0], [x1, z1]]
      : bulbAt === "start" ? [[x0, z0]] : [[x1, z1]];
    for (const [x, z] of corners) {
      const b = new THREE.Mesh(buttressGeo, wallMatSoft);
      b.scale.set(1.15, 2.3, 1.15);
      b.position.set(x, 1.15, z);
      b.castShadow = true;
      group.add(b);
      merlons.add({ x, y: 1.75, z }, undefined, 1.15);
    }
  };
  const EP = { x: 35.5, z: 50.5 }; // périmètre de l'enceinte (sur la table de la plateforme)
  const OPEN = 1.85; // demi-ouverture du portail principal
  // Côté place (+Z), l'enceinte s'interrompt AU NIVEAU DE L'ESCALIER
  // MONUMENTAL : c'est l'entrée principale, le seul passage du parvis à la
  // terrasse (photos 63d797a4, e9eb9ed5 — la montée débouche dans l'ouverture).
  encWall(-EP.x, EP.z, -OPEN, EP.z, "start");
  encWall(OPEN, EP.z, EP.x, EP.z, "end");
  encWall(-EP.x, -EP.z, EP.x, -EP.z);     // côté arrière
  encWall(-EP.x, -EP.z, -EP.x, EP.z);     // flanc nord (−X)
  encWall(EP.x, -EP.z, EP.x, EP.z);       // flanc sud (+X)
  {
    // Montants du portail, un peu plus hauts que le mur, coiffés d'un bulbe —
    // la paire « aux escaliers » du scan 003745.
    for (const sx of [-1, 1]) {
      const px = sx * (OPEN + 0.65);
      group.add(mesh(frustum(1.3, 1.0, 2.7, 0.16, 5), wallMatSoft, px, 0, EP.z));
      const b = new THREE.Mesh(bulbGeo, wallMatSoft);
      b.scale.set(0.7, 1.5, 0.7);
      b.position.set(px, 3.0, EP.z);
      b.castShadow = true;
      group.add(b);
    }
    // Linteau de poutre et seuil : l'ouverture est libre, on entre à pied.
    group.add(mesh(new THREE.BoxGeometry(2 * OPEN + 1.7, 0.28, 0.85), beamMat, 0, 2.85, EP.z));
    group.add(mesh(new THREE.BoxGeometry(2 * OPEN + 0.4, 0.08, 1.4), paleWoodMat, 0, 0.05, EP.z));
    // Vantaux de bois blanchi OUVERTS, rabattus à plat contre la face interne.
    for (const sx of [-1, 1]) {
      const leaf = mesh(new THREE.BoxGeometry(1.75, 1.55, 0.12), paleWoodMat, sx * (OPEN + 1.05), 0.8, EP.z - 0.42);
      leaf.rotation.y = sx * 0.06;
      group.add(leaf);
      for (const bx of [-0.6, 0, 0.6]) {
        group.add(mesh(new THREE.BoxGeometry(0.06, 1.4, 0.14), woodMat, sx * (OPEN + 1.05) + bx, 0.8, EP.z - 0.36));
      }
    }
    // Panneaux d'affichage de part et d'autre (verts sur la plupart des
    // photos, brun/bois sur 623b31ab — variante « chaussures »).
    const green = new THREE.MeshStandardMaterial({ color: 0x2e5b45, roughness: 0.8 });
    const brown = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8 });
    for (const [ox, mat] of [[-5.4, green], [5.4, brown]] as [number, THREE.Material][]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.1), mat);
      board.position.set(ox, 1.4, EP.z + 0.45);
      group.add(board);
    }
  }
  // PAS de tours d'angle sur l'enceinte : aucune photo ne les montre —
  // l'enceinte est lisse à mamelons partout (a5e545d6, e9eb9ed5). Élément
  // initialement modélisé puis retiré après audit du corpus (FIDELITE.md §11).
  // petit enclos crénelé à grille de bois sur la terrasse, près de l'escalier (3 occurrences)
  {
    const ex = 30, ez = 16;
    const g = new THREE.Group();
    const seg = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const m = mesh(new THREE.BoxGeometry(len, 1.0, 0.45), wallMatSoft, (x0 + x1) / 2 + ex, 0.5, (z0 + z1) / 2 + ez);
      m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      g.add(m);
    };
    seg(-3, -2.2, 3, -2.2); seg(-3, 2.2, 3, 2.2); seg(-3, -2.2, -3, 2.2); seg(3, -2.2, 3, 2.2);
    for (const cx of [-3, 3]) for (const cz of [-2.2, 2.2]) {
      const b = new THREE.Mesh(bulbGeo, wallMatSoft);
      b.scale.set(0.55, 1.3, 0.55);
      b.position.set(ex + cx, 1.35, ez + cz);
      g.add(b);
    }
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), woodMat);
    grille.position.set(ex, 0.55, ez + 2.24);
    g.add(grille);
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), toronMat);
      bar.position.set(ex - 0.5 + i * 0.25, 0.55, ez + 2.3);
      g.add(bar);
    }
    group.add(g);
  }
  // ── la cour (sahn) : rectangle évidé derrière la salle, sol à −1,4 m,
  //    ceinturé d'une colonnade de fines pointes de terre (relevé
  //    photogrammétrique : plan Filled + vues snap01/snap02) ──
  {
    const SX = 24, Z0 = -24, Z1 = -49; // emprise de la cour (x, z avant, z fond)
    const floorMat = bancoMat("#c8a071", "#8f6a3d", "#5c3b1c", 1.6, false);
    texRepeat(floorMat, 7, 4);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2 * SX, 0.3, Z0 - Z1), floorMat);
    floor.position.set(0, -1.55, (Z0 + Z1) / 2);
    floor.receiveShadow = true;
    group.add(floor);
    // ── mur haut du sahn : un vrai mur de prière presque à la hauteur de
    //    la mosquée, distinct du mur d'enceinte bas de la terrasse —
    //    contreforts, torons, faîte à merlons ; porte centrale au droit de
    //    l'escalier de bois (33179580, relevé snap02) ──
    const SW_H = 10.4;      // hauteur depuis le sol de cour (sommet ≈ 8,9 ; murs de la salle : 10)
    const SW_BASE = -1.55;  // sol de la cour
    const SW_TH = 2.2;      // épaisseur à la base
    const SW_TAPER = 0.7;
    const swTop = SW_BASE + SW_H;
    /**
     * Segment de mur du sahn de (x0,z0) à (x1,z1). side = normale côté
     * cour ; outer ajoute aussi les torons de la face extérieure.
     */
    const sahnWall = (x0: number, z0: number, x1: number, z1: number, side: [number, number], outer = false) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const horiz = Math.abs(dx) >= Math.abs(dz); // mur courant selon X
      const w = horiz ? len : SW_TH, d = horiz ? SW_TH : len;
      const m = mesh(frustum(w, d, SW_H, SW_TAPER, 6), wallMatSoft, cx, SW_BASE, cz);
      group.add(m);
      occluders.push(m);
      const insetAt = (yy: number) => SW_TAPER * ((yy - SW_BASE) / SW_H);
      const faces: [number, number][] = outer
        ? [[side[0], side[1]], [-side[0], -side[1]]]
        : [[side[0], side[1]]];
      for (const [fx, fz] of faces) {
        for (let r = 0; r < 7; r++) {
          const yy = SW_BASE + 1.3 + r * 1.15;
          const half = (horiz ? d : w) / 2 - insetAt(yy) + 0.05;
          const along = len / 2 - insetAt(yy) - 0.7;
          const n = Math.max(1, Math.floor(along / 1.7));
          for (let i = 0; i <= n; i++) {
            const t = -along + (2 * along * i) / n;
            torons.addSpike(
              { x: cx + (horiz ? t : fx * half), y: yy, z: cz + (horiz ? fz * half : t) },
              { x: fx, y: 0, z: fz }, 0.75
            );
          }
        }
      }
      // contreforts côté cour, caps en doigt, merlons de faîte
      const nb = Math.max(1, Math.round((len - 4) / 3.4));
      for (let i = 0; i <= nb; i++) {
        const t = -len / 2 + 2 + (len - 4) * (i / Math.max(1, nb));
        const bx = cx + (horiz ? t : side[0] * (SW_TH / 2 + 0.28));
        const bz = cz + (horiz ? side[1] * (SW_TH / 2 + 0.28) : t);
        butts.addScaled({ x: bx, y: SW_BASE + SW_H / 2, z: bz }, 1, SW_H + 0.7, 1);
        merlons.add({ x: bx, y: swTop + 0.75, z: bz }, undefined, 1.2);
      }
      const nm = Math.floor(len / 1.5);
      for (let i = 0; i <= nm; i++) {
        const t = -len / 2 + (len * i) / nm;
        merlons.add({ x: cx + (horiz ? t : 0), y: swTop + 0.05, z: cz + (horiz ? 0 : t) }, undefined, 0.9);
      }
    };
    // FACE CÔTÉ TERRASSE : porte centrale, au pied de l'escalier de bois —
    // c'est par là qu'on descend dans la cour (relevé 3mioFinalSnap02) ;
    // les saillies des tours arrière ferment les tronçons d'extrémité.
    sahnWall(-18.4, Z0, -3.1, Z0, [0, -1]);
    sahnWall(3.1, Z0, 18.4, Z0, [0, -1]);
    sahnWall(-23.8, Z0, -18.4, Z0, [0, -1]);
    sahnWall(18.4, Z0, 23.8, Z0, [0, -1]);
    sahnWall(-SX, Z1, SX, Z1, [0, 1], true);   // fond de cour
    sahnWall(-SX, Z0, -SX, Z1, [1, 0], true);  // flanc ouest
    sahnWall(SX, Z0, SX, Z1, [-1, 0], true);   // flanc est
    { // porte du sahn : montants à bulbes, linteau de poutre, mur au-dessus
      for (const sx of [-1, 1]) {
        const px = sx * 3.45;
        group.add(mesh(frustum(1.7, 1.35, 3.9, 0.22, 4), wallMatSoft, px, SW_BASE, Z0));
        const b = new THREE.Mesh(bulbGeo, wallMatSoft);
        b.scale.set(0.75, 1.6, 0.75);
        b.position.set(px, SW_BASE + 4.35, Z0);
        b.castShadow = true;
        group.add(b);
      }
      group.add(mesh(new THREE.BoxGeometry(7.9, 0.3, 0.6), beamMat, 0, 2.35, Z0));
      group.add(mesh(frustum(8.0, SW_TH, swTop - 2.5, 0.9, 6), wallMatSoft, 0, 2.5, Z0));
      for (let x = -3; x <= 3; x += 1.2) merlons.add({ x, y: swTop + 0.05, z: Z0 }, undefined, 0.9);
    }
    occluders.push(floor);
  }
  // annexe basse côté arrière, à droite de la cour (lot 2 #7, plan Filled)
  {
    const a = mesh(frustum(9, 5.5, 2.6, 0.4, 6), wallMat, 31, 0, -38);
    group.add(a);
    for (const dx of [-2.4, 0.4]) {
      const d = new THREE.Mesh(ogiveGeo(1.1, 1.9), darkMat);
      d.position.set(31 + dx, 0.15, -35.3);
      d.rotation.y = Math.PI;
      group.add(d);
    }
    for (const mx of [-4, 4]) for (const mz of [-2.4, 2.4]) {
      merlons.add({ x: 31 + mx, y: 2.7, z: -38 + mz }, undefined, 0.8);
    }
  }

  torons.flush();
  beams.flush();
  merlons.flush();
  butts.flush();
  vents.flush();

  // ── sol de la ville, faubourgs et végétation — voir city.ts ──
  group.add(buildCity());

  // ── marché : bâches bleu-gris sur perches, nappes au sol, sacs, bidons ──
  // (place nue côté qibla + grand côté nord ; lot 3 #1, lot 4 #5)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 1 }); // perches du marché
  const tarpColors = [0x77838f, 0x8a97a5, 0x5d6a76, 0x9aa6b2, 0xb4552e, 0xd9a520];
  const clothGeo = new THREE.PlaneGeometry(1.7, 1.2);
  const clothMats = [0x1f2a4a, 0x3f7d63, 0xb4552e, 0xebddc7, 0x6b5ba8].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })
  );
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xb09a6e, roughness: 1 });
  const jerrycanMat = new THREE.MeshStandardMaterial({ color: 0xd9a520, roughness: 0.6 });
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Group();
    // moitié sur le parvis nord (x < −42), moitié côté est de la place (z > 58)
    const onNorth = i % 2 === 0;
    // place devant le pignon : l'axe de l'escalier reste dégagé (photos :
    // esplanade ouverte), les étals bordent les deux côtés
    const side = Math.random() < 0.5 ? -1 : 1;
    const px = onNorth ? (44 + Math.random() * 26) : side * (20 + Math.random() * 26);
    const pz = onNorth ? (Math.random() - 0.5) * 88 : 58 + Math.random() * 22;
    s.position.set(px, -3, pz);
    const cloth = new THREE.MeshStandardMaterial({ color: tarpColors[i % tarpColors.length], roughness: 0.95 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 2.2), cloth);
    top.position.y = 2.05;
    top.rotation.z = (Math.random() - 0.5) * 0.14;
    top.castShadow = true;
    s.add(top);
    for (const ppx of [-1.1, 1.1]) for (const ppz of [-0.9, 0.9]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.05, 4), trunkMat);
      pole.position.set(ppx, 1.02, ppz);
      s.add(pole);
    }
    // marchandise au sol : nappe + sacs
    const clothPlane = new THREE.Mesh(clothGeo, clothMats[i % clothMats.length]);
    clothPlane.rotation.x = -Math.PI / 2;
    clothPlane.position.set(0, 0.02, 1.9);
    s.add(clothPlane);
    for (let k = 0; k < 3; k++) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.34, 7, 6), sackMat);
      sack.scale.y = 0.75;
      sack.position.set(-0.6 + k * 0.6, 0.2, 1.9 + (Math.random() - 0.5) * 0.4);
      sack.castShadow = true;
      s.add(sack);
    }
    if (i % 3 === 0) {
      const jc = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.25), jerrycanMat);
      jc.position.set(0.9, 0.25, -0.6);
      s.add(jc);
    }
    group.add(s);
  }

  return { group, occluders };
}

/** Orientation réelle : +Z local (qibla) → azimut mesuré depuis le nord. */
export function placeMosque(group: THREE.Group, qiblaAzimuthDeg: number) {
  group.rotation.y = THREE.MathUtils.degToRad(180 - qiblaAzimuthDeg);
}
