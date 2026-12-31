import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createSkyRig, type SkyRig } from "./sky";
import { makeBundle, type SiteBundle } from "./siteBundle";
import { VrVisit, type VrBoard } from "./vr";
import { standalone } from "./device";
import type { Pose } from "../ui/plan";
import type { SiteData } from "../content/types";

export type Mode = "orbit" | "walk" | "aerial";

export interface MarkerScreen {
  id: string;
  x: number; // px
  y: number;
  visible: boolean;
  /** Distance au visiteur (m). */
  dist: number;
}

export interface ViewerCallbacks {
  onFirstGesture?: () => void;
  onMarkersUpdate?: (m: MarkerScreen[]) => void;
  /** Mode changé par la visionneuse elle-même (ex. visite guidée). */
  onModeChange?: (m: Mode) => void;
  /** Un pied se pose ; `indoors` : 0 dehors → 1 dans la salle. */
  onStep?: (indoors: number) => void;
  /** Casque : contenu du carnet, touche pressée, entrée et sortie. */
  vrBoard?: () => VrBoard;
  onVrAct?: (id: string) => void;
  onVr?: (on: boolean) => void;
}

/**
 * Rendu des couleurs : AgX garde aux ocres leur teinte en plein soleil (ACES
 * les tirait vers l'orange), puis un peu de densité, comme une photo tirée.
 */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) {
    color = AgXToneMapping( color * 1.25 );
    color = max( mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.14 ), 0.0 );
    return pow( color, vec3( 1.22 ) ) * 1.16;
  }`
);

// casque autonome : ombres lissées en 4 lectures au lieu de 17
if (standalone) {
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/vec2 texelSize = [^#]*1\.0 \/ 17\.0 \);/, `
    vec2 texel = 1.0 / shadowMapSize, at = shadowCoord.xy * shadowMapSize - 0.5, f = fract( at ), uv = ( floor( at ) + 0.5 ) * texel;
    shadow = mix(
      mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( texel.x, 0.0 ), shadowCoord.z ), f.x ),
      mix( texture2DCompare( shadowMap, uv + vec2( 0.0, texel.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texel, shadowCoord.z ), f.x ), f.y );`);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Hauteur des yeux d'un visiteur debout (m). */
const EYE = 1.62;

/** Courbe qui suit de près un itinéraire : elle n'arrondit que les angles. */
function trail(path: [number, number][]): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  path.forEach(([x, z], i) => {
    if (i) {
      const [a, b] = path[i - 1], n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / 2));
      for (let k = 1; k < n; k++) pts.push(new THREE.Vector3(a + ((x - a) * k) / n, 0, b + ((z - b) * k) / n));
    }
    pts.push(new THREE.Vector3(x, 0, z));
  });
  if (pts.length < 2) pts.push(pts[0].clone());
  const c = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  c.arcLengthDivisions = Math.max(200, pts.length * 8);
  return c;
}

function makeReticle(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const [a, b] of [[0.23, 0.32], [0, 0.07]]) g.add(new THREE.Mesh(new THREE.RingGeometry(a, b, 36).rotateX(-Math.PI / 2), mat));
  g.visible = false;
  return g;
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
  /** Déambulation guidée : la caméra marche seule, le regard reste libre. */
  private stroll: {
    curve: THREE.CatmullRomCurve3; look?: THREE.Vector3;
    len: number; s: number; speed: number; autoLook: boolean; done?: () => void;
  } | null = null;
  /** Vitesse courante (repère local) : on prend et on perd son élan. */
  private vel = { x: 0, z: 0 };
  /** Mouvement de regard en attente, distillé pour gommer les à-coups. */
  private lookPend = { x: 0, y: 0 };
  /** Balancement du pas : phase (π par pas) et ampleur. */
  private gait = { phase: 0, amp: 0 };
  /** Repère au sol : où l'on irait en cliquant, où l'on va. */
  private reticle = makeReticle();
  private hover: { x: number; y: number } | null = null;
  private goal: [number, number] | null = null;
  /** L'arrivée attend que l'écran de chargement se lève. */
  private started = false;
  /** Adaptation de l'œil à la pénombre : 0 dehors → 1 dans la salle. */
  private adapt = 0;
  private shadowKey = "";
  /** Résolution adaptative : moyenne du temps d'image et facteur courant. */
  private frameMs = 16;
  private sinceScale = 0;
  /** Temps réel écoulé : la visite garde le rythme de la voix même si l'image saccade. */
  private realDt = 0;
  private keys = new Set<string>();
  /** Repère local : rotation inverse de celle du groupe de scène. */
  private invAz = 0;

  /** Transition de caméra (visite guidée) : interpolation cible + position. */
  private fly: {
    fromT: THREE.Vector3; toT: THREE.Vector3;
    fromP: THREE.Vector3; toP: THREE.Vector3;
    t: number; dur: number;
  } | null = null;

  /** Visite au casque en cours. */
  private vr: VrVisit | null = null;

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
    this.renderer.shadowMap.type = standalone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // scène immobile : les ombres ne sont recalculées que si l'heure, le
    // site ou la zone couverte changent (gros gain sur petit GPU)
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.CustomToneMapping;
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

    let skipClick = false;
    const markGesture = () => {
      skipClick = this.introActive;
      if (this.introActive) {
        this.introActive = false;
        if (this.bundle.arrival) this.setMode("walk");
        else this.snapToDefaultView();
      }
      this.fly = null; // un geste reprend la main sur le cadrage
      this.cb.onFirstGesture?.();
    };
    this.renderer.domElement.addEventListener("pointerdown", markGesture, { passive: true });
    window.addEventListener("keydown", (e) => {
      // touches repérées par leur place : ZQSD (AZERTY) = WASD (QWERTY)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      this.keys.add(e.code);
      if (/^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(e.code)) {
        this.halt();
        markGesture();
      }
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());

    // à pied : glisser pour regarder, cliquer au sol pour y aller
    const el = this.renderer.domElement;
    let lookId = -1, lastX = 0, lastY = 0, travel = 0, downAt = 0;
    el.addEventListener("pointerdown", (e) => {
      if (this.mode !== "walk" || lookId >= 0) return;
      lookId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      travel = 0;
      downAt = e.timeStamp;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") this.hover = { x: e.clientX, y: e.clientY };
      if (this.mode !== "walk" || e.pointerId !== lookId) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      travel += Math.abs(dx) + Math.abs(dy);
      if (travel > 8 && this.stroll) this.stroll.autoLook = false;
      this.lookPend.x -= dx * 0.0045;
      this.lookPend.y -= dy * 0.0035;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    el.addEventListener("pointerleave", () => { this.hover = null; });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId !== lookId) return;
      lookId = -1;
      if (e.type === "pointerup" && travel < 9 && e.timeStamp - downAt < 450 && !skipClick && this.bundle.arrival) {
        const hit = this.pickGround(e.clientX, e.clientY);
        if (hit) this.goTo([hit[0], hit[2]]);
      }
    };
    el.addEventListener("pointerup", endLook);
    el.addEventListener("pointercancel", endLook);

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    // première frame différée : les callbacks UI ne sont pas tous câblés
    this.renderer.setAnimationLoop(this.loop);
  }

  // ─── API publique ───

  /** Résolue quand le site courant est entièrement chargé. */
  get ready(): Promise<void> { return this.bundle.ready ?? Promise.resolve(); }

  /** Lève le rideau : lance l'arrivée (appelé à la fin du chargement). */
  begin() {
    this.started = true;
    if (this.bundle.arrival && reducedMotion && !this.restored) this.setMode("walk");
  }
  private restored = false;

  /**
   * Construit (ou reconstruit) le groupe de scène d'un site : bundle,
   * orientation, ancres de POI, point de départ de la marche et limites
   * d'orbite. Le ciel est recalculé pour les coordonnées du nouveau site
   * (trajectoire solaire réelle) et la brume pour son échelle.
   */
  private loadSite(site: SiteData) {
    this.siteData = site;
    this.invAz = THREE.MathUtils.degToRad(site.qiblaAzimuth - 180);

    this.bundle = makeBundle(site);
    const { group, occluders } = this.bundle;
    // +Z local (la qibla) tourné vers son azimut réel
    group.rotation.y = -this.invAz;
    group.add(this.reticle);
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
    this.walkPitch = 0;
    if (this.bundle.arrival) {
      // face au monument, quel que soit l'azimut du site
      const [x, y, z] = this.bundle.arrival.look, eye = this.bundle.groundY(this.walkLX, this.walkLZ) + EYE;
      const [ex, ez] = this.toWorld(this.walkLX, this.walkLZ), [tx, tz] = this.toWorld(x, z);
      [this.walkYaw, this.walkPitch] = this.aim(new THREE.Vector3(ex, eye, ez), new THREE.Vector3(tx, y, tz));
    }

    this.sky.setSite(site.lat, site.lon, site.tzOffset, this.bundle.orbit.maxR, this.bundle.shadowReach, this.bundle.haze);
    // Le soleil est directionnel : sa cible doit être le centre du site, pas
    // l'origine. Sur un inselberg dont le maillage est centré à 5 km de (0,0,0),
    // viser l'origine sort le massif du cône lumineux → terrain entièrement à
    // l'ombre.
    this.sky.setTarget(this.bundle.orbit.target);
    this.shadowKey = "";
    this.renderer.shadowMap.needsUpdate = true;
    this.bundle.ready?.then(() => { this.renderer.shadowMap.needsUpdate = true; }, () => {});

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
    this.bundle.group.remove(this.reticle); // le repère sert à tous les sites
    this.bundle.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.occluded.clear();
    this.halt();
    this.adapt = 0;
    this.loadSite(site);
    this.controls.target.set(...this.bundle.orbit.target);
    this.applyOrbitLimits();
    this.snapToDefaultView();
    this.setTime(this.time);
    // un site immersif se visite de l'intérieur ; les autres, d'en haut
    if (this.bundle.arrival) { this.mode = "orbit"; this.setMode("walk"); }
    else if (this.mode === "walk") this.setMode("orbit");
  }

  setTime(hours: number) {
    this.time = THREE.MathUtils.clamp(hours, 5, 24);
    this.sky.setTime(this.time);
    this.bundle.onTime?.(this.sky, this.time);
    this.renderer.shadowMap.needsUpdate = true;
  }

  getTime() { return this.time; }

  /** Ce qui entoure le visiteur, pour l'ambiance sonore. */
  get surroundings() {
    const on = this.mode === "walk" && !!this.bundle.arrival;
    return { active: on, indoors: this.adapt, night: this.sky.isNight };
  }
  get immersive() { return !!this.bundle.arrival; }
  /** Plan du site, vu du dessus. */
  get plan() { return this.bundle.plan(); }
  /** Position et regard dans le repère local, pour le plan. */
  get pose(): Pose {
    const foot = this.mode === "walk", d = this.camera.getWorldDirection(new THREE.Vector3());
    const [x, z] = foot ? [this.walkLX, this.walkLZ] : this.toLocal(this.camera.position.x, this.camera.position.z);
    const [hx, hz] = this.toLocal(d.x, d.z), h = Math.hypot(hx, hz) || 1;
    return { x, z, hx: hx / h, hz: hz / h, north: this.toLocal(0, -1), foot };
  }

  /** Un casque est-il là ? */
  static async vrReady(): Promise<boolean> {
    try { return (await navigator.xr?.isSessionSupported("immersive-vr")) ?? false; } catch { return false; }
  }

  /** Entre dans la scène au casque ; à appeler dans un geste. */
  async enterVr() {
    if (this.vr) return;
    const session = await navigator.xr!.requestSession("immersive-vr", { requiredFeatures: ["local-floor"], optionalFeatures: ["hand-tracking", "layers"] });
    const { xr } = this.renderer;
    this.setMode("walk");
    this.introActive = false;
    this.halt();
    this.reticle.visible = false;
    xr.enabled = true;
    xr.setReferenceSpaceType("local-floor");
    xr.setFramebufferScaleFactor(standalone ? 0.85 : 1);
    xr.setFoveation(1);
    try { await xr.setSession(session); } catch (e) { xr.enabled = false; void session.end(); throw e; }
    this.vr = new VrVisit({
      renderer: this.renderer, scene: this.scene, camera: this.camera, walk: this.bundle.walk,
      toLocal: (x, z) => this.toLocal(x, z), toWorld: (x, z) => this.toWorld(x, z),
      at: () => [this.walkLX, this.walkLZ],
      put: (x, z) => { this.walkLX = x; this.walkLZ = z; this.walkGY = this.bundle.groundY(x, z); },
      board: () => this.cb.vrBoard!(), act: (id) => this.cb.onVrAct?.(id), step: () => this.cb.onStep?.(this.adapt),
    }, session, this.walkYaw);
    // après three.js, qui rend d'abord au canevas sa taille d'écran
    const out = () => { xr.removeEventListener("sessionend", out); this.leaveVr(); };
    xr.addEventListener("sessionend", out);
    this.cb.onVr?.(true);
  }

  /** Retour à l'écran, au même endroit et dans la même direction. */
  private leaveVr() {
    if (!this.vr) return;
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    this.walkYaw = Math.atan2(-d.x, -d.z);
    this.walkPitch = 0;
    this.vr.dispose();
    this.vr = null;
    this.renderer.xr.enabled = false;
    this.camera.scale.setScalar(1);
    this.camera.zoom = 1;
    this.resize();
    this.cb.onVr?.(false);
  }

  setMode(m: Mode) {
    if (m === this.mode || (this.vr && m !== "walk")) return;
    this.mode = m;
    this.introActive = false;
    this.halt();
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12); // retour haptique léger (§8.4)
    this.lens();
    if (m === "walk" && this.bundle.arrival) {
      // on reprend pied là où l'on était, pas sous la caméra aérienne
      this.controls.enabled = false;
      this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
    } else if (m === "walk") {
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
    if (this.vr) return; // au casque, personne d'autre ne bouge la tête
    this.introActive = false;
    this.fly = null;
    if (this.mode !== "orbit") {
      this.mode = "orbit";
      this.controls.enabled = true;
      this.applyOrbitLimits();
      this.cb.onModeChange?.("orbit");
    }
    const az = -this.invAz;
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

  /**
   * Visite à pied : marche le long de `path` (points locaux [x, z]) à
   * hauteur d'yeux, puis se tourne vers `look`. L'utilisateur peut
   * regarder autour de lui sans interrompre la marche.
   */
  walkAlong(path: [number, number][], look: [number, number, number]) {
    if (this.vr) return this.vr.go(path[path.length - 1], look);
    if (this.mode !== "walk") this.setMode("walk");
    this.introActive = false;
    this.fly = null;
    this.goal = null;
    // le visiteur s'est un peu écarté : on le rejoint à pied, sans coupure
    const gap = Math.hypot(this.walkLX - path[0][0], this.walkLZ - path[0][1]);
    if (!reducedMotion && gap > 1.5 && gap < 26) {
      const back = this.bundle.walk.route([this.walkLX, this.walkLZ], path[0]), end = back[back.length - 1];
      if (Math.hypot(end[0] - path[0][0], end[1] - path[0][1]) < 1) path = [...back.slice(0, -1), ...path];
    }
    const [x0, z0] = path[0], [x1, z1] = path[path.length - 1];
    const world = (x: number, y: number, z: number) => {
      const [wx, wz] = this.toWorld(x, z);
      return new THREE.Vector3(wx, y, wz);
    };
    const target = world(...look);
    const far = Math.hypot(this.walkLX - x0, this.walkLZ - z0) > 4;
    if (far || reducedMotion) {
      // saut de station : fondu plutôt que travelling à travers les murs
      [this.walkLX, this.walkLZ] = reducedMotion ? [x1, z1] : [x0, z0];
      this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
      const from = world(this.walkLX, this.walkGY + EYE, this.walkLZ);
      const to = reducedMotion ? target : world(path[1][0], from.y, path[1][1]);
      [this.walkYaw, this.walkPitch] = this.aim(from, to);
      if (!reducedMotion) this.renderer.domElement.animate([{ opacity: 0 }, { opacity: 1 }], 900);
    }
    if (reducedMotion) { this.stroll = null; return; }
    if (!far) path = [[this.walkLX, this.walkLZ], ...path.slice(1)];
    const curve = trail(path), len = curve.getLength();
    this.stroll = { curve, look: target, len, s: 0, speed: THREE.MathUtils.clamp(len / 13, 1.1, 2.8), autoLook: true };
  }

  /**
   * Marche jusqu'à un point du sol (repère local) en contournant les murs,
   * puis se tourne vers `look` s'il est donné. `done` : à l'arrivée. Trop
   * loin, ou si l'on vient du ciel, un fondu remplace la marche.
   */
  goTo(to: [number, number], look?: [number, number, number], done?: () => void) {
    if (this.vr) return this.vr.go(to, look, done);
    const { walk } = this.bundle, aloft = this.mode !== "walk";
    if (aloft) this.setMode("walk");
    this.introActive = false;
    const end = walk.unstick(...to);
    let path = walk.route([this.walkLX, this.walkLZ], end);
    const near = path[path.length - 1], missed = Math.hypot(near[0] - end[0], near[1] - end[1]) > 3;
    const curve = trail(path), len = curve.getLength();
    const jump = (aloft || missed || len > 70) && walk.blockTop(...end) === -Infinity;
    if (jump) path = [end];
    let target: THREE.Vector3 | undefined;
    if (look) { const [wx, wz] = this.toWorld(look[0], look[2]); target = new THREE.Vector3(wx, look[1], wz); }
    if (jump || reducedMotion || len < 0.3) {
      this.halt();
      if (jump && !reducedMotion) this.renderer.domElement.animate([{ opacity: 0 }, { opacity: 1 }], 900);
      [this.walkLX, this.walkLZ] = path[path.length - 1];
      this.walkGY = this.bundle.groundY(this.walkLX, this.walkLZ);
      if (target) { const [wx, wz] = this.toWorld(this.walkLX, this.walkLZ); [this.walkYaw, this.walkPitch] = this.aim(new THREE.Vector3(wx, this.walkGY + EYE, wz), target); }
      done?.();
      return;
    }
    this.goal = path[path.length - 1];
    this.stroll = { curve, look: target, len, s: 0, speed: THREE.MathUtils.clamp(len / 8, 1.7, 4), autoLook: true, done };
  }

  /** Le visiteur reprend la main. */
  private halt() {
    this.stroll = null;
    this.goal = null;
  }

  /**
   * Point du sol visé (repère local). On suit le rayon pas à pas : un mur
   * plus haut que lui l'arrête, un muret le laisse passer.
   */
  private pickGround(cx: number, cy: number): [number, number, number] | null {
    const r = this.renderer.domElement.getBoundingClientRect(), { walk, groundY } = this.bundle;
    this.raycaster.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.camera);
    const { origin: o, direction: d } = this.raycaster.ray;
    let free: [number, number, number] | null = null;
    for (let t = 0.6; t < 75; t += 0.1 + t * 0.004) {
      const y = o.y + d.y * t, [x, z] = this.toLocal(o.x + d.x * t, o.z + d.z * t);
      const top = walk.blockTop(x, z), g = groundY(x, z);
      if (top > y) return free;
      if (top === -Infinity) free = [x, g, z];
      if (y <= g) return free;
    }
    return null;
  }

  private aim(from: THREE.Vector3, to: THREE.Vector3): [number, number] {
    const d = to.clone().sub(from);
    return [Math.atan2(-d.x, -d.z), THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.2, 1.2)];
  }

  private updateStroll(dt: number) {
    const st = this.stroll!;
    // départ et arrivée en douceur
    const ramp = Math.min(1, (st.s + 0.35) / 1.5, (st.len - st.s + 0.12) / 1.8);
    st.s = Math.min(st.len, st.s + st.speed * ramp * dt);
    const u = st.len > 0 ? st.s / st.len : 1;
    const p = st.curve.getPointAt(u);
    this.walkLX = p.x;
    this.walkLZ = p.z;
    if (st.autoLook) {
      const eye = this.camera.position;
      const [ax, az] = this.toWorld(...(() => {
        const q = st.curve.getPointAt(Math.min(1, u + 3 / Math.max(st.len, 3)));
        return [q.x, q.z] as [number, number];
      })());
      const remaining = st.len - st.s;
      const ahead = new THREE.Vector3(ax, eye.y, az);
      if (st.look || remaining > 1.2) {
        const [yaw, pitch] = this.aim(eye, st.look && remaining < 4.5 ? st.look : ahead);
        const k = 1 - Math.exp(-(st.look ? 1.7 : 2.4) * dt);
        this.walkYaw += Math.atan2(Math.sin(yaw - this.walkYaw), Math.cos(yaw - this.walkYaw)) * k;
        this.walkPitch += (pitch - this.walkPitch) * k;
      }
    }
    if (st.s >= st.len - 0.02) {
      this.goal = null;
      if (!st.look) this.stroll = null;
      const done = st.done;
      st.done = undefined;
      done?.();
    }
  }

  /** Rend les bornes d'orbite du site (sortie de visite guidée). */
  resetFlyLimits() {
    this.fly = null;
    this.halt();
    this.applyOrbitLimits();
  }

  setWalkInput(x: number, y: number) {
    if (x || y) this.halt(); // le joystick reprend la main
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
    this.restored = true;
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
    const on = (...codes: string[]) => (codes.some((k) => this.keys.has(k)) ? 1 : 0);
    let mx = this.walkInput.x + on("KeyD") - on("KeyA");
    let my = this.walkInput.y + on("KeyS", "ArrowDown") - on("KeyW", "ArrowUp");
    // flèches latérales : on tourne la tête, comme on marche vraiment
    this.walkYaw += (on("ArrowLeft") - on("ArrowRight")) * 1.6 * dt;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    // le regard rattrape le doigt en ~60 ms
    const k = 1 - Math.exp(-18 * dt), p = this.lookPend;
    this.walkYaw += p.x * k; p.x -= p.x * k;
    this.walkPitch = THREE.MathUtils.clamp(this.walkPitch + p.y * k, -1.2, 1.2); p.y -= p.y * k;

    // place animée : un pas d'homme ; ailleurs, l'allure rapide d'origine
    const speed = (this.bundle.arrival ? 2.5 : 4.2) * (on("ShiftLeft", "ShiftRight") ? 1.9 : 1);
    const fwX = -Math.sin(this.walkYaw), fwZ = -Math.cos(this.walkYaw);
    const c = Math.cos(this.invAz), s = Math.sin(this.invAz);
    // avant et droite exprimées dans le repère local des murs (même
    // rotation que toLocal)
    const lfx = fwX * c + fwZ * s, lfz = -fwX * s + fwZ * c;
    const lrx = -fwZ * c + fwX * s, lrz = fwZ * s + fwX * c;
    this.vel.x = THREE.MathUtils.damp(this.vel.x, (-my * lfx + mx * lrx) * speed, 9, dt);
    this.vel.z = THREE.MathUtils.damp(this.vel.z, (-my * lfz + mx * lrz) * speed, 9, dt);
    const fromX = this.walkLX, fromZ = this.walkLZ;
    if (this.stroll) { this.vel.x = this.vel.z = 0; this.updateStroll(this.realDt); }
    else [this.walkLX, this.walkLZ] = this.bundle.walk.step(fromX, fromZ, this.vel.x * dt, this.vel.z * dt);
    this.walkGY = THREE.MathUtils.damp(this.walkGY, this.bundle.groundY(this.walkLX, this.walkLZ), 12, dt);

    // le pas : léger balancement, et un bruit à chaque appui
    const moved = Math.hypot(this.walkLX - fromX, this.walkLZ - fromZ), g = this.gait;
    const pace = moved / Math.max(dt, 1e-3), stride = 0.62 + 0.1 * Math.min(pace, 4);
    const before = Math.floor(g.phase / Math.PI);
    if (moved < 1) g.phase += (moved / stride) * Math.PI;
    g.amp = THREE.MathUtils.damp(g.amp, pace > 0.25 ? 1 : 0, 6, dt);
    if (Math.floor(g.phase / Math.PI) !== before && g.amp > 0.3) this.cb.onStep?.(this.adapt);
    const bob = reducedMotion ? 0 : g.amp, sway = Math.sin(g.phase) * 0.014 * bob;
    const [wx, wz] = this.toWorld(this.walkLX, this.walkLZ);
    this.camera.position.set(wx - fwZ * sway, this.walkGY + EYE + bob * 0.032 * (Math.abs(Math.sin(g.phase)) - 0.6), wz + fwX * sway);
    const look = new THREE.Vector3(
      -Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
      Math.sin(this.walkPitch),
      -Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
    );
    this.camera.lookAt(this.camera.position.clone().add(look));
  }

  /** Anneau au sol : but de la marche, sinon point survolé à la souris. */
  private updateReticle() {
    const r = this.reticle;
    r.visible = false;
    if (this.mode !== "walk" || !this.bundle.arrival) return;
    let at: [number, number, number] | null = null;
    if (this.goal) at = [this.goal[0], this.bundle.groundY(...this.goal), this.goal[1]];
    else if (this.hover && !this.stroll) at = this.pickGround(this.hover.x, this.hover.y);
    if (!at) return;
    r.visible = true;
    r.position.set(at[0], at[1] + 0.03, at[2]);
    // de loin, l'anneau grandit un peu pour rester lisible
    const d = Math.hypot(at[0] - this.walkLX, at[2] - this.walkLZ);
    r.scale.setScalar(Math.max(0.8, d * 0.085) * (this.goal ? 1 + 0.08 * Math.sin(this.frame * 0.12) : 1));
  }

  /** Marqueur caché à pied : un mur plus haut que le regard s'interpose. */
  private walled(anchor: THREE.Vector3, dist: number): boolean {
    const e = this.camera.position;
    for (let t = 0.8; t < dist - 3; t += 0.8) {
      const k = t / dist;
      const [x, z] = this.toLocal(e.x + (anchor.x - e.x) * k, e.z + (anchor.z - e.z) * k);
      if (this.bundle.walk.blockTop(x, z) > e.y + (anchor.y - e.y) * k) return true;
    }
    return false;
  }

  /**
   * Fluidité d'abord : si les images dépassent durablement 30 ms, on baisse
   * la résolution de rendu par paliers (jamais sous 0,65) ; on la remonte
   * quand il y a de la marge.
   */
  private adaptResolution(dt: number) {
    // les premières images compilent les shaders : elles ne disent rien
    if (document.hidden || this.frame < 20) return;
    this.frameMs += (dt * 1000 - this.frameMs) * Math.min(1, dt * 2.5);
    this.sinceScale += dt;
    if (this.sinceScale < 1.2) return;
    this.sinceScale = 0;
    const max = Math.min(window.devicePixelRatio, 2), cur = this.renderer.getPixelRatio();
    const next = this.frameMs > 30 ? Math.max(0.65, cur * 0.85) : this.frameMs < 18 ? Math.min(max, cur * 1.12) : cur;
    if (Math.abs(next - cur) > 0.01) this.renderer.setPixelRatio(next);
  }

  /**
   * Lumière perçue : la pupille s'ouvre dans la salle. Les ombres suivent
   * le visiteur, plus fines qu'en vue d'ensemble.
   */
  private updateLight() {
    const walking = this.mode === "walk";
    const inside = walking ? this.bundle.indoors?.(this.walkLX, this.walkLZ) ?? 0 : 0;
    // on s'habitue vite à la lumière, plus lentement à la pénombre
    this.adapt = reducedMotion || !walking ? inside : THREE.MathUtils.damp(this.adapt, inside, inside < this.adapt ? 3 : 1.8, this.realDt);
    // la nuit aussi, l'œil du promeneur s'ouvre
    const dark = walking && this.bundle.arrival ? 1 - THREE.MathUtils.smoothstep(this.sky.sunDir.y, -0.15, 0.05) : 0;
    this.renderer.toneMappingExposure = this.sky.exposure * (1 + 36 * this.adapt) * (1 + 1.1 * dark);
    if (!this.bundle.shadowReach) return;
    const [cx, cz] = walking
      ? this.toWorld(Math.round(this.walkLX / 8) * 8, Math.round(this.walkLZ / 8) * 8)
      : this.toWorld(this.bundle.orbit.target[0], this.bundle.orbit.target[2]);
    const reach = walking ? 38 : this.bundle.shadowReach;
    const key = `${cx.toFixed(1)},${cz.toFixed(1)},${reach}`;
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    this.sky.setShadowFrame(cx, cz, reach);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private updateMarkers() {
    if (!this.cb.onMarkersUpdate) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const out: MarkerScreen[] = [];
    const v = new THREE.Vector3();
    const immersed = this.mode === "walk" && !!this.bundle.arrival;
    for (const [id, anchor] of this.anchors) {
      const away = anchor.distanceTo(this.camera.position);
      v.copy(anchor).project(this.camera);
      const behind = v.z > 1;
      if (immersed) {
        if (this.frame % 5 === 0 && !behind) this.occluded.set(id, away > 60 || this.walled(anchor, away));
      } else if (this.frame % 5 === 0 && !behind) {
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
        visible: !behind && !(this.occluded.get(id) ?? false) && this.mode !== "aerial" && !this.introActive,
        dist: away,
      });
    }
    this.cb.onMarkersUpdate(out);
  }

  private loop = () => {
    const real = this.clock.getDelta();
    const dt = Math.min(real, 0.05);
    this.realDt = Math.min(real, 0.3);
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
    } else if (this.introActive && this.bundle.arrival) {
      this.arrive(dt);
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
    } else if (this.vr) {
      this.vr.tick(this.realDt);
    } else if (this.mode === "walk") {
      this.updateWalk(dt);
    } else {
      this.controls.update();
    }

    const [px, pz] = this.mode === "walk" ? [this.walkLX, this.walkLZ] : [1e6, 1e6];
    if (this.bundle.update?.(dt, px, pz)) this.renderer.shadowMap.needsUpdate = true;
    this.updateLight();
    if (!this.vr) {
      this.updateReticle();
      this.adaptResolution(this.realDt);
      this.updateMarkers();
    }
    this.renderer.render(this.scene, this.camera);
  };

  /**
   * Arrivée d'un site immersif : la caméra descend des toits jusqu'à
   * hauteur d'yeux, d'un seul mouvement, et le visiteur est sur la place.
   */
  private arrive(dt: number) {
    const a = this.bundle.arrival!, [sx, sz] = this.bundle.walkStart;
    if (this.started) this.introT = Math.min(1, this.introT + dt / 7.5);
    const e = this.introT * this.introT * (3 - 2 * this.introT), eye = this.bundle.groundY(sx, sz) + EYE;
    const mix = (from: [number, number, number], to: [number, number, number]) => {
      const [x, y, z] = from.map((v, i) => v + (to[i] - v) * (i === 1 ? 1 - Math.pow(1 - e, 1.5) : e));
      const [wx, wz] = this.toWorld(x, z);
      return new THREE.Vector3(wx, y, wz);
    };
    this.camera.position.copy(mix(a.from, [sx, eye, sz]));
    const target = mix(a.lookFrom, a.look);
    this.camera.lookAt(target);
    if (this.introT < 1) return;
    this.setMode("walk");
    [this.walkYaw, this.walkPitch] = this.aim(this.camera.position, target);
  }

  private resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h || this.vr) return; // la taille est celle du casque
    this.camera.aspect = w / h;
    this.lens();
    this.renderer.setSize(w, h);
  }

  /** À pied, champ proche de la vision humaine ; plus haut en portrait. */
  private lens() {
    this.camera.fov = this.bundle.arrival && (this.mode === "walk" || this.introActive) ? (this.camera.aspect < 1 ? 74 : 62) : 55;
    this.camera.updateProjectionMatrix();
  }
}
