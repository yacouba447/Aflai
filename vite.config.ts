import { defineConfig, type Plugin } from "vite";

/**
 * Budget JavaScript (CONTRIBUTING §1.2). three.js embarque le GLSL de tous
 * ses matériaux ; on vide, à la compilation seulement, ceux que le site
 * n'emploie pas. En ajouter un à la scène (phong, toon, squelette, morphing,
 * transmission, plans de coupe…) demande de le retirer de cette liste : sinon il s'afficherait
 * en erreur, et uniquement dans la version compilée.
 */
const UNUSED = [
  ..."background cube equirect linedashed meshlambert meshmatcap meshnormal meshphong meshtoon backgroundCube distanceRGBA"
    .split(" ").flatMap((n) => [`${n}_vert`, `${n}_frag`]),
  ..."transmission_fragment transmission_pars_fragment iridescence_pars_fragment clearcoat_pars_fragment clearcoat_normal_fragment_begin clearcoat_normal_fragment_maps morphnormal_vertex morphtarget_pars_vertex morphtarget_vertex morphcolor_vertex morphinstance_vertex skinbase_vertex skinning_pars_vertex skinning_vertex skinnormal_vertex displacementmap_pars_vertex displacementmap_vertex gradientmap_pars_fragment lights_toon_fragment lights_toon_pars_fragment lights_phong_fragment lights_phong_pars_fragment lights_lambert_fragment lights_lambert_pars_fragment envmap_physical_pars_fragment clipping_planes_fragment clipping_planes_pars_fragment clipping_planes_pars_vertex clipping_planes_vertex logdepthbuf_fragment logdepthbuf_pars_fragment logdepthbuf_pars_vertex logdepthbuf_vertex batching_pars_vertex batching_vertex alphahash_fragment alphahash_pars_fragment"
    .split(" "),
];

function trimShaders(): Plugin {
  return {
    name: "aflai-glsl",
    apply: "build",
    transform(code, id) {
      if (id.endsWith("three/build/three.module.js")) {
        for (const name of UNUSED) {
          const local = code.match(new RegExp(`\\b${name}: ([\\w$]+)`))?.[1] ?? name;
          const at = code.search(new RegExp(`(var|const) ${local.replace("$", "\\$")} = "`));
          if (at < 0) this.error(`GLSL « ${name} » introuvable : three.js a changé, revoir UNUSED`);
          const from = code.indexOf('"', at), to = code.indexOf('";', from);
          code = code.slice(0, from) + '"' + code.slice(to);
        }
        return { code, map: null };
      }
      // nos propres shaders : retraits et lignes de commentaire
      if (/src\/scene\/.*\.ts$/.test(id)) {
        return { code: code.replace(/`[^`]*(?:gl_FragColor|varying|vLP|vec3|transformed)[^`]*`/g, (s) => s.replace(/\n\s+/g, "\n").replace(/\n\/\/[^\n]*/g, "")), map: null };
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [trimShaders()],
  server: { host: true, port: 5173 },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
