import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *

def pillow_mesh(name, w, d, h, material, loc=(0, 0, 0), rot=(0, 0, 0), n=26, uvscale=1, seed=1):
    bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap'); sh = []
    for side in (1, -1):
        g = []
        for j in range(n + 1):
            row = []
            for i in range(n + 1):
                x, y = 2 * i / n - 1, 2 * j / n - 1
                e = max(0, (1 - x * x)) ** .5 * max(0, (1 - y * y)) ** .5
                pin = 1 - .085 * (1 - y * y) * abs(x) ** 2; piy = 1 - .085 * (1 - x * x) * abs(y) ** 2
                a = math.atan2(y, x); edge = max(abs(x), abs(y))
                wr = .045 * math.sin(a * 17 + seed * 3 + 2 * noise.noise(V((x * 2, y * 2, seed)))) * edge ** 3 * (1 - edge ** 8) + .10 * noise.noise(V((x * 1.6, y * 1.6, seed * 7 + side)))
                row.append(bm.verts.new((x * w / 2 * pin, y * d / 2 * piy, side * h / 2 * (e ** .8 + wr * e ** .4))))
            g.append(row)
        for j in range(n):
            for i in range(n):
                q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                if side < 0: q.reverse()
                f = bm.faces.new([g[a][b] for a, b in q])
                for l, (a, b) in zip(f.loops, q): l[L].uv = (b / n * w * uvscale, a / n * d * uvscale)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = bm_obj(bm, name, material, uv=None, angle=180)
    pipe = [((x * w / 2 * (1 - .085 * (1 - y * y) * abs(x) ** 2)), (y * d / 2 * (1 - .085 * (1 - x * x) * abs(y) ** 2)), 0) for x, y in [(-1 + i / 6, -1) for i in range(12)] + [(1, -1 + i / 6) for i in range(12)] + [(1 - i / 6, 1) for i in range(12)] + [(-1, 1 - i / 6) for i in range(12)]]
    p = tube(name + '_pipe', pipe, .0045, material, seg=6, sub=1, closed=True)
    return [place(o, loc, rot), place(p, loc, rot)]

def sofa_parts(w=2.2, seats=3, m='sofa', leg='wood_dark', pil=True):
    arm = .20; iw = w - 2 * arm; sw = iw / seats
    cushion('base', (w - .04, .86, .20), (0, 0, .24), m, n=9, cuts=16, wr=.002)
    for s in (-1, 1):
        cushion('arm', (arm, .92, .48), (s * (w / 2 - arm / 2), 0, .38), m, n=6, cuts=16, puff=.05, wr=.004)
    cushion('backf', (w - .06, .20, .58), (0, -.38, .52), m, n=7, cuts=20, rot=(10, 0, 0), wr=.003)
    for i in range(seats):
        x = -iw / 2 + sw * (i + .5)
        cushion('seat', (sw - .012, .66, .19), (x, .10, .425), m, n=6, cuts=22, puff=.22, wr=.011, freq=7)
        place(cushion('back', (sw - .015, .50, .20), (0, 0, 0), m, n=5, cuts=22, puff=.24, wr=.015, freq=7), (x, -.235, .70), (76, 0, 0))
    for x in (-1, 1):
        for y in (-.36, .36): lathe('leg', [(.018, 0), (.026, .15)], (x * (w / 2 - .12), y, 0), leg, seg=16)

def sofa():
    random.seed(2); sofa_parts(); finish('sofa', dist=.3)
def armchair():
    random.seed(5); sofa_parts(.98, 1, 'armchair'); finish('armchair', dist=.3)
