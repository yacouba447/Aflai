import * as THREE from "three";
import type { WalkSpace } from "./walk";

/** Ce qu'affiche le carnet que le visiteur ouvre devant lui. */
export interface VrBoard {
  kicker: string;
  title: string;
  /** Sous-titre en cours. */
  caption: string;
  /** Rangées de touches : [action, texte, en surbrillance]. */
  rows: [string, string, boolean?][][];
}

/** Ce que la visionneuse prête au mode casque. */
export interface VrHost {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  walk: WalkSpace;
  toLocal(x: number, z: number): [number, number];
  toWorld(x: number, z: number): [number, number];
  /** Pieds du visiteur, repère local. */
  at(): [number, number];
  put(x: number, z: number): void;
  board(): VrBoard;
  act(id: string): void;
  step(): void;
}

const INK = "#15171f", GLASS = "rgba(20,22,30,.66)", FILL = "rgba(255,255,255,.16)", COTTON = "#ffffff", DIM = "#dcdee6", HOT = "#ff8a5b";
const overlay = (o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...o });

/** Panneau dessiné en canvas, avec ses touches. */
class Panel {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private keys: { id: string; x: number; y: number; w: number; h: number }[] = [];
  private shown = "";

  constructor(private w: number, private h: number, metres: number) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    this.g = c.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(metres, (metres * h) / w), overlay({ map: this.tex }));
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }

  /** Touche sous un point du panneau (coordonnées de texture). */
  hit(uv: THREE.Vector2): string {
    const x = uv.x * this.w, y = (1 - uv.y) * this.h;
    return this.keys.find((k) => x > k.x && x < k.x + k.w && y > k.y && y < k.y + k.h)?.id ?? "";
  }

  private lines(text: string, max: number, limit: number): string[] {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      if (line && this.g.measureText(`${line} ${word}`).width > max) { out.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
    if (out.length > limit) { out.length = limit; out[limit - 1] += "…"; }
    return out;
  }

  /** `only` : le sous-titre seul, en bandeau. */
  draw(b: VrBoard, hover: string, only = false) {
    const sig = JSON.stringify([b, hover]);
    if (sig === this.shown) return;
    this.shown = sig;
    const { g, w, h } = this, pad = 44;
    g.clearRect(0, 0, w, h);
    g.fillStyle = GLASS; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 56); g.fill();
    // l'arête du verre : claire en haut, à peine visible en bas
    const rim = g.createLinearGradient(0, 0, 0, h);
    rim.addColorStop(0, "rgba(255,255,255,.75)"); rim.addColorStop(0.5, "rgba(255,255,255,.18)"); rim.addColorStop(1, "rgba(255,255,255,.4)");
    g.strokeStyle = rim; g.lineWidth = 3; g.stroke();
    g.textBaseline = "middle";
    this.keys = [];
    if (only) {
      g.fillStyle = COTTON; g.font = "500 38px 'DM Sans', sans-serif"; g.textAlign = "center";
      const l = this.lines(b.caption, w - 2 * pad, 3);
      l.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (l.length - 1) / 2) * 50));
    } else {
      g.textAlign = "left";
      g.fillStyle = DIM; g.font = "500 30px 'DM Sans', sans-serif"; g.fillText(b.kicker, pad, 56);
      g.fillStyle = COTTON; g.font = "600 52px Fraunces, Georgia, serif"; g.fillText(this.lines(b.title, w - 2 * pad, 1)[0], pad, 116);
      g.font = "400 32px 'DM Sans', sans-serif"; g.fillStyle = COTTON;
      this.lines(b.caption, w - 2 * pad, 3).forEach((t, i) => g.fillText(t, pad, 184 + i * 44));
      const kh = 84, gap = 14;
      b.rows.forEach((row, j) => {
        const y = h - pad + 8 - (b.rows.length - j) * (kh + gap) + gap, kw = (w - 2 * pad - gap * (row.length - 1)) / row.length;
        g.textAlign = "center";
        row.forEach(([id, label, on], i) => {
          const x = pad + i * (kw + gap);
          g.fillStyle = on ? HOT : id === hover ? COTTON : FILL;
          g.beginPath(); g.roundRect(x, y, kw, kh, kh / 2); g.fill();
          g.fillStyle = on || id === hover ? INK : COTTON; g.font = "600 32px 'DM Sans', sans-serif";
          g.fillText(label, x + kw / 2, y + kh / 2 + 2);
          this.keys.push({ id, x, y, w: kw, h: kh });
        });
      });
    }
    this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const ARC = 26;

