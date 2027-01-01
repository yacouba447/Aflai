import * as THREE from "three";
import { propMaterial, type LightUniforms } from "./material";
import { Shape, rgb, type V3 } from "./shape";
import { TOWN_Y, TREES } from "./town-plan";
import { rng } from "./torons";

/** Ce qui vit autour de la mosquée : arbres, oiseaux, poussière de la salle. */
export interface Life {
  group: THREE.Group;
  /** (x, z) : visiteur ; inside : 0 dehors → 1 au cœur de la salle. */
  update(dt: number, x: number, z: number, inside: number): void;
  /** La nuit, les oiseaux sont couchés. */
  night(on: boolean): void;
}

const UP = new THREE.Vector3(0, 1, 0);

// ─── Arbres ───
/** Ramille de neem : folioles étroites le long de tiges fines. */
function leafTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"), S = 512;
  c.width = c.height = S;
  const g = c.getContext("2d")!, r = rng(8);
  const spray = (x: number, y: number, a: number, len: number) => {
    const bend = (r() - 0.5) * 1.1, n = Math.round(len / 6);
    g.strokeStyle = "rgb(120,104,70)"; g.lineWidth = 1.3;
    let px = x, py = y;
    for (let i = 1; i <= n; i++) {
      const t = a + bend * (i / n), nx = px + Math.cos(t) * 6, ny = py + Math.sin(t) * 6;
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      [px, py] = [nx, ny];
      if (i < 3) continue;
      for (const k of [-1, 1]) {
        const l = (15 + r() * 9) * (1.15 - 0.5 * (i / n)), v = 120 + r() * 120, d = t + k * (0.75 + r() * 0.5);
        g.save(); g.translate(px, py); g.rotate(d);
        g.fillStyle = `rgb(${v * (0.84 + r() * 0.16)},${v},${v * 0.68})`;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, l * 0.24, l, l * 0.06); g.quadraticCurveTo(l * 0.45, -l * 0.16, 0, 0); g.fill();
        g.restore();
      }
    }
  };
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r() * 0.5, d = r() * 130; spray(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - 0.5) * 0.9, 70 + r() * 62); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Un arbre : tronc, branches et ~550 rameaux orientés vers l'extérieur. */
function treeShapes(kind: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const r = rng(40 + kind), wood = new Shape("skin").skin("wood").paint(rgb(0x5d5347));
  const flat = kind === 1 ? 0.62 : 0.85, H = kind === 1 ? 5.4 : 5.9, clumps: [number, number, number, number][] = [];
  const fork: V3 = [0.12, 2.1, -0.06];
  // tronc noueux, évasé au pied
  wood.loft([[-0.1, 0.46], [0.12, 0.33], [0.5, 0.255], [1.1, 0.22], [1.7, 0.215], [2.15, 0.24]].map(([y, R], j) => Array.from({ length: 12 }, (_, i): V3 => {
    const a = (-i / 12) * 6.283, k = R * (1 + (j < 2 ? 0.2 : 0.09) * Math.sin(a * 5 + kind + y) + 0.05 * Math.sin(a * 3 + y * 4));
    return [fork[0] * (y / 2.1) + Math.cos(a) * k, y, fork[2] * (y / 2.1) + Math.sin(a) * k];
  })), { cap: true });
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.7, d = 1.5 + r() * 1.1, y = H - 1.1 + (r() - 0.5) * 1.3;
    const tip: V3 = [Math.cos(a) * d, y, Math.sin(a) * d], mid: V3 = [tip[0] * 0.45, 3 + r() * 0.5, tip[2] * 0.45];
    wood.tube(fork, mid, 0.13, 0.085, 8); wood.tube(mid, tip, 0.085, 0.03, 6);
    for (const k of [0.45, 0.75]) { const q: V3 = [mid[0] + (tip[0] - mid[0]) * k, mid[1] + (tip[1] - mid[1]) * k, mid[2] + (tip[2] - mid[2]) * k]; wood.tube(q, [q[0] + (r() - 0.5) * 1.5, q[1] + 0.5 + r() * 0.5, q[2] + (r() - 0.5) * 1.5], 0.035, 0.012, 5); }
    clumps.push([...tip, 1.25 + r() * 0.4]);
  }
  clumps.push([0, H + 0.5, 0, 1.6], [0.6, H - 0.4, -0.5, 1.6], [-0.7, H - 0.2, 0.5, 1.5]);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const u = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3(), p = new THREE.Vector3(), out = new THREE.Vector3();
  for (const [cx, cy, cz, R] of clumps) for (let i = 0; i < 56; i++) {
    o.set(r() * 2 - 1, r() * 2 - 0.85, r() * 2 - 1).normalize();
    { const deep = R * (0.62 + 0.42 * Math.sqrt(r())); p.set(cx + o.x * deep, cy + o.y * deep * flat, cz + o.z * deep); }
    // la carte se couche sur la surface du bouquet, avec un peu de désordre
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(o).normalize();
    v.copy(o).cross(u).addScaledVector(o, (r() - 0.5) * 1.7).normalize();
    out.copy(p).sub(new THREE.Vector3(0, H - 1.6, 0)).normalize().lerp(o, 0.6).normalize();
    const s = 0.42 + r() * 0.3, shade = (0.72 + 0.28 * THREE.MathUtils.clamp(o.y + 0.5, 0, 1)) * (0.5 + 0.5 * THREE.MathUtils.clamp((p.y - H + 1.8) / 2.6, 0, 1)), k = pos.length / 3, hue = ((cx * 7.3 + cz * 3.1) % 1) * 0.12 + r() * 0.16, tone = 0.8 + r() * 0.4;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(p.x + (u.x * a + v.x * b) * s, p.y + (u.y * a + v.y * b) * s, p.z + (u.z * a + v.z * b) * s);
      nor.push(out.x, out.y, out.z);
      uv.push((a + 1) / 2, (b + 1) / 2);
      col.push((0.86 + hue) * tone, tone, (0.84 - hue) * tone, shade);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return [wood.build(), g];
}

