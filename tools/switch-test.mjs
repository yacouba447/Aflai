// Test de basculement de site via la chip (djenne → tombouctou → djenne).
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("[console:error]", m.text()); });

await page.goto("http://localhost:5174/?t=11", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 60000 });
await new Promise(r => setTimeout(r, 3000));

// ouvrir la chip
await page.click("#site-chip");
await new Promise(r => setTimeout(r, 300));
await page.screenshot({ path: "/tmp/opencode/switch-menu.png" });

// choisir Tombouctou
await page.evaluate(() => {
  const items = [...document.querySelectorAll(".site-item")];
  const t = items.find((b) => /Sankor/i.test(b.textContent));
  t?.click();
});
await new Promise(r => setTimeout(r, 5000));
await page.screenshot({ path: "/tmp/opencode/switch-to-tombouctou.png" });

// retour Djenné
await page.click("#site-chip");
await new Promise(r => setTimeout(r, 300));
await page.evaluate(() => {
  const items = [...document.querySelectorAll(".site-item")];
  const t = items.find((b) => /Djenn/i.test(b.textContent));
  t?.click();
});
await new Promise(r => setTimeout(r, 5000));
await page.screenshot({ path: "/tmp/opencode/switch-back-djenne.png" });
console.log("OK");
await browser.close();
