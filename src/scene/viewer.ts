import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createSkyRig, type SkyRig } from "./sky";
import { makeBundle, type SiteBundle } from "./siteBundle";
import type { SiteData } from "../content/types";

export type Mode = "orbit" | "walk" | "aerial";

export interface MarkerScreen {
  id: string;
  x: number; // px
  y: number;
  visible: boolean;
}

export interface ViewerCallbacks {
  onFirstGesture?: () => void;
  onMarkersUpdate?: (m: MarkerScreen[]) => void;
  /** Mode changé par la visionneuse elle-même (ex. visite guidée). */
  onModeChange?: (m: Mode) => void;
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Orientation du groupe de scène : Djenné tourne son +Z local (qibla) vers
 * l'azimut mesuré ; un site déjà géoréférencé garde son repère
 * (X est, Z sud) — pas de rotation.
 */
function placeGroup(group: THREE.Group, site: SiteData) {
  if (site.id === "djenne" || site.id === "tombouctou") {
    group.rotation.y = THREE.MathUtils.degToRad(180 - site.qiblaAzimuth);
  }
}

/**
 * Visionneuse plein écran (§7.1) : orbite libre avec inertie et limites,
 * marche à pied (hauteur d'yeux, collisions murales + champ de hauteur,
 * voir walk.ts), survol aérien.
 */
export class Viewer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private container: HTMLElement;
  private controls: OrbitControls;
  private sky: SkyRig;
  private occluders: THREE.Object3D[] = [];
  private bundle!: SiteBundle;
  /** Site courant (pour éviter une reconstruction inutile). */
  private siteData!: SiteData;
  private anchors = new Map<string, THREE.Vector3>();
  private mode: Mode = "orbit";
  /** 9 h : lumière dorée du matin sur la façade qibla (orientée ENE). */
  private time = 9;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private frame = 0;
  private occluded = new Map<string, boolean>();

  // marche à pied — position dans le repère LOCAL de la mosquée (walk.ts)
  private walkLX = 0;
  private walkLZ = 66;
  private walkGY = -3;
  private walkYaw = 0;
  private walkPitch = 0;
  private walkInput = { x: 0, y: 0 };
  private keys = new Set<string>();
  /** Repère local : rotation inverse de celle du groupe de scène
   *  (Djenné : qibla ; sites géoréférencés : 0). */
  private invAz = 0;

  /** Transition de caméra (visite guidée) : interpolation cible + position. */
  private fly: {
    fromT: THREE.Vector3; toT: THREE.Vector3;
    fromP: THREE.Vector3; toP: THREE.Vector3;
    t: number; dur: number;
  } | null = null;

  // intro (§6.2)
  private introT = 0;
  private introActive = !reducedMotion;

