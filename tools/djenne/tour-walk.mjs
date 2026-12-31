// Joue la visite guidée de Djenné en temps réel, par l'interface, et relève
// position, cadence et captures. Usage :
//   URL=http://localhost:5173 node tools/djenne/tour-walk.mjs <dossier> [première] [dernière]
import puppeteer from "puppeteer-core";

const out = process.argv[2] ?? ".", from = +(process.argv[3] ?? 1), to = +(process.argv[4] ?? 9);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--disable-dev-shm-usage", "--use-angle=gl-egl", "--mute-audio"],
});
const page = await browser.newPage();
const [W, H] = [+(process.env.W ?? 1280), +(process.env.H ?? 720)];
await page.setViewport({ width: W, height: H, isMobile: W < 600, hasTouch: W < 600 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
await page.goto(`${process.env.URL ?? "http://localhost:5173"}/?s=djenne&t=${process.env.T ?? 10}`, { waitUntil: "domcontentloaded" });
const t0 = Date.now();
await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 60000 });
console.log(`prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.evaluate(() => {
  window.__n = 0;
  const f = () => { window.__n++; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
await page.click("#tour-btn");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const state = () => page.evaluate(() => {
  const v = window.__aflai.viewer;
  return { x: +v.walkLX.toFixed(1), z: +v.walkLZ.toFixed(1), y: +v.camera.position.y.toFixed(2), adapt: +v.adapt.toFixed(2), marche: !!v.stroll && v.stroll.s < v.stroll.len - 0.05, mode: v.mode, dpr: +v.renderer.getPixelRatio().toFixed(2), n: window.__n, titre: document.querySelector("#player .pl-title")?.textContent, kicker: document.querySelector("#player .pl-kicker")?.textContent };
});
for (let i = 1; i <= to; i++) {
  // la voix a pu passer d'elle-même à la station suivante
  if (i > 1 && +((await state()).kicker?.match(/(\d+)\//)?.[1] ?? 0) < i) await page.click("#player [data-pl='next']");
  if (i < from) { await wait(150); continue; }
  await wait(300);
  const a = await state(), t = Date.now();
  let mid = false, s = a;
  while (Date.now() - t < 26000) {
    await wait(400);
    s = await state();
    if (!mid && Date.now() - t > 5000) { mid = true; await page.screenshot({ path: `${out}/v${i}a.jpg`, type: "jpeg", quality: 80 }); }
    if (!s.marche && Date.now() - t > 3000) break;
  }
  await wait(1200);
  const secs = (Date.now() - t) / 1000, e = await state();
  console.log(`${i} ${e.kicker} | ${e.titre} | ${a.x},${a.z} → ${e.x},${e.z} y=${e.y} ${secs.toFixed(0)} s ${((e.n - a.n) / secs).toFixed(0)} img/s dpr ${e.dpr} adapt ${e.adapt} ${e.mode}`);
  await page.screenshot({ path: `${out}/v${i}b.jpg`, type: "jpeg", quality: 80 });
}
console.log("erreurs :", errors.length ? errors.join(" | ") : "aucune");
await browser.close();
process.exit(errors.length ? 1 : 0);
