// Chargement sur un réseau qui lâche : un petit serveur sert dist/ et sabote
// des réponses, puis on vérifie que la visite s'ouvre quand même.
// Usage : npm run build && node tools/net-check.mjs [dossier de captures]
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { brotliCompressSync, constants } from "node:zlib";
import puppeteer from "puppeteer-core";

const out = process.argv[2], TYPES = { html: "text/html", js: "text/javascript", css: "text/css", webp: "image/webp", glb: "model/gltf-binary", svg: "image/svg+xml", png: "image/png" };
let sabotage = () => null, log = [], packs = false, packed;
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname, file = `dist${path === "/" ? "/index.html" : path}`, name = path.split("/").pop();
  if (!existsSync(file)) { res.writeHead(404).end(); return; }
  const all = readFileSync(file), from = Number(/bytes=(\d+)-/.exec(req.headers.range ?? "")?.[1] ?? 0), pack = packs && !from && name === "mosquee.glb";
  const body = pack ? (packed ??= brotliCompressSync(all, { params: { [constants.BROTLI_PARAM_QUALITY]: 3 } })) : all.subarray(from);
  const nth = log.filter((l) => l.name === name).length + 1;
  log.push({ name, from });
  const bad = sabotage(name, nth);
  if (bad === "drop") { req.socket.destroy(); return; }
  if (typeof bad === "number" && bad >= 400) { res.writeHead(bad).end(); return; }
  res.writeHead(from ? 206 : 200, {
    "content-type": TYPES[file.split(".").pop()] ?? "application/octet-stream", "content-length": body.length, "cache-control": "no-store", etag: `${pack ? "W/" : ""}"${createHash("md5").update(all).digest("hex")}"`,
    ...(pack && { "content-encoding": "br" }),
    ...(from && { "content-range": `bytes ${from}-${all.length - 1}/${all.length}` }),
  });
  if (bad?.cut) { res.write(body.subarray(0, body.length * bad.cut), () => setTimeout(() => req.socket.destroy(), 150)); return; }
  if (bad?.hang) { res.write(body.subarray(0, body.length * bad.hang)); return; }
  res.end(body);
}).listen(0);
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}/?s=djenne&t=10&lang=fr`;

const CASES = {
  "réseau normal": { do: () => null },
  // une réponse 503 : le navigateur, lui, ne réessaie jamais
  "programme et style refusés deux fois": { do: (f, n) => (/^index-.*\.(js|css)$/.test(f) && n < 3 ? 503 : null), again: /^index-.*\.js$/ },
  "style en retard": { do: (f, n) => (/^index-.*\.css$/.test(f) && n < 4 ? 503 : null) },
  "modèle coupé trois fois": { do: (f, n) => (f === "mosquee.glb" && n < 4 ? { cut: 0.4 } : null), resume: "mosquee.glb" },
  // comme chez Vercel : compressé au premier envoi, brut pour la suite
  "modèle compressé puis coupé": { do: (f, n) => (f === "mosquee.glb" && n < 3 ? { cut: 0.5 } : null), resume: "mosquee.glb", packs: true },
  "serveur en panne un instant": { do: (f, n) => (f.endsWith(".webp") && n < 3 ? 503 : null) },
  "connexion muette": { do: (f, n) => (f === "sol_n.webp" && n < 2 ? { hang: 0.5 } : null), resume: "sol_n.webp", says: /reprendra/ },
  "modèle absent": { do: (f) => (f === "mosquee.glb" ? 404 : null), toast: /pas pu être chargé/ },
};
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--use-angle=gl-egl", "--mute-audio"],
});
let failed = 0;
for (const [name, c] of Object.entries(CASES)) {
  sabotage = c.do; log = []; packs = !!c.packs;
  const page = await browser.newPage(), crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  // les polices de Google n'ont rien à voir ici
  await page.setRequestInterception(true);
  page.on("request", (r) => (r.url().startsWith("http://127.0.0.1") || !r.url().startsWith("http") ? r.continue() : r.abort()));
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const t0 = Date.now(), why = [];
  void page.goto(url, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForSelector("#loading", { timeout: 20000 });
  if (c.says) {
    await page.waitForFunction((s) => new RegExp(s).test(document.querySelector("#loading-phrase")?.textContent ?? ""), { timeout: 25000 }, c.says.source).catch(() => why.push("aucun message d'attente"));
    if (out) await page.screenshot({ path: `${out}/attente.png` });
  }
  await page.waitForFunction(() => document.querySelector("#loading.done"), { timeout: 40000 }).catch(() => why.push("la visite ne s'ouvre pas"));
  const s = Date.now() - t0;
  const toast = await page.evaluate(() => document.querySelector("#toast").textContent);
  if (c.toast && !c.toast.test(toast)) why.push("l'erreur n'est pas dite");
  if (!c.toast && toast) why.push(`monument absent : ${toast}`);
  if (c.resume && !log.some((l) => l.name === c.resume && l.from > 0)) why.push("le fichier est repris de zéro");
  if (c.again && log.filter((l) => c.again.test(l.name)).length !== 3) why.push("nombre de demandes inattendu");
  const styled = await page.evaluate(() => getComputedStyle(document.querySelector("#loading")).position);
  if (styled === "static") why.push("le style manque");
  why.push(...crashes);
  console.log(`${why.length ? "✗" : "✓"} ${name} : ouverte en ${(s / 1000).toFixed(1)} s${why.length ? " — " + why.join(" ; ") : ""}`);
  failed += +!!why.length;
  await page.close();
}
await browser.close();
server.close(); server.closeAllConnections();
process.exitCode = failed ? 1 : 0;
