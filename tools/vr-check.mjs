// Visite au casque jouée sans casque : un faux WebXR (deux yeux, deux
// manettes) est injecté dans la page, puis on se déplace, on ouvre le carnet,
// on suit la visite et on ressort. Vérifie le code, pas le confort : rien ne
// remplace un essai avec un vrai casque.
// Usage (serveur `npm run dev` lancé) : node tools/vr-check.mjs [dossier de captures]
//   QUEST=1 : se présente comme un casque autonome (décor allégé).
import puppeteer from "puppeteer-core";

const out = process.argv[2], quest = !!process.env.QUEST;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--use-angle=gl-egl"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
if (quest) await page.setUserAgent({ userAgent: "Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/35.0 Chrome/126.0 VR Safari/537.36" });
let bad = 0;
const check = (ok, msg) => { console.log(ok ? "✓" : "✗", msg); if (!ok) bad++; };
page.on("pageerror", (e) => check(false, `erreur : ${e.message}`));
page.on("console", (m) => /error|warn/.test(m.type()) && !/GPU stall/.test(m.text()) && check(false, `${m.type()} : ${m.text().slice(0, 300)}`));

await page.evaluateOnNewDocument(() => {
  const W = 1440, H = 760; // les deux yeux côte à côte
  // matrice d'une pose : lacet puis tangage, position
  const pose = ({ p, yaw, pitch }, dx = 0) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const m = new DOMMatrix([cy, 0, -sy, 0, sy * sx, cx, cy * sx, 0, sy * cx, -sx, cy * cx, 0, p[0] + cy * dx, p[1], p[2] - sy * dx, 1]);
    const at = m.toFloat32Array();
    return { matrix: at, inverse: { matrix: m.inverse().toFloat32Array() }, position: { x: at[12], y: at[13], z: at[14] }, orientation: { x: 0, y: 0, z: 0, w: 1 } };
  };
  const n = 0.1, f = 3200, t = Math.tan(0.82), a = (W / 2) / H;
  const proj = new Float32Array([1 / (t * a), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
  const hand = (handedness) => ({ handedness, targetRayMode: "tracked-pointer", profiles: ["generic-trigger-squeeze-thumbstick"], targetRaySpace: { handedness }, gripSpace: null, gamepad: { axes: [0, 0, 0, 0], buttons: Array.from({ length: 6 }, () => ({ pressed: false, touched: false, value: 0 })) } });
  const rig = (window.__casque = { head: { p: [0.2, 1.68, -0.1], yaw: 0.4, pitch: 0 }, left: { p: [-0.25, 1.15, -0.35], yaw: 0, pitch: -0.5 }, right: { p: [0.25, 1.2, -0.35], yaw: 0, pitch: -0.5 }, session: null, frames: 0, sources: [hand("left"), hand("right")] });
  class Session extends EventTarget {
    renderState = {}; inputSources = []; enabledFeatures = ["local-floor"]; visibilityState = "visible"; environmentBlendMode = "opaque"; live = true;
    updateRenderState(s) { this.renderState = { ...this.renderState, ...s }; }
    async requestReferenceSpace() { return { getOffsetReferenceSpace() { return this; } }; }
    requestAnimationFrame(cb) {
      return requestAnimationFrame((time) => {
        if (!this.live) return;
        rig.frames++;
        cb(time, {
          session: this,
          getViewerPose: () => ({ transform: pose(rig.head), views: ["left", "right"].map((eye, i) => ({ eye, transform: pose(rig.head, i ? 0.032 : -0.032), projectionMatrix: proj })) }),
          getPose: (space) => ({ transform: pose(rig[space.handedness]) }),
        });
      });
    }
    cancelAnimationFrame(id) { cancelAnimationFrame(id); }
    plug() { this.inputSources = rig.sources; this.dispatchEvent(Object.assign(new Event("inputsourceschange"), { added: rig.sources, removed: [], session: this })); }
    fire(type, i) { this.dispatchEvent(Object.assign(new Event(type), { inputSource: rig.sources[i], frame: { session: this, getPose: (s) => ({ transform: pose(rig[s.handedness]) }) } })); }
    async end() { this.live = false; this.dispatchEvent(Object.assign(new Event("end"), { session: this })); }
  }
  window.XRWebGLLayer = class { constructor() { this.framebuffer = null; this.framebufferWidth = W; this.framebufferHeight = H; this.fixedFoveation = 0; } getViewport(v) { return { x: v.eye === "left" ? 0 : W / 2, y: 0, width: W / 2, height: H }; } };
  delete window.XRWebGLBinding;
  WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
  const xr = Object.assign(new EventTarget(), { isSessionSupported: async (m) => m === "immersive-vr", requestSession: async () => { rig.session = new Session(); setTimeout(() => rig.session.plug(), 60); return rig.session; } });
  Object.defineProperty(navigator, "xr", { value: xr, configurable: true });
});

const url = process.env.URL ?? "http://localhost:5173";
await page.goto(`${url}/?s=djenne&t=9.5`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 60000 });
await page.waitForFunction(() => !document.querySelector("#vr-btn").hidden, { timeout: 5000 });
check(true, "casque reconnu, bouton affiché");
if (out) await page.screenshot({ path: `${out}/bouton.jpg`, type: "jpeg", quality: 85 });

