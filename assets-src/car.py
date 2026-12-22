import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
random.seed(4)

def interior():
    K = lambda x: (x / .74) ** 2
    sec = smooth([(0, .99, .925), (0, .86, .945), (0, .72, .952), (0, .645, .946), (0, .606, .930), (0, .594, .906), (0, .602, .888), (0, .618, .880)], 5)
    low = smooth([(0, .612, .840), (0, .594, .832), (0, .582, .812), (0, .577, .780), (0, .584, .735), (0, .605, .690), (0, .650, .630), (0, .710, .570), (0, .78, .47)], 5)
    xs = [(-.76 + 1.52 * i / 48) for i in range(49)]
    def row(pts, x):
        k = K(x); out = []
        for p in pts:
            f = max(0, (p.y - .6) / .39); out.append(V((x, p.y - .10 * k * f - .045 * k * (1 - f), p.z - .012 * k)))
        return out
    loft('dash_top', [row(sec, x) for x in xs], 'dash_dark', angle=80, flip=True)
    loft('dash_low', [row(low, x) for x in xs], 'leather_cognac', angle=80, flip=True)
    trim = [V((0, .618, .880)), V((0, .6205, .868)), V((0, .6205, .852)), V((0, .612, .840))]
    loft('dash_trim', [row(trim, x) for x in xs], 'wood_walnut', angle=80, flip=True)
    amb = [row([V((0, .598, .8355))], x)[0] for x in xs]
    tube('amb_dash', amb, .0032, 'ambient', seg=6, sub=1, uv='box')
    for x in [i * .0125 - .70 for i in range(113)]:        # contrast stitching
        if abs(x) < .16: continue
        p = row([V((0, .5795, .800))], x)[0]; rbox('st', (.0075, .0022, .0022), p, 'stitch', r=.0009, seg=1)
    # vents
    for cx, w in ((-.60, .17), (.60, .17), (-.085, .15), (.085, .15)):
        p = row([V((0, .604, .800 if abs(cx) < .2 else .802))], cx)[0]; z = p.z - .002; y = p.y - .030
        rbox('vent_frame', (w + .014, .03, .058), (cx, y + .013, z), 'metal_satin', r=.012, seg=4)
        rbox('vent_in', (w, .012, .046), (cx, y - .001, z), 'plastic_black', r=.008)
        for i in range(4): rbox('slat', (w - .012, .012, .0025), (cx, y - .006, z - .015 + i * .01), 'plastic_gloss', r=.001, seg=1, rot=(18, 0, 0))
        rbox('vent_tab', (.012, .012, .012), (cx, y - .010, z), 'metal_satin', r=.003)
    rbox('glovebox', (.40, .020, .15), (-.37, .578, .722), 'leather_cognac', r=.012, seg=4, rot=(12, 0, 0))
    rbox('glove_btn', (.05, .01, .012), (-.37, .562, .785), 'metal_satin', r=.004, rot=(12, 0, 0))
    # floating displays
    rbox('screen_back', (.372, .016, .218), (0, .575, .972), 'plastic_gloss', r=.012, seg=4, rot=(-8, 0, 0))
    rbox('screen_rim', (.376, .010, .222), (0, .580, .972), 'metal_satin', r=.013, seg=4, rot=(-8, 0, 0))
    rbox('screen_stand', (.12, .06, .10), (0, .615, .93), 'plastic_black', r=.02)
    rbox('cluster_back', (.30, .016, .115), (.37, .60, .975), 'plastic_gloss', r=.012, seg=4, rot=(-10, 0, 0))
    rbox('cluster_stand', (.14, .05, .06), (.37, .63, .935), 'plastic_black', r=.015)
    c = rbox('cluster', (.284, .001, .10), (0, 0, 0), 'cluster', r=0, keep=True)
    me = c.data
    for li, l in enumerate(me.loops):
        co = me.vertices[l.vertex_index].co; me.uv_layers[0].data[li].uv = (co.x / .284 + .5, co.z / .10 + .5)
    place(c, (.37, .5905, .9735), (-10, 0, 0))
    # centre console
    rows = []
    for i in range(18):
        t = i / 17; y = .60 - .92 * t; w = .125 + .012 * t; z = .70 - .115 * min(1, t * 2.2) ** .8 + .0 * t
        prof = [(-w, .30), (-w - .004, .45), (-w, z - .035), (-w + .012, z - .008), (-w + .03, z), (0, z + .002), (w - .03, z), (w - .012, z - .008), (w, z - .035), (w + .004, .45), (w, .30)]
        rows.append([V((a, y, b)) for a, b in prof])
    loft('console', rows, 'leather_cognac', angle=50)
    rbox('console_top', (.185, .44, .012), (0, .245, .594), 'plastic_gloss', r=.005, rot=(3.2, 0, 0))
    rbox('console_wood', (.165, .20, .012), (0, .33, .604), 'wood_walnut', r=.004, rot=(3.2, 0, 0))
    for y in (.165, .075):
        lathe('cup', [(.046, .008), (.046, .013), (.041, .014), (.039, .008), (.037, -.05), (0, -.052)], (0, y, .592), 'metal_satin')
    rbox('gear_boot', (.05, .075, .02), (0, .345, .615), 'plastic_black', r=.01)
    cushion('gear', (.042, .066, .05), (0, .34, .645), 'leather_black', n=3, cuts=6, wr=0)
    rbox('gear_cap', (.026, .036, .006), (0, .34, .671), 'metal_satin', r=.003)
    for x in (-.05, .05): lathe('knob', [(0, .024), (.019, .024), (.0215, .021), (.0215, 0), (.024, -.002)], (x, .43, .612), 'metal_satin', seg=28)
    cushion('armrest', (.215, .34, .07), (0, -.17, .635), 'leather_cognac', n=6, cuts=10, puff=.12)
    # floor
    loft('floor', [[V((x, y, .30 + (.0 if y < .55 else (y - .55) * .9))) for y in [(-1.4 + i * .13) for i in range(19)]] for x in (-.76, -.4, 0, .4, .76)], 'carpet', flip=True)
    for s in (-1, 1): rbox('mat', (.42, .5, .012), (s * .40, .35, .312), 'rubber', r=.005)
    for x, w in ((.34, .05), (.47, .07)): rbox('pedal', (w, .015, .075), (x, .74, .47), 'metal_satin', r=.006, rot=(-35, 0, 0))
    seats(); doors(); shell(); wheel(); outside()
    finish('car_interior', dist=.22, floor=None)

