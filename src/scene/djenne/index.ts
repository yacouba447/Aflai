import * as THREE from "three";
import { buildClouds } from "./clouds";
import { buildLife } from "./life";
import { buildMarket } from "./market";
import { loadModel } from "./model";
import { propMaterial, surfaceMaterial, loadTexture, type LightUniforms, type Surface } from "./material";
import { AISLES, COURT, GALLERY_OUT, H, HALL, PLATFORM, STAIRS, STAIR_TOWERS, TOWERS, type Pt } from "./plan";
import { layTorons, rng } from "./torons";
import { buildTown } from "./town";
import { groundMap, pebbles } from "./ground";
import { Shape } from "./shape";
import { skinTexture } from "./skins";
import { indoors } from "./walk";
import type { SkyRig } from "../sky";

/**
 * Grande Mosquée de Djenné, modelée avec Sculta sur le relevé
 * photogrammétrique (chaîne de fabrication : tools/djenne/README.md).
 * Repère local : façade qibla vers +Z, terrasse à y = 0, ville à y = −3.
 */
export interface DjenneBuild {
  group: THREE.Group;
  occluders: THREE.Object3D[];
  /** Résolue quand le modèle est affiché ; rejetée si un fichier manque. */
  ready: Promise<void>;
  /** Accorde la lumière rebondie à l'heure. */
  onTime: (sky: SkyRig, hours: number) => void;
  /**
   * Fait vivre la place ; (x, z) = visiteur, repère local. Vrai quand les
   * ombres sont à recalculer.
   */
  update: (dt: number, x: number, z: number) => boolean;
}

const BASE = `${import.meta.env.BASE_URL}assets/djenne/`;

export function buildDjenne(qiblaAzimuth: number): DjenneBuild {
  const group = new THREE.Group();
  const occluders = blockers();
  group.add(...occluders);
  let alive: ReturnType<typeof buildLife> | undefined, clouds: ReturnType<typeof buildClouds> | undefined, now: SkyRig | undefined;
  /** Pièces qu'on ne voit que de l'intérieur ou du seuil. */
  const inner: THREE.Mesh[] = [];

  const light: LightUniforms = { uSunW: { value: new THREE.Vector3(1, 0, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, tGround: { value: null }, tNoise: { value: null } };
  const toLocal = new THREE.Matrix3().setFromMatrix4(
    new THREE.Matrix4().makeRotationY(-THREE.MathUtils.degToRad(180 - qiblaAzimuth))
  );

  const load = async () => {
    const tl = new THREE.TextureLoader();
    const [model, bancoC, bancoN, solC, solN] = await Promise.all([
      loadModel(`${BASE}mosquee.glb`),
      loadTexture(tl, `${BASE}banco_c.webp`, true),
      loadTexture(tl, `${BASE}banco_n.webp`, false),
      loadTexture(tl, `${BASE}sol_c.webp`, true),
      loadTexture(tl, `${BASE}sol_n.webp`, false),
    ]);
    const maps = { bancoC, bancoN, solC, solN };
    const mats = new Map<string, THREE.Material>();
    for (const { mesh: m, material } of model) {
      const kind = material as Surface;
      if (!mats.has(kind)) mats.set(kind, surfaceMaterial(kind, maps, light, toLocal, AISLES));
      m.material = mats.get(kind)!;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      if (/^(arcades|plafond|salle_sol)$/.test(m.name)) inner.push(m);
    }
    const skins = skinTexture();
    light.tGround.value = groundMap();
    alive = buildLife(light, skins);
    clouds = buildClouds();
    light.tNoise.value = clouds.noise;
    if (now) { clouds.onTime(now); alive.night(light.uNight.value > 0.6); }
    group.add(toronMesh(light, skins), crowns(), nosings(), buildTown(maps, skins, light, toLocal, AISLES), buildMarket(light, skins), pebbles(), alive.group, clouds.mesh);
    group.updateMatrixWorld(true);
  };

  return {
    group,
    occluders,
    ready: load(),
    update: (dt, x, z) => {
      light.uTime.value += dt;
      alive?.update(dt, x, z, indoors(x, z));
      clouds?.tick(dt);
      const near = x > HALL.se[0] - 13 && x < HALL.ne[0] + 13 && z > HALL.nw[1] - 26 && z < HALL.ne[1];
      if (!inner.length || inner[0].visible === near) return false;
      for (const m of inner) m.visible = near;
      return true;
    },
    onTime: (sky, h) => {
      // cuissons à ~8 h 30, midi et ~16 h
      const am = THREE.MathUtils.clamp((12 - h) / 3.5, 0, 1), pm = THREE.MathUtils.clamp((h - 12) / 4, 0, 1);
      // soleil rasant : le sol en reçoit peu, il en renvoie peu
      light.uSunW.value.set(am, 1 - am - pm, pm).multiplyScalar(THREE.MathUtils.clamp(sky.sunDir.y / 0.42, 0.06, 1));
      now = sky;
      light.uNight.value = 1 - THREE.MathUtils.smoothstep(sky.sunDir.y, -0.12, 0.04);
      alive?.night(light.uNight.value > 0.6);
      clouds?.onTime(sky);
      light.uSunCol.value.copy(sky.sunColor).multiplyScalar(sky.sunPower);
    },
  };
}

/**
 * Volumes simplifiés, jamais dessinés : ils disent si un marqueur est caché.
 * Lancer ces rayons sur le modèle complet coûtait 75 ms par image.
 */
function blockers(): THREE.Mesh[] {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const prism = (pts: Pt[], y0: number, y1: number) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false });
    const m = new THREE.Mesh(g.rotateX(-Math.PI / 2).translate(0, y0, 0), mat);
    m.visible = false; // le lancer de rayons ignore ce drapeau, pas le rendu
    return m;
  };
  const [g0, g1, g2, g3] = GALLERY_OUT, [c0, c1, c2, c3] = COURT;
  return [
    prism(PLATFORM, H.ground, -0.05),
    prism([HALL.ne, HALL.se, HALL.sw, HALL.nw], 0, H.hall),
    ...TOWERS.map((t) => prism([[t.x - t.w / 2, t.z0], [t.x + t.w / 2, t.z0], [t.x + t.w / 2, t.z1], [t.x - t.w / 2, t.z1]], 0, t.central ? H.towerC : H.towerS)),
    ...STAIR_TOWERS.map((t) => prism(t.pts, 0, H.stairTower)),
    prism([g0, g1, c3, c0], 0, H.gallery),
    prism([g1, g2, c2, c3], 0, H.gallery),
    prism([g2, g3, c1, c2], 0, H.gallery),
  ];
}

