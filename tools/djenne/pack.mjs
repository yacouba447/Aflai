// Modèle de Djenné, étape 3 : GLB quantifié et compressé (EXT_meshopt_compression).
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MeshoptEncoder } from "meshoptimizer";

await MeshoptEncoder.ready;
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const meta = JSON.parse(readFileSync(here("out/baked/meta.json"), "utf8"));
const raw = (n, ext, T) => { const b = readFileSync(here(`out/baked/${n}.${ext}`)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

const json = {
  asset: { version: "2.0", generator: "Aflai : Sculta + Cycles" },
  extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [],
};
const chunks = [];
let offset = 0, virtual = 0;
function view(data, count, stride, mode) {
  const enc = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode);
  json.bufferViews.push({
    buffer: 1, byteOffset: virtual, byteLength: count * stride,
    ...(mode === "ATTRIBUTES" ? { byteStride: stride, target: 34962 } : { target: 34963 }),
    extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: enc.length, byteStride: stride, count, mode } },
  });
  const pad = (4 - (enc.length % 4)) % 4;
  chunks.push(enc, new Uint8Array(pad));
  offset += enc.length + pad;
  virtual += count * stride + ((4 - ((count * stride) % 4)) % 4);
  return json.bufferViews.length - 1;
}
const acc = (a) => json.accessors.push(a) - 1;

for (const g of meta) {
  const pos = raw(g.name, "pos", Float32Array), nor = raw(g.name, "nor", Float32Array);
  const col = raw(g.name, "col", Uint8Array), idx = raw(g.name, "idx", Uint32Array);
  const [remap, n] = MeshoptEncoder.reorderMesh(idx, true, true);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const mid = lo.map((v, k) => (v + hi[k]) / 2), half = Math.max(...lo.map((v, k) => (hi[k] - v) / 2));
  const P = new Int16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4);
  const min = [1, 1, 1].map(() => 32767), max = min.map(() => -32767);
  for (let i = 0; i < g.vertices; i++) {
    const j = remap[i];
    if (j === 0xffffffff) continue;
    for (let k = 0; k < 3; k++) {
      const q = Math.round(((pos[i * 3 + k] - mid[k]) / half) * 32767);
      P[j * 4 + k] = q; min[k] = Math.min(min[k], q); max[k] = Math.max(max[k], q);
      N[j * 4 + k] = Math.round(nor[i * 3 + k] * 127);
    }
    C.set(col.subarray(i * 4, i * 4 + 4), j * 4);
  }
  const bytes = (a) => new Uint8Array(a.buffer);
  const attributes = {
    POSITION: acc({ bufferView: view(bytes(P), n, 8, "ATTRIBUTES"), componentType: 5122, normalized: true, count: n, type: "VEC3", min, max }),
    NORMAL: acc({ bufferView: view(bytes(N), n, 4, "ATTRIBUTES"), componentType: 5120, normalized: true, count: n, type: "VEC3" }),
    COLOR_0: acc({ bufferView: view(C, n, 4, "ATTRIBUTES"), componentType: 5121, normalized: true, count: n, type: "VEC4" }),
  };
  const indices = acc({ bufferView: view(bytes(idx), idx.length, 4, "TRIANGLES"), componentType: 5125, count: idx.length, type: "SCALAR" });
  let material = json.materials.findIndex((m) => m.name === g.material);
  if (material < 0) material = json.materials.push({ name: g.material }) - 1;
  json.meshes.push({ name: g.name, primitives: [{ attributes, indices, material }] });
  json.nodes.push({ name: g.name, mesh: json.meshes.length - 1, translation: mid, scale: [half, half, half] });
  json.scenes[0].nodes.push(json.nodes.length - 1);
}
json.buffers = [{ byteLength: offset }, { byteLength: virtual, extensions: { EXT_meshopt_compression: { fallback: true } } }];

let head = Buffer.from(JSON.stringify(json));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; };
const out = here("../../public/assets/djenne/mosquee.glb");
writeFileSync(out, Buffer.concat([u32(0x46546c67, 2, 28 + head.length + bin.length), u32(head.length, 0x4e4f534a), head, u32(bin.length, 0x004e4942), bin]));
console.log(`${out} : ${(statSync(out).size / 1e6).toFixed(2)} Mo, ${meta.reduce((s, g) => s + g.triangles, 0)} triangles`);