def seat(x, y, back=20, w=.52):
    def bolster(p):
        a = max(0, (abs(p.x) - .55) / .45); g = 0
        if abs(p.x) < .6: g = -.006 * math.exp(-((((p.y * 4.5) % 1) - .5) / .13) ** 2)
        s = -.007 * math.exp(-((abs(p.x) - .6) / .035) ** 2)
        return (0, 0, (.040 * a * a + g + s) if p.z > 0 else 0)
    cushion('seat_base', (w, .52, .16), (x, y + .02, .515), 'leather_cognac', n=5, cuts=34, fn=bolster, wr=.0025, rot=(7, 0, 0))
    b = cushion('seat_back', (w - .01, .64, .13), (0, .33, 0), 'leather_cognac', n=5, cuts=34, fn=bolster, wr=.0025)
    place(b, (x, y - .235, .58), (90 + back, 0, 0), (1, 1, -1))
    place(cushion('headrest', (.27, .19, .095), (0, .755, .012), 'leather_cognac', n=4, cuts=10, puff=.1), (x, y - .235, .58), (90 + back, 0, 0), (1, 1, -1))
    for sx in (-.06, .06): place(tube('post', [(sx, .60, 0), (sx, .70, 0)], .006, 'metal_satin', sub=1), (x, y - .235, .58), (90 + back, 0, 0), (1, 1, -1))
    place(cushion('seat_shell', (w - .03, .60, .05), (0, .33, -.055), 'plastic_black', n=6, cuts=8, wr=0), (x, y - .235, .58), (90 + back, 0, 0), (1, 1, -1))
    rbox('seat_side', (w + .01, .42, .10), (x, y - .01, .40), 'plastic_black', r=.03)
    for s in (-1, 1): rbox('rail', (.03, .5, .03), (x + s * .17, y, .325), 'metal_dark', r=.005)