const wait = (n) => page.evaluate((k) => new Promise((ok) => { const c = window.__casque, to = c.frames + k; const f = () => (c.frames >= to || !c.session.live ? ok() : setTimeout(f, 20)); f(); }), n);
const settle = async () => { await new Promise((r) => setTimeout(r, 800)); await wait(4); };
const shot = async (name) => { if (!out) return; const d = await page.evaluate(() => document.querySelector("#viewport canvas").toDataURL("image/jpeg", 0.85)); (await import("node:fs")).writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(",")[1], "base64")); };
const state = () => page.evaluate(() => {
  const v = window.__aflai.viewer, e = v.camera.matrixWorld.elements, d = v.toLocal(-e[8], -e[10]);
  const [x, z] = v.toLocal(e[12], e[14]);
  return { x, z, feet: [v.walkLX, v.walkLZ], eye: e[13] - v.bundle.groundY(v.walkLX, v.walkLZ), look: d, tour: window.__aflai.tour?.isActive, title: document.querySelector(".pl-title").textContent, time: v.getTime(), info: { tris: v.renderer.info.render.triangles, calls: v.renderer.info.render.calls } };
});
const near = (a, b, e = 0.06) => Math.abs(a - b) < e;
/** Pointe la main droite vers une touche du carnet (ou la pastille) et presse. */
const tap = async (id) => {
  const ok = await page.evaluate((want) => {
    const vr = window.__aflai.viewer.vr, c = window.__casque;
    let m = vr.puck, u = 0, v = 0;
    if (want !== "menu") {
      const k = vr.board.keys.find((q) => q.id === want);
      if (!k || !vr.board.mesh.visible) return false;
      m = vr.board.mesh;
      const { width, height } = m.geometry.parameters;
      u = ((k.x + k.w / 2) / vr.board.w - 0.5) * width; v = (0.5 - (k.y + k.h / 2) / vr.board.h) * height;
    }
    m.updateMatrix();
    const p = m.position.clone().set(u, v, 0).applyMatrix4(m.matrix), h = c.right, d = [p.x - h.p[0], p.y - h.p[1], p.z - h.p[2]];
    h.yaw = Math.atan2(-d[0], -d[2]); h.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    return true;
  }, id);
  if (!ok) return check(false, `touche « ${id} » introuvable`);
  await wait(3);
  await page.evaluate(() => { const s = window.__casque.session; s.fire("selectstart", 1); s.fire("selectend", 1); });
  await settle();
};

await page.click("#vr-btn");
await page.waitForFunction(() => window.__casque.frames > 8, { timeout: 30000 });
await settle();
let s = await state();
check(near(s.x, s.feet[0]) && near(s.z, s.feet[1]) && near(s.eye, 1.68, 0.03), `debout sur la place, yeux à ${s.eye.toFixed(2)} m`);
check(s.look[1] < -0.9, "face à la mosquée");
await shot("place");

// se déplacer : viser le sol à droite
await page.evaluate(() => { Object.assign(window.__casque.right, { yaw: window.__casque.head.yaw - 0.4, pitch: 0.1 }); window.__casque.session.fire("selectstart", 1); });
await wait(4);
const aim = await page.evaluate(() => window.__aflai.viewer.vr.target);
await shot("viser");
await page.evaluate(() => window.__casque.session.fire("selectend", 1));
await settle();
let b = await state();
check(aim && near(b.x, aim[0], 0.1) && near(b.z, aim[1], 0.1), `déplacement de ${Math.hypot(b.x - s.x, b.z - s.z).toFixed(1)} m jusqu'au point visé`);

