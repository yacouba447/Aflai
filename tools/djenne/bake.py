"""Modèle de Djenné, étape 2 : assemble les parties Sculta et cuit la lumière.

La géométrie n'est pas modifiée (hors subdivision des grands aplats) ;
Cycles calcule par sommet quatre valeurs :
  R = ciel visible, rebonds compris ; G, B, A = lumière rebondie du soleil
  le matin, à midi et l'après-midi. La scène les mélange selon l'heure.
Usage : blender -b -P tools/djenne/bake.py [-- échantillons (48)]
"""
import json
import math
import os
import re
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, DST = f"{HERE}/out", f"{HERE}/out/baked"
SAMPLES = next((int(a) for a in sys.argv[sys.argv.index("--"):] if a.isdigit()), 48) if "--" in sys.argv else 48
os.makedirs(DST, exist_ok=True)
if os.path.exists(f"{DST}/meta.json") and "--geo" not in sys.argv:
    os.remove(f"{DST}/meta.json")  # une cuisson interrompue ne doit pas être emballée

# groupe de rendu → (motif, matière, arête maximale)
GROUPS = {
    "facade": (r"facade_|tower_", "banco", 1.5),
    "murs": (r"wall_|stair_", "banco", 1.2),
    "arcades": (r"arcade_", "interieur", 1.1),
    "toit": (r"roof", "toit", 1.0),
    "plafond": (r"beams_", "bois", 9),
    "events": (r"vents", "terre_cuite", 9),
    "galeries": (r"gallery_", "banco", 1.5),
    "enceinte": (r"enclosure_|flank_|tomb|low_wall", "banco", 1.5),
    "marches": (r"steps_", "sol", 1.5),
    "terrasse": (r"terrace", "sol", 1.3),
    "salle_sol": (r"floor_hall", "salle", 0.6),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def load(path):
    """Lit un GLB de Sculta (positions et triangles), repère Blender (Z en haut).

    Lecture directe : plus rapide que des dizaines d'appels à l'importateur
    glTF, et sans passer par la scène de Blender."""
    raw = open(path, "rb").read()
    size = int.from_bytes(raw[12:16], "little")
    doc, data = json.loads(raw[20:20 + size]), raw[28 + size:]

    def read(i):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        kind = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        width = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        assert v.get("byteStride") in (None, width * int(kind[-1])), "données entrelacées"
        at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(data, kind, a["count"] * width, at).reshape(-1, width)

    pos, tri, n = [], [], 0
    for node in doc["nodes"]:
        assert not set(node) & {"matrix", "rotation", "scale", "translation"}, "nœud transformé"
    for mesh in doc["meshes"]:
        for prim in mesh["primitives"]:
            p = read(prim["attributes"]["POSITION"])
            pos.append(p[:, [0, 2, 1]] * np.array([1, -1, 1], np.float32))
            tri.append(read(prim["indices"]).reshape(-1, 3).astype(np.int64) + n)
            n += len(p)
    me = bpy.data.meshes.new(os.path.basename(path))
    me.from_pydata(np.concatenate(pos).tolist(), [], np.concatenate(tri).tolist())
    return me


def sew(bm, tag):
    """Retire les faces de coupe (`bisect`) et coud les tronçons bord à bord.

    Une face de coupe est exactement plane et verticale ; tout le reste est
    déformé par le bruit. Renvoie (coutures, arêtes restées ouvertes)."""
    before = sum(e.is_boundary for e in bm.edges)
    planes = {}
    for f in bm.faces:
        if abs(f.normal.z) < 1e-3:
            d = f.calc_center_median().dot(f.normal)
            key = (f[tag], round(f.normal.x, 2), round(f.normal.y, 2), round(d, 2))
            planes.setdefault(key, []).append(f)
    big = [k for k, fs in planes.items() if sum(f.calc_area() for f in fs) > 0.4]
    pairs = []
    while big:  # une coupe a toujours un vis-à-vis, de normale opposée
        p = big.pop()
        q = next((q for q in big if q[0] != p[0] and all(abs(q[i] + p[i]) < 0.03 for i in (1, 2, 3))), None)
        if q:
            big.remove(q)
            pairs.append((p, q))
    # le regroupement ci-dessus arrondit : on reprend toutes les faces du plan
    taken = set()
    for pq in pairs:
        for k in pq:
            n, o = planes[k][0].normal.copy(), planes[k][0].verts[0].co.copy()
            planes[k] = [f for f in bm.faces if f[tag] == k[0] and f not in taken
                         and all(abs((v.co - o).dot(n)) < 0.002 for v in f.verts)]
            taken.update(planes[k])
    pairs = [(p, q) for p, q in pairs if planes[p] and planes[q]]

    def rim(fs):
        inside = set(fs)
        return list(dict.fromkeys(e for f in fs for e in f.edges if any(g not in inside for g in e.link_faces)))

    seams = [(p, rim(planes[p]), rim(planes[q])) for p, q in pairs]
    bmesh.ops.delete(bm, geom=[f for pq in pairs for k in pq for f in planes[k]], context="FACES_ONLY")
    far = 0

    def project(v, edges):
        """Point du bord le plus proche de v : sommet existant ou nouveau."""
        best = None
        for e in edges:
            p0 = e.verts[0].co
            d = e.verts[1].co - p0
            t = min(1, max(0, (v.co - p0).dot(d) / max(d.length_squared, 1e-12)))
            q = (v.co - p0 - d * t).length
            if best is None or q < best[0]:
                best = (q, e, t, d.length)
        q, e, t, size = best
        if q > 0.15:
            return None
        if t * size < 0.03:
            return e.verts[0]
        if (1 - t) * size < 0.03:
            return e.verts[1]
        ne, nv = bmesh.utils.edge_split(e, e.verts[0], t)
        edges.append(ne)
        return nv

    for p, a, b in seams:
        ea, eb, weld = list(a), list(b), {}
        va, vb = (list(dict.fromkeys(v for e in x for v in e.verts)) for x in (a, b))
        for v in va:
            t = project(v, eb)
            if t:
                weld[v] = t
        used = set(weld.values())
        for v in vb:  # sommets du second bord restés seuls
            if v in used:
                continue
            t = project(v, ea)
            if t is None:
                far += 1
            elif t in weld:
                weld[v] = weld[t]
            else:
                weld[t] = v
                used.add(v)
        far += sum(v not in weld for v in va)
        if "--debug" in sys.argv:
            box = [[round(f(v.co[i] for v in x), 2) for i in range(3) for f in (min, max)] for x in (va, vb)]
            print("  ", p, "bords", len(a), len(b), "soudés", len(weld), *box, flush=True)
        for v in list(weld):  # pas de chaînes ni de boucles
            t = weld[v]
            while t in weld and weld[t] is not v:
                t = weld[t]
            weld[v] = t
        bmesh.ops.weld_verts(bm, targetmap={v: t for v, t in weld.items() if v is not t})
        left = [e for e in {e for v in set(weld.values()) if v.is_valid for e in v.link_edges} if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=left, sides=8)
    if far:
        print("  sommets trop loin de l'autre bord :", far, flush=True)
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if e.is_wire], context="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return len(seams), before, sum(e.is_boundary for e in bm.edges)


