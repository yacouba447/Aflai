// Captures de contrôle de Djenné : plusieurs vues dans une seule page.
// Usage : node tools/djenne/views.mjs <dossier> [vue,vue…] (serveur : URL=http://localhost:5173)
import puppeteer from "puppeteer-core";

const out = process.argv[2] ?? ".";
const VIEWS = {
  face: { cam: [0, 8, 24], from: [0, 4, 62], t: 9 },
  trois_quarts: { cam: [0, 5, 14], from: [38, 14, 62], t: 9 },
  tour: { cam: [0, 9, 25], from: [6, 1.6, 37], t: 9.5 },
  escalier: { cam: [0, 3, 26], from: [2, -1.4, 58], t: 9 },
  flanc_n: { cam: [26, 5, 10], from: [44, 6, 24], t: 9 },
  porche: { cam: [24, 3.5, 11], from: [33, 1.6, 14], t: 10 },
  salle: { cam: [-10, 2.8, 12.69], from: [18, 1.6, 12.69], t: 10, inside: 1 },
  enfilade: { cam: [-0.7, 2.6, -6], from: [0.1, 1.6, 15.4], t: 15, inside: 1 },
  cour: { cam: [4, 4, -6], from: [-8, 1.6, -24], t: 9 },
  dessus: { cam: [0, 0, 0], from: [20, 95, 30], t: 10 },
  soir: { cam: [0, 7, 20], from: [30, 5, 60], t: 17.3 },
};
const pick = process.argv[3]?.split(",") ?? Object.keys(VIEWS);
const soft = process.env.SOFT;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--disable-dev-shm-usage",
    ...(soft ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] : ["--use-angle=gl-egl"])],
});
const page = await browser.newPage();
await page.setViewport({ width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) });
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
page.on("console", (m) => { if (m.type() !== "debug" && !/vite/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 700)); });
await page.goto(`${process.env.URL ?? "http://localhost:5173"}/?s=djenne&t=9`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 60000 });
console.log("GPU :", await page.evaluate(() => {
  const g = document.createElement("canvas").getContext("webgl2");
  const e = g?.getExtension("WEBGL_debug_renderer_info");
  return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "inconnu";
}));
await page.addStyleTag({ content: "#loading,#titlecard,#gesture-hint,#fidelity,#markers,#topbar,#modebar,#timebar-wrap{display:none!important}" });
for (const name of pick) {
  const v = VIEWS[name];
  const info = await page.evaluate(async (v) => {
    const w = window.__aflai.viewer;
    w.introActive = false;
    w.renderer.setAnimationLoop(null);
    w.setTime(v.t);
    const world = ([x, y, z]) => { const [a, b] = w.toWorld(x, z); return [a, y, b]; };
    const near = v.inside || Math.hypot(...v.from) < 70;
    const [cx, , cz] = world(near ? [v.from[0] * 0.7, 0, v.from[2] * 0.7] : [0, 0, 0]);
    w.sky.setShadowFrame(cx, cz, near ? 40 : 62);
    w.renderer.shadowMap.needsUpdate = true;
    w.renderer.toneMappingExposure = w.sky.exposure * (v.inside ? 26 : 1);
    w.camera.position.set(...world(v.from));
    w.camera.lookAt(...world(v.cam));
    w.renderer.render(w.scene, w.camera);
    const g = w.renderer.getContext(), px = new Uint8Array(4), t = performance.now();
    for (let i = 0; i < 3; i++) { w.renderer.render(w.scene, w.camera); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }
    return { ms: Math.round((performance.now() - t) / 3), tris: w.renderer.info.render.triangles, calls: w.renderer.info.render.calls };
  }, v);
  console.log(name, JSON.stringify(info));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 85 });
}
await browser.close();
