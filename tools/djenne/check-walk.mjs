// Contrôle sans navigateur de la visite à pied de Djenné :
//  1. chaque chemin de la visite guidée passe sans toucher un mur ;
//  2. depuis la place, on peut rejoindre la salle, la cour et la terrasse ;
//  3. les galeries et l'intérieur des murs restent inaccessibles.
// Usage : node tools/djenne/check-walk.mjs
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { CatmullRomCurve3, Vector3 } from "three";

const root = fileURLToPath(new URL("../../src/", import.meta.url));
const { outputFiles } = buildSync({
  stdin: { contents: `export { djenneWalk, indoors } from "./scene/djenne/walk"; export { TOURS } from "./content/tours";`, resolveDir: root, loader: "ts" },
  bundle: true, format: "esm", write: false,
});
const { djenneWalk: w, indoors, TOURS } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));
const free = (x, z) => { const [a, b] = w.unstick(x, z); return a === x && b === z; };
let bad = 0;
const check = (ok, msg) => { console.log(ok ? "✓" : "✗", msg); if (!ok) bad++; };

let prev = null;
for (const [i, st] of TOURS.djenne.stations.entries()) {
  if (!st.walk) continue;
  const c = new CatmullRomCurve3(st.walk.path.map(([x, z]) => new Vector3(x, 0, z)), false, "centripetal");
  const n = Math.ceil(c.getLength() / 0.1), hits = [];
  let step = 0, y = null;
  for (let k = 0; k <= n; k++) {
    const p = c.getPointAt(k / n), g = w.groundY(p.x, p.z);
    if (!free(p.x, p.z)) hits.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    if (y !== null) step = Math.max(step, Math.abs(g - y));
    y = g;
  }
  // au-delà de 26 m, la visite coupe par un fondu (viewer.walkAlong)
  const jump = prev ? Math.hypot(prev[0] - st.walk.path[0][0], prev[1] - st.walk.path[0][1]) : 0;
  const joined = jump < 0.01 || jump > 26;
  prev = st.walk.path.at(-1);
  check(!hits.length && joined && step < 0.12, `${i + 1} ${st.poi} : ${c.getLength().toFixed(0)} m, marche max ${step.toFixed(2)} m${joined ? "" : ", chemin discontinu"}${hits.length ? ` ; touche en ${hits[0]} … ${hits.at(-1)} (${hits.length})` : ""}`);
}

// inondation depuis la place, au pas de 25 cm
const R = 60, S = 0.25, N = (2 * R) / S + 1, seen = new Uint8Array(N * N), id = (x, z) => Math.round((x + R) / S) + N * Math.round((z + R) / S);
const queue = [[0, 58]];
seen[id(0, 58)] = 1;
while (queue.length) {
  const [x, z] = queue.pop();
  for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
    const a = x + dx, b = z + dz;
    if (Math.abs(a) > R || Math.abs(b) > R || seen[id(a, b)] || !free(a, b)) continue;
    // une marche de plus de 60 cm ne se franchit pas à pied
    if (Math.abs(w.groundY(a, b) - w.groundY(x, z)) > 0.6) { seen[id(a, b)] |= 2; continue; }
    seen[id(a, b)] = 1;
    queue.push([a, b]);
  }
}
const at = (x, z) => seen[id(x, z)] === 1;
check(at(3.5, 36), "la terrasse est accessible");
check(at(0.5, 12.75) && indoors(0.5, 12.75) === 1, "la salle est accessible");
check(at(-3, -19), "la cour est accessible");
check(!at(6, -28.9) && !at(20.1, -14), "les galeries restent fermées");
process.exit(bad ? 1 : 0);
