import * as THREE from "three";
import { download } from "../../net";

/**
 * Matière « banco » : textures projetées selon les trois axes (aucun
 * dépliage UV, donc aucune couture ni étirement sur les formes sculptées) et
 * lumière indirecte cuite par sommet.
 *
 * COLOR_0 du modèle ne porte pas une couleur mais de la lumière (voir
 * tools/djenne/bake.py) : R = ciel visible, G/B/A = rebonds du soleil le
 * matin, à midi, l'après-midi. Racine carrée à l'encodage.
 */
export type Surface = "banco" | "interieur" | "toit" | "terre_cuite" | "sol" | "salle" | "bois" | "ville" | "terrain";

export interface LightUniforms {
  /** Poids des trois cuissons solaires pour l'heure courante. */
  uSunW: { value: THREE.Vector3 };
  /** Couleur × intensité du soleil (0 la nuit). */
  uSunCol: { value: THREE.Color };
  /** 0 le jour → 1 la nuit : lampes aux fenêtres. */
  uNight: { value: number };
  /** Secondes écoulées : brise dans les feuilles. */
  uTime: { value: number };
  /** Usure du sol (ground.ts) : R ombre portée au pied, V litière, B passage. */
  tGround: { value: THREE.Texture | null };
  /** Bruit large (clouds.ts) : taches, reprises d'enduit, coulures, cultures. */
  tNoise: { value: THREE.Texture | null };
}

interface Look { tint: number; tile: number; bump: number; ground: boolean; tinted?: boolean }
const LOOKS: Record<Surface, Look> = {
  banco: { tint: 0xf6efe4, tile: 2.6, bump: 1, ground: false },
  interieur: { tint: 0xfbf6ec, tile: 2.6, bump: 0.8, ground: false },
  toit: { tint: 0xf4e4cc, tile: 3.2, bump: 1, ground: false },
  terre_cuite: { tint: 0xd98e62, tile: 1.6, bump: 0.5, ground: false },
  sol: { tint: 0xffffff, tile: 3.4, bump: 1, ground: true },
  salle: { tint: 0xf2e6d4, tile: 3, bump: 0.7, ground: true },
  bois: { tint: 0x8a7d70, tile: 0.7, bump: 0.8, ground: false },
  ville: { tint: 0xffffff, tile: 3.1, bump: 1.1, ground: false, tinted: true },
  terrain: { tint: 0xffffff, tile: 4.2, bump: 1.2, ground: true, tinted: true },
};

export function loadTexture(loader: THREE.TextureLoader, url: string, srgb: boolean): Promise<THREE.Texture> {
  return download(url).then(async (blob) => {
    const local = URL.createObjectURL(blob), t = await loader.loadAsync(local).finally(() => URL.revokeObjectURL(local));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = srgb ? 4 : 2;
    return t;
  });
}

export interface BancoMaps { bancoC: THREE.Texture; bancoN: THREE.Texture; solC: THREE.Texture; solN: THREE.Texture }

