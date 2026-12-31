import * as THREE from "three";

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
}

interface Look { tint: number; tile: number; bump: number; ground: boolean; tinted?: boolean }
const LOOKS: Record<Surface, Look> = {
  banco: { tint: 0xf6efe4, tile: 2.6, bump: 1, ground: false },
  interieur: { tint: 0xfbf6ec, tile: 2.6, bump: 0.8, ground: false },
  toit: { tint: 0xf4e4cc, tile: 3.2, bump: 1, ground: false },
  terre_cuite: { tint: 0xd98e62, tile: 1.6, bump: 0.5, ground: false },
  sol: { tint: 0xffffff, tile: 3.4, bump: 1, ground: true },
  salle: { tint: 0xf2e6d4, tile: 3, bump: 0.7, ground: true },
  bois: { tint: 0xa08c78, tile: 0.7, bump: 0.8, ground: false },
  ville: { tint: 0xffffff, tile: 3.1, bump: 1.1, ground: false, tinted: true },
  terrain: { tint: 0xffffff, tile: 4.2, bump: 1.2, ground: true, tinted: true },
};

export function loadTexture(loader: THREE.TextureLoader, url: string, srgb: boolean): Promise<THREE.Texture> {
  return loader.loadAsync(url).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = srgb ? 4 : 2;
    return t;
  });
}

export interface BancoMaps { bancoC: THREE.Texture; bancoN: THREE.Texture; solC: THREE.Texture; solN: THREE.Texture }