def lounger():
    random.seed(6); m = 'linen_cream'
    for s in (-1, 1):
        rbox('side', (.07, .92, .07), (s * 1.12, 0, .52), 'wood_light', r=.012); rbox('side2', (.07, .92, .07), (s * 1.12, 0, .20), 'wood_light', r=.012)
        for y in (-.42, .42): rbox('post', (.07, .07, .55), (s * 1.12, y, .275), 'wood_light', r=.012)
    for y in (-.42, .42): rbox('rail', (2.2, .06, .09), (0, y, .22), 'wood_light', r=.012)
    for i in range(12): rbox('slat', (.05, .84, .02), (-1.02 + i * .185, 0, .265), 'wood_light', r=.004)
    rbox('br', (2.2, .05, .07), (0, -.44, .70), 'wood_light', r=.012)
    for i in range(9): rbox('bs', (.035, .03, .42), (-1 + i * .25, -.43, .48), 'wood_light', r=.006)
    for x in (-.54, .54):
        cushion('seat', (1.06, .84, .17), (x, .02, .36), m, n=6, cuts=22, puff=.18, wr=.012, freq=6)
        place(cushion('back', (1.04, .50, .19), (0, 0, 0), m, n=5, cuts=22, puff=.25, wr=.016, freq=6), (x, -.31, .67), (74, 0, 0))
    finish('lounger', dist=.3)

def bench():
    random.seed(8); m = 'train_seat'; g = lambda p: (0, 0, -.008 * math.exp(-((((p.x * 5) % 1) - .5) / .10) ** 2) if p.z > 0 else 0)
    cushion('seat', (1.7, .56, .17), (0, .03, .42), m, n=7, cuts=34, puff=.05, wr=.003, fn=g)
    place(cushion('back', (1.7, .74, .13), (0, 0, 0), m, n=7, cuts=34, puff=.05, wr=.003, fn=g), (0, -.28, .84), (79, 0, 0), (1, 1, -1))
    for x in (-.42, .42): place(cushion('head', (.60, .24, .10), (0, 0, 0), m, n=4, cuts=14, puff=.2, wr=.003), (x, -.33, 1.20), (79, 0, 0), (1, 1, -1)); 
    for x in (-.42, .42): place(cushion('cloth', (.42, .20, .104), (0, .025, .004), 'linen_cream', n=5, cuts=12, puff=.2, wr=.002), (x, -.33, 1.20), (79, 0, 0), (1, 1, -1))
    rbox('frame', (1.74, .50, .10), (0, 0, .29), 'wood_walnut', r=.015); rbox('plinth', (1.6, .40, .24), (0, -.03, .12), 'metal_dark', r=.01)
    rbox('shell', (1.74, .05, 1.10), (0, -.385, .80), 'wood_walnut', r=.015, rot=(9, 0, 0))
    tube('gold', [(-.87, .285, .29), (.87, .285, .29)], .006, 'brass', sub=1)
    finish('bench', dist=.25)

def bed():
    random.seed(3)
    rbox('frame', (1.68, 2.12, .20), (0, 0, .20), 'wood_light', r=.02); rbox('plinth', (1.4, 1.8, .10), (0, 0, .05), 'plastic_black', r=.01)
    rbox('headboard', (1.72, .06, .95), (0, -1.06, .50), 'wood_light', r=.02)
    for i in range(3): cushion('hb', (.53, .09, .46), (-.545 + i * .545, -1.00, .78), 'upholstery', n=6, cuts=12, puff=.0, wr=.004)
    mt = cushion('mattress', (1.60, 2.02, .24), (0, 0, .41), 'linen_white', n=9, cuts=18, wr=.004)
    fl = rbox('fl', (6, 6, .02), (0, 0, -.01), 'x', r=0)
    cloth('duvet', 2.15, 1.75, 62, 50, 'duvet', (.03, .36, .66), [mt, PARTS[0], fl], frames=42, mass=.35, bend=2.5, thick=.028, jitter=.09, sub=1); drop(fl)
    cloth('throw', 1.0, 1.05, 34, 36, 'knit_rust', (.52, .62, .78), [mt, next(o for o in PARTS if o.data.name.startswith('duvet') or o.name.startswith('duvet')), PARTS[0]], frames=36, mass=.35, bend=2.5, thick=.012, rot=(0, 0, 14), uvscale=1.6)
    for x in (-.40, .40): pillow_mesh('pil', .68, .46, .20, 'linen_white', (x, -.74, .63), (18, 0, x * 8), seed=x * 9 + 7)
    pillow_mesh('pil2', .44, .44, .17, 'knit_cream', (.12, -.50, .68), (38, 0, 9), seed=5, uvscale=1.6)
    finish('bed', dist=.35)