/** Œufs au sommet des trois fuseaux et cadran de la tour centrale. */
function crowns(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e3d0, roughness: 0.7 });
  const egg = new THREE.SphereGeometry(0.11, 14, 12);
  for (const t of TOWERS) {
    const m = new THREE.Mesh(egg, white);
    m.scale.y = 1.35;
    m.position.set(t.x, t.central ? H.towerC + 5.8 : H.towerS + 4.85, (t.z0 + t.z1 - 0.55) / 2);
    g.add(m);
  }
  const c = TOWERS.find((t) => t.central)!;
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 28), white);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(c.x, 10.35, c.z1 - 0.36);
  g.add(dial);
  return g;
}

/** Nez de marche en rondins (photos 63d797a4, 40e46478). */
function nosings(): THREE.InstancedMesh {
  const N = 10, r = rng(63);
  const im = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.06, 1, 7),
    new THREE.MeshStandardMaterial({ color: 0x7a5c40, roughness: 0.95 }),
    STAIRS.length * N
  );
  const o = new THREE.Object3D();
  STAIRS.forEach((s, k) => {
    const L = Math.hypot(...s.dir), ux = s.dir[0] / L, uz = s.dir[1] / L;
    for (let i = 0; i < N; i++) {
      const a = ((i + 1) * s.run) / N - 0.05;
      o.position.set(s.at[0] + ux * a, -(i + 1) * 0.3 - 0.02, s.at[1] + uz * a);
      // l'axe du rondin est en travers de la descente
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-uz, (r() - 0.5) * 0.02, ux).normalize());
      o.scale.set(1, s.w + 0.1, 1);
      o.updateMatrix();
      im.setMatrixAt(k * N + i, o.matrix);
    }
  });
  im.castShadow = im.receiveShadow = true;
  im.name = "nez-de-marche";
  return im;
}

/** Torons instanciés : un gros faisceau de stipes refendus, comme sur d1e5dbd0. */
function toronMesh(light: LightUniforms, skins: THREE.Texture): THREE.InstancedMesh {
  const s0 = new Shape("skin").skin("wood");
  // chaque stipe a son bout, sa grosseur et sa nuance
  for (const [x, z, R, l, k] of [[0, 0.07, 0.066, 1, 0.9], [0.105, 0.06, 0.06, 0.93, 1.15], [-0.108, 0.064, 0.062, 0.97, 1], [0.055, -0.062, 0.066, 1.03, 0.75], [-0.062, -0.058, 0.064, 0.9, 1.2], [0.13, -0.05, 0.045, 0.98, 0.85]]) {
    s0.paint([k, k, k]).tube([x, 0, z], [x * 1.05, l, z * 1.05], R * 1.05, R * 0.94, 6);
  }
  const geo = s0.build();

  const list = layTorons(), r = rng(12);
  const im = new THREE.InstancedMesh(geo, propMaterial(light, skins), list.length);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Quaternion();
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const grey = new THREE.Color(0.2, 0.15, 0.108);
  list.forEach((t, i) => {
    d.set(...t.d).normalize();
    q.setFromUnitVectors(up, d).multiply(spin.setFromAxisAngle(up, (r() - 0.5) * 0.5));
    m.compose(p.set(...t.p), q, s.set(0.92 + r() * 0.2, t.len * 1.18, 0.92 + r() * 0.2));
    im.setMatrixAt(i, m);
    // du bois frais au bois grisé par le soleil
    im.setColorAt(i, c.setRGB(0.1, 0.058, 0.034).lerp(grey, r() ** 1.5));
  });
  im.castShadow = im.receiveShadow = true;
  im.name = "torons";
  return im;
}