def seats():
    seat(-.39, -.02, 22); seat(.39, .10, 14)
    cushion('rear_base', (1.32, .50, .17), (0, -.92, .53), 'leather_cognac', n=7, cuts=26, wr=.003, rot=(8, 0, 0), fn=lambda p: (0, 0, -.007 * math.exp(-((((p.x * 6) % 1) - .5) / .12) ** 2) if p.z > 0 else 0))
    b = cushion('rear_back', (1.32, .60, .14), (0, .30, 0), 'leather_cognac', n=7, cuts=26, wr=.003, fn=lambda p: (0, 0, -.007 * math.exp(-((((p.x * 6) % 1) - .5) / .12) ** 2) if p.z > 0 else 0))
    place(b, (0, -1.16, .58), (112, 0, 0), (1, 1, -1))
    for x in (-.40, .40): cushion('rh', (.25, .075, .14), (x, -1.36, 1.19), 'leather_cognac', n=4, cuts=8, rot=(-20, 0, 0))
    for s in (-1, 1): tube('belt', [(s * .655, -.27, 1.17), (s * .60, -.25, .98), (s * .635, -.24, .70), (s * .67, -.22, .42)], .023, 'fabric_dark', seg=8, flat=.07, sub=6)
    for s in (-1, 1): rbox('belt_anchor', (.02, .04, .06), (s * .662, -.275, 1.18), 'plastic_black', r=.008)

def doors():
    keep = len(PARTS)
    def door(y0, y1, n):
        ys = [y0 + (y1 - y0) * i / n for i in range(n + 1)]
        lower = smooth([(.70, 0, .30), (.742, 0, .40), (.748, 0, .52), (.735, 0, .60)], 4)
        arm = smooth([(.735, 0, .60), (.68, 0, .622), (.648, 0, .645), (.642, 0, .668), (.655, 0, .682), (.70, 0, .690), (.738, 0, .704), (.748, 0, .74), (.748, 0, .80)], 4)
        up = smooth([(.748, 0, .80), (.740, 0, .86), (.715, 0, .905), (.716, 0, .927), (.735, 0, .938), (.775, 0, .938)], 4)
        def r(pts, y):
            e = min(1, max(0, (y0 - y) / .22)) * min(1, max(0, (y - y1) / .12 + .3)); e = e * e * (3 - 2 * e)
            return [V((p.x if p.x > .735 else .735 + (p.x - .735) * (.25 + .75 * e), y, p.z)) for p in pts]
        loft('door_low', [r(lower, y) for y in ys], 'dash_dark', angle=70); loft('door_arm', [r(arm, y) for y in ys], 'leather_cognac', angle=70); loft('door_up', [r(up, y) for y in ys], 'dash_dark', angle=70)
        tube('amb_door', [(.7455, y, .803) for y in ys[1:-1]], .0032, 'ambient', seg=6, sub=1)
        m = (y0 + y1) / 2
        rbox('door_trim', (.008, abs(y1 - y0) * .72, .03), (.744, m, .826), 'wood_walnut', r=.003)
        tube('door_handle', [(.733, m + .16, .86), (.700, m + .15, .862), (.698, m + .04, .862), (.733, m + .03, .86)], .008, 'metal_satin', flat=.7)
        lathe('spk', [(0, .006), (.058, .004), (.064, 0), (.064, -.01)], (.738, m + .20, .46), 'metal_mesh', rot=(0, -90, 0))
        lathe('spk_ring', [(.063, .004), (.068, .006), (.072, 0)], (.738, m + .20, .46), 'metal_satin', rot=(0, -90, 0))
        rbox('switch_plate', (.05, .15, .006), (.678, m + .13, .689), 'plastic_gloss', r=.003)
        for i in range(2): rbox('switch', (.018, .03, .01), (.676, m + .10 + i * .05, .694), 'metal_satin', r=.003, rot=(6, 0, 0))
        rbox('pocket', (.03, abs(y1 - y0) * .55, .09), (.735, m - .02, .37), 'plastic_black', r=.012)
    door(.93, -.27, 26); door(-.31, -1.20, 20); mirror(PARTS[keep:])

