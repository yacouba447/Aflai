// Modèle de Djenné, étape 1 : scripts Sculta → un GLB par partie.
// Usage : node tools/djenne/build.mjs [filtre]
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import parts from "./parts.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const cli = here("../../node_modules/.bin/sculta-3d");
mkdirSync(here("sculta"), { recursive: true });
mkdirSync(here("out"), { recursive: true });

const only = process.argv[2] && new RegExp(process.argv[2]);
const queue = Object.entries(parts).filter(([k]) => !only || only.test(k));
// parties disparues du générateur : on retire leurs fichiers générés
if (!only) for (const d of ["sculta", "out"]) for (const f of readdirSync(here(d))) {
  if (/\.(sculta|glb)$/.test(f) && !(f.replace(/\.\w+$/, "") in parts)) rmSync(here(`${d}/${f}`));
}
const run = (args) => new Promise((done) =>
  execFile(cli, args, { timeout: 60000, maxBuffer: 1e7 }, (err, out, stderr) => done({ err, log: out + stderr })));
let failed = 0, kept = 0;
async function worker() {
  for (let job; (job = queue.shift()); ) {
    const [name, code] = job;
    const src = here(`sculta/${name}.sculta`), glb = here(`out/${name}.glb`);
    // cache : script inchangé et GLB présent → rien à refaire
    if (existsSync(glb) && existsSync(src) && [0, 1, 2, 3, 4].some((k) => variant(code, k) === readFileSync(src, "utf8"))) { kept++; continue; }
    const t = Date.now();
    let ok = false, log = "";
    // --strict refuse un maillage qui se recoupe : on change la graine et on
    // adoucit le bruit avant d'abandonner.
    for (let k = 0; k < 5 && !ok; k++) {
      writeFileSync(src, variant(code, k));
      const r = await run(["eval", "--strict", "--out", glb, src]);
      log = r.log;
      const line = log.split("\n").find((l) => l.includes(`- ${name}:`));
      if (!r.err && line) {
        ok = true;
        console.log(`✓ ${name} ${((Date.now() - t) / 1000).toFixed(1)}s ${line.match(/F=\d+/)?.[0]}${k ? ` (essai ${k + 1})` : ""}`);
      }
    }
    if (!ok) { failed++; rmSync(src); console.error(`✗ ${name}\n${log.slice(0, 500)}`); }
  }
}
function variant(code, k) {
  if (!k) return code;
  return code.replace(/amount=([\d.]+)/, (_, a) => `amount=${(a * (1 - 0.18 * k)).toFixed(3)}`)
    .replace(/voxel_size=([\d.]+)/, (_, a) => `voxel_size=${(a * (1 + 0.05 * k)).toFixed(4)}`)
    .replace(/seed=(\d+)/, (_, a) => `seed=${+a + 100 * k}`);
}
await Promise.all([1, 2, 3, 4].map(worker));
if (kept) console.log(`${kept} partie(s) inchangée(s)`);
process.exit(failed ? 1 : 0);
