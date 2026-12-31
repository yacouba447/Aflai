// Image d'aperçu des liens partagés (WhatsApp, réseaux) : 1200 × 630, prise
// dans la scène. À refaire quand le rendu change (serveur `npm run dev` lancé) :
// node tools/og-cover.mjs [sortie.jpg]
import puppeteer from "puppeteer-core";

const out = process.argv[2] ?? "public/assets/og-cover.jpg";
const [x, z, tx, ty, tz] = (process.env.VIEW ?? "13,62,1,7.5,26").split(",").map(Number);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--use-angle=gl-egl"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await page.goto(`${process.env.URL ?? "http://localhost:5173"}/?s=djenne&t=${process.env.T ?? 9}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 60000 });
await page.evaluate(async (x, z, tx, ty, tz) => {
  const v = window.__aflai.viewer, [wx, wz] = v.toWorld(x, z), [lx, lz] = v.toWorld(tx, tz);
  v.setMode("walk");
  v.introActive = false;
  v.walkLX = x; v.walkLZ = z; v.walkGY = v.bundle.groundY(x, z);
  v.walkYaw = Math.atan2(wx - lx, wz - lz);
  v.walkPitch = Math.atan2(ty - v.walkGY - 1.6, Math.hypot(lx - wx, lz - wz));
  document.querySelectorAll("#app > :not(#viewport)").forEach((e) => { e.style.display = "none"; });
  const card = document.createElement("div");
  card.style.cssText = "position:absolute;left:0;right:0;bottom:0;padding:18px 48px 22px;background:#141b3a;border-top:3px dashed #f6f1e7;display:flex;justify-content:space-between;align-items:baseline;z-index:99;color:#f6f1e7";
  card.innerHTML = `<b style="font:600 52px Fraunces,Georgia,serif">Grande Mosquée de Djenné</b><span style="font:500 28px 'DM Sans',sans-serif;color:#b9c0dc">Aflai · visite 3D et VR</span>`;
  document.querySelector("#app").append(card);
  await document.fonts.ready;
}, x, z, tx, ty, tz);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: out, type: "jpeg", quality: 84 });
await browser.close();