// tourner par cran, marcher au stick, puis pas réel
s = b;
await page.evaluate(() => { window.__casque.sources[1].gamepad.axes[2] = 1; });
await wait(4);
await page.evaluate(() => { window.__casque.sources[1].gamepad.axes[2] = 0; });
await wait(3);
b = await state();
const turn = (Math.acos(Math.min(1, (s.look[0] * b.look[0] + s.look[1] * b.look[1]) / (Math.hypot(...s.look) * Math.hypot(...b.look)))) * 180) / Math.PI;
check(near(turn, 30, 0.5) && near(b.x, s.x) && near(b.z, s.z), `un cran de ${turn.toFixed(0)}°, sans bouger les pieds`);
await page.evaluate(() => { window.__casque.sources[0].gamepad.axes[3] = -1; });
await new Promise((r) => setTimeout(r, 1000));
await page.evaluate(() => { window.__casque.sources[0].gamepad.axes[3] = 0; });
await wait(3);
s = await state();
check(Math.hypot(s.x - b.x, s.z - b.z) > 0.8 && Math.hypot(s.x - b.x, s.z - b.z) < 3.5, `marche au stick : ${Math.hypot(s.x - b.x, s.z - b.z).toFixed(1)} m en 1 s`);
await page.evaluate(() => { window.__casque.head.p[0] += 0.5; });
await wait(4);
b = await state();
check(near(Math.hypot(b.x - s.x, b.z - s.z), 0.5) && near(b.x, b.feet[0]), "un pas réel de 50 cm est suivi");

// un mur arrête la tête
await page.evaluate(() => { const v = window.__aflai.viewer; v.vr.stand(20, 42); });
await wait(3);
await page.evaluate(() => { const c = window.__casque, v = window.__aflai.viewer, y = v.vr.rig.rotation.y, [x, z] = v.toWorld(0, -4.5); c.back = [...c.head.p]; c.head.p[0] += x * Math.cos(y) - z * Math.sin(y); c.head.p[2] += x * Math.sin(y) + z * Math.cos(y); });
await wait(4);
b = await state();
check(b.z > 40.2 && b.z < 42.1, `le mur d'enceinte arrête la tête (z = ${b.z.toFixed(1)})`);
await page.evaluate(() => { window.__casque.head.p = window.__casque.back; });
await wait(3);

// carnet et visite guidée
await tap("menu");
await shot("carnet");
await tap("start");
s = await state();
check(s.tour, `visite lancée : « ${s.title} »`);
await tap("next"); await tap("next");
b = await state();
check(b.title !== s.title && Math.hypot(b.x - s.x, b.z - s.z) > 1 && near(b.x, b.feet[0]), `étape suivante : « ${b.title} »`);
await tap("set");
b = await state();
check(b.time > 16.5, `coucher du soleil (${b.time.toFixed(1)} h)`);
await tap("rise"); await tap("go6");
await tap("close");
await new Promise((r) => setTimeout(r, 2500));
await shot("salle");
b = await state();
check(b.eye > 1.6 && b.eye < 1.8, `étape 7 : « ${b.title} »`);
await tap("menu"); await tap("noon"); await tap("go2"); await tap("close");
await shot("tours");

const perf = await page.evaluate(() => { const v = window.__aflai.viewer, g = v.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); return new Promise((ok) => { let n = 0; const f0 = window.__casque.frames; setTimeout(() => ok({ fps: Math.round((window.__casque.frames - f0) / 2), tris: v.renderer.info.render.triangles, calls: v.renderer.info.render.calls }), 2000); }); });
console.log("  deux yeux, sur cette machine :", JSON.stringify(perf));

await tap("menu"); await tap("exit");
await new Promise((r) => setTimeout(r, 600));
const end = await page.evaluate(() => { const v = window.__aflai.viewer, c = v.renderer.domElement; return { vr: !!v.vr, xr: v.renderer.xr.enabled, parent: !!v.camera.parent, w: c.clientWidth, ratio: c.width / c.height, mode: v.getMode() }; });
check(!end.vr && !end.xr && !end.parent && end.w === 1280 && Math.abs(end.ratio - 16 / 9) < 0.03 && end.mode === "walk", "sortie : la page reprend au même endroit");
if (out) await page.screenshot({ path: `${out}/retour.jpg`, type: "jpeg", quality: 85 });
await browser.close();
process.exit(bad ? 1 : 0);