export function surfaceMaterial(kind: Surface, maps: BancoMaps, light: LightUniforms, toLocal: THREE.Matrix3, aisles: number[]): THREE.MeshStandardMaterial {
  // murs et piliers de la salle : clairs en bas, ocre au-dessus (1c6016dc)
  const look = LOOKS[kind], terrace = kind === "sol", lime = kind === "interieur" || kind === "banco", walls = kind === "banco" || kind === "ville" || terrace;
  const m = new THREE.MeshStandardMaterial({ color: look.tint, roughness: 0.96, metalness: 0, vertexColors: true });
  // les deux faces portent ombre : sinon le soleil fuit sous la toiture
  m.shadowSide = THREE.DoubleSide;
  m.name = `djenne-${kind}`;
  // les textures passent par des uniformes : à libérer avec la matière
  m.addEventListener("dispose", () => Object.values(maps).forEach((t: THREE.Texture) => t.dispose()));
  m.customProgramCacheKey = () => m.name;
  // le flanc de la terrasse est un mur : même enduit que le parapet
  const wallC = terrace ? "tCw" : "tC", wallN = terrace ? "tNw" : "tN";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, light, {
      tC: { value: look.ground ? maps.solC : maps.bancoC },
      tN: { value: look.ground ? maps.solN : maps.bancoN },
      ...(terrace && { tCw: { value: maps.bancoC }, tNw: { value: maps.bancoN } }),
      uToLocal: { value: toLocal },
      uTile: { value: 1 / look.tile },
      uBump: { value: look.bump },
      uAisles: { value: aisles },
    });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat3 uToLocal;\nvarying vec3 vLP;\nvarying vec3 vLN;" + (look.tinted ? "\nattribute vec3 tint;\nvarying vec3 vTint;" : ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vLP = uToLocal * (modelMatrix * vec4(position, 1.0)).xyz;
        vLN = uToLocal * (mat3(modelMatrix) * objectNormal);${look.tinted ? "vTint = tint;" : ""}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D tC; uniform sampler2D tN;
        uniform mat3 uToLocal; uniform float uTile; uniform float uBump;
        uniform vec3 uSunW; uniform vec3 uSunCol; uniform float uAisles[10]; uniform sampler2D tGround; uniform sampler2D tNoise;${terrace ? " uniform sampler2D tCw; uniform sampler2D tNw;" : ""}
        varying vec3 vLP; varying vec3 vLN; ${look.tinted ? "varying vec3 vTint;" : ""}`)
      .replace("#include <map_fragment>", `
        vec3 bN = normalize(vLN);
        vec3 bW = max(pow(abs(bN), vec3(4.0)) - 0.09, 0.0); bW /= bW.x + bW.y + bW.z;
        vec3 bP = vLP * uTile;
        vec3 dX = dFdx(bP), dY = dFdy(bP);
        // deux murs qui se font face ne portent pas les mêmes fissures
        vec3 side = step(0.0, bN);
        bP += vec3(0.37, 0.61, 0.23) * (side.x + side.y * 0.7 + side.z * 1.9);
        // la plupart des pixels ne regardent qu'un axe : on ne lit que celui-là
        vec3 cx = vec3(0.0), cy = vec3(0.0), cz = vec3(0.0);
        vec4 nx = vec4(0.5), ny = vec4(0.5), nz = vec4(0.5);
        if (bW.x > 0.0) { cx = textureGrad(${wallC}, bP.zy, dX.zy, dY.zy).rgb; nx = textureGrad(${wallN}, bP.zy, dX.zy, dY.zy); }
        if (bW.y > 0.0) { cy = textureGrad(tC, bP.xz, dX.xz, dY.xz).rgb; ny = textureGrad(tN, bP.xz, dX.xz, dY.xz); }
        if (bW.z > 0.0) { cz = textureGrad(${wallC}, bP.xy, dX.xy, dY.xy).rgb; nz = textureGrad(${wallN}, bP.xy, dX.xy, dY.xy); }
        ${lime ? `
        // badigeon de chaux : il bouche les fissures jusqu'à l'imposte
        float lime = (1.0 - smoothstep(4.3, 5.6, vLP.y))${kind === "banco" ? " * (1.0 - smoothstep(0.03, 0.1, vColor.r * vColor.r)) * step(0.0, vLP.y)" : ""};
        vec3 paint = vec3(0.82, 0.725, 0.565);
        cx = mix(cx, paint * (0.86 + 0.2 * dot(cx, vec3(0.75))), lime * 0.88); cy = mix(cy, paint * (0.86 + 0.2 * dot(cy, vec3(0.75))), lime * 0.88); cz = mix(cz, paint * (0.86 + 0.2 * dot(cz, vec3(0.75))), lime * 0.88);
        nx = mix(nx, vec4(0.5), lime * 0.6); ny = mix(ny, vec4(0.5), lime * 0.6); nz = mix(nz, vec4(0.5), lime * 0.6);` : ""}
        vec3 bC = cx * bW.x + cy * bW.y + cz * bW.z;
        // le nez au mur, une seconde lecture bien plus fine prend le relais
        float close = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));
        if (close > 0.0) {
          bool ax = bW.x > bW.y && bW.x > bW.z, ay = !ax && bW.y > bW.z;
          vec4 fine = textureGrad(tN, (ax ? bP.zy : ay ? bP.xz : bP.xy) * 4.7 + 0.37, (ax ? dX.zy : ay ? dX.xz : dX.xy) * 4.7, (ax ? dY.zy : ay ? dY.xz : dY.xy) * 4.7);
          vec2 tilt = (fine.xy - 0.5) * 0.6 * close;
          nx.xy += tilt; ny.xy += tilt; nz.xy += tilt;
          bC *= 1.0 + (fine.b - 0.5) * 0.45 * close;
        }
        ${kind === "bois" ? "bC = mix(bC, vec3(dot(bC, vec3(0.33))), 0.45);" : ""}
        // variations larges : sans elles, la répétition de la tuile se voit
        vec2 wide = bN.y > 0.7 ? vLP.xz : vec2(vLP.x + vLP.z * 0.7, vLP.y * 1.3 + vLP.z * 0.3);
        vec4 m1 = texture2D(tNoise, wide * 0.027), m2 = texture2D(tNoise, wide.yx * 0.11 + 0.3);
        float big = (m1.r - 0.5) * 1.1 + (m2.r - 0.5) * 0.9, wall = 1.0 - smoothstep(0.35, 0.75, bN.y);
        bC *= 1.0 + big * 0.24;
        ${terrace ? "bC *= mix(vec3(1.0), vec3(0.9, 0.83, 0.74), wall);" : ""}
        ${walls ? `
        // crépi frais, ocre ; crépi lavé, gris. Les reprises ont un bord net (acf02dd6)
        bC *= mix(vec3(0.95, 0.965, 0.99), vec3(1.05, 0.99, 0.89), smoothstep(0.34, 0.66, m1.g));
        float mend = smoothstep(0.585, 0.61, m2.g * 0.7 + m1.r * 0.3 + (m2.b - 0.5) * 0.12);
        bC *= 1.0 - mend * ${kind === "ville" ? "0.15" : "0.07"};
        // coulures grises laissées par la pluie, sous les crêtes et les torons
        float run = texture2D(tNoise, vec2((vLP.x + vLP.z) * 0.23, vLP.y * 0.011 + 0.2)).r;
        bC *= mix(vec3(1.0), vec3(0.74, 0.75, 0.78), wall * smoothstep(0.52, 0.8, run) * ${kind === "ville" ? "0.85" : "0.6"});
        // pied de mur : éclaboussures, puis la terre du sol qui remonte
        float base = vLP.y + big * 0.6 ${kind === "ville" ? "+ 3.0" : "+ 3.0 * step(vLP.y, -0.12) + 9.0 * step(-0.12, vLP.y) * step(0.0, max(abs(vLP.x) - 30.0, vLP.z - 29.0))"};
        bC *= mix(vec3(0.8, 0.76, 0.72), vec3(1.0), smoothstep(-0.1, 1.3, base));
        bC = mix(vec3(0.5, 0.34, 0.215), bC, smoothstep(-0.12, 0.34, base) * 0.6 + 0.4);` : ""}
        ${kind === "ville" ? `
        // terrasses : terre tassée, plus grise, tachée par l'eau qui stagne
        bC = mix(bC * vec3(0.8, 0.78, 0.77) * (1.0 - 0.3 * smoothstep(0.52, 0.64, m2.r)), bC, wall);` : ""}
        ${kind === "terrain" ? `
        // sable meuble clair, terre tassée plus rouge
        float loose = smoothstep(0.4, 0.64, m2.r * 0.55 + m1.g * 0.45 + (m2.b - 0.5) * 0.25);
        bC *= mix(vec3(0.84, 0.78, 0.74), vec3(1.07, 1.06, 1.05), loose);
        // pied des murs, litière sous les arbres, sable tassé des passages
        vec3 use = max(texture2D(tGround, vLP.xz / 240.0 + 0.5).rgb, vec3(step(119.0, max(abs(vLP.x), abs(vLP.z)))));
        float crumbs = texture2D(tN, vLP.xz * 0.83).b;
        bC = mix(bC, vec3(0.2, 0.15, 0.09), (1.0 - use.g) * smoothstep(0.35, 0.7, crumbs + (1.0 - use.g) * 0.3) * 0.75);
        bC *= mix(vec3(1.0), vec3(1.1, 1.08, 1.05), 1.0 - use.b);
        float foot = use.r;
        // la plaine du Bani : chaumes, bourgoutières, bosquets, bras d'eau (3da166f2)
        float rad = length(vLP.xz), plain = smoothstep(228.0, 275.0, rad + (m1.r - 0.5) * 90.0);
        if (plain > 0.0) {
          vec4 f1 = texture2D(tNoise, vLP.xz * 0.00061), f2 = texture2D(tNoise, vLP.zx * 0.0037 + 0.4);
          vec3 field = mix(vec3(0.50, 0.38, 0.23), vec3(0.30, 0.29, 0.13), smoothstep(0.44, 0.58, f1.g * 0.6 + f2.r * 0.4));
          field = mix(field, vec3(0.085, 0.10, 0.045), smoothstep(0.6, 0.68, f2.b * 0.5 + f2.r * 0.3 + f1.r * 0.2));
          float wet = smoothstep(0.55, 0.566, f1.r + (f2.r - 0.5) * 0.06) * smoothstep(340.0, 460.0, rad);
          bC = mix(bC, mix(field * (0.85 + 0.5 * f2.r), vec3(0.34, 0.40, 0.45), wet), plain);
        }` : ""}
        ${kind === "salle" ? `
        // nattes déroulées dans les allées (photo 1c6016dc)
        float mat0 = 9.0;
        for (int i = 0; i < 10; i++) mat0 = min(mat0, abs(vLP.z - uAisles[i]));
        float edge = 0.62 + 0.03 * sin(vLP.x * 1.7);
        float along = abs(fract(vLP.x / 2.1) - 0.5), onMat = (1.0 - smoothstep(edge - 0.012, edge, mat0)) * step(0.008, 0.5 - along);
        float id = floor(vLP.x / 2.1), pick = fract(id * 0.618), fade = 1.0 / (1.0 + length(vViewPosition) * 0.25);
        // tapis usés : champ bleu, bordure, rayures tissées ; quelques nattes de paille
        vec3 matC = pick < 0.68 ? mix(vec3(0.05, 0.10, 0.25), vec3(0.11, 0.17, 0.33), fract(id * 0.37)) : vec3(0.36, 0.27, 0.16);
        float rim = min(edge - mat0, (0.5 - along) * 2.1);
        matC *= 1.0 + 1.3 * smoothstep(0.05, 0.058, rim) * (1.0 - smoothstep(0.085, 0.093, rim));
        float bars = smoothstep(0.15, 0.4, sin(along * 2.1 * 21.0) * sin(along * 2.1 * 6.7 + 1.0)) * step(0.13, rim);
        matC = mix(matC, pick < 0.68 ? vec3(0.19, 0.25, 0.36) : vec3(0.22, 0.10, 0.06), bars * 0.5);
        matC *= 1.0 + 0.25 * sin(vLP.x * 420.0) * sin(vLP.z * 420.0) * fade;
        matC = mix(matC, vec3(0.34, 0.26, 0.18), 0.22 + 0.5 * smoothstep(0.45, 0.75, m2.r)); // poussière des pas
        bC = mix(bC, matC, onMat * 0.95);` : ""}
        diffuseColor.rgb *= bC${look.tinted ? " * vTint" : ""};`)
      // vColor porte la lumière cuite : elle ne teinte pas la matière
      .replace("#include <color_fragment>", "")
      .replace("#include <normal_fragment_maps>", `
        vec3 tx = vec3((nx.xy * 2.0 - 1.0) * uBump, 1.0), ty = vec3((ny.xy * 2.0 - 1.0) * uBump, 1.0), tz = vec3((nz.xy * 2.0 - 1.0) * uBump, 1.0);
        vec3 lN = normalize(
          vec3(bN.x, bN.y + tx.y, bN.z + tx.x) * bW.x +
          vec3(bN.x + ty.x, bN.y, bN.z + ty.y) * bW.y +
          vec3(bN.x + tz.x, bN.y + tz.y, bN.z) * bW.z);
        // creux de la matière : léger ombrage propre
        float cav = nx.b * bW.x + ny.b * bW.y + nz.b * bW.z;
        normal = normalize((viewMatrix * vec4(lN * uToLocal, 0.0)).xyz);`)
      .replace("#include <aomap_fragment>", `
        // ombres profondes relevées comme le fait l'œil, sans toucher au plein air
        float sky = vColor.r * vColor.r;
        sky = max(sky < 0.16 ? 0.16 * pow(sky / 0.16, 0.4) : sky, 0.02);
        sky *= 1.0 + 0.3 * (1.0 - smoothstep(0.35, 0.95, sky)); // rebonds du sol clair
        vec3 bounced = vColor.gba * vColor.gba * ${kind === "bois" ? "0.25" : "0.5"};
        float small = (0.66 + 0.6 * cav)${kind === "terrain" ? " * foot" : ""};
        reflectedLight.indirectDiffuse *= sky * small * mix(vec3(1.05, 1.0, 0.9), vec3(1.0), clamp(sky * 1.6, 0.0, 1.0));
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * uSunCol * vec3(1.08, 1.0, 0.86) * dot(bounced, uSunW) * small;
        ${lime ? `// murs clairs face à face : la lumière du sol s'y renvoie, et s'y réchauffe
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.5, 1.34, 1.1), lime);` : ""}
        // la lune ne porte pas d'ombre : sous un toit, on la retire
        float roof = 1.0 - smoothstep(0.02, 0.25, vColor.r * vColor.r);
        #if NUM_DIR_LIGHTS > 1
          reflectedLight.directDiffuse -= roof * BRDF_Lambert(diffuseColor.rgb) * directionalLights[1].color * max(dot(normal, directionalLights[1].direction), 0.0);
        #endif
        reflectedLight.directSpecular *= 1.0 - roof;
        reflectedLight.directDiffuse *= 0.72 + 0.48 * cav;`);
  };
  return m;
}

/**
 * Matière mate du décor (bois, toiles, denrées, feuillages) : couleur par
 * sommet × peau (skins.ts), relief tiré de la peau, et lumière renvoyée par
 * le sol clair, sans quoi tout contre-jour tourne au noir. Une étoffe ou une
 * feuille laisse passer le soleil. L'alpha des sommets dit la part de ciel
 * reçue ; pour les boiseries (`lamps`), 0 = une lampe, allumée la nuit.
 */
export function propMaterial(light: LightUniforms, skins: THREE.Texture | null, o: THREE.MeshStandardMaterialParameters = {}, lamps = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, ...o }), leaf = !skins;
  m.customProgramCacheKey = () => `djenne-mat-${lamps}-${leaf}`;
  if (skins) m.addEventListener("dispose", () => skins.dispose());
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSunCol: light.uSunCol, uSunW: light.uSunW, uNight: light.uNight, uTime: light.uTime, tSkin: { value: skins } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${leaf ? "uniform float uTime;" : "attribute vec3 skin; varying vec3 vSkin;"}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${leaf ? `
        // la brise : chaque rameau a son rythme
        vec3 at = (instanceMatrix * vec4(position, 1.0)).xyz;
        transformed += vec3(sin(uTime * 1.7 + at.x * 1.3 + at.y), 0.6 * sin(uTime * 2.3 + at.z * 1.7), cos(uTime * 1.4 + at.z + at.y * 1.2)) * 0.035 * smoothstep(2.0, 6.0, position.y);` : "vSkin = skin;"}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunCol, uSunW; uniform float uNight;\n${leaf ? "" : "uniform mediump sampler2DArray tSkin; varying vec3 vSkin;"}`)
      .replace("#include <color_fragment>", `
        float open = vColor.a; diffuseColor.rgb *= vColor.rgb;
        ${leaf ? `float thin = 0.75;
        // au loin, la moyenne des feuilles et du vide viderait l'arbre et le noircirait
        vec2 px = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * 512.0;
        diffuseColor.rgb /= clamp(diffuseColor.a, 0.25, 1.0);
        diffuseColor.a *= 1.0 + 0.32 * max(0.0, log2(max(px.x, px.y)));` : `
        float layer = floor(vSkin.z + 0.5), thin = layer == 3.0 || layer > 6.5 ? 0.5 : 0.0;
        vec3 skinC = texture(tSkin, vec3(vSkin.xy, layer)).rgb;
        diffuseColor.rgb *= skinC * 1.68;`}
        ${lamps ? "float lamp = 1.0 - open; open = 1.0;" : ""}`)
      .replace("#include <normal_fragment_begin>", leaf ? "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;" : "#include <normal_fragment_begin>")
      .replace("#include <normal_fragment_maps>", leaf ? "" : `
        // relief : la pente de la peau incline la normale (Mikkelsen)
        vec3 pX = dFdx(vViewPosition), pY = dFdy(vViewPosition), rX = cross(pY, normal), rY = cross(normal, pX);
        float det = dot(pX, rX) * faceDirection, amp = 0.006 * sign(det) * (1.0 - smoothstep(3.0, 14.0, length(vViewPosition)));
        normal = normalize(abs(det) * normal + amp * (dFdx(skinC.g) * rX + dFdy(skinC.g) * rY));`)
      .replace("#include <emissivemap_fragment>", lamps ? "totalEmissiveRadiance += lamp * uNight * vec3(1.0, 0.42, 0.11);" : "")
      .replace("#include <aomap_fragment>", `
        reflectedLight.indirectDiffuse *= open;
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * uSunCol * (uSunW.x + uSunW.y + uSunW.z) * vec3(0.3, 0.26, 0.2) * open;
        #if NUM_DIR_LIGHTS > 0
          ${leaf ? "reflectedLight.directSpecular *= 0.0;" : ""}
          reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb${leaf ? " * vec3(1.25, 1.2, 0.45)" : ""}) * uSunCol * thin * max(dot(-normal, directionalLights[0].direction), 0.0);
        #endif`);
  };
  return m;
}