export function surfaceMaterial(kind: Surface, maps: BancoMaps, light: LightUniforms, toLocal: THREE.Matrix3, aisles: number[]): THREE.MeshStandardMaterial {
  // murs et piliers de la salle : clairs en bas, ocre au-dessus (1c6016dc)
  const look = LOOKS[kind], lime = kind === "interieur" || kind === "banco";
  const m = new THREE.MeshStandardMaterial({ color: look.tint, roughness: 0.96, metalness: 0, vertexColors: true });
  // les deux faces portent ombre : sinon le soleil fuit sous la toiture
  m.shadowSide = THREE.DoubleSide;
  m.name = `djenne-${kind}`;
  // les textures passent par des uniformes : à libérer avec la matière
  m.addEventListener("dispose", () => Object.values(maps).forEach((t: THREE.Texture) => t.dispose()));
  m.customProgramCacheKey = () => m.name;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, light, {
      tC: { value: look.ground ? maps.solC : maps.bancoC },
      tN: { value: look.ground ? maps.solN : maps.bancoN },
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
        uniform vec3 uSunW; uniform vec3 uSunCol; uniform float uAisles[10]; uniform sampler2D tGround;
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
        if (bW.x > 0.0) { cx = textureGrad(tC, bP.zy, dX.zy, dY.zy).rgb; nx = textureGrad(tN, bP.zy, dX.zy, dY.zy); }
        if (bW.y > 0.0) { cy = textureGrad(tC, bP.xz, dX.xz, dY.xz).rgb; ny = textureGrad(tN, bP.xz, dX.xz, dY.xz); }
        if (bW.z > 0.0) { cz = textureGrad(tC, bP.xy, dX.xy, dY.xy).rgb; nz = textureGrad(tN, bP.xy, dX.xy, dY.xy); }
        ${lime ? `
        // badigeon de chaux : il bouche les fissures jusqu'à l'imposte
        float lime = (1.0 - smoothstep(4.3, 5.6, vLP.y))${kind === "banco" ? " * (1.0 - smoothstep(0.03, 0.1, vColor.r * vColor.r)) * step(0.0, vLP.y)" : ""};
        vec3 paint = vec3(0.80, 0.735, 0.63);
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
        // variations larges : sans elles, la répétition de la tuile se voit
        float big = texture2D(tN, vec2(vLP.x + vLP.z * 0.7, vLP.y * 1.4 + vLP.z * 0.3) * 0.043).b
                  + texture2D(tN, vec2(vLP.z - vLP.x * 0.4, vLP.y + vLP.x * 0.5) * 0.017).b - 1.0;
        bC *= 1.0 + big * 0.2;
        ${kind === "banco" ? `
        // coulures de pluie sur les murs, pied de mur assombri par les éclaboussures
        float wall = 1.0 - bW.y;
        float run = texture2D(tN, vec2((vLP.x + vLP.z) * 0.21, vLP.y * 0.012)).b;
        bC *= 1.0 - wall * smoothstep(0.45, 0.72, run) * 0.1;
        bC *= mix(vec3(0.9, 0.87, 0.84), vec3(1.0), smoothstep(-0.1, 1.5, vLP.y + big * 1.2 + step(vLP.y, -0.2) * 3.0));` : ""}
        ${kind === "ville" ? `
        // coulures sous les gargouilles, pied de mur rongé et assombri
        float run = texture2D(tN, vec2((vLP.x + vLP.z) * 0.17, vLP.y * 0.02)).b;
        bC *= 1.0 - (1.0 - bW.y) * smoothstep(0.42, 0.7, run) * 0.16;
        bC *= mix(vec3(0.8, 0.76, 0.72), vec3(1.0), smoothstep(-3.0, -1.9, vLP.y + big * 1.3));` : ""}
        ${kind === "terrain" ? `
        // une seconde lecture, plus large, casse la répétition de la tuile
        vec3 wide = texture2D(tC, vec2(vLP.x * 0.8 - vLP.z * 0.6, vLP.x * 0.6 + vLP.z * 0.8) * 0.031).rgb;
        bC = mix(bC, wide, 0.25) * (1.0 + big * 0.35);
        // pied des murs, litière sous les arbres, sable tassé des passages
        vec3 use = texture2D(tGround, vLP.xz / 240.0 + 0.5).rgb;
        float crumbs = texture2D(tN, vLP.xz * 0.83).b;
        bC = mix(bC, vec3(0.2, 0.15, 0.09), (1.0 - use.g) * smoothstep(0.35, 0.7, crumbs + (1.0 - use.g) * 0.3) * 0.75);
        bC *= mix(vec3(1.0), vec3(1.1, 1.08, 1.05), 1.0 - use.b);
        float foot = use.r;` : ""}
        ${kind === "salle" ? `
        // nattes déroulées dans les allées (photo 1c6016dc)
        float mat0 = 9.0;
        for (int i = 0; i < 10; i++) mat0 = min(mat0, abs(vLP.z - uAisles[i]));
        float edge = 0.62 + 0.03 * sin(vLP.x * 1.7);
        float piece = step(0.02, abs(fract(vLP.x / 3.1) - 0.5) - 0.0);
        float onMat = (1.0 - smoothstep(edge - 0.02, edge, mat0)) * piece;
        float weave = 0.8 + 0.2 * sin(vLP.x * 210.0) * sin(vLP.z * 210.0);
        float id = floor(vLP.x / 3.1 + 0.5);
        vec3 matC = mix(vec3(0.26, 0.40, 0.66), vec3(0.62, 0.52, 0.38), step(0.5, fract(id * 0.618)));
        matC = mix(matC, matC * 2.1, step(0.75, fract(vLP.x * 1.3 + 0.25 * sin(vLP.z * 9.0))) * 0.6);
        bC = mix(bC, matC * weave * (0.85 + big), onMat * 0.92);` : ""}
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
        vec3 bounced = vColor.gba * vColor.gba * 0.5;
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
    Object.assign(sh.uniforms, { uSunCol: light.uSunCol, uNight: light.uNight, uTime: light.uTime, tSkin: { value: skins } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${leaf ? "uniform float uTime;" : "attribute vec3 skin; varying vec3 vSkin;"}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${leaf ? `
        // la brise : chaque rameau a son rythme
        vec3 at = (instanceMatrix * vec4(position, 1.0)).xyz;
        transformed += vec3(sin(uTime * 1.7 + at.x * 1.3 + at.y), 0.6 * sin(uTime * 2.3 + at.z * 1.7), cos(uTime * 1.4 + at.z + at.y * 1.2)) * 0.035 * smoothstep(2.0, 6.0, position.y);` : "vSkin = skin;"}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunCol; uniform float uNight;\n${leaf ? "" : "uniform mediump sampler2DArray tSkin; varying vec3 vSkin;"}`)
      .replace("#include <color_fragment>", `
        float open = vColor.a; diffuseColor.rgb *= vColor.rgb;
        ${leaf ? "float thin = 0.75;" : `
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
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * uSunCol * vec3(0.3, 0.26, 0.2) * open;
        #if NUM_DIR_LIGHTS > 0
          ${leaf ? "reflectedLight.directSpecular *= 0.0;" : ""}
          reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb${leaf ? " * vec3(1.25, 1.2, 0.45)" : ""}) * uSunCol * thin * max(dot(-normal, directionalLights[0].direction), 0.0);
        #endif`);
  };
  return m;
}