files = sorted(f[:-4] for f in os.listdir(SRC) if f.endswith(".glb"))
t0 = time.time()
GEO_ONLY = "--geo" in sys.argv  # contrôle rapide de la géométrie, sans cuisson
objs = {}
for g, (pat, mat, maxe) in GROUPS.items():
    names = [f for f in files if re.match(pat, f)]
    assert names, g
    made = [load(f"{SRC}/{n}.glb") for n in names]
    bm = bmesh.new()
    tag = bm.faces.layers.int.new("tronçon")
    for k, me in enumerate(made):
        one = bmesh.new()  # sommets dédoublés par l'export : ressoudés pièce par pièce
        one.from_mesh(me)
        bmesh.ops.remove_doubles(one, verts=one.verts, dist=0.0015)
        me.clear_geometry()
        one.to_mesh(me)
        one.free()
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for i in range(n0, len(bm.faces)):
            bm.faces[i][tag] = k
        bpy.data.meshes.remove(me)
    if g in ("facade", "murs", "arcades", "galeries", "enceinte"):
        print(g, "coutures %d, arêtes ouvertes %d → %d" % sew(bm, tag), flush=True)
    for _ in range(9):
        long = [e for e in bm.edges if e.calc_length() > maxe]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    if g == "terrasse":  # sol battu : léger relief, dessus seulement
        for v in bm.verts:
            if v.co.z > -0.1:
                x, y = v.co.x, v.co.y
                v.co.z += 0.03 * math.sin(x * 0.7 + 1.3 * math.sin(y * 0.4)) * math.sin(y * 0.55 + x * 0.21) - 0.02
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < -3.2], context="FACES")
    if g == "salle_sol":
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < 0], context="FACES")
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(g)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(g, me)
    sc.collection.objects.link(o)
    objs[g] = o
print(f"import {time.time() - t0:.0f}s, {sum(len(o.data.polygons) for o in objs.values())} triangles, "
      f"{sum(len(o.data.vertices) for o in objs.values())} sommets", flush=True)

if GEO_ONLY:
    sys.exit()

bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, -3))
m = bpy.data.materials.new("mat")
bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value = (0.6, 0.6, 0.6, 1)
bsdf.inputs["Roughness"].default_value = 1
bsdf.inputs["Specular IOR Level"].default_value = 0
for o in sc.objects:
    if o.type == "MESH":
        o.data.materials.clear()
        o.data.materials.append(m)

sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device, cy.samples, cy.use_denoising = "CPU", SAMPLES, False
cy.max_bounces = cy.diffuse_bounces = 5
cy.sample_clamp_indirect = 4
world = bpy.data.worlds.new("ciel")
sc.world = world
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (1, 1, 1, 1)
light = bpy.data.lights.new("soleil", "SUN")
light.angle = 0.01
lamp = bpy.data.objects.new("soleil", light)
sc.collection.objects.link(lamp)

