// Vérification fonctionnelle de la visite (dev).
// Sur la version compilée : npm run build && npx vite preview --port 5174
// SITE=<id> node tools/tour-check.mjs [capture.png] — par défaut : djenne.
// GL=swiftshader : sans carte graphique (compter plusieurs minutes).
import puppeteer from "puppeteer-core";

const SITE = process.env.SITE ?? "djenne";
const POI = process.env.POI ?? "tours";
const url = (q = "") => `http://127.0.0.1:5174/?s=${SITE}&t=12${q}`;
// Djenné construit une ville entière : le premier rendu peut dépasser 45 s.
const open = async (u) => {
  for (let i = 0; i < 3; i++) {
    try {
      await page.goto(u, { waitUntil: "domcontentloaded", timeout: 90000 });
      return;
    } catch (e) {
      if (i === 2) throw e;
    }
  }
};

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", ...(process.env.GL === "swiftshader" ? ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] : ["--ignore-gpu-blocklist", "--use-angle=gl-egl"])],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
const logs = [];
page.on("pageerror", (e) => logs.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") logs.push("console: " + m.text()); });
await open(url());
await page.waitForFunction(() => document.getElementById("loading")?.classList.contains("done"), { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1200));

const snap = () => page.evaluate(() => {
  const p = document.getElementById("player");
  return {
    tourBtn: (() => { const b = document.getElementById("tour-btn"); return b ? getComputedStyle(b).display !== "none" : null; })(),
    player: p ? !p.hidden : null,
    kicker: p?.querySelector(".pl-kicker")?.textContent,
    title: p?.querySelector(".pl-title")?.textContent,
    caption: p?.querySelector(".pl-caption")?.textContent,
    touring: document.getElementById("app")?.classList.contains("touring"),
    listening: document.getElementById("app")?.classList.contains("listening"),
    mode: document.querySelector(".mode-btn.active")?.getAttribute("data-mode"),
  };
});

console.log("avant :", JSON.stringify(await snap()));
await page.click("#tour-btn");
await new Promise((r) => setTimeout(r, 2500));
console.log("station 1 :", JSON.stringify(await snap()));
await page.click("#player [data-pl='next']");
await new Promise((r) => setTimeout(r, 800));
console.log("suivant :", JSON.stringify(await snap()));
await page.keyboard.press("ArrowRight");
await new Promise((r) => setTimeout(r, 800));
console.log("flèche :", JSON.stringify(await snap()));
await page.keyboard.press("Space");
await new Promise((r) => setTimeout(r, 500));
console.log("pause :", JSON.stringify(await snap()));
await page.keyboard.press("Space");
await new Promise((r) => setTimeout(r, 500));
await page.click("#player [data-pl='close']");
await new Promise((r) => setTimeout(r, 800));
console.log("fermé :", JSON.stringify(await snap()));
// Écoute d'une fiche : le lecteur se pose au-dessus du dock, qui reste là.
await open(url(`&poi=${POI}`));
await page.waitForFunction(() => document.getElementById("loading")?.classList.contains("done"), { timeout: 90000 });
await page.waitForSelector(".poi-audio", { visible: true, timeout: 20000 });
await new Promise((r) => setTimeout(r, 800));
await page.$eval(".poi-audio", (b) => b.click());
await new Promise((r) => setTimeout(r, 1200));
console.log("écoute :", JSON.stringify(await snap()));
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
console.log("erreurs :", logs.length ? logs.join(" | ") : "aucune");
await browser.close();