def throw_():       # blanket draped over a sofa arm (arm centred at origin, top at z=.62)
    random.seed(1)
    a = cushion('arm', (.22, .92, .62), (0, 0, .31), 'x', n=6, cuts=14, wr=0); s = rbox('s', (.8, .7, .5), (.50, .10, .25), 'x', r=.05); f = rbox('f', (6, 6, .02), (0, 0, -.01), 'x', r=0)
    cloth('throw', 1.25, .74, 60, 36, 'knit_rust', (.08, .06, .74), [a, s, f], frames=44, bend=1.5, thick=.013, rot=(0, 0, 7), jitter=.05, uvscale=1.6)
    drop(a, s, f); finish('throw', dist=.2, floor=0)
def blanket():      # crumpled on the floor
    f = rbox('f', (6, 6, .02), (0, 0, -.01), 'x', r=0); c = [cushion('c', (.5, .32, .15), (.05, .02, .07), 'x', n=2.5, cuts=8, wr=0), cushion('c', (.26, .5, .11), (-.22, .1, .05), 'x', n=2.5, cuts=8, wr=0)]
    cloth('blanket', 1.35, 1.1, 60, 50, 'knit_cream', (0, 0, .34), [f] + c, frames=44, bend=1.2, thick=.014, rot=(9, 6, 24), jitter=.26, uvscale=1.6)
    drop(f, *c); finish('blanket', dist=.2)
def pillow(): pillow_mesh('pillow', .5, .5, .20, 'pillow', (0, 0, .09), seed=2, uvscale=1.5); finish('pillow', ao=False)

def sleeping_bag():
    random.seed(9)
    def q(p):
        b = abs(math.sin((p.y * 7.5) * math.pi / 1)) ** .45; u = abs(math.sin(p.x * 2.5 * math.pi / 2 + .8)) ** .5
        return (p.x * .02 * b, 0, (.034 * b * (.6 + .4 * u) if p.z > 0 else 0))
    cushion('bag', (.80, 1.90, .15), (0, 0, .085), 'nylon_green', n=4.5, cuts=60, wr=.022, freq=6, fn=q)
    f = cushion('flap', (.44, .95, .05), (0, 0, 0), 'nylon_orange', n=4, cuts=30, wr=.02, freq=6, fn=lambda p: (0, 0, .018 * abs(math.sin(p.y * 4 * math.pi)) ** .5 if p.z > 0 else 0)); place(f, (.26, -.44, .205), (0, 14, 6))
    pillow_mesh('p', .54, .36, .17, 'linen_cream', (0, -.80, .27), (10, 0, 4), seed=4)
    tube('zip', [(-.385, .85, .10), (-.40, 0, .11), (-.385, -.88, .10)], .004, 'metal_satin', seg=6)
    finish('sleeping_bag', dist=.2)

def mug():
    lathe('mug', [(0, .004), (.030, .004), (.034, 0), (.038, .004), (.0415, .02), (.0425, .05), (.0425, .088), (.0415, .0915), (.0395, .0905), (.0385, .085), (.0380, .03), (.034, .012), (0, .010)], (0, 0, 0), 'ceramic', seg=48)
    tube('h', [(.041, 0, .072), (.060, 0, .076), (.072, 0, .060), (.070, 0, .038), (.056, 0, .024), (.040, 0, .024)], .0056, 'ceramic', flat=1.35, seg=12)
    lathe('coffee', [(0, .078), (.0384, .078)], (0, 0, 0), 'coffee', seg=40); finish('mug', dist=.06)

