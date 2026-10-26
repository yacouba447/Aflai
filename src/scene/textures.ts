import * as THREE from "three";

/**
 * Outils de textures procédurales canvas partagés (mosquée + ville).
 * Tous les motifs sont dessinés via un repli (wrap) sur les bords pour un
 * tuilage invisible ; la carte de relief (bump) est dérivée de la
 * luminance du canvas couleur, contraste amplifié — c'est elle qui donne
 * le grain de banco sous lumière rasante, là où une simple couleur carte
 * laisse le mur « peint ».
 */

export type Wrap = (x: number, y: number, r: number, fn: (px: number, py: number) => void) => void;

/** Canvas S×S dessiné par draw(g, wr) — wr replie tout tracé débordant. */
export function seamlessCanvas(
  S: number,
  draw: (g: CanvasRenderingContext2D, wr: Wrap) => void
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const wr: Wrap = (x, y, r, fn) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox, py = y + oy;
      if (px + r < 0 || px - r > S || py + r < 0 || py - r > S) continue;
      fn(px, py);
    }
  };
  draw(g, wr);
  return c;
}

export function canvasTex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Carte de relief : luminance du canvas source recentrée sur 128 puis
 * amplifiée (amp) — plus clair = en saillie, plus sombre = en creux
 * (joints, fissures dessinés sombres sur la carte couleur ressortent
 * automatiquement en creux).
 */
export function bumpTex(src: HTMLCanvasElement, amp = 2.2): THREE.CanvasTexture {
  const S = src.width;
  const b = document.createElement("canvas");
  b.width = b.height = S;
  const g = b.getContext("2d")!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let l = (d[i] * 0.4 + d[i + 1] * 0.4 + d[i + 2] * 0.2 - 128) * amp;
    l = Math.max(-127, Math.min(127, l));
    d[i] = d[i + 1] = d[i + 2] = 128 + l;
  }
  g.putImageData(img, 0, 0);
  return canvasTex(b, false);
}