QIBLA = 71


def aim(bearing, alt):
    """Oriente le soleil : azimut et hauteur réels → repère local → Blender."""
    from mathutils import Vector
    b, a = math.radians(bearing - QIBLA), math.radians(alt)
    x, z, y = -math.sin(b) * math.cos(a), math.cos(b) * math.cos(a), math.sin(a)
    lamp.rotation_euler = Vector((x, -z, y)).to_track_quat("Z", "Y").to_euler()


INSIDE = ("arcades", "plafond", "salle_sol")
PASSES = [("ciel", None), ("matin", (100, 36)), ("midi", (180, 72)), ("soir", (258, 32))]
sc.render.bake.target = "VERTEX_COLORS"
sc.render.bake.use_pass_color = False
result = {g: np.zeros((len(o.data.vertices), 4), np.float32) for g, o in objs.items()}
for k, (name, sun) in enumerate(PASSES):
    t1 = time.time()
    bg.inputs[1].default_value = 0 if sun else 1
    light.energy = math.pi if sun else 0
    if sun:
        aim(*sun)
    sc.render.bake.use_pass_direct = sun is None
    sc.render.bake.use_pass_indirect = True
    for g, o in objs.items():
        # la salle ne reçoit que peu de rayons : il en faut bien plus
        cy.samples = SAMPLES * (4 if g in INSIDE else 1) * (3 if sun is None else 2) // 3
        at = o.data.color_attributes.get("bake") or o.data.color_attributes.new("bake", "FLOAT_COLOR", "POINT")
        o.data.color_attributes.active_color = at
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="DIFFUSE")
        buf = np.empty(len(o.data.vertices) * 4, np.float32)
        o.data.color_attributes["bake"].data.foreach_get("color", buf)
        result[g][:, k] = buf.reshape(-1, 4)[:, :3].mean(1)
    print(f"passe {name} {time.time() - t1:.0f}s", flush=True)

meta = []
top = {}
for g, o in objs.items():
    me, v = o.data, result[g]
    n = len(me.vertices)
    e = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)

    def neigh(val, w):
        s, c = np.zeros_like(val), np.zeros(n)
        for a, b in ((0, 1), (1, 0)):
            np.add.at(s, e[:, a], val[e[:, b]] * w[e[:, b], None])
            np.add.at(c, e[:, a], w[e[:, b]])
        return s, c

    # sommets enfouis dans une pièce voisine : noirs → repris des voisins
    dead = v.sum(1) < 2e-4
    pos = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", pos)
    pos = pos.reshape(-1, 3)
    if g in ("facade", "murs", "galeries") or "arcades" in g:
        dead |= np.abs(pos[:, 2]) < 0.06  # pied du mur, sous le sol
    if "arcades" in g:
        dead |= pos[:, 2] > 8.6  # noyé dans la toiture
    if g == "plafond":  # bouts de rondins encastrés : lumière du haut des arcs
        near = [(tuple(p), q) for p, q in top["arcades"]]
        kd = KDTree(len(near))
        for i, (p, _) in enumerate(near):
            kd.insert(p, i)
        kd.balance()
        for i in range(n):
            hits = kd.find_n(pos[i], 6)
            v[i] = np.mean([near[h[1]][1] for h in hits], 0)
        dead[:] = False
    for _ in range(5):
        s, c = neigh(v, (~dead).astype(float))
        fix = dead & (c > 0)
        v[fix] = s[fix] / c[fix, None]
        dead &= ~fix
    # lissage du bruit de Monte-Carlo
    for _ in range(5 if g in INSIDE else 3):
        s, c = neigh(v, np.ones(n))
        v = v * 0.5 + 0.5 * s / np.maximum(c, 1)[:, None]
    if "arcades" in g:
        sel = (pos[:, 2] > 6.8) & (pos[:, 2] < 8.6) & ~dead
        top[g] = list(zip(pos[sel], v[sel].copy()))
    co, no = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", co)
    me.vertices.foreach_get("normal", no)
    tri = np.empty(len(me.polygons) * 3, np.int32)
    me.loops.foreach_get("vertex_index", tri)
    yup = lambda a: a.reshape(-1, 3)[:, [0, 2, 1]] * np.array([1, 1, -1], np.float32)
    enc = np.sqrt(np.clip(v * np.array([1, 2, 2, 2]), 0, 1)) * 255
    yup(co).astype("<f4").tofile(f"{DST}/{g}.pos")
    yup(no).astype("<f4").tofile(f"{DST}/{g}.nor")
    enc.round().astype("u1").tofile(f"{DST}/{g}.col")
    tri.astype("<u4").tofile(f"{DST}/{g}.idx")
    meta.append({"name": g, "material": GROUPS[g][1], "vertices": n, "triangles": len(me.polygons)})
    print(g, len(me.polygons), "moy.", np.round(v.mean(0), 3), flush=True)
json.dump(meta, open(f"{DST}/meta.json", "w"))
print("cuisson ok")
