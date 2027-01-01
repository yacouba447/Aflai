import * as THREE from "three";
import type { SkyRig } from "../sky";
import { rng } from "./torons";

/** Bruit de Perlin en octaves, tuilable : R nappes, G filaments, B grain. */
function noiseTexture(): THREE.DataTexture {
  const S = 256, r = rng(2), out = new Uint8Array(S * S * 4);
  const layer = (fx: number, fy: number, oct: number, ch: number) => {
    const sum = new Float32Array(S * S);
    for (let o = 0, amp = 1; o < oct; o++, amp *= 0.52) {
      const nx = fx << o, ny = fy << o, grad = Float32Array.from({ length: nx * ny }, () => r() * 6.283);
      const dot = (i: number, j: number, x: number, y: number) => { const a = grad[(j % ny) * nx + (i % nx)]; return Math.cos(a) * x + Math.sin(a) * y; };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x / S) * nx, v = (y / S) * ny, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
        const p = a * a * a * (a * (a * 6 - 15) + 10), q = b * b * b * (b * (b * 6 - 15) + 10);
        const t = dot(i, j, a, b) * (1 - p) + dot(i + 1, j, a - 1, b) * p, w = dot(i, j + 1, a, b - 1) * (1 - p) + dot(i + 1, j + 1, a - 1, b - 1) * p;
        sum[y * S + x] += amp * (t * (1 - q) + w * q);
      }
    }
    for (let i = 0; i < S * S; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, 128 + sum[i] * 150));
  };
  layer(3, 3, 6, 0); layer(3, 9, 5, 1); layer(16, 16, 3, 2);
  const t = new THREE.DataTexture(out, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Ciel sahélien (63d797a4, 755c0870) : un bleu qui se creuse vers le zénith,
 * voilé de poussière à l'horizon, quelques nappes de petits nuages et des
 * filaments d'altitude. Dôme posé devant le ciel calculé, sans profondeur.
 */
export function buildClouds() {
  const uniforms = { tN: { value: noiseTexture() }, uDay: { value: 1 }, uTime: { value: 0 }, uSun: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: new THREE.Color(1, 1, 1) }, uDir: { value: new THREE.Vector3(0, 1, 0) } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD;
      void main() { vD = mat3(modelMatrix) * position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * vD, 1.0)).xyww; }`,
    fragmentShader: `uniform sampler2D tN; uniform float uDay, uTime; uniform vec3 uSun, uHaze, uDir; varying vec3 vD;
      float puff(vec2 uv) {
        float base = texture2D(tN, uv * 0.055 + uTime * 0.0003).r, body = texture2D(tN, uv * 0.21 + uTime * 0.0005).r;
        return base * 0.62 + body * 0.38;
      }
      void main() {
        vec3 d = normalize(vD);
        if (d.y < -0.12) discard;
        float up = max(d.y, 0.0);
        vec2 uv = d.xz / (up + 0.13);
        float n = puff(uv) + (texture2D(tN, uv * 0.9).b - 0.5) * 0.09;
        float body = smoothstep(0.535, 0.74, n);
        // côté soleil la nappe est plus mince : elle s'éclaire, l'autre s'ombre
        float lit = clamp(0.62 + (n - puff(uv + normalize(uDir.xz + 1e-4) * 0.35)) * 5.0, 0.0, 1.0);
        float veil = smoothstep(0.5, 0.82, texture2D(tN, vec2(uv.x * 0.05 + uv.y * 0.02, uv.y * 0.07) + uTime * 0.0002).g) * 0.34;
        float far = smoothstep(0.02, 0.26, up);
        float cloud = max(body * 0.9, veil) * far;
        float glow = pow(max(dot(d, uDir), 0.0), 6.0);
        float blue = smoothstep(0.05, 0.8, up) * 0.66 * (1.0 - glow * 0.6);
        vec3 white = uSun * mix(0.62, 1.12, max(lit, 1.0 - body)) * (1.0 + glow * 0.5);
        vec3 col = mix(vec3(0.1, 0.27, 0.6), white, cloud / max(max(blue, cloud), 1e-3));
        float a = max(blue, cloud), dust = exp(-up * 9.0);
        // la nuit, un indigo profond que la ville éclaircit à peine à l'horizon
        vec3 dark = mix(vec3(0.03, 0.036, 0.07), vec3(0.008, 0.012, 0.035), smoothstep(0.0, 0.6, up));
        gl_FragColor = vec4(mix(dark, col, uDay), mix(1.0, a, uDay));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // la brume de three.js s'ajoute après le rendu des couleurs : même ordre ici,
        // sinon une ligne sépare la plaine du ciel
        a = gl_FragColor.a;
        gl_FragColor = vec4(mix(gl_FragColor.rgb, uHaze, dust / max(max(a, dust), 1e-3)), max(a, dust));
      }`,
  });
  mat.addEventListener("dispose", () => uniforms.tN.value.dispose());
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -0.5;
  return {
    mesh,
    noise: uniforms.tN.value,
    tick: (dt: number) => { uniforms.uTime.value += dt; },
    onTime: (sky: SkyRig) => {
      uniforms.uDay.value = THREE.MathUtils.smoothstep(sky.sunDir.y, -0.16, 0.1);
      uniforms.uSun.value.copy(sky.sunColor).lerp(new THREE.Color(1, 1, 1), 0.45);
      uniforms.uDir.value.copy(sky.sunDir);
      uniforms.uHaze.value.copy(sky.haze).convertLinearToSRGB();
    },
  };
}