def shell():
    keep = len(PARTS)
    tube('apillar', [(.728, .885, .905), (.660, .60, 1.10), (.606, .375, 1.255), (.568, .235, 1.345)], .040, 'headliner', seg=14, flat=.8)
    tube('rail', [(.575, .27, 1.345), (.588, 0, 1.362), (.588, -.5, 1.355), (.575, -.95, 1.315), (.60, -1.25, 1.17), (.64, -1.45, .96)], .036, 'headliner', seg=14)
    tube('bpillar', [(.735, -.29, .90), (.68, -.29, 1.10), (.592, -.29, 1.36)], .045, 'headliner', seg=14, flat=1.3)
    for y in (.02, -.75): tube('grab', [(.566, y + .10, 1.325), (.535, y + .08, 1.295), (.535, y - .08, 1.295), (.566, y - .10, 1.325)], .009, 'dash_dark')
    mirror(PARTS[keep:])
    ys = [.27 - 1.27 * i / 18 for i in range(19)]
    loft('roof', [[V((x * .60, y, 1.392 - .045 * x * x - .035 * max(0, (y + .15) / .42) ** 2 - .06 * max(0, (-y - .45) / .55) ** 2)) for x in [j / 10 - 1 for j in range(21)]] for y in ys], 'headliner', angle=80, flip=True)
    tube('header', [(-.58, .262, 1.345), (0, .235, 1.362), (.58, .262, 1.345)], .024, 'headliner', seg=12)
    loft('shelf', [[V((x, y, .945 - (y + 1.2) * .06)) for x in (-.70, 0, .70)] for y in (-1.27, -1.55)], 'carpet')
    for s in (-1, 1): place(cushion('visor', (.36, .14, .018), (0, 0, 0), 'headliner', n=8, cuts=8, wr=0), (s * .34, .175, 1.333), (-8, 0, 0))
    rbox('dome', (.17, .13, .022), (0, .12, 1.352), 'headliner', r=.01, rot=(-6, 0, 0))
    for s in (-1, 1): rbox('dome_lamp', (.045, .055, .008), (s * .045, .115, 1.340), 'dome_light', r=.004, rot=(-6, 0, 0))
    tube('mir_arm', [(0, .30, 1.335), (0, .27, 1.30), (0, .245, 1.275)], .008, 'plastic_black')
    cushion('mir', (.25, .034, .072), (0, .235, 1.262), 'plastic_black', n=5, cuts=8, wr=0, rot=(12, 0, -14))
    m = cushion('mirror_glass', (.234, .004, .058), (0, -.0165, 0), 'mirror', n=7, cuts=8, wr=0); place(m, (0, .235, 1.262), (12, 0, -14))
    # glass — UVs in metres
    def glass(name, a, b, bulge, n=(20, 10), flip=False):
        rows = []
        for j in range(n[1] + 1):
            v = j / n[1]; rows.append([V(a(i / n[0])).lerp(V(b(i / n[0])), v) + V(bulge) * (1 - (2 * i / n[0] - 1) ** 2) * v * (1 - v) * 4 for i in range(n[0] + 1)])
        wd = (rows[0][-1] - rows[0][0]).length; hd = (rows[-1][n[0] // 2] - rows[0][n[0] // 2]).length
        o = loft(name, rows, 'glass', uvfn=lambda r, c: ((c / n[0] - .5) * wd, r / n[1] * hd), flip=flip, angle=180, keep=True); return o
    glass('glass_front', lambda t: ((t - .5) * 1.46, .965 - .10 * (2 * t - 1) ** 2, .925), lambda t: ((t - .5) * 1.16, .262 - .025 * (2 * t - 1) ** 2, 1.352), (0, .03, .03), (28, 14))
    for s, nm in ((-1, 'L'), (1, 'R')):
        glass(f'glass_{nm}', lambda t: (s * .742, .885 - 1.155 * t, .93), lambda t: (s * .588, .245 - .515 * t, 1.355), (s * .012, 0, 0), (12, 8))
        glass(f'glass_r{nm}', lambda t: (s * .742, -.31 - 1.10 * t, .93), lambda t: (s * .588, -.31 - .70 * t, 1.335), (s * .012, 0, 0), (12, 8))
    glass('glass_back', lambda t: ((.5 - t) * 1.28, -1.50, .955), lambda t: ((.5 - t) * 1.12, -1.0, 1.335), (0, -.03, .02), (14, 8))

def wheel():
    n0 = len(PARTS)
    tube('sw_rim', [(.183 * math.cos(a * math.pi / 8), 0, .180 * math.sin(a * math.pi / 8) - (.018 if a in (11, 12, 13) else 0)) for a in range(16)], .0165, 'leather_black', seg=14, sub=5, closed=True)
    cushion('sw_hub', (.17, .045, .115), (0, .012, -.008), 'leather_black', n=4, cuts=10, wr=0)
    for s in (-1, 1):
        cushion('sw_spoke', (.12, .02, .042), (s * .115, .004, .002), 'plastic_gloss', n=5, cuts=6, wr=0)
        for i in range(2): rbox('sw_btn', (.022, .008, .010), (s * .112, -.008, .008 - i * .016), 'metal_satin', r=.003)
    cushion('sw_spoke3', (.045, .02, .11), (0, .004, -.115), 'metal_satin', n=5, cuts=6, wr=0)
    lathe('sw_logo', [(0, .003), (.013, .003), (.0155, 0), (.0155, -.004)], (0, -.013, -.004), 'metal_satin', rot=(90, 0, 0), seg=28)
    parts = PARTS[n0:]
    for o in bpy.context.selected_objects: o.select_set(False)
    # one keep-group per material so the wheel stays separate
    for o in parts: place(o, (.37, .40, .845), (-24, 0, 0))
    tube('column', [(.37, .43, .835), (.37, .62, .76)], .038, 'plastic_black', sub=1, seg=18)
    for s in (-1, 1): tube('stalk', [(.37 + s * .03, .455, .845), (.37 + s * .15, .44, .862)], .006, 'plastic_black', sub=1)

def outside():
    xs = [i / 14 * 2 - 1 for i in range(15)]; ys = [1.02 + 1.02 * i / 16 for i in range(17)]
    def hz(x, y):
        t = (y - 1.02) / 1.02; c = .012 * math.exp(-((abs(x) - .52) / .05) ** 2)
        return .895 - .055 * t - .10 * t ** 4 - .035 * x * x * (1 + t) - .10 * max(0, abs(x) - .86) ** 1.2 * 3 + c
    loft('ext_hood', [[V((x * (.80 - .03 * ((y - 1.02) / 1.02) ** 2), y, hz(x, y))) for x in xs] for y in ys], 'car_paint', angle=60, keep=True)
    loft('ext_cowl', [[V((x * .78, 1.03 - .10 * x * x * f, .885 + .02 * (1 - f))) for x in xs] for f in (0, .5, 1)], 'plastic_black', flip=True, keep=True)
    for nm, px, L in (('L', -.10, .56), ('R', .62, .60)):   # wipers: origin = pivot, blade along -x in local space
        n0 = len(PARTS)
        tube('w1', [(0, 0, 0), (-.12, .0, .012), (-L * .5, 0, .014)], .007, 'plastic_black', seg=8)
        rbox('w2', (L, .010, .006), (-L * .55, .002, .010), 'plastic_black', r=.002, seg=1)
        rbox('w3', (L, .004, .012), (-L * .55, .003, .003), 'rubber', r=.001, seg=1)
        g = PARTS[n0:]
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join()
        for o in g[1:]: PARTS.remove(o)
        g[0].name = f'ext_wiper_{nm}'; g[0]['keep'] = True; g[0].location = (px, 1.0, .925)
    for s, nm in ((-1, 'L'), (1, 'R')):
        o = cushion(f'ext_mirror_{nm}', (.20, .10, .13), (s * .92, .72, .99), 'car_paint', n=4, cuts=10, wr=0, keep=True)
        cushion(f'ext_mglass_{nm}', (.165, .006, .10), (s * .92, .668, .99), 'mirror', n=6, cuts=8, wr=0, keep=True, rot=(0, 0, s * -10))

def sedan():
    st = [(-2.25, .62, .45, .74), (-2.18, .80, .30, .88), (-1.9, .87, .24, .95), (-1.3, .90, .22, .97), (0, .91, .22, .95), (.9, .90, .22, .93), (1.6, .87, .24, .84), (2.05, .80, .28, .74), (2.2, .60, .42, .62)]
    S = smooth([V((a, b, 0)) for a, b, c, d in st], 4); Z = smooth([V((c, d, 0)) for a, b, c, d in st], 4)
    def ring(y, w, zb, zt, n=5, m=28):
        out = []
        for i in range(m):
            a = i / m * 2 * math.pi; c, s = math.cos(a), math.sin(a)
            out.append(V((w * math.copysign(abs(c) ** (2 / n), c), y, (zb + zt) / 2 + (zt - zb) / 2 * math.copysign(abs(s) ** (2 / n), s))))
        return out
    loft('body', [ring(S[0].x + .0, .02, .58, .60)] + [ring(a.x, a.y, b.x, b.y) for a, b in zip(S, Z)] + [ring(S[-1].x, .02, .51, .53)], 'car_paint', closed=True, angle=50)
    G = [(-1.75, .62, .93, .96), (-1.35, .68, .93, 1.16), (-.75, .68, .93, 1.37), (0, .69, .93, 1.43), (.45, .68, .93, 1.36), (.95, .66, .92, 1.08), (1.2, .62, .90, .93)]
    A = smooth([V((a, b, 0)) for a, b, c, d in G], 4); B = smooth([V((c, d, 0)) for a, b, c, d in G], 4)
    loft('glasshouse', [ring(a.x, a.y, b.x, b.y, 3.2) for a, b in zip(A, B)], 'car_glass', closed=True, angle=50)
    loft('roofskin', [[V((x * .56, y, 1.445 - .05 * x * x - .055 * ((y + .25) / .75) ** 2)) for x in (-1, -.5, 0, .5, 1)] for y in [-.95 + i * .2 for i in range(8)]], 'car_paint')
    for x in (-.80, .80):
        for y in (-1.38, 1.38):
            lathe('tyre', [(.20, .10), (.30, .11), (.325, .08), (.325, -.08), (.30, -.11), (.20, -.10)], (x, y, .325), 'rubber', rot=(0, 90, 0), seg=28)
            lathe('rim', [(0, .07), (.06, .08), (.18, .06), (.21, .09)], (x, y, .325), 'metal_satin', rot=(0, 90 if x > 0 else -90, 0), seg=20)
    for s in (-1, 1):
        cushion('headlight', (.34, .10, .10), (s * .58, 2.09, .66), 'headlight', n=4, cuts=5, wr=0, rot=(0, 0, s * -18))
        cushion('taillight', (.42, .08, .09), (s * .56, -2.16, .78), 'taillight', n=4, cuts=5, wr=0, rot=(0, 0, s * 14))
    rbox('grille', (.62, .06, .16), (0, 2.13, .50), 'plastic_black', r=.03)
    finish('sedan', dist=.4)

if __name__ == '__main__':
    reset(); {'interior': interior, 'sedan': sedan}[sys.argv[-1]]()
