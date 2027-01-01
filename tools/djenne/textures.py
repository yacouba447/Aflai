"""Textures PBR du banco, synthétisées (bruit spectral + brins de paille).

Aucune photo ni image générée par IA : du calcul seulement, tuilable.
Usage : blender -b -P tools/djenne/textures.py -- <dossier de sortie> [banco|sol]
"""
import sys
import numpy as np
import bpy

OUT, *ONLY = sys.argv[sys.argv.index("--") + 1:]
S = 1024
rng = np.random.default_rng(1907)
FY, FX = np.meshgrid(np.fft.fftfreq(S) * S, np.fft.fftfreq(S) * S, indexing="ij")
F = np.hypot(FX, FY)


def noise(lo, hi, slope=1.0, ax=1.0, ay=1.0):
    """Bruit gaussien tuilable, passe-bande [lo, hi] cycles/tuile."""
    f = np.hypot(FX * ax, FY * ay)
    amp = np.where((f >= lo) & (f <= hi), 1.0 / np.maximum(f, 1) ** slope, 0)
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((S, S))) * amp).real
    return n / n.std()


def blur(a, r):
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-((F * r / S) ** 2) * 20)).real


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def straw(count, lmin, lmax, width):
    """Brins de paille : segments courbes tracés avec repli aux bords."""
    m = np.zeros((S, S))
    for _ in range(count):
        x, y = rng.uniform(0, S, 2)
        a, bend = rng.uniform(0, np.pi), rng.normal(0, 0.012)
        for _ in range(int(rng.uniform(lmin, lmax))):
            m[int(y) % S, int(x) % S] = 1
            if width > 1:
                m[int(y + 1) % S, int(x) % S] = 1
            x, y, a = x + np.cos(a), y + np.sin(a), a + bend
    return m


def cracks(cells, w, warp=9):
    """Craquelures de séchage : arêtes d'un Voronoï tuilable déformé."""
    wx, wy = noise(3, 40, 1.4) * warp, noise(3, 40, 1.4) * warp
    yy, xx = np.mgrid[0:S, 0:S]
    d1 = np.full((S, S), 1e9)
    d2 = d1.copy()
    # un point ne compte que dans son voisinage : fenêtre repliée aux bords
    n = round(np.sqrt(cells))
    R = min(S // 2, int(S / n * 2.3 + warp * 3))
    off = np.arange(-R, R)
    # une graine par case, décalée : mailles irrégulières mais sans trou
    for px, py in ((np.array(ij) + rng.uniform(0.02, 0.98, 2)) * S / n for ij in np.ndindex(n, n)):
        at = np.ix_((int(py) + off) % S, (int(px) + off) % S)
        dx, dy = np.abs(xx[at] + wx[at] - px) % S, np.abs(yy[at] + wy[at] - py) % S
        d = np.hypot(np.minimum(dx, S - dx), np.minimum(dy, S - dy))
        a, b = d1[at], d2[at]
        d2[at] = np.where(d < a, a, np.minimum(b, d))
        d1[at] = np.minimum(a, d)
    return 1 - smooth(d2 - d1, 0, w)


def stamp(count, length, width):
    """Empreintes : ovales allongés, orientés au hasard, au bord adouci."""
    m = np.zeros((S, S))
    R = int(length)
    oy, ox = np.mgrid[-R:R, -R:R]
    for _ in range(count):
        cx, cy, a, k = *rng.uniform(0, S, 2).astype(int), rng.uniform(0, np.pi), rng.uniform(0.75, 1.1)
        u, v = (ox * np.cos(a) + oy * np.sin(a)) / (length / 2 * k), (-ox * np.sin(a) + oy * np.cos(a)) / (width / 2 * k)
        # talon plus étroit que la plante
        d = (np.abs(u) ** 3.2 + np.abs(v * (1.12 - 0.22 * u)) ** 2.4) ** 0.36
        at = np.ix_((cy + np.arange(-R, R)) % S, (cx + np.arange(-R, R)) % S)
        m[at] = np.maximum(m[at], (1 - smooth(d, 0.55, 1.1)) * rng.uniform(0.35, 1))
    return m


def save(name, rgb, srgb=False):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)[::-1]
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = f"{OUT}/{name}.webp"
    img.file_format = "WEBP"
    img.save(quality=86)


def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def pack(name, h, albedo, k, broad=0):
    """normal.xy dans RG, creux dans B (sans les ondes larges) ; albédo à part."""
    n = normal(h, k)
    h = h - broad
    hh = np.clip((h - h.mean()) / h.std() * 0.15 + 0.5, 0, 1)
    save(f"{name}_n", np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, hh], -1))
    save(f"{name}_c", albedo, srgb=True)