/**
 * Visite au casque. La tête est celle du visiteur, jamais la nôtre : on se
 * déplace en visant le sol (arc, puis fondu), au stick gauche si l'on préfère
 * marcher, et l'on tourne par crans de 30° au stick droit. Aucun mouvement
 * de caméra imposé — c'est ce qui rend malade. Les mains nues marchent
 * aussi : pincer = gâchette. Le carnet (gâchette latérale, A/B/X/Y, ou la
 * pastille à hauteur de taille) porte la visite guidée, l'heure et la sortie.
 */
export class VrVisit {
  readonly rig = new THREE.Group();
  private board = new Panel(1100, 780, 1.05);
  private strip = new Panel(1100, 230, 0.95);
  private puck: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private rays: { hand: THREE.XRTargetRaySpace; line: THREE.Mesh; tip: THREE.Mesh; source?: XRInputSource; hover: string; aiming: boolean; held: boolean; turned: boolean }[] = [];
  private arc: THREE.InstancedMesh;
  private ring: THREE.Mesh;
  private target: [number, number] | null = null;
  private veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private tunnel: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private last: [number, number];
  /** Assis, on voit quand même la place à hauteur d'homme. */
  private lift = 0;
  private ticks = 0;
  private walked = 0;
  private blink: { t: number; then: (() => void) | null } | null = null;
  private wanted: { yaw?: number } = {};
  private m = new THREE.Matrix4();
  private spot = new THREE.Vector3();
  private caster = new THREE.Raycaster();

