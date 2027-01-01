import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import SunCalc from "suncalc";
import { standalone } from "./device";

/**
 * Ciel, soleil et lune réels pour les coordonnées du site courant (§7.2).
 * Le curseur d'heure (05:00–24:00, heure locale = UTC, le Mali n'a pas
 * d'heure d'été) pilote : position solaire, teinte de la lumière, ciel
 * procédural, étoiles, lune et brouillard de poussière.
 *
 * Multi-sites : `setSite()` recalcule la trajectoire solaire et adapte la
 * shadow map + le brouillard à l'échelle du site (280 m de boîte d'ombre
 * suffisent pour une mosquée, pas pour un inselberg de 13 km).
 */
export interface SkyRig {
  /** hours : heure locale décimale, 5 → 24. */
  setTime(hours: number, date?: Date): void;
  /** Recalcule trajectoire solaire + brume pour un autre site. */
  setSite(lat: number, lon: number, tzOffset: number, fogScale?: number, shadowReach?: number, haze?: number): void;
  /** Redimensionne le dôme (doit rester sous le `far` de la caméra). */
  setDomeScale(scale: number): void;
  /** Centre de la scène éclairée (cible de la lumière directionnelle). */
  setTarget(target: [number, number, number]): void;
  /** Zone couverte par les ombres : centre (monde) et demi-côté. */
  setShadowFrame(x: number, z: number, reach: number): void;
  readonly sunDir: THREE.Vector3;
  readonly sunColor: THREE.Color;
  /** Teinte de la brume : le bas du ciel la rejoint. */
  readonly haze: THREE.Color;
  /** Intensité du soleil, nulle quand il est couché. */
  readonly sunPower: number;
  readonly isNight: boolean;
  /** Exposition suggérée au renderer (0.85 jour, 1.3 nuit). */
  readonly exposure: number;
}

const DAY_SUN = new THREE.Color("#fff2dd");
const DUSK_SUN = new THREE.Color("#ffa35c");
const NIGHT_AMBIENT = new THREE.Color("#2a3550");
const DAY_FOG = new THREE.Color("#dccbb0");
const DUSK_FOG = new THREE.Color("#c98f62");
const NIGHT_FOG = new THREE.Color("#0e1220");