  constructor(
    container: HTMLElement,
    private site: SiteData,
    private cb: ViewerCallbacks = {}
  ) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      // nécessaire pour l'image d'aperçu générée depuis la démo (§7.5)
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 3200);

    this.sky = createSkyRig(this.scene, this.site.lat, this.site.lon, this.site.tzOffset);

    this.loadSite(this.site);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.9;
    this.controls.target.set(...this.bundle.orbit.target);
    this.applyOrbitLimits();

    this.setTime(this.time);
    if (!this.introActive) this.snapToDefaultView();

    const markGesture = () => {
      if (this.introActive) {
        this.introActive = false;
        this.snapToDefaultView();
      }
      this.fly = null; // un geste reprend la main sur le cadrage
      this.cb.onFirstGesture?.();
    };
    this.renderer.domElement.addEventListener("pointerdown", markGesture, { passive: true });
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) markGesture();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));

    // regard en mode marche : glisser sur le canvas
    let lookId = -1, lastX = 0, lastY = 0;
    this.renderer.domElement.addEventListener("pointerdown", (e) => {
      if (this.mode !== "walk" || lookId >= 0) return;
      lookId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    this.renderer.domElement.addEventListener("pointermove", (e) => {
      if (this.mode !== "walk" || e.pointerId !== lookId) return;
      this.walkYaw -= (e.clientX - lastX) * 0.0045;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - (e.clientY - lastY) * 0.0035, -1.2, 1.2);
      lastX = e.clientX;
      lastY = e.clientY;
    });
    const endLook = (e: PointerEvent) => { if (e.pointerId === lookId) lookId = -1; };
    this.renderer.domElement.addEventListener("pointerup", endLook);
    this.renderer.domElement.addEventListener("pointercancel", endLook);

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    // première frame différée : les callbacks UI ne sont pas tous câblés
    requestAnimationFrame(this.loop);
  }

  // ─── API publique ───

  /**
   * Construit (ou reconstruit) le groupe de scène d'un site : bundle,
   * orientation, ancres de POI, point de départ de la marche et limites
   * d'orbite. Le ciel est recalculé pour les coordonnées du nouveau site
   * (trajectoire solaire réelle) et la brume pour son échelle.
   */
  private loadSite(site: SiteData) {
    this.siteData = site;
    this.invAz = site.id === "djenne" || site.id === "tombouctou"
      ? -THREE.MathUtils.degToRad(180 - site.qiblaAzimuth)
      : 0;

    this.bundle = makeBundle(site);
    const { group, occluders } = this.bundle;
    // orientation du site dans le monde (Djenné : qibla ; géoréférencé : identité)
    placeGroup(group, site);
    this.scene.add(group);
    this.occluders = occluders;
    group.updateMatrixWorld(true);
    this.anchors.clear();
    for (const poi of site.pois) {
      this.anchors.set(poi.id, new THREE.Vector3(...poi.anchor).applyMatrix4(group.matrixWorld));
    }

    // point de départ de la marche, défini par le site
    [this.walkLX, this.walkLZ] = this.bundle.walk.unstick(...this.bundle.walkStart);
    this.walkYaw = this.bundle.walkYaw;

    this.sky.setSite(site.lat, site.lon, site.tzOffset, this.bundle.orbit.maxR);
    // Le soleil est directionnel : sa cible doit être le centre du site, pas
    // l'origine. Sur un inselberg dont le maillage est centré à 5 km de (0,0,0),
    // viser l'origine sort le massif du cône lumineux → terrain entièrement à
    // l'ombre.
    this.sky.setTarget(this.bundle.orbit.target);

    // distance de vue selon l'échelle du site : 3200 m pour une mosquée de
    // 75 m de côté, ~18 km pour un massif de 10 km — sinon le terrain est
    // écrêté au plan éloigné. Le dôme du ciel doit rester sous ce `far`.
    const far = Math.max(3200, this.bundle.orbit.maxR * 3);
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
    this.sky.setDomeScale(far * 2);
  }

  /** Bascule vers un autre site : reconstruit la scène et la vue par défaut. */
  setSite(site: SiteData) {
    if (site.id === this.siteData.id) return;
    // démonter l'ancien groupe (géométries et textures partagées)
    this.scene.remove(this.bundle.group);
    this.bundle.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.occluded.clear();
    this.loadSite(site);
    this.controls.target.set(...this.bundle.orbit.target);
    this.applyOrbitLimits();
    this.snapToDefaultView();
    this.setTime(this.time);
  }

  setTime(hours: number) {
    this.time = THREE.MathUtils.clamp(hours, 5, 24);
    this.sky.setTime(this.time);
    this.renderer.toneMappingExposure = this.sky.exposure;
  }

  getTime() { return this.time; }

  setMode(m: Mode) {
    if (m === this.mode) return;
    this.mode = m;
    this.introActive = false;
    navigator.vibrate?.(12); // retour haptique léger (§8.4)
    if (m === "walk") {
      this.controls.enabled = false;
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      if (Math.hypot(dir.x, dir.z) > 0.1) this.walkYaw = Math.atan2(-dir.x, -dir.z);
      this.walkPitch = 0;
      const [lx, lz] = this.toLocal(this.camera.position.x, this.camera.position.z);
      [this.walkLX, this.walkLZ] = this.bundle.walk.unstick(lx, lz);
      this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
    } else {
      this.controls.enabled = true;
      this.applyOrbitLimits();
      if (m === "aerial") {
        this.controls.target.set(...this.bundle.aerial.target);
        this.camera.position.set(...this.bundle.aerial.pos);
      } else {
        this.snapToDefaultView();
      }
      this.controls.update();
    }
    this.cb.onModeChange?.(m);
  }

  getMode() { return this.mode; }

  /**
   * Cadrage scénarisé (visite guidée) : la cible et la caméra glissent vers
   * les coordonnées LOCAL du site (mêmes repères que les ancres POI).
   * `theta` suit la convention de THREE.Spherical : 0 = +Z (qibla/est),
   * π/2 = +X (nord) ; la rotation du groupe est ajoutée ici.
   */
  flyToLocal(
    view: { target: [number, number, number]; r: number; rPortrait?: number; theta: number; phi: number },
    duration?: number
  ) {
    this.introActive = false;
    this.fly = null;
    if (this.mode !== "orbit") {
      this.mode = "orbit";
      this.controls.enabled = true;
      this.applyOrbitLimits();
      this.cb.onModeChange?.("orbit");
    }
    const az = this.siteData.id === "djenne" || this.siteData.id === "tombouctou"
      ? THREE.MathUtils.degToRad(180 - this.siteData.qiblaAzimuth)
      : 0;
    const c = Math.cos(az), s = Math.sin(az);
    const [lx, ly, lz] = view.target;
    const toT = new THREE.Vector3(lx * c + lz * s, ly, -lx * s + lz * c);
    // Portrait (téléphone) : le champ horizontal est bien plus étroit que
    // le champ vertical ; la station peut prévoir une distance adaptée.
    const el = this.renderer.domElement;
    const aspect = el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 1.6;
    const r = aspect < 1.05 && view.rPortrait ? view.rPortrait : view.r;
    const sph = new THREE.Spherical(r, view.phi, view.theta + az);
    const toP = new THREE.Vector3().setFromSpherical(sph).add(toT);
    // la visite peut cadrer plus près que l'orbite libre : on relâche
    // temporairement les bornes, restaurées à la sortie (resetFlyLimits).
    this.controls.minDistance = Math.min(this.controls.minDistance, r * 0.55);
    this.controls.maxDistance = Math.max(this.controls.maxDistance, r * 1.8);
    const fromP = this.camera.position.clone();
    // durée proportionnelle au trajet : un saut d'un bout du site à l'autre
    // ne doit pas « téléporter », un petit recadrage ne doit pas traîner.
    const dur = reducedMotion
      ? 0.001
      : duration ?? THREE.MathUtils.clamp(fromP.distanceTo(toP) / 42, 1.3, 3.6);
    this.fly = { fromT: this.controls.target.clone(), toT, fromP, toP, t: 0, dur };
  }

  /** Rend les bornes d'orbite du site (sortie de visite guidée). */
  resetFlyLimits() {
    this.fly = null;
    this.applyOrbitLimits();
  }

  setWalkInput(x: number, y: number) {
    this.walkInput.x = x;
    this.walkInput.y = y;
  }

  /** État caméra compact pour le lien profond (§7.5). */
  getStateParam(): string {
    if (this.mode === "walk") {
      return `walk,${this.walkLX.toFixed(1)},${this.walkLZ.toFixed(1)},${this.walkYaw.toFixed(2)}`;
    }
    const off = this.camera.position.clone().sub(this.controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    return `${this.mode},${sph.radius.toFixed(0)},${sph.theta.toFixed(2)},${sph.phi.toFixed(2)}`;
  }

  applyStateParam(param: string) {
    const parts = param.split(",");
    const mode = parts[0] as Mode;
    this.introActive = false;
    if (mode === "walk" && parts.length >= 4) {
      this.setMode("walk");
      [this.walkLX, this.walkLZ] = this.bundle.walk.unstick(parseFloat(parts[1]), parseFloat(parts[2]));
      this.walkYaw = parseFloat(parts[3]);
      this.walkPitch = 0;
      this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
    } else if ((mode === "orbit" || mode === "aerial") && parts.length >= 4) {
      this.setMode(mode);
      const r = parseFloat(parts[1]), th = parseFloat(parts[2]), ph = parseFloat(parts[3]);
      this.controls.target.set(...(mode === "aerial" ? this.bundle.aerial.target : this.bundle.orbit.target));
      const v = new THREE.Vector3().setFromSpherical(new THREE.Spherical(r, ph, th));
      this.camera.position.copy(v.add(this.controls.target));
      this.controls.update();
    }
  }

  // ─── Interne ───

  private applyOrbitLimits() {
    if (this.mode === "aerial") {
      this.controls.minDistance = 130;
      this.controls.maxDistance = Math.max(900, this.bundle.orbit.maxR);
      this.controls.maxPolarAngle = 1.02;
      this.controls.minPolarAngle = 0.05;
    } else {
      this.controls.minDistance = this.bundle.orbit.minR;
      this.controls.maxDistance = this.bundle.orbit.maxR;
      this.controls.maxPolarAngle = this.bundle.orbit.maxPolar; // ne jamais passer sous le sol
      this.controls.minPolarAngle = 0.15;
    }
  }

  private snapToDefaultView() {
    const { r, phi, theta, target } = this.bundle.orbit;
    this.controls.target.set(...target);
    this.camera.position.setFromSpherical(new THREE.Spherical(r, phi, theta)).add(this.controls.target);
    this.controls.update();
  }

  /**
   * Passage monde → local (repère de la mosquée). Le groupe est tourné de
   * az = −invAz autour de Y ; la rotation Y de THREE applique
   * (x,z) → (x·cosθ + z·sinθ, −x·sinθ + z·cosθ). L'ancienne formule
   * inversait ce signe : les collisions de marche étaient évaluées aux
   * mauvais endroits — d'où les murs traversés et le sol « sous la
   * mosquée ». Ne pas « corriger » en ré-échantillonnant l'ancien sens.
   */
  private toLocal(x: number, z: number): [number, number] {
    const c = Math.cos(this.invAz), s = Math.sin(this.invAz);
    return [x * c + z * s, -x * s + z * c];
  }

  /** Passage local → monde (inverse exact de toLocal). */
  private toWorld(lx: number, lz: number): [number, number] {
    const c = Math.cos(this.invAz), s = Math.sin(this.invAz);
    return [lx * c - lz * s, lx * s + lz * c];
  }

  /**
   * Marche : pas en XZ local, collision résolue axe par axe (on glisse le
   * long des murs, jamais au travers), hauteur imposée par le champ de
   * sol — impossible de se retrouver sous le monument ou sur la terrasse
   * sans avoir pris l'escalier monumental.
   */
  private updateWalk(dt: number) {
    let mx = this.walkInput.x, my = this.walkInput.y;
    if (this.keys.has("d") || this.keys.has("arrowright")) mx += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) mx -= 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) my -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const speed = 4.2; // allure humaine, pas une moissonneuse
    const fwX = -Math.sin(this.walkYaw), fwZ = -Math.cos(this.walkYaw);
    const c = Math.cos(this.invAz), s = Math.sin(this.invAz);
    // avant et droite exprimées dans le repère local des murs (même
    // rotation que toLocal)
    const lfx = fwX * c + fwZ * s, lfz = -fwX * s + fwZ * c;
    const lrx = -fwZ * c + fwX * s, lrz = fwZ * s + fwX * c;
    const dx = (-my * lfx + mx * lrx) * speed * dt;
    const dz = (-my * lfz + mx * lrz) * speed * dt;
    [this.walkLX, this.walkLZ] = this.bundle.walk.step(this.walkLX, this.walkLZ, dx, dz);
    this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
    const [wx, wz] = this.toWorld(this.walkLX, this.walkLZ);
    this.camera.position.set(wx, this.walkGY + 1.62, wz);
    const look = new THREE.Vector3(
      -Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
      Math.sin(this.walkPitch),
      -Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
    );
    this.camera.lookAt(this.camera.position.clone().add(look));
  }

  private updateMarkers() {
    if (!this.cb.onMarkersUpdate) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const out: MarkerScreen[] = [];
    const v = new THREE.Vector3();
    for (const [id, anchor] of this.anchors) {
      v.copy(anchor).project(this.camera);
      const behind = v.z > 1;
      if (this.frame % 5 === 0 && !behind) {
        const dir = anchor.clone().sub(this.camera.position);
        const dist = dir.length();
        this.raycaster.set(this.camera.position, dir.normalize());
        this.raycaster.far = Math.max(0.1, dist - 1.5);
        this.occluded.set(id, this.raycaster.intersectObjects(this.occluders, true).length > 0);
      }
      out.push({
        id,
        x: ((v.x + 1) / 2) * w,
        y: ((1 - v.y) / 2) * h,
        visible: !behind && !(this.occluded.get(id) ?? false) && this.mode !== "aerial",
      });
    }
    this.cb.onMarkersUpdate(out);
  }

  private loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.frame++;

    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = f.t * f.t * (3 - 2 * f.t); // smoothstep : départ/arrivée doux
      this.controls.target.lerpVectors(f.fromT, f.toT, e);
      this.camera.position.lerpVectors(f.fromP, f.toP, e);
      this.camera.lookAt(this.controls.target);
      if (f.t >= 1) {
        this.fly = null;
        this.controls.update();
      }
    } else if (this.introActive) {
      this.introT = Math.min(1, this.introT + dt / 9);
      const e = 1 - Math.pow(1 - this.introT, 3);
      const { r, phi, theta, target } = this.bundle.orbit;
      const [tx, ty, tz] = target;
      const sph = new THREE.Spherical(
        THREE.MathUtils.lerp(Math.min(3400, r * 1.6), r, e),
        THREE.MathUtils.lerp(1.42, phi, e),
        theta - (1 - e) * 1.15
      );
      this.controls.target.set(
        tx,
        ty + (1 - e) * Math.min(120, r * 0.06),
        tz
      );
      this.camera.position.setFromSpherical(sph).add(this.controls.target);
      this.camera.lookAt(this.controls.target);
      if (this.introT >= 1) this.introActive = false;
    } else if (this.mode === "walk") {
      this.updateWalk(dt);
    } else {
      this.controls.update();
    }

    this.updateMarkers();
    this.renderer.render(this.scene, this.camera);
  };

  private resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