  /** `yaw` : direction du regard à l'entrée (monde). */
  constructor(private host: VrHost, private session: XRSession, yaw: number) {
    this.last = host.at();
    this.wanted.yaw = yaw;
    const { rig } = this, { camera, renderer, scene } = host;
    rig.name = "casque";
    scene.add(rig);
    rig.add(camera, this.board.mesh, this.strip.mesh);

    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = c.height = 128;
    g.fillStyle = GLASS; g.beginPath(); g.arc(64, 64, 61, 0, 6.283); g.fill();
    g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 3; g.stroke();
    g.fillStyle = COTTON; for (const y of [42, 60, 78]) g.fillRect(36, y, 56, 8);
    this.puck = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), overlay({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }));
    this.puck.material.map!.colorSpace = THREE.SRGBColorSpace;
    this.puck.renderOrder = 19;
    rig.add(this.puck);

    for (let i = 0; i < 2; i++) {
      const hand = renderer.xr.getController(i);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0028, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.5), overlay({ color: COTTON, opacity: 0.55 }));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), overlay({ color: HOT }));
      line.renderOrder = 21; tip.renderOrder = 22; tip.visible = false;
      hand.add(line);
      rig.add(hand, tip);
      const ray: (typeof this.rays)[number] = { hand, line, tip, hover: "", aiming: false, held: false, turned: false };
      hand.addEventListener("connected", this.connect);
      hand.addEventListener("disconnected", this.connect);
      hand.addEventListener("selectstart", this.press);
      hand.addEventListener("selectend", this.release);
      this.rays.push(ray);
    }

    const glow = overlay({ color: HOT, depthTest: true });
    this.arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 8, 6), glow, ARC);
    this.arc.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.32, 40).rotateX(-Math.PI / 2), glow);
    this.arc.visible = this.ring.visible = false;
    scene.add(this.arc, this.ring);

    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), overlay({ color: 0x05070f }));
    this.veil.position.z = -0.2;
    this.veil.renderOrder = 99;
    // œillère qui se resserre quand on avance au stick : elle calme l'oreille interne
    const rg = new THREE.RingGeometry(0.13, 1.6, 40, 3), p = rg.getAttribute("position");
    rg.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [1, 1, 1, Math.min(1, Math.max(0, (Math.hypot(p.getX(i), p.getY(i)) - 0.13) / 0.3))]).flat(), 4));
    this.tunnel = new THREE.Mesh(rg, overlay({ color: 0x05070f, vertexColors: true, opacity: 0 }));
    this.tunnel.position.z = -0.22;
    this.tunnel.renderOrder = 98;
    camera.add(this.veil, this.tunnel);
    this.blink = { t: 0.16, then: null }; // on ouvre les yeux sur la place
  }

  private rayOf = (e: { target: unknown }) => this.rays.find((r) => r.hand === e.target)!;
  private connect = (e: { type: string; target: unknown; data?: XRInputSource }) => {
    const r = this.rayOf(e);
    r.source = e.type === "connected" ? e.data : undefined;
    r.line.visible = !!r.source && r.source.targetRayMode !== "gaze";
    r.aiming = false;
  };
  private press = (e: { target: unknown }) => {
    const r = this.rayOf(e);
    if (r.hover === "menu") this.toggleBoard();
    else if (r.hover === "close") this.board.mesh.visible = false;
    else if (r.hover === "exit") void this.session.end();
    else if (r.hover === "panel") return;
    else if (r.hover) this.host.act(r.hover);
    else r.aiming = true;
  };
  private release = (e: { target: unknown }) => {
    const r = this.rayOf(e), to = this.target;
    if (!r.aiming) return;
    r.aiming = false;
    this.target = null;
    if (to) this.go(to);
  };

  /** Fondu au noir, on se pose ailleurs, on rouvre les yeux. */
  go(to: [number, number], look?: [number, number, number], done?: () => void) {
    this.blink = {
      t: 0,
      then: () => {
        const [x, z] = this.host.walk.unstick(...to);
        if (look) {
          const [ax, az] = this.host.toWorld(x, z), [bx, bz] = this.host.toWorld(look[0], look[2]);
          this.face(Math.atan2(ax - bx, az - bz));
        }
        this.stand(x, z);
        done?.();
      },
    };
  }

  private headYaw() { return new THREE.Euler().setFromQuaternion(this.host.camera.quaternion, "YXZ").y; }
  /** Tourne la pièce, pas la tête : le visiteur se retrouve face à `yaw`. */
  private face(yaw: number) { this.rig.rotation.y = yaw - this.headYaw(); }

  /** Pose la pièce pour que la tête soit au-dessus de ce point. */
  private stand(x: number, z: number) {
    const { host, rig } = this, h = host.camera.position, c = Math.cos(rig.rotation.y), s = Math.sin(rig.rotation.y), [wx, wz] = host.toWorld(x, z);
    rig.position.set(wx - h.x * c - h.z * s, host.walk.groundY(x, z) + this.lift, wz + h.x * s - h.z * c);
    this.last = [x, z];
    host.put(x, z);
  }

  /** Trajet libre depuis le dernier appui : un mur mince ne se saute pas. */
  private free(x: number, z: number) {
    const [x0, z0] = this.last, n = Math.max(1, Math.ceil(Math.hypot(x - x0, z - z0) / 0.15));
    for (let i = 1; i <= n; i++) if (this.host.walk.blockTop(x0 + ((x - x0) * i) / n, z0 + ((z - z0) * i) / n) !== -Infinity) return false;
    return true;
  }

  private toggleBoard() {
    const m = this.board.mesh;
    m.visible = !m.visible;
    if (m.visible) this.hang(m, 1.15, -0.12, 0);
  }
  /** Suspend un panneau devant le regard, à hauteur de poitrine. */
  private hang(o: THREE.Object3D, d: number, dy: number, side: number, ease = 1) {
    const { position: h } = this.host.camera, yaw = this.headYaw() + side;
    const to = new THREE.Vector3(h.x - Math.sin(yaw) * d, h.y + dy, h.z - Math.cos(yaw) * d);
    o.position.lerp(to, ease);
    o.rotation.set(Math.atan2(dy, d) * 0.9, Math.atan2(h.x - o.position.x, h.z - o.position.z), 0, "YXZ");
  }

  /**
   * Un panneau flottant ne suit que si l'on s'en détourne pour de bon :
   * collé au regard, il se déroberait dès qu'on veut le lire ou le saisir.
   */
  private follow(o: THREE.Object3D, d: number, dy: number, side: number, slack: number, dt: number) {
    const { position: h } = this.host.camera, dx = o.position.x - h.x, dz = o.position.z - h.z;
    const off = Math.abs(THREE.MathUtils.euclideanModulo(Math.atan2(-dx, -dz) - this.headYaw() - side + Math.PI, 2 * Math.PI) - Math.PI);
    const far = Math.abs(Math.hypot(dx, dz) - d) / d + Math.abs(o.position.y - h.y - dy);
    if (off > slack || far > 0.5) o.userData.chase = true;
    else if (off < 0.06 && far < 0.06) o.userData.chase = false;
    if (o.userData.chase) this.hang(o, d, dy, side, 1 - Math.exp(-5 * dt));
  }

  tick(dt: number) {
    // les premières poses du casque n'arrivent qu'après une image
    if (++this.ticks < 4) return;
    const { host, rig } = this, { camera } = host;
    if (this.ticks === 4) {
      this.lift = camera.position.y < 1.3 ? 1.55 - camera.position.y : 0;
      if (this.wanted.yaw !== undefined) this.face(this.wanted.yaw);
      this.stand(...this.last);
      this.hang(this.puck, 0.5, -0.5, 0.55);
    }

    // pas réels dans la pièce : on suit la tête, les murs la repoussent
    const c = Math.cos(rig.rotation.y), s = Math.sin(rig.rotation.y), h = camera.position;
    const [lx, lz] = host.toLocal(rig.position.x + h.x * c + h.z * s, rig.position.z - h.x * s + h.z * c);
    if (Math.hypot(lx - this.last[0], lz - this.last[1]) > 0.002) {
      if (this.free(lx, lz)) { this.last = [lx, lz]; host.put(lx, lz); }
      else this.stand(...this.last);
    }
    rig.position.y = THREE.MathUtils.damp(rig.position.y, host.walk.groundY(...this.last) + this.lift, 12, dt);

    let moving = 0;
    const sources = this.rays.filter((r) => r.source);
    for (const r of sources) {
      const pad = r.source!.gamepad;
      if (!pad) continue;
      const [ax, ay] = pad.axes.length > 3 ? [pad.axes[2], pad.axes[3]] : [pad.axes[0] ?? 0, pad.axes[1] ?? 0];
      const press = [1, 4, 5].some((i) => pad.buttons[i]?.pressed);
      if (press && !r.held) this.toggleBoard();
      r.held = press;
      const turner = r.source!.handedness !== "left" || sources.length < 2;
      if (turner && Math.abs(ax) > 0.65) {
        if (!r.turned) { rig.rotation.y -= Math.sign(ax) * (Math.PI / 6); this.stand(...this.last); }
        r.turned = true;
      } else if (Math.abs(ax) < 0.35) r.turned = false;
      const sx = turner ? 0 : ax, dead = Math.hypot(sx, ay);
      if (dead < 0.18) continue;
      // marcher : dans la direction du regard, au pas
      const yaw = rig.rotation.y + this.headYaw(), v = 1.9 * dt;
      const [dx, dz] = host.toLocal((Math.cos(yaw) * sx + Math.sin(yaw) * ay) * v, (-Math.sin(yaw) * sx + Math.cos(yaw) * ay) * v);
      const from = this.last, to = host.walk.step(...from, dx, dz), y = rig.position.y;
      this.stand(...to);
      rig.position.y = y; // la hauteur suit en douceur (escaliers)
      moving = Math.min(1, dead);
      this.walked += Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (this.walked > 0.72) { this.walked = 0; host.step(); }
    }
    this.tunnel.material.opacity = THREE.MathUtils.damp(this.tunnel.material.opacity, moving * 0.85, 8, dt);
    this.tunnel.visible = this.tunnel.material.opacity > 0.01;

    if (this.blink) {
      const b = this.blink;
      b.t += dt;
      if (b.then && b.t >= 0.16) { b.then(); b.then = null; b.t = 0.16; }
      this.veil.material.opacity = b.t < 0.16 ? b.t / 0.16 : Math.max(0, 1 - (b.t - 0.16) / 0.35);
      if (b.t > 0.51) this.blink = null;
    }
    this.veil.visible = !!this.blink;

    rig.updateMatrixWorld(true);
    this.point();
    this.panels(dt);
  }

  /** Rayons des mains : touches survolées, sinon arc de déplacement. */
  private point() {
    this.arc.visible = this.ring.visible = false;
    for (const r of this.rays) {
      r.hover = "";
      r.tip.visible = false;
      r.line.scale.z = 0.35;
      if (!r.source) continue;
      const o = new THREE.Vector3().setFromMatrixPosition(r.hand.matrixWorld), d = new THREE.Vector3(0, 0, -1).transformDirection(r.hand.matrixWorld);
      this.caster.set(o, d);
      for (const [mesh, id] of [[this.board.mesh, ""], [this.puck, "menu"]] as const) {
        if (!mesh.visible || r.hover) continue;
        const hit = this.caster.intersectObject(mesh, false)[0];
        if (!hit) continue;
        r.hover = id || this.board.hit(hit.uv!) || "panel";
        r.line.scale.z = hit.distance;
        r.tip.visible = true;
        r.tip.position.copy(this.rig.worldToLocal(hit.point));
      }
      // la main posée sur la pastille la saisit aussi, d'où que vienne le rayon
      if (!r.hover && !r.aiming && o.distanceTo(this.spot.setFromMatrixPosition(this.puck.matrixWorld)) < 0.09) r.hover = "menu";
      if (r.aiming) this.throwArc(o, d);
    }
    this.puck.scale.setScalar(this.rays.some((r) => r.hover === "menu") ? 1.25 : 1);
  }

  /** Parabole depuis la main ; elle s'arrête au premier mur. */
  private throwArc(o: THREE.Vector3, d: THREE.Vector3) {
    const { host } = this, p = o.clone(), v = d.multiplyScalar(7.5), dt = 0.02, path: THREE.Vector3[] = [];
    this.target = null;
    for (let i = 0; i < 160; i++) {
      p.addScaledVector(v, dt);
      v.y -= 9.8 * dt;
      path.push(p.clone());
      const [x, z] = host.toLocal(p.x, p.z), g = host.walk.groundY(x, z), top = host.walk.blockTop(x, z);
      if (top > p.y) break;
      if (p.y <= g) { if (top === -Infinity) { this.target = [x, z]; this.ring.position.set(p.x, g + 0.03, p.z); } break; }
    }
    for (let i = 0; i < ARC; i++) { const q = path[Math.min(path.length - 1, Math.floor(((i + 1) / ARC) * path.length))]; this.arc.setMatrixAt(i, this.m.makeTranslation(q.x, q.y, q.z)); }
    this.arc.instanceMatrix.needsUpdate = true;
    this.arc.visible = true;
    this.ring.visible = !!this.target;
    (this.arc.material as THREE.MeshBasicMaterial).color.set(this.target ? HOT : DIM);
  }

  private panels(dt: number) {
    const b = this.host.board();
    this.follow(this.puck, 0.5, -0.5, 0.55, 0.9, dt);
    if (this.board.mesh.visible) this.board.draw(b, this.rays.map((r) => r.hover).find((k) => k && k !== "panel" && k !== "menu") ?? "");
    const strip = this.strip.mesh, on = !!b.caption && !this.board.mesh.visible;
    if (on) { this.strip.draw(b, "", true); if (strip.visible) this.follow(strip, 1.5, -0.62, 0, 0.45, dt); else this.hang(strip, 1.5, -0.62, 0); }
    strip.visible = on;
  }

  dispose() {
    const { scene, camera } = this.host;
    camera.remove(this.veil, this.tunnel);
    for (const r of this.rays) {
      r.hand.removeEventListener("connected", this.connect); r.hand.removeEventListener("disconnected", this.connect);
      r.hand.removeEventListener("selectstart", this.press); r.hand.removeEventListener("selectend", this.release);
      r.hand.remove(r.line);
    }
    this.rig.remove(camera);
    scene.remove(this.rig, this.arc, this.ring);
    this.board.dispose(); this.strip.dispose();
    this.puck.material.map!.dispose();
  }
}
