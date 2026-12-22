"""Shared modelling helpers (Blender 5.x). Blender axes: x right, y forward, z up -> glTF -z forward, y up."""
import bpy, bmesh, os, math, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'assets-src', 'raw'))
V = Vector
PARTS = []

def reset():
    PARTS.clear()
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)

def mat(name):
    m = bpy.data.materials.get(name)
    return m or bpy.data.materials.new(name)

def box_uv(me, scale=1.0):
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][a][0] * scale, [(c.y, c.z), (c.x, c.z), (c.x, c.y)][a][1] * scale

def obj(me, name, material, uv='box', angle=40, keep=False, uvscale=1.0):
    me.name = name
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(mat(material))
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
    if uv == 'box': box_uv(me, uvscale)
    o['keep'] = keep; PARTS.append(o); return o

def bm_obj(bm, *a, **k):
    me = bpy.data.meshes.new('m'); bm.normal_update(); bm.to_mesh(me); bm.free(); return obj(me, *a, **k)

def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), keep_origin=False):
    M = Matrix.Translation(V(loc)) @ Euler([math.radians(r) for r in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    if keep_origin: o.matrix_world = M
    else:
        o.data.transform(M)
        if M.determinant() < 0: o.data.flip_normals()
    return o

def rbox(name, size, loc, material, r=.01, seg=3, rot=(0, 0, 0), taper=None, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(size) * .49), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return place(bm_obj(bm, name, material, **k), loc, rot)

def cushion(name, size, loc, material, n=5, cuts=12, puff=0., wr=.003, freq=9, fn=None, rot=(0, 0, 0), uvscale=1.0, **k):
    """Superquadric upholstery block with puff + wrinkles; fn(p in -1..1) -> extra offset in metres."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    h = V(size) / 2; seed = V((random.random() * 50, random.random() * 50, 0))
    for v in bm.verts:
        p = v.co.copy(); s = (abs(p.x) ** n + abs(p.y) ** n + abs(p.z) ** n) ** (1 / n); q = p / s
        w = V((q.x * h.x, q.y * h.y, q.z * h.z * (1 + puff * (1 - p.x ** 2) * (1 - p.y ** 2) * (abs(p.z) ** 2))))
        if fn: w += V(fn(p))
        w += p.normalized() * noise.noise(w * freq + seed) * wr
        v.co = w
    return place(bm_obj(bm, name, material, angle=80, uvscale=uvscale, **k), loc, rot)

def lathe(name, prof, loc, material, seg=40, rot=(0, 0, 0), **k):
    """prof: [(radius, z)...]"""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((max(r, 1e-5) * math.cos(a * 2 * math.pi / seg), max(r, 1e-5) * math.sin(a * 2 * math.pi / seg), z)) for a in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return place(bm_obj(bm, name, material, **k), loc, rot)

def smooth(pts, sub=6, closed=False):
    pts = [V(p) for p in pts]; out = []; n = len(pts)
    for i in range(n if closed else n - 1):
        g = lambda j: pts[j % n] if closed else pts[max(0, min(n - 1, j))]
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for s in range(sub):
            t = s / sub; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(pts[-1])
    return out

def tube(name, pts, r, material, seg=10, sub=6, closed=False, flat=1.0, caps=True, **k):
    """Sweep a circle (radius r or r(t)) along a smoothed path."""
    P = smooth(pts, sub, closed) if sub > 1 else [V(p) for p in pts]; bm = bmesh.new(); rings = []; n = len(P); prev = None
    for i, p in enumerate(P):
        t = ((P[(i + 1) % n] if closed or i < n - 1 else p) - (P[i - 1] if closed or i > 0 else p)).normalized()
        if prev is None: prev = t.orthogonal().normalized() if abs(t.z) > .9 else t.cross(V((0, 0, 1))).normalized()
        prev = (prev - t * prev.dot(t)).normalized(); b = t.cross(prev); R = r(i / max(1, n - 1)) if callable(r) else r
        rings.append([bm.verts.new(p + prev * math.cos(a * 2 * math.pi / seg) * R + b * math.sin(a * 2 * math.pi / seg) * R * flat) for a in range(seg)])
    m = len(rings)
    for i in range(m if closed else m - 1):
        a, b = rings[i], rings[(i + 1) % m]
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    if caps and not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm_obj(bm, name, material, **k)

def loft(name, rows, material, uv='box', uvfn=None, flip=False, closed=False, **k):
    bm = bmesh.new(); g = [[bm.verts.new(p) for p in row] for row in rows]; L = bm.loops.layers.uv.new('UVMap')
    for i in range(len(g) - 1):
        m = len(g[i])
        for j in range(m if closed else m - 1):
            q = [(i, j), (i + 1, j), (i + 1, (j + 1) % m), (i, (j + 1) % m)]
            if flip: q.reverse()
            f = bm.faces.new([g[a][b] for a, b in q])
            if uvfn:
                for l, (a, b) in zip(f.loops, q): l[L].uv = uvfn(a, b)
    return bm_obj(bm, name, material, uv=None if uvfn else uv, **k)

def dup(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); PARTS.append(c); return place(c, loc, rot, scale)

def mirror(objs): return [dup(o, scale=(-1, 1, 1)) for o in objs]

def cloth(name, w, d, nx, ny, material, loc, colliders, frames=45, mass=.3, bend=.5, pins=None, thick=.006, rot=(0, 0, 0), jitter=.01, uvscale=1, sub=1):
    bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap'); g = []
    for j in range(ny + 1):
        g.append([bm.verts.new(((i / nx - .5) * w, (j / ny - .5) * d, noise.noise(V((i * .16, j * .16, loc[0] * 9))) * jitter)) for i in range(nx + 1)])
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[L].uv = (a / nx * w * uvscale, b / ny * d * uvscale)
    o = place(bm_obj(bm, name, material, uv=None), loc, rot)
    for c in colliders:
        if not any(m.type == 'COLLISION' for m in c.modifiers): c.modifiers.new('col', 'COLLISION')
        c.collision.thickness_outer = .012; c.collision.cloth_friction = 25
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.bending_stiffness = bend; s.tension_stiffness = 18; s.compression_stiffness = 18; s.shear_stiffness = 6; s.air_damping = 2
    m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .01; m.collision_settings.distance_min = .01
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    sc = bpy.context.scene
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; o.matrix_world = Matrix()
    for t, kw in (('SOLIDIFY', dict(thickness=thick, offset=1)), ('SUBSURF', dict(levels=sub))):
        if t == 'SUBSURF' and not sub: continue
        mm = o.modifiers.new(t, t)
        for a, b in kw.items(): setattr(mm, a, b)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; me.shade_smooth(); return o

def drop(*objs):
    for o in objs: PARTS.remove(o); bpy.data.objects.remove(o)

def bake_ao(objs, dist=.3, rays=40, floor=None, strength=1.0):
    vs, fs, base = [], [], 0
    for o in objs:
        M = o.matrix_world
        if o.data.materials[0].name.startswith('glass'): continue
        vs += [M @ v.co for v in o.data.vertices]; fs += [[i + base for i in p.vertices] for p in o.data.polygons]; base = len(vs)
    if floor is not None:
        vs += [V((x, y, floor)) for x, y in ((-9, -9), (9, -9), (9, 9), (-9, 9))]; fs.append([base, base + 1, base + 2, base + 3])
    t = BVHTree.FromPolygons(vs, fs); dirs = []
    for i in range(rays):
        z = math.sqrt((i + .5) / rays); a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(V((r * math.cos(a), r * math.sin(a), z)))
    for o in objs:
        me = o.data; M = o.matrix_world; R = M.to_3x3(); out = []
        for v in me.vertices:
            n = (R @ v.normal).normalized(); q = V((0, 0, 1)).rotation_difference(n); p = M @ v.co + n * .0025; h = 0
            for d in dirs:
                hit = t.ray_cast(p, q @ d, dist)
                if hit[0] is not None: h += 1 - hit[3] / dist
            out.append(max(.06, 1 - h / rays * 1.35 * strength) ** 1.3)
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(out): a.data[i].color = (c, c, c, 1)
        me.color_attributes.render_color_index = 0; me.color_attributes.active_color_index = 0

def finish(file, ao=True, floor=0., dist=.3, strength=1.0):
    objs = list(PARTS)
    if ao: bake_ao(objs, dist, floor=floor, strength=strength)
    groups = {}
    for o in objs:
        if not o.get('keep'): groups.setdefault(o.data.materials[0].name, []).append(o)
    for name, g in groups.items():
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]
        if len(g) > 1: bpy.ops.object.join()
        g[0].name = name
    os.makedirs(OUT, exist_ok=True)
    kw = dict(filepath=f'{OUT}/{file}.glb', export_format='GLB', export_apply=True, export_yup=True, export_animations=False, export_materials='EXPORT')
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    if 'export_vertex_color' in props: kw['export_vertex_color'] = 'ACTIVE'
    if 'export_active_vertex_color_when_no_material' in props: kw['export_active_vertex_color_when_no_material'] = True
    bpy.ops.export_scene.gltf(**kw)
    print('BUILT', file, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces', flush=True)
    reset()