function trees(light: LightUniforms, skins: THREE.Texture): THREE.Object3D[] {
  const bark = propMaterial(light, skins);
  // les normales suivent la couronne : les deux faces d'une carte s'éclairent pareil
  const leaf = propMaterial(light, null, { map: leafTexture(), alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, color: 0x59644a });
  leaf.addEventListener("dispose", () => leaf.map?.dispose());
  const out: THREE.Object3D[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), r = rng(3);
  for (let k = 0; k < 3; k++) {
    const list = TREES.filter((t) => t.kind === k), [wood, crown] = treeShapes(k);
    const a = new THREE.InstancedMesh(wood, bark, list.length), b = new THREE.InstancedMesh(crown, leaf, list.length);
    list.forEach((t, i) => {
      m.compose(new THREE.Vector3(t.x, TOWN_Y, t.z), q.setFromAxisAngle(UP, r() * 6.283), s.set(t.s, t.s * (0.92 + r() * 0.2), t.s));
      a.setMatrixAt(i, m); b.setMatrixAt(i, m);
    });
    for (const x of [a, b]) { x.castShadow = x.receiveShadow = true; out.push(x); }
  }
  return out;
}

// ─── Oiseaux ───
function birds(group: THREE.Group) {
  const n = 16, g = new THREE.BufferGeometry(), r = rng(19);
  g.setAttribute("position", new THREE.Float32BufferAttribute([1, -1].flatMap((k) => [
    // milan noir : aile coudée, main étroite, queue fourchue
    [0, 0, 0.1], [0, 0, -0.06], [0.22, 0.05, 0.07], [0.22, 0.05, 0.07], [0, 0, -0.06], [0.24, 0.05, -0.03], [0.22, 0.05, 0.07], [0.24, 0.05, -0.03], [0.5, 0.08, -0.07],
    [0, 0, 0.19], [0, 0, -0.1], [0.035, 0, 0.05], [0, 0, -0.1], [0.07, 0, -0.27], [0.03, 0, -0.02], [0, 0, -0.1], [0, 0, -0.22], [0.07, 0, -0.27],
  ].flatMap(([x, y, z]) => [x * k, y, z])), 3));
  const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x2b2622, side: THREE.DoubleSide }), n);
  im.frustumCulled = false;
  group.add(im);
  const b = Array.from({ length: n }, () => ({ a: r() * 6.283, R: 9 + r() * 26, y: 15 + r() * 9, w: (0.22 + r() * 0.2) * (r() < 0.8 ? 1 : -1), f: r() * 6.283, cx: (r() - 0.5) * 24, cz: 16 + (r() - 0.5) * 26 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let t = 0;
  return (dt: number) => {
    t += dt;
    b.forEach((o, i) => {
      const a = o.a + t * o.w, flap = Math.sin(t * 13 + o.f) * (Math.sin(t * 0.7 + o.f) > -0.2 ? 2.4 : 0.3);
      im.setMatrixAt(i, m.compose(p.set(o.cx + Math.cos(a) * o.R, o.y + Math.sin(t * 0.5 + o.f) * 1.6, o.cz + Math.sin(a) * o.R), q.setFromAxisAngle(UP, -a + (o.w > 0 ? 0 : Math.PI)), s.set(1, flap, 1)));
    });
    im.instanceMatrix.needsUpdate = true;
  };
}

// ─── Poussière ───
/** Grains en suspension dans la pénombre de la salle, autour du visiteur. */
function motes() {
  const n = 420, r = rng(88), g = new THREE.BufferGeometry(), u = { uAt: { value: new THREE.Vector3() }, uTime: { value: 0 } };
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, () => r() * 9), 3));
  const m = new THREE.PointsMaterial({ color: 0xffe2b8, size: 0.011, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uAt; uniform float uTime;")
      .replace("#include <begin_vertex>", `vec3 q = position + vec3(sin(uTime * 0.11 + position.z), 0.4 * sin(uTime * 0.17 + position.x), cos(uTime * 0.13 + position.y)) * 0.6 + vec3(0.05, -0.02, 0.03) * uTime;
        vec3 transformed = mod(q - uAt, 9.0) - 4.5 + uAt; transformed.y = mod(q.y, 4.2) + 0.1;`);
    // un disque doux, pas un carré
    sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "diffuseColor.a *= smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));");
  };
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  return {
    points,
    tick: (dt: number, x: number, z: number, amount: number) => {
      u.uTime.value += dt; u.uAt.value.set(x, 0, z);
      m.opacity = amount * 0.03; // la pupille est grande ouverte dans la salle
      points.visible = amount > 0.02;
    },
  };
}

export function buildLife(light: LightUniforms, skins: THREE.Texture): Life {
  const group = new THREE.Group(), sky = new THREE.Group(), fly = birds(sky);
  group.name = "vie";
  group.add(...trees(light, skins), sky);
  const dust = motes();
  group.add(dust.points);
  return { group, update: (dt, x, z, inside) => { fly(dt); dust.tick(dt, x, z, inside * (1 - light.uNight.value)); }, night: (on) => { sky.visible = !on; } };
}