export function createSkyRig(
  scene: THREE.Scene,
  latIn: number,
  lonIn: number,
  tzIn: number
): SkyRig {
  // mutables : setSite() les remplace pour un autre monument
  let lat = latIn;
  let lon = lonIn;
  let tzOffset = tzIn;
  // portée du brouillard, recalculée avec l'échelle du site
  let fogNear = 240;
  let fogFar = 1100;
  // centre du site éclairé (la lumière directionnelle vise ce point) et
  // distance du soleil proportionnelle à l'échelle du site
  const sunTarget = new THREE.Vector3(0, 0, 0);
  let sunDist = 900;
  // ── Ciel procédural ───
  // Le dôme suit la caméra : sinon, en orbite basse ou sur un site de 13 km,
  // la caméra se déplace hors de la boîte et le ciel disparaît (rectangle
  // gris visible). sky.onBeforeRender le recolle à chaque frame.
  const sky = new Sky();
  sky.scale.setScalar(3000);
  sky.renderOrder = -1;
  scene.add(sky);
  sky.onBeforeRender = function (this: THREE.Mesh, _r, _s, camera) {
    this.position.copy(camera.position);
    this.quaternion.copy(camera.quaternion);
  };
  const u = sky.material.uniforms;
  u["turbidity"].value = 4.2;
  u["mieCoefficient"].value = 0.004;
  u["mieDirectionalG"].value = 0.8;

  // ── Lumières ──
  const sun = new THREE.DirectionalLight(0xffffff, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(standalone ? 2048 : 4096); // ~7 cm/texel sur 280 m : les torons jettent une ombre
  const sc = sun.shadow.camera;
  // L'étendue de la shadow map suit l'échelle du site (sinon tout
  // ce qui dépasse la boîte est plongé dans l'ombre).
  sc.left = -140; sc.right = 140; sc.top = 140; sc.bottom = -140;
  sc.near = 1; sc.far = 900;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05; // acné des contreforts arrondis
  scene.add(sun, sun.target);

  const moon = new THREE.DirectionalLight(0x9fb4dd, 0);
  scene.add(moon, moon.target);

  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x8a5a30, 0.5); // rebond chaud du sol de banco
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(NIGHT_AMBIENT, 0);
  scene.add(ambient);

  // ── Étoiles ──
  const starGeo = new THREE.BufferGeometry();
  const N = 900;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(4000);
    if (v.y < 0) v.y = -v.y;
    pos.set([v.x, v.y, v.z], i * 3);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe8e2d2, size: 6, sizeAttenuation: false, transparent: true, opacity: 0,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // ── Lune (disque) ──
  const moonCanvas = document.createElement("canvas");
  moonCanvas.width = moonCanvas.height = 64;
  const mctx = moonCanvas.getContext("2d")!;
  const grad = mctx.createRadialGradient(28, 26, 4, 32, 32, 32);
  grad.addColorStop(0, "rgba(240,238,225,1)");
  grad.addColorStop(0.55, "rgba(225,222,205,0.95)");
  grad.addColorStop(1, "rgba(200,200,190,0)");
  mctx.fillStyle = grad;
  mctx.fillRect(0, 0, 64, 64);
  const moonSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(moonCanvas),
      transparent: true, opacity: 0, depthWrite: false,
    })
  );
  moonSprite.scale.setScalar(160);
  scene.add(moonSprite);

  scene.fog = new THREE.Fog(DAY_FOG.clone(), 240, 1100);

  /**
   * Change de site : la trajectoire solaire dépend des coordonnées du
   * site et la profondeur de brume doit suivre l'échelle
   * du site — 1 km de brume suffit à estomper la plaine vue d'un
   * inselberg de 10 km et donne la perspective atmosphérique sahélienne
   * (la brume de poussière y est très dense).
   *
   * `fogScale` = rayon de vue du site, en mètres (bundle.orbit.maxR).
   */
  function setSite(lat2: number, lon2: number, tz2: number, fogScale = 240, shadowReach?: number, haze = fogScale) {
    lat = lat2; lon = lon2; tzOffset = tz2;
    fogNear = haze;
    fogFar = fogNear * (haze === fogScale ? 4.5 : 9);
    // une brume proche éteindrait les étoiles : elles y échappent, en plus fines
    starMat.fog = haze === fogScale;
    starMat.size = starMat.fog ? 6 : 2;
    starMat.needsUpdate = true;
    const fog = scene.fog as THREE.Fog;
    if (fog) { fog.near = fogNear; fog.far = fogFar; }
    // shadow map à l'échelle du site : un inselberg de 13 km casse une boîte
    // de 280 m (tout le massif partait en ombre pleine)
    const reach = shadowReach ?? Math.max(140, fogScale);
    sc.left = -reach; sc.right = reach; sc.top = reach; sc.bottom = -reach;
    sunDist = Math.max(400, reach * 6);
    sc.far = sunDist * 1.6;
    sun.position.copy(sunDir).multiplyScalar(sunDist).add(sunTarget);
    sc.updateProjectionMatrix();
  }

  /** Redimensionne le dôme du ciel — doit dépasser le plan éloigné. */
  function setDomeScale(scale: number) {
    sky.scale.setScalar(scale);
  }

  /** Recentre la lumière directionnelle sur le site. */
  function setTarget(target: [number, number, number]) {
    sunTarget.set(...target);
    sun.target.position.copy(sunTarget);
    // distance proportionnelle : à 400 m, la lumière se retrouve DANS un
    // inselberg de 2,5 km de haut et le massif s'éteint.
    sunDist = Math.max(sunDist, 400);
    sun.position.copy(sunDir).multiplyScalar(sunDist).add(sunTarget);
    sun.target.updateMatrixWorld();
  }

  function setShadowFrame(x: number, z: number, reach: number) {
    sc.left = sc.bottom = -reach;
    sc.right = sc.top = reach;
    sc.updateProjectionMatrix();
    sunTarget.x = x;
    sunTarget.z = z;
    sun.target.position.copy(sunTarget);
    sun.position.copy(sunDir).multiplyScalar(sunDist).add(sunTarget);
    sun.target.updateMatrixWorld();
  }

  const sunDir = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();
  let isNight = false;
  let exposure = 0.95;

  function setTime(hours: number, date = new Date()) {
    const utcHours = hours - tzOffset;
    const d = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    );
    d.setUTCMinutes(Math.round(utcHours * 60));

    // Position solaire réelle (SunCalc : azimut 0 = sud, positif vers l'ouest)
    const p = SunCalc.getPosition(d, lat, lon);
    const bearing = p.azimuth + Math.PI; // depuis le nord, vers l'est
    sunDir.set(
      Math.sin(bearing) * Math.cos(p.altitude),
      Math.sin(p.altitude),
      -Math.cos(bearing) * Math.cos(p.altitude)
    ).normalize();

    u["sunPosition"].value.copy(sunDir);

    const alt = p.altitude; // radians
    const dayF = THREE.MathUtils.smoothstep(alt, -0.06, 0.25); // 0 nuit → 1 jour
    isNight = alt < -0.02;
    // l'heure dorée ne dure que tant que le soleil est sous ~20°
    const duskF = THREE.MathUtils.smoothstep(alt, -0.02, 0.06) *
      (1 - THREE.MathUtils.smoothstep(alt, 0.08, 0.46));

    // l'heure dorée reste lumineuse : plancher + montée douce
    sun.intensity = 1.35 + 2.3 * dayF;
    sun.color.copy(DAY_SUN).lerp(DUSK_SUN, duskF * 0.85);
    sun.position.copy(sunDir).multiplyScalar(sunDist).add(sunTarget);
    sun.target.position.copy(sunTarget);

    hemi.intensity = 0.48 + 0.42 * dayF; // plancher : la face à l'ombre reste lisible, mais le soleil domine
    ambient.intensity = 0.5 * (1 - dayF);

    // Lune réelle : direction et teinte
    const mp = SunCalc.getMoonPosition(d, lat, lon);
    const mb = mp.azimuth + Math.PI;
    tmp.set(
      Math.sin(mb) * Math.cos(mp.altitude),
      Math.sin(mp.altitude),
      -Math.cos(mb) * Math.cos(mp.altitude)
    ).normalize();
    const moonF = THREE.MathUtils.smoothstep(mp.altitude, 0, 0.2) * (1 - dayF);
    moon.intensity = 0.35 * moonF;
    moon.position.copy(tmp).multiplyScalar(400);
    moonSprite.position.copy(tmp).multiplyScalar(3000);
    (moonSprite.material as THREE.SpriteMaterial).opacity = 0.9 * moonF;

    starMat.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(alt, -0.22, -0.08)) * (1 - 0.5 * moonF);

    // Ciel : le shader assombrit naturellement sous l'horizon ; on ajuste
    // la diffusion pour garder un crépuscule chaud et une nuit indigo.
    u["rayleigh"].value = 2.0 + 3.2 * duskF + 0.9 * (1 - dayF);
    if (isNight) {
      // fond indigo profond cohérent avec la palette
      scene.background = null;
      sky.visible = alt > -0.35; // éteint le shader quand il ne rend plus rien
    } else {
      sky.visible = true;
    }

    const fog = scene.fog as THREE.Fog;
    fog.color.copy(NIGHT_FOG)
      .lerp(DUSK_FOG, THREE.MathUtils.smoothstep(alt, -0.15, 0.05))
      .lerp(DAY_FOG, dayF);

    // exposition : jour 0.92 (les photos sahéliennes plein soleil sont
    // lumineuses ; l'ocre rince pâlit vite sous ACES), nuit 1.2
    exposure = 0.92 + 0.28 * duskF + 0.28 * (1 - dayF);
  }

  setTime(17);
  setTarget([0, 0, 0]);
  return {
    setTime,
    setSite,
    setDomeScale,
    setTarget,
    setShadowFrame,
    sunDir,
    sunColor: sun.color,
    haze: (scene.fog as THREE.Fog).color,
    get sunPower() { return sunDir.y > 0 ? sun.intensity : 0; },
    get isNight() { return isNight; },
    get exposure() { return exposure; },
  };
}