def lantern():
    lathe('base', [(0, 0), (.066, 0), (.070, .004), (.070, .030), (.064, .038), (.050, .046), (.044, .062), (.040, .066), (0, .066)], (0, 0, 0), 'lantern_metal', seg=48)
    lathe('burner', [(.018, .066), (.022, .072), (.022, .084), (.012, .090), (.008, .094)], (0, 0, 0), 'brass')
    lathe('glass', [(.034, .068), (.044, .085), (.050, .110), (.049, .135), (.040, .160), (.033, .172)], (0, 0, 0), 'glass_lamp', seg=40)
    lathe('top', [(.030, .170), (.040, .172), (.046, .180), (.044, .188), (.030, .198), (.026, .214), (.034, .220), (.034, .226), (.018, .234), (0, .236)], (0, 0, 0), 'lantern_metal', seg=48)
    for s in (-1, 1): tube('side', [(s * .052, 0, .040), (s * .070, 0, .060), (s * .070, 0, .165), (s * .050, 0, .186)], .0045, 'lantern_metal', sub=6)
    for a in range(4): tube('cage', [(.044 * math.cos(a * 1.571 + .78), .044 * math.sin(a * 1.571 + .78), .068), (.056 * math.cos(a * 1.571 + .78), .056 * math.sin(a * 1.571 + .78), .115), (.044 * math.cos(a * 1.571 + .78), .044 * math.sin(a * 1.571 + .78), .172)], .0018, 'brass', seg=6)
    tube('ring', [(.0545 * math.cos(a * math.pi / 8), .0545 * math.sin(a * math.pi / 8), .115) for a in range(16)], .0018, 'brass', seg=6, sub=2, closed=True)
    tube('bail', [(-.070, 0, .16), (-.082, 0, .22), (-.045, 0, .30), (0, 0, .318), (.045, 0, .30), (.082, 0, .22), (.070, 0, .16)], .0022, 'metal_satin', seg=8)
    lathe('knob', [(0, .012), (.008, .012), (.008, 0)], (0, -.066, .020), 'brass', rot=(90, 0, 0), seg=16); finish('lantern', dist=.08)

def kettle():
    lathe('body', [(0, 0), (.078, 0), (.088, .008), (.092, .035), (.086, .075), (.066, .108), (.046, .118), (.044, .124), (0, .134)], (0, 0, 0), 'enamel', seg=48)
    lathe('lid', [(.008, .132), (.008, .142), (.014, .148), (.012, .158), (0, .160)], (0, 0, 0), 'wood_dark', seg=20)
    tube('spout', [(.080, 0, .045), (.118, 0, .070), (.130, 0, .105), (.148, 0, .122)], lambda t: .016 - .007 * t, 'enamel', seg=14)
    tube('handle', [(-.05, 0, .11), (-.060, 0, .18), (0, 0, .212), (.060, 0, .18), (.05, 0, .11)], .005, 'metal_satin'); finish('kettle', dist=.1)

def campfire():
    random.seed(12)
    for i in range(11):
        a = i / 11 * 6.283; s = random.uniform(.13, .19); cushion('rock', (s, s * .85, s * .75), (.40 * math.cos(a), .40 * math.sin(a), s * .25), 'stone', n=2.6, cuts=9, wr=.05, freq=9, rot=(0, 0, random.random() * 360))
    for i in range(6):
        a = i / 6 * 6.283 + .3; tube('log', [(.27 * math.cos(a), .27 * math.sin(a), .03), (.12 * math.cos(a), .12 * math.sin(a), .13), (-.03 * math.cos(a), -.03 * math.sin(a), .24)], lambda t, r=random.uniform(.026, .036): r, 'bark', seg=12)
    for i in range(3): a = i * 2.1; tube('log2', [(-.24 * math.cos(a), -.24 * math.sin(a), .035 + i * .02), (.24 * math.cos(a), .24 * math.sin(a), .035 + i * .02)], .03, 'charwood', seg=12, sub=1)
    lathe('ash', [(0, .03), (.2, .02), (.34, 0)], (0, 0, 0), 'embers'); finish('campfire', dist=.2)

