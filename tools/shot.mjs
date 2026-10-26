// Capture d'écran headless + diagnostic de rendu.
// Usage : node tools/shot.mjs [url] [sortie.png]
import puppeteer from "puppeteer-core";

const url = process.argv[2] ?? "http://localhost:5174/?t=12";
const out = process.argv[3] ?? "/tmp/aflai-shot.png";
// viewport ajustable : SHOT_W=390 SHOT_H=844 node tools/shot.mjs … (mobile)
const W = Number(process.env.SHOT_W) || 1280;
const H = Number(process.env.SHOT_H) || 800;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: "new",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
if (process.env.REDUCED) {
  // Les transitions de la visite guidée sont instantanées : indispensable
  // en headless, où le rendu logiciel plafonne à ~1 i/s.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
}
page.on("console", (m) => console.log(`[console:${m.type()}]`, m.text()));
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

// domcontentloaded : networkidle2 n'arrive jamais si une requête accessoire
// (icône du manifest absente, webfonts) reste pendante — on attend l'app,
// pas le réseau ; #loading.done ci-dessous garantit que tout est prêt.
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
// attend que l'écran de chargement soit révélé, puis l'intro (~9 s)
await page
  .waitForFunction(() => document.getElementById("loading")?.classList.contains("done"), {
    timeout: 90000,
    polling: 500,
  })
  .catch(() => console.log("[shot] chargement jamais « done » — capture après délai"));
await new Promise((r) => setTimeout(r, 10500 + (Number(process.env.EXTRA_WAIT) || 0))); // intro + fondu

const state = await page.evaluate(() => {
  const l = document.getElementById("loading");
  return { done: l?.classList.contains("done") ?? null, hidden: l ? getComputedStyle(l).opacity : null };
});
console.log("loading:", JSON.stringify(state));

const info = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return { error: "pas de canvas" };
  const t = document.createElement("canvas");
  t.width = t.height = 64;
  const g = t.getContext("2d");
  g.drawImage(c, 0, 0, c.width, c.height, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  let sum = 0, max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
    sum += v;
    if (v > max) max = v;
  }
  return { size: [c.width, c.height], mean: +(sum / 4096).toFixed(1), max };
});
console.log("pixels:", JSON.stringify(info));

await page.screenshot({ path: out });
await browser.close();
console.log("écrit :", out);
