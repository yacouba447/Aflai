import * as THREE from "three";
import { PLATFORM, STAIRS, type Pt } from "./plan";
import { PARCELS, STALLS, TOWN_Y, TREES } from "./town-plan";
import { rng } from "./torons";
import { standalone } from "../device";

/**
 * Usure du sol, dessinée vue du dessus au chargement (240 m de côté,
 * 23 cm par point) : R = ombre au pied des murs et des étals, V = litière
 * sous les arbres et le marché, B = passages tassés. Blanc = sol nu.
 */
export function groundMap(): THREE.CanvasTexture {
  const S = 1024, W = 240, c = document.createElement("canvas"), g = c.getContext("2d")!, r = rng(404);
  c.width = c.height = S;
  g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
  g.setTransform(S / W, 0, 0, S / W, S / 2, S / 2);
  g.lineJoin = g.lineCap = "round";
  // on ne retire qu'un canal : la couleur garde les deux autres à 255
  const dark = "0,255,255", litter = "255,0,255", trodden = "255,255,0";
  const soft = (pts: Pt[], ch: string, widths: number[], a: number, close = true) => {
    g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    if (close) g.closePath();
    for (const w of widths) { g.lineWidth = w; g.strokeStyle = `rgba(${ch},${a})`; g.stroke(); }
  };
  const spot = (x: number, z: number, R: number, ch: string, a: number, inner = 0) => {
    const f = g.createRadialGradient(x, z, R * inner, x, z, R);
    f.addColorStop(0, `rgba(${ch},${a})`); f.addColorStop(1, `rgba(${ch},0)`);
    g.fillStyle = f; g.fillRect(x - R, z - R, 2 * R, 2 * R);
  };
  // passages : l'axe de l'escalier, les allées du marché, les rues du tour
  const ways: Pt[][] = [
    [[4, 120], [3, 90], [1, 60], [0, 48]], [[-44, 57], [44, 57]], [[-44, 72.5], [44, 72.5]], [[-44, 88.5], [44, 88.5]],
    [[49, 98], [49, 20], [48, -46], [0, -47], [-47, -46], [-47.5, 20], [-48, 96]], [[-46, 98], [46, 98]], [[9, 136], [9, 104], [4, 92]],
  ];
  for (const w of ways) {
    soft(w, trodden, [6, 4, 2.4], 0.2, false);
    for (const o of [-0.65, 0.65]) soft(w.map(([x, z]): Pt => [x + o + 0.2 * Math.sin(z), z + o]), dark, [0.5, 0.26], 0.1, false); // ornières
  }
  for (const p of PARCELS) soft(p.q, dark, [3.4, 2.4, 1.6, 1, 0.6], 0.13);
  soft(PLATFORM, dark, [4, 2.8, 1.8, 1, 0.5], 0.13);
  for (const s of STAIRS) spot(s.at[0] + s.dir[0] * 0.5, s.at[1] + s.dir[1] * 0.5, 3, trodden, 0.4);
  for (const t of TREES) {
    spot(t.x, t.z, 3.6 * t.s, litter, 0.75); spot(t.x, t.z, 1 * t.s, dark, 0.6);
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 6 * t.s; spot(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 0.3 + r() * 0.7, litter, 0.5); }
  }
  for (const s of STALLS) {
    for (const k of [-0.3, 0.3]) spot(s.x + Math.cos(s.rot) * s.w * k, s.z - Math.sin(s.rot) * s.w * k, s.d * 0.85, dark, 0.38, 0.3);
    for (let i = 0; i < 9; i++) spot(s.x + (r() - 0.5) * 6, s.z + (r() - 0.5) * 6, 0.2 + r() * 0.6, litter, 0.55);
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

/** Cailloux et mottes : serrés au pied des murs, épars sur la place. */
export function pebbles(): THREE.InstancedMesh {
  const N = standalone ? 900 : 3000, r = rng(515), geo = standalone ? new THREE.OctahedronGeometry(1) : new THREE.IcosahedronGeometry(1), p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.28 * Math.sin(x * 5 + y * 7 + z * 3); p.setXYZ(i, x * k, y * k * 0.62, z * k * 0.8); }
  geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 1 }), N), o = new THREE.Object3D(), c = new THREE.Color();
  const walls = PARCELS.filter((q) => q.d < 12);
  // le dehors est à droite ou à gauche selon le sens du contour
  const turn = (w: Pt[]) => Math.sign(w.reduce((s, a, i) => { const b = w[(i + 1) % w.length]; return s - a[0] * b[1] + b[0] * a[1]; }, 0));
  for (let i = 0; i < N; i++) {
    let x = (r() - 0.5) * 100, z = 44 + r() * 58;
    if (i % 5 < 2) {
      const w = i % 5 ? PLATFORM : walls[Math.floor(r() * walls.length)].q, k = Math.floor(r() * w.length), a = w[k], b = w[(k + 1) % w.length], t = r(), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const out = (0.25 + r() * r() * 1.8) * turn(w);
      x = a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / L) * out; z = a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / L) * out;
    }
    const s = 0.006 + 0.034 * r() ** 4 + 0.006 * r();
    o.position.set(x, TOWN_Y + s * 0.25, z); o.rotation.set(r(), r() * 6.283, r()); i % 4 === 3 ? o.scale.set(0.05 + r() * 0.1, 0.003, 0.003 + r() * 0.004) : o.scale.setScalar(s);
    if (i % 4 === 3) o.rotation.set(0, o.rotation.y, 0); // brin de paille, brindille
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, i % 4 === 3 ? c.setRGB(0.5, 0.37, 0.2).multiplyScalar(0.3 + r() * 0.9) : c.setRGB(0.52, 0.37, 0.25).multiplyScalar(0.7 + r() * 0.8));
  }
  im.receiveShadow = true;
  im.name = "cailloux";
  return im;
}
