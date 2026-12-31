import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/**
 * Lit `mosquee.glb` tel que l'écrit tools/djenne/pack.mjs, et rien d'autre.
 * Le fichier reste un glTF standard (ouvrable dans Blender), mais le chargeur
 * générique de three.js pèserait ~15 Ko compressés pour ce seul usage.
 */
interface Gltf {
  nodes: { name: string; mesh: number; translation: [number, number, number]; scale: [number, number, number] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[];
  materials: { name: string }[];
  accessors: { bufferView: number }[];
  bufferViews: { extensions: { EXT_meshopt_compression: { count: number; byteStride: number; mode: string; byteOffset: number; byteLength: number } } }[];
}

export async function loadModel(url: string): Promise<{ mesh: THREE.Mesh; material: string }[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} : ${res.status}`);
  const [buf] = await Promise.all([res.arrayBuffer(), MeshoptDecoder.ready]);
  const head = new DataView(buf);
  if (head.byteLength < 28 || head.getUint32(0, true) !== 0x46546c67) throw new Error(`${url} : fichier GLB invalide`);
  const size = head.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, size))) as Gltf;
  const bin = 28 + size;

  const read = (accessor: number) => {
    const x = doc.bufferViews[doc.accessors[accessor].bufferView].extensions.EXT_meshopt_compression;
    const out = new Uint8Array(x.count * x.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(buf, bin + x.byteOffset, x.byteLength), x.mode);
    return out.buffer;
  };

  return doc.nodes.map((n) => {
    const p = doc.meshes[n.mesh].primitives[0];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Int16Array(read(p.attributes.POSITION)), 4, true));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(read(p.attributes.NORMAL)), 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(read(p.attributes.COLOR_0)), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(read(p.indices)), 1));
    const mesh = new THREE.Mesh(g);
    mesh.name = n.name;
    mesh.position.set(...n.translation);
    mesh.scale.set(...n.scale);
    return { mesh, material: doc.materials[p.material].name };
  });
}