def leaf_poly(L, W, n=10, droop=.4, split=None, fold=.25):
    """rows of (pos,uv) for a leaf along +x drooping down"""
    rows = []
    for i in range(n + 1):
        t = i / n; w = W * (math.sin(math.pi * t ** .62) ** .85) * (1 if not split else split(t)); x = L * t; z = -droop * L * t * t
        rows.append([(V((x, s * w, z + abs(s) * w * fold)), (t, s * .5 + .5)) for s in (-1, -.5, 0, .5, 1)])
    return rows
def add_leaf(bm, L, rows, M):
    g = [[bm.verts.new(M @ p) for p, u in r] for r in rows]
    for i in range(len(g) - 1):
        for j in range(4):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; vs = [g[a][b] for a, b in q]
            try: f = bm.faces.new(vs)
            except ValueError: continue
            for l, (a, b) in zip(f.loops, q): l[L].uv = rows[a][b][1]
def aim(p, yaw, pitch, roll=0, s=1): return Matrix.Translation(p) @ Euler((roll, -pitch, yaw), 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(s, 4)
def pot(r=.15, h=.26, m='ceramic_pot'):
    lathe('pot', [(0, 0), (r * .72, 0), (r * .78, .01), (r, h * .95), (r * 1.02, h), (r * .95, h), (r * .90, h * .88), (0, h * .86)], (0, 0, 0), m, seg=40); lathe('soil', [(0, h * .90), (r * .92, h * .885)], (0, 0, 0), 'soil', seg=24)

def monstera():
    random.seed(21); pot(.17, .30); bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap')
    for i in range(17):
        yaw = i * 2.4; pit = random.uniform(.75, 1.35); H = random.uniform(.40, .82); out = H * math.cos(pit) * 1.1
        e = V((out * math.cos(yaw), out * math.sin(yaw), .27 + H * math.sin(pit)))
        tube('stem', [(0, 0, .25), (e.x * .35, e.y * .35, .27 + (e.z - .27) * .62), e], .0055, 'stem', seg=6, sub=5)
        s = random.uniform(.24, .36)
        # split leaf: separate lobes around a midrib
        M = aim(e, yaw, -.35 - random.random() * .5, random.uniform(-.3, .3), s)
        for side in (-1, 1):
            for k in range(6):
                t0 = -.12 + k * .19; t1 = t0 + .165; ln = .52 * math.sin(math.pi * min(.97, .25 + k * .135)) ** .7; sw = .22 + k * .02
                pts = [[(t0, 0), (t0 + .04, .30), (t0 + sw * .55, .75), (t0 + sw + .10, 1)], [(t1 + .018, 0), (t1 + .05, .30), (t1 + sw * .5, .72), (t0 + sw + .12, 1)]]
                g = [[bm.verts.new(M @ V((x, side * y * ln, .10 * y * ln - .32 * (x * x) - .28 * (y * ln) ** 2))) for x, y in r] for r in pts]
                for j in range(3):
                    q = [(0, j), (1, j), (1, j + 1), (0, j + 1)];
                    if side > 0: q.reverse()
                    f = bm.faces.new([g[a][b] for a, b in q])
                    for l, (a, b) in zip(f.loops, q): l[L].uv = (pts[a][b][0], .5 + side * pts[a][b][1] * .5)
    bm_obj(bm, 'leaves', 'leaf_monstera', uv=None, angle=180); finish('monstera', dist=.25)

def snakeplant():
    random.seed(22); pot(.11, .20, 'ceramic_pot2'); bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap')
    for i in range(15):
        a = i * 2.4; r = .02 + .05 * (i / 15); H = random.uniform(.32, .66); rows = []
        for k in range(11):
            t = k / 10; w = .030 * (1 - t ** 5) * (.65 + .6 * math.sin(math.pi * min(1, t * .9 + .1))); rows.append([(V((H * t, s * w, .012 * abs(s) + .03 * math.sin(t * 3 + i))), (t, s * .5 + .5)) for s in (-1, -.5, 0, .5, 1)])
        add_leaf(bm, L, rows, aim(V((r * math.cos(a), r * math.sin(a), .17)), a, 1.32 + random.uniform(-.1, .18), random.uniform(-1.5, 1.5)))
    bm_obj(bm, 'leaves', 'leaf_snake', uv=None, angle=180); finish('snakeplant', dist=.2)

def pothos():
    random.seed(23); pot(.085, .13, 'ceramic_pot'); bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap')
    for i in range(13):
        a = i * 2.4; n = 4 + int(random.random() * 9); p = V((.05 * math.cos(a), .05 * math.sin(a), .13)); path = [p.copy()]
        d = V((math.cos(a), math.sin(a), .8)).normalized() * .055
        for k in range(n):
            p = p + d; d.z -= .024; d.x *= .80; d.y *= .80; d.length = .052; path.append(p.copy())
            add_leaf(bm, L, leaf_poly(1, .36, 6, .35), aim(p, a + random.uniform(-1.3, 1.3), random.uniform(-.9, .1), random.uniform(-.4, .4), random.uniform(.055, .095)))
        tube('vine', path, .0022, 'stem', seg=5, sub=2)
    bm_obj(bm, 'leaves', 'leaf_pothos', uv=None, angle=180); finish('pothos', dist=.12)

def pine(lod=0):
    random.seed(30); H = 11; bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap')
    tube('trunk', [(0, 0, -.2), (.03, .02, 1.5), (-.02, .05, 5), (.02, 0, H)], lambda t: .20 * (1 - t) ** .8 + .012, 'bark', seg=[12, 6][lod], sub=[5, 2][lod], uv='box')
    n = [170, 48][lod]
    for i in range(n):
        t = (i + random.random()) / n; z = 1.3 + (H - 1.45) * t ** .9; ln = (2.55 * (1 - t) ** .82 + .22) * random.uniform(.78, 1.12); a = i * 2.39996 + random.uniform(-.3, .3)
        up = .30 * t + .02; w = ln * [.42, .62][lod]; seg = [4, 2][lod]
        for roll in ([-.42, .42] if lod == 0 else [0]):
            g = []
            for k in range(seg + 1):
                u = k / seg; x = ln * u; zz = up * x - .20 * ln * u * u + .05 * ln * u ** 4
                g.append([bm.verts.new(V((0, 0, z)) + Matrix.Rotation(a, 3, 'Z') @ V((x, s * w * math.cos(roll), zz + s * w * math.sin(roll) - abs(s) * w * .22))) for s in (-1, 0, 1)])
            for k in range(seg):
                for j in range(2):
                    q = [(k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1)]; f = bm.faces.new([g[c][d] for c, d in q])
                    for l, (c, d) in zip(f.loops, q): l[L].uv = (c / seg, d / 2)
    o = bm_obj(bm, 'needles', 'needles', uv=None, angle=180)
    for v in o.data.vertices: pass
    finish(['pine', 'pine_lod'][lod], ao=False)

def tree():
    random.seed(31); bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap')
    tube('trunk', [(0, 0, -.1), (.04, .03, 1.2), (-.03, .06, 2.6), (.05, 0, 4.2)], lambda t: .13 * (1 - t) ** .7 + .02, 'bark', seg=10)
    tips = []
    for i in range(9):
        a = i * 2.4; z = 2.0 + i * .24; e = V((1.5 * math.cos(a) * (1 - i * .05), 1.5 * math.sin(a) * (1 - i * .05), z + 1.2)); tube('br', [(0, .04, z), (e.x * .5, e.y * .5, z + .75), e], lambda t: .045 * (1 - t) + .008, 'bark', seg=6); tips.append(e); tips.append(V((e.x * .55, e.y * .55, z + .9)))
    for i in range(210):
        c = random.choice(tips) + V((random.gauss(0, .42), random.gauss(0, .42), random.gauss(.15, .36))); s = random.uniform(.35, .6); M = Matrix.Translation(c) @ Euler([random.random() * 6.3 for _ in range(3)]).to_matrix().to_4x4()
        f = bm.faces.new([bm.verts.new(M @ V(p) ) for p in ((-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0))])
        for l, u in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[L].uv = u
    bm_obj(bm, 'foliage', 'foliage', uv=None, angle=180); finish('tree', ao=False)

def palm():
    random.seed(33); bm = bmesh.new(); L = bm.loops.layers.uv.new('UVMap'); H = 6.2; top = V((1.15, .1, H))
    path = [(0, 0, -.2), (.18, .02, 2), (.60, .06, 4.2), top]; tube('trunk', path, lambda t: .15 - .055 * t + .012 * (abs(math.sin(t * 75)) ** 3), 'palm_trunk', seg=14, sub=30)
    for i in range(20):
        a = i * 2.4; el = random.uniform(-.25, 1.15); ln = random.uniform(2.1, 2.8); pts = []
        for k in range(15): u = k / 14; r = ln * u; pts.append(top + Matrix.Rotation(a, 3, 'Z') @ V((r * math.cos(el) * (1 - .12 * u), 0, r * math.sin(el) - 1.55 * u ** 2.1 * (.6 + .4 * math.cos(el)))))
        tube('rib', pts, lambda t: .020 * (1 - t) + .003, 'stem', seg=5, sub=1)
        for k in range(1, 15):
            for sub in (0, .34, .67):
                if k + sub > 14: continue
                u = (k + sub) / 14; p = pts[k].lerp(pts[min(14, k + 1)], sub); fw = (pts[min(14, k + 1)] - pts[k - 1]).normalized(); side = fw.cross(V((0, 0, 1))).normalized()
                for s in (-1, 1):
                    l_ = .74 * math.sin(math.pi * (.12 + u * .80)) ** .7; d = (side * s * .9 + fw * .55 - V((0, 0, .30 + .5 * random.random()))).normalized() * l_; w = fw * .055
                    vs = [bm.verts.new(p - w * .5), bm.verts.new(p + w), bm.verts.new(p + d * .6 + w * .9 - V((0, 0, .02))), bm.verts.new(p + d * 1.0 - V((0, 0, .14 * l_))), bm.verts.new(p + d * .6 - w * .6 - V((0, 0, .02)))]
                    f = bm.faces.new(vs)
                    for l, uv in zip(f.loops, ((0, .3), (0, .7), (.6, .8), (1, .5), (.6, .2))): l[L].uv = uv
    for i in range(5): cushion('coco', (.20, .20, .23), top + V((.17 * math.cos(i * 1.3), .17 * math.sin(i * 1.3), -.16)), 'coconut', n=2.2, cuts=5)
    bm_obj(bm, 'fronds', 'leaf_palm', uv=None, angle=180); finish('palm', ao=False)

def rock(): random.seed(14); cushion('rock', (1, .8, .7), (0, 0, .22), 'stone', n=2.7, cuts=18, wr=.22, freq=2.4); finish('rock', dist=.4)

def guitar():
    out = smooth([(0, .245), (.10, .235), (.155, .165), (.145, .085), (.118, .03), (.135, -.05), (.185, -.13), (.175, -.215), (.09, -.262), (0, -.268), (-.09, -.262), (-.175, -.215), (-.185, -.13), (-.135, -.05), (-.118, .03), (-.145, .085), (-.155, .165), (-.10, .235)] and [V((x, y, 0)) for x, y in [(0, .245), (.10, .235), (.155, .165), (.145, .085), (.118, .03), (.135, -.05), (.185, -.13), (.175, -.215), (.09, -.262), (0, -.268), (-.09, -.262), (-.175, -.215), (-.185, -.13), (-.135, -.05), (-.118, .03), (-.145, .085), (-.155, .165), (-.10, .235)]], 4, True)
    rows = [[V((p.x * k, p.y * k, z)) for p in out] for k, z in ((.0, 0), (.97, 0), (1, .004), (1, .096), (.985, .100))]; loft('sides', rows, 'guitar_side', closed=True, angle=35)
    loft('top', [[V((p.x * k, p.y * k, .1005)) for p in out] for k in (.99, .5, 0)], 'guitar_top', closed=True, flip=True)
    lathe('hole', [(0, .1012), (.048, .1012)], (0, .045, 0), 'plastic_black'); lathe('rosette', [(.050, .1014), (.060, .1014)], (0, .045, 0), 'wood_dark')
    rbox('bridge', (.15, .03, .012), (0, -.115, .106), 'wood_dark', r=.004); rbox('neck', (.054, .42, .022), (0, .42, .100), 'guitar_side', r=.008); rbox('board', (.056, .50, .008), (0, .385, .114), 'wood_dark', r=.002)
    for i in range(14): rbox('fret', (.055, .0018, .0015), (0, .62 - .46 * (1 - .5 ** (i / 9)), .1185), 'brass', r=0)
    rbox('head', (.075, .17, .018), (0, .70, .094), 'wood_dark', r=.008, rot=(-9, 0, 0))
    for s in (-1, 1):
        for i in range(3): lathe('peg', [(0, .022), (.007, .02), (.007, .006), (.003, 0)], (s * .036, .65 + i * .045, .095), 'brass', rot=(0, s * 90, 0), seg=10)
    for i in range(6): tube('str', [(-.0215 + i * .0086, -.115, .1155), (-.019 + i * .0076, .625, .1215)], .0006, 'brass', sub=1, seg=4)
    finish('guitar', dist=.12, floor=None)

def backpack():
    random.seed(15); m = 'canvas_ochre'
    cushion('body', (.34, .22, .50), (0, 0, .26), m, n=4, cuts=20, wr=.02, freq=8); cushion('lid', (.35, .24, .11), (0, .01, .52), 'leather_cognac', n=4, cuts=12, wr=.012); cushion('pkt', (.25, .10, .22), (0, .13, .19), m, n=4, cuts=12, wr=.014)
    for s in (-1, 1): tube('strap', [(s * .09, .135, .50), (s * .09, .185, .38), (s * .09, .188, .28)], .013, 'leather_cognac', flat=.25); rbox('buckle', (.034, .01, .028), (s * .09, .192, .31), 'brass', r=.004)
    r = tube('roll', [(-.23, 0, .63), (.23, 0, .63)], .068, 'nylon_orange', seg=20, sub=1); 
    for s in (-1, 1): tube('rs', [(s * .12, .071 * math.cos(a * .785), .63 + .071 * math.sin(a * .785)) for a in range(8)], .009, 'leather_cognac', flat=.3, closed=True, sub=2)
    finish('backpack', dist=.15)

def headphones():
    tube('band', [(-.082, 0, .03), (-.084, 0, .10), (-.05, 0, .165), (0, 0, .185), (.05, 0, .165), (.084, 0, .10), (.082, 0, .03)], .010, 'leather_black', flat=.5)
    for s in (-1, 1): cushion('cup', (.030, .068, .082), (s * .078, 0, .0), 'plastic_black', n=2.6, cuts=8, wr=0); cushion('pad', (.022, .076, .090), (s * .060, 0, .0), 'leather_cognac', n=2.6, cuts=8, wr=0)
    finish('headphones', dist=.06, floor=None)

G = {'a': [sofa, armchair, pillow, rock, mug], 'b': [bed, lantern, kettle], 'c': [throw_, blanket, sleeping_bag], 'd': [lounger, bench, campfire, guitar, backpack, headphones], 'e': [monstera, snakeplant, pothos, pine, lambda: pine(1), tree, palm]}
if __name__ == '__main__':
    reset()
    for f in G[sys.argv[-1]]: f()