col = lambda r, g, b: np.array([r, g, b]) / 255


def lay(base, mask, c, a):
    return base * (1 - (mask * a)[..., None]) + c * (mask * a)[..., None]


# ─── Enduit de banco (murs) : passes de main, peau craquelée fin, paille ───
if not ONLY or "banco" in ONLY:
    hand = noise(3, 14, 1.1, ax=1.5, ay=1.0)      # l'enduit se pose à la poignée
    lump = noise(12, 52, 0.9, ax=1.3, ay=0.8)     # bosses de 5 à 20 cm laissées par la paume
    swipe = noise(20, 90, 0.9, ax=2.4, ay=0.4)    # traces des doigts
    grain = noise(70, 460, 0.45)
    pits = smooth(noise(45, 170, 0.8), 1.7, 2.5)  # trous laissés par la paille
    grit = smooth(noise(80, 280, 0.5), 1.6, 2.5)  # gravillons
    st = blur(straw(3400, 10, 42, 1), 0.7)
    st = np.clip(st / st.max() * 2.4, 0, 1)
    # peau craquelée, mailles de 4 à 9 cm (63d797a4, acf02dd6) ; rares fentes longues
    zone = smooth(noise(2, 7, 1), -0.5, 0.9)
    skin = np.maximum(cracks(1500, 2.2, 1.6) * 0.8, cracks(420, 3.0, 2.6)) * zone * smooth(noise(6, 26, 0.8), -1.3, 0.3)
    long = cracks(16, 2.4, 10) * smooth(noise(3, 9, 1), 0.2, 1.1)
    ck = np.maximum(skin * 0.75, long)
    lip = blur(ck, 5) - blur(ck, 1.2)             # la plaque se relève au bord
    h = hand * 0.5 + lump * 0.27 + swipe * 0.08 + grain * 0.17 - pits * 0.7 + grit * 0.7 + st * 0.45 - blur(ck, 0.8) * 1.5 + lip * 0.7
    a = np.ones((S, S, 3)) * col(199, 171, 134)
    a *= (1 + noise(2, 10, 1.1) * 0.016 + lump * 0.016 + swipe * 0.01 + grain * 0.05)[..., None]
    a = lay(a, smooth(noise(3, 18, 1), 0.4, 2), col(176, 148, 114), 0.2)
    a = lay(a, st, col(222, 203, 166), 0.34)
    a = lay(a, grit, col(150, 128, 102), 0.45)
    a = lay(a, pits, col(132, 104, 76), 0.5)
    a = lay(a, blur(ck, 0.7), col(118, 92, 66), 0.5)
    pack("banco", h, a, 0.8, hand * 0.4)

# ─── Terre battue et sable (sols) : gravier, empreintes, brins ───
if not ONLY or "sol" in ONLY:
    rng = np.random.default_rng(1240)
    rip = noise(4, 22, 1.2, ax=1.3)
    tread = noise(16, 60, 0.8)                     # terre remuée, tassée
    g2 = noise(50, 400, 0.6)
    peb = smooth(noise(40, 120, 0.6), 1.85, 2.4)
    fine = smooth(noise(120, 400, 0.4), 1.7, 2.5)  # gravier fin
    rim = np.clip(blur(peb, 4) * 1.6 - peb, 0, 1)  # le sable se creuse autour
    foot = np.maximum(stamp(26, 62, 24), stamp(60, 17, 13) * 0.8)  # pas et sabots
    berm = np.clip(blur(foot, 5) - foot, 0, 1)
    bits = blur(straw(700, 4, 22, 1), 0.7)
    bits = np.clip(bits / bits.max() * 2.4, 0, 1)
    h = rip * 0.4 + tread * 0.11 + g2 * 0.16 + peb * 1.5 + fine * 0.5 - rim * 0.6 - foot * 1.0 + berm * 1.2 + bits * 0.4
    a = np.ones((S, S, 3)) * col(202, 170, 133)
    a *= (1 + noise(2, 12, 1) * 0.018 + tread * 0.022 + g2 * 0.05)[..., None]
    a = lay(a, foot, col(182, 148, 112), 0.28)
    a = lay(a, berm, col(216, 188, 152), 0.5)
    a = lay(a, fine, col(150, 122, 96), 0.45)
    a = lay(a, fine * smooth(noise(20, 90, 0.5), 0.3, 0.9), col(228, 208, 178), 0.6)
    a = lay(a, rim, col(158, 126, 94), 0.4)
    a = lay(a, peb, col(174, 148, 122), 0.7)
    a = lay(a, bits, col(222, 200, 156), 0.5)
    pack("sol", h, a, 0.8, rip * 0.3)
print("textures ok")
