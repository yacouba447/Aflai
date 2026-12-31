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


def cracks(cells, w):
    """Craquelures de séchage : arêtes d'un Voronoï tuilable déformé."""
    pts = rng.uniform(0, S, (cells, 2))
    wx, wy = noise(3, 40, 1.4) * 9, noise(3, 40, 1.4) * 9
    yy, xx = np.mgrid[0:S, 0:S]
    d1 = np.full((S, S), 1e9)
    d2 = d1.copy()
    for px, py in pts:
        dx = np.abs(xx + wx - px) % S
        dy = np.abs(yy + wy - py) % S
        d = np.hypot(np.minimum(dx, S - dx), np.minimum(dy, S - dy))
        d2 = np.where(d < d1, d1, np.minimum(d2, d))
        d1 = np.minimum(d1, d)
    return 1 - smooth(d2 - d1, 0, w)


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


# ─── Enduit de banco (murs) : passes de main, craquelures, paille ───
if not ONLY or "banco" in ONLY:
    hand = noise(3, 16, 1.2, ax=2.4, ay=1.0)      # l'enduit s'étale à l'horizontale
    swipe = noise(14, 70, 0.9, ax=2.2, ay=0.35)   # traces des doigts
    grain = noise(70, 460, 0.45)
    pits = smooth(noise(45, 170, 0.8), 1.5, 2.3)  # trous laissés par la paille
    grit = smooth(noise(80, 280, 0.5), 1.6, 2.5)  # gravillons
    st = blur(straw(2600, 14, 60, 1), 0.8)
    st = np.clip(st / st.max() * 2.4, 0, 1)
    # grandes fissures de retrait (3e2aebdf) et peau craquelée par plaques (63d797a4)
    long = cracks(34, 3.2) * smooth(noise(2, 6, 1), -0.5, 0.7)
    skin = cracks(620, 2.6) * smooth(noise(2, 6, 1), 0.1, 1.1)
    ck = np.maximum(long, skin * 0.8)
    lip = blur(ck, 5) - blur(ck, 1.2)             # la plaque se relève au bord
    h = hand * 0.5 + swipe * 0.2 + grain * 0.17 - pits * 0.9 + grit * 0.75 + st * 0.5 - blur(ck, 0.8) * 2.2 + lip * 0.8
    a = np.ones((S, S, 3)) * col(201, 172, 134)
    a *= (1 + noise(2, 10, 1.1) * 0.02 + swipe * 0.022 + grain * 0.05)[..., None]
    a = lay(a, smooth(noise(3, 18, 1), 0.4, 2), col(184, 150, 110), 0.2)
    a = lay(a, st, col(224, 204, 164), 0.42)
    a = lay(a, grit, col(150, 128, 102), 0.5)
    a = lay(a, pits, col(122, 94, 66), 0.6)
    a = lay(a, blur(ck, 0.7), col(98, 72, 48), 0.72)
    pack("banco", h, a, 0.8, hand * 0.34)

# ─── Terre battue et sable (sols) : cailloux, empreintes, brins ───
if not ONLY or "sol" in ONLY:
    rng = np.random.default_rng(1240)
    rip = noise(4, 22, 1.2, ax=1.5)
    g2 = noise(50, 400, 0.6)
    peb = smooth(noise(30, 110, 0.6), 1.75, 2.35)
    rim = np.clip(blur(peb, 4) * 1.6 - peb, 0, 1)  # le sable se creuse autour
    foot = smooth(noise(8, 24, 1.0), 0.8, 1.9)
    bits = blur(straw(900, 5, 26, 1), 0.7)
    bits = np.clip(bits / bits.max() * 2.4, 0, 1)
    h = rip * 0.4 + g2 * 0.17 + peb * 2.0 - rim * 0.8 - foot * 0.7 + bits * 0.5
    a = np.ones((S, S, 3)) * col(205, 177, 139)
    a *= (1 + noise(2, 12, 1) * 0.03 + g2 * 0.055)[..., None]
    a = lay(a, foot, col(184, 152, 114), 0.35)
    a = lay(a, rim, col(150, 120, 88), 0.5)
    a = lay(a, peb, col(168, 146, 120), 0.7)
    a = lay(a, peb * smooth(noise(20, 60, 0.5), 0.2, 0.6), col(112, 92, 76), 0.6)
    a = lay(a, bits, col(226, 205, 160), 0.6)
    pack("sol", h, a, 0.8)
print("textures ok")
