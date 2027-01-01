"""山嶽・多恩 正式版（粗模階段）。執行：python3 dorn.py <遊戲資料.json> <輸出資料夾>
和阿爾共用建模工具（../alder/bl.py）、臉、髮束與握拳；座標直接寫成品尺寸，不套比例。"""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
from bl import *
import alder as A
from scipy.spatial import HalfspaceIntersection

WARP.clear()
COLORS.update(內襯=0x6e3422, 皮膚=0xecbb94, 頭髮=0xa8742f, 皮革=0x43332a, 深布=0x2b2524, 岩石=0xaba193, 暗岩=0x756a60, 赭布=0xb0512a, 米白=0xe9dcc0, 礦脈=0xffb03a, 長褲=0x3a322f, 靴子=0x4b382b, 鞋底=0x1e1917, 古銅=0xa8793c, 刃面=0xd8d2c6, 手套=0x372b25)
A.SWATCH[:] = [linear(h) for h in (0x5e3c1a, 0x8a5c26, 0xb58238, 0xdcb061)]
HEAD, LIFT = .845, .010
SX, EX, WX = .200, .220, .230   # 肩、肘、腕關節的 X
AZ = lambda n: np.linspace(0, TAU, n, endpoint=False)
axis = lambda p: V(0, p[1], 0)
rot = lambda ax, deg: (lambda a, c, s: np.array([[c+a[0]**2*(1-c), a[0]*a[1]*(1-c)-a[2]*s, a[0]*a[2]*(1-c)+a[1]*s], [a[1]*a[0]*(1-c)+a[2]*s, c+a[1]**2*(1-c), a[1]*a[2]*(1-c)-a[0]*s], [a[2]*a[0]*(1-c)-a[1]*s, a[2]*a[1]*(1-c)+a[0]*s, c+a[2]**2*(1-c)]]))(norm(V(*ax)), math.cos(math.radians(deg)), math.sin(math.radians(deg)))

# ── 岩石 ──
def rock(m, c, r, seed=0, R=np.eye(3), cuts=(), n=13, rough=.13, mat=0):
    """由平面切出來的岩塊：每個面都是平的。r：三軸半徑；cuts：額外切面 (方向, 距離比例)，用來做平頂、斷面"""
    g = np.random.default_rng(seed); k = np.arange(n)+.5; ph = np.arccos(1-2*k/n); th = math.pi*(1+5**.5)*k+g.uniform(0, 6)
    D = np.stack([np.cos(th)*np.sin(ph), np.cos(ph), np.sin(th)*np.sin(ph)], -1); D = norm(D+g.normal(0, .16, D.shape)); H = 1+g.uniform(-rough, rough, n)
    for d, h in cuts: D = np.vstack([D, norm(V(*d))]); H = np.r_[H, h]
    hs = HalfspaceIntersection(np.c_[D, -H*.86], np.zeros(3)); P = hs.intersections; key = {}; idx = []
    for p in P: k = tuple(np.round(p, 5)); idx.append(key.setdefault(k, len(key)))
    Q = np.array(list(key)); b = m.add((Q*np.asarray(r))@R.T+np.asarray(c))
    r = np.asarray(r, float); thin = int(np.argmin(r)); ax = [i for i in range(3) if i != thin]; isl = len(ISLANDS); flat = []  # 貼圖：沿最薄的軸分成正反兩片，由中心往外攤平，側面才不會被壓扁
    for g_ in (1, -1): ab = norm(Q[:, ax]); k_ = np.linalg.norm(Q[:, ax], axis=1); q = ab*(.2*np.arctan2(k_, g_*Q[:, thin])+.8*k_)[:, None]*r[ax]; flat.append(q); w = np.ptp(q, 0); ISLANDS.append(dict(W=float(w[0]), U=V(0, w[0]), V=V(0, w[1]), wrap=False, C=2))
    for d, h in zip(D, H):
        on = [i for i, q in enumerate(Q) if abs(q@d-h*.86) < 2e-4]
        if len(on) < 3: continue
        o = Q[on].mean(0); u = norm(np.cross(d, (.3, .5, .81))); v = np.cross(d, u); on.sort(key=lambda i: math.atan2((Q[i]-o)@v, (Q[i]-o)@u)); m.face([b+i for i in on], mat, [tuple(flat[int(d[thin] < 0)][i]) for i in on], isl+int(d[thin] < 0))
    return m
def plate(m, poly, fn, h=.02, lip=.012, mat=0, back=.006, top=.0, rise=None):
    """貼著身體的岩板：poly 為外框；fn(x, y, 離表面距離) → 點。邊緣斜切，中央略高"""
    Q = np.array(poly, float); c = Q.mean(0); d = norm(Q-c); L = [(Q, -back), (Q, h*.62), (Q-d*lip, h)]; rows = [[fn(*p, o+(rise(*p) if rise else 0)*(i > 0)) for p in q] for i, (q, o) in enumerate(L)]
    n = len(Q); b = m.add(rows); k = m.add([fn(*c, h+top+(rise(*c) if rise else 0))]); sc = V(*[np.linalg.norm(np.asarray(fn(*(c+q), h))-fn(*(c-q), h))/2e-3 for q in np.eye(2)*1e-3])  # 外框座標可能是角度，換成公尺
    F2 = (Q-c)*sc; flat = np.vstack([F2+norm(F2)*(back+h*.62), F2, (Q-d*lip-c)*sc, [[0, 0]]]); isl = len(ISLANDS); ISLANDS.append(dict(W=float(np.ptp(flat[:, 0])), U=V(0, 1), V=V(0, float(np.ptp(flat[:, 1]))), wrap=False, C=n)); T = [tuple(q) for q in flat]
    for r in (0, 1):
        for i in range(n): j = (i+1) % n; q = (r*n+i, r*n+j, (r+1)*n+j, (r+1)*n+i); m.face([b+g for g in q], mat, [T[g] for g in q], isl)
    for i in range(n): j = (i+1) % n; m.face((b+2*n+i, b+2*n+j, k), mat, [T[2*n+i], T[2*n+j], T[3*n]], isl)
    return m
def stone(m, name, mats, coll, bevel=.0035, **k):
    o = m.build(name, mats, coll, sharp=12, **k); b = o.modifiers.new('倒角', 'BEVEL'); b.width = bevel; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(24)
    if len(o.modifiers) > 1: o.modifiers.move(len(o.modifiers)-1, 0)  # 先倒角再鏡射，左右才會完全相同
    import bmesh
    with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='倒角')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.dissolve_degenerate(bm, dist=3e-4, edges=bm.edges); bm.to_mesh(o.data); bm.free()
    # 每個頂點的法線取相鄰最大的那一面：石面是平的、倒角是圓的，而且不必把頂點拆開，檔案小很多
    me = o.data; best = np.zeros(len(me.vertices)); nrm = np.zeros((len(me.vertices), 3))
    for p in me.polygons:
        for v in p.vertices:
            if p.area > best[v]: best[v] = p.area; nrm[v] = p.normal
    for e in me.edges: e.use_edge_sharp = False
    me.normals_split_custom_set_from_vertices(nrm.tolist()); return o

# ── 軀幹：寬肩厚胸的倒三角 ──
BODY = [(.90, .134, .104, .116), (.95, .131, .103, .106), (1.00, .128, .102, .098), (1.05, .131, .106, .098), (1.10, .142, .113, .103), (1.15, .157, .124, .112), (1.20, .171, .135, .121), (1.25, .179, .138, .126), (1.295, .176, .124, .122), (1.33, .158, .100, .108), (1.36, .122, .078, .091), (1.385, .085, .066, .076)]
_B = np.array(BODY); girth = lambda y: [pc(_B[:, 0], _B[:, i], y) for i in (1, 2, 3)]; POW = 2.5
def on(x, y, off=0.0, back=False):
    rx, f, b = girth(y); rx, d = rx+off, (b if back else f)+off; z = d*np.maximum(1e-4, 1-np.minimum(.9999, np.abs(np.asarray(x, float)/rx))**POW)**(1/POW); return np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), -z if back else z), -1)
def around(a, y, off=0.0):
    rx, f, b = girth(y); c, s = math.cos(a), math.sin(a); e = 2/POW; d = (f if c > 0 else b)+off; return V(np.sign(s)*abs(s)**e*(rx+off), y, np.sign(c)*abs(c)**e*d)
def torso():
    Mesh().grid(loft([(1.33, .082, .066, .078, 0, -.010), (1.365, .066, .058, .066, 0, -.011), (1.40, .0585, .0545, .0610, 0, -.011), (1.44, .0560, .0530, .0620, 0, -.011), (1.475, .066, .050, .074, 0, -.011), (1.51, .080, .046, .090, 0, -.012)], 16), wrap=True).build('頸', ['皮膚'], '身體', core=axis, half=True, sharp=0)
    ys = [.93, .97, 1.0, 1.02, 1.04, 1.06, 1.08, 1.10, 1.13, 1.17, 1.21, 1.25, 1.29, 1.32, 1.345, 1.365]
    fold = lambda y, a: A.sag(y, np.where(np.cos(a) >= 0, a, math.pi-a), 1.00, 1.13, 3, .05, .02, 0, 1.0)-.022*A.bump(np.cos(a), 0, .10)*(np.sin(a) < 0)
    Mesh().grid(A.crumple(loft([(y, *girth(y)) for y in ys], 24, POW), fold), wrap=True).build('皮背心', ['皮革'], '服裝', core=axis, half=True, sharp=26)
    # 領口：翻起的厚布領，米白
    m = Mesh(); N = 20; m.grid([[V(math.sin(a)*(.098+o), 1.352+dy+.016*max(0, -math.cos(a))-.016*max(0, math.cos(a))**2, math.cos(a)*(.080+o)-.008) for a in AZ(N)] for dy, o in ((-.016, .004), (-.012, .026), (.010, .026), (.028, .010), (.030, -.006), (.012, -.016))], wrap=True); m.build('厚領', ['赭布'], '服裝', core=lambda p: V(p[0]*.85, 1.352, p[2]*.85), sharp=0)
RIDGE = [(-.128, 1.196), (-.098, 1.232), (-.078, 1.216), (-.040, 1.276), (-.014, 1.236), (.012, 1.258), (.046, 1.204), (.070, 1.228), (.102, 1.190), (.130, 1.204)]
def armor():
    """胸前、背後的岩板沿著山稜斷開，縫裡是發光的礦脈"""
    F = lambda x, y, o: on(x, y, o); B_ = lambda x, y, o: on(x, y, o, True); m = Mesh(); up = [(-.150, 1.205)]+RIDGE+[(.150, 1.212)]; lo = [(x, y-.016) for x, y in up]
    top = [(.146, 1.268), (.118, 1.314), (.066, 1.326), (.018, 1.302), (-.018, 1.302), (-.066, 1.326), (-.118, 1.314), (-.146, 1.268)]
    f = lambda a, b: (lambda c: c)(a+b)
    # 上排分左右兩塊、下排三塊
    # 上排一大一小、接縫偏左；下排三塊
    plate(m, up[:8]+[(.062, 1.262), (.050, 1.318), (-.010, 1.306), (-.066, 1.326), (-.120, 1.314), (-.152, 1.268)], F, .024, .010, top=.003); plate(m, [(.076, 1.226), *up[9:], (.152, 1.268), (.120, 1.314), (.064, 1.324), (.072, 1.264)], F, .029, .010, top=.004)
    plate(m, [lo[0], *lo[1:4], (-.050, 1.168), (-.078, 1.130), (-.128, 1.150)], F, .019, .009, mat=1, top=.003); plate(m, [*lo[3:8], lo[8], (.060, 1.120), (.010, 1.096), (-.040, 1.118), (-.044, 1.168)], F, .022, .009, mat=1, top=.004); plate(m, [*lo[9:], (.134, 1.150), (.096, 1.122), (.070, 1.132)], F, .018, .009, mat=1, top=.003)
    # 背：沿脊椎往下疊的三塊
    plate(m, [(-.140, 1.240), (-.118, 1.316), (-.040, 1.334), (.044, 1.330), (.120, 1.314), (.142, 1.246), (.060, 1.214), (.010, 1.232), (-.058, 1.206)], B_, .026, .012, top=.010); plate(m, [(-.112, 1.192), (-.056, 1.196), (.010, 1.222), (.058, 1.204), (.110, 1.202), (.096, 1.134), (.030, 1.112), (-.040, 1.118), (-.098, 1.132)], B_, .020, .010, mat=1, top=.006); plate(m, [(-.062, 1.104), (.000, 1.100), (.060, 1.100), (.048, 1.048), (.000, 1.030), (-.050, 1.046)], B_, .017, .009, top=.004)
    stone(m, '胸背岩甲', ['岩石', '暗岩'], '岩甲', core=axis)
    m = Mesh(); P = [on(x, y-.008, .021) for x, y in up]
    for a, b in zip(P, P[1:]): e = norm(b-a); m.grid(tube([a-e*.003, (a+b)/2, b+e*.003], lambda t: (.0085, .007), (0, 0, 1), [(-1, 0), (-.5, .8), (.5, .8), (1, 0), (0, -1)], 3), wrap=True, ends=(True, True))
    m.build('胸前礦脈', ['礦脈'], '岩甲', sharp=30)

# ── 手臂：上臂裸露，前臂是岩石護臂 ──
ARM = [(1.335, .158, -.006, .052, .060), (1.315, .180, -.005, .060, .067), (1.285, .200, -.004, .0625, .069), (1.24, .2095, -.003, .0600, .0660), (1.19, .2130, -.001, .0545, .0610), (1.14, .2165, 0, .0505, .0560), (1.095, .2195, 0, .0455, .0490), (1.06, .2215, .001, .0480, .0510), (1.01, .2240, .002, .0490, .0520), (.95, .2275, .003, .0420, .0450), (.895, .2300, .003, .0350, .0390), (.870, .2305, .003, .0330, .0370)]
_A = np.array(ARM)[::-1]; arm_at = lambda y: [pc(_A[:, 0], _A[:, i], y) for i in (1, 2, 3, 4)]
def arm_ring(y, g, n=12, power=2.0, start=0.): x, z, a, b = arm_at(y); return ring((x, y, z), (1, 0, 0), (0, 0, 1), a+g, b+g, n=n, power=power, start=start)
armcore = lambda p: V(.22*np.sign(p[0]), p[1], 0)
def arms():
    ys = [1.335, 1.318, 1.295, 1.265, 1.23, 1.19, 1.15, 1.12, 1.095, 1.07, 1.04, 1.01]
    def muscle(y, a): return .07*A.bump(y, 1.175, .035)*np.clip(np.sin(a), 0, 1)+.05*A.bump(y, 1.185, .05)*np.clip(-np.sin(a), 0, 1)-.05*A.bump(y, 1.225, .016)*np.clip(np.cos(a), 0, 1)
    Mesh().grid(A.crumple(np.array([arm_ring(y, 0, 14) for y in ys[::-1]]), muscle), wrap=True).build('手臂', ['皮膚'], '手臂', mirror=True, sharp=0, core=armcore)
    m = Mesh(); m.grid([arm_ring(1.158+dy, g, 14) for dy, g in ((-.012, -.002), (-.0115, .0055), (.0115, .0055), (.012, -.002))], wrap=True); m.build('上臂束帶', ['赭布'], '手臂', mirror=True, sharp=40, core=armcore)
    # 岩石護臂：七角截面，由三段岩環疊成，上緣外翻
    m = Mesh(); N = 7
    def cuff(y, g, start):
        """護臂截面：朝身體的內側與前緣收薄，雙手握劍時才不會刮到肚子"""
        x, z, a, b = arm_at(y); P = arm_ring(y, g, N, start=start).copy(); P[:, 0] = np.maximum(P[:, 0], x-a-min(g, .016)); k = P[:, 0] < x+.012; P[k, 2] = np.minimum(P[k, 2], z+b+min(g, .019)); return P
    for lo, hi, g0, g1, st, mt in ((.992, 1.070, .020, .038, .2, 0), (.938, 1.000, .023, .032, .55, 1), (.872, .946, .021, .034, .1, 0)):
        m.grid([cuff(lo-.001, g0-.010, st), cuff(lo, g0, st), cuff(lo+.012, g0+.006, st), cuff(hi-.010, g1, st+.06), cuff(hi, g1-.007, st+.06), cuff(hi-.004, g1-.020, st+.06)], wrap=True, mat=mt)
    for y, dx, r, s in ((1.030, .070, (.022, .046, .040), 3), (.965, .066, (.018, .036, .034), 8)): x = float(arm_at(y)[0]); rock(m, (x+dx, y, 0), r, s, rot((0, 0, 1), -6))
    stone(m, '岩石護臂', ['岩石', '暗岩'], '手臂', mirror=True, core=armcore)
    m = Mesh(); m.grid([arm_ring(y, .0200, N, start=.3) for y in (.930, .952)], wrap=True); m.grid([arm_ring(y, .0200, N, start=.3) for y in (.985, 1.006)], wrap=True); m.build('護臂礦脈', ['礦脈'], '手臂', mirror=True, sharp=20, core=armcore)
    WARP['袖與手'] = lambda P: V(WX, .815, .002)+(P-V(.206, .8125, .002))*V(1.02, .98, 1.06); A.hand(); bpy.data.objects.remove(bpy.data.objects['手背金片'])
    m = Mesh()
    for z, r, s in ((.021, .021, 4), (-.018, .022, 9)): rock(m, (WX+.036, .842, z), (.013, .024, r), s)
    for z in (.034, .0125, -.008, -.028): rock(m, (WX+.0285, .813, z), (.010, .0125, .0105), int(z*1000)+50, n=10)
    stone(m, '岩拳', ['岩石'], '手臂', .002, mirror=True, core=armcore)

# ── 肩：左側是一座山，右側較小 ──
def shoulders():
    K = 1.17
    def rock(m, c0, r, *a, **k): o = V(.19*np.sign(c0[0]), 1.30, -.006); return globals()['rock'](m, o+(np.asarray(c0)-o)*K, np.asarray(r)*K, *a, **k)
    m = Mesh(); c = V(.214, 1.322, -.006)
    # 三層岩板往外往下疊，山峰立在外側後方
    rock(m, c+V(.028, -.062, .002), (.088, .046, .096), 21, rot((0, 0, 1), -24), cuts=((( 0, 1, 0), .72), ((0, -1, 0), .7)), mat=1)
    rock(m, c+V(.014, -.006, .000), (.108, .056, .112), 5, rot((0, 0, 1), -18), cuts=(((0, 1, 0), .74), ((0, -1, 0), .66)))
    rock(m, c+V(-.004, .050, -.006), (.092, .048, .094), 12, rot((0, 0, 1), -12), cuts=(((0, 1, 0), .78), ((0, -1, 0), .7)), mat=1)
    for dx, dy, dz, r, s, tx, tz in ((.040, .118, -.026, (.036, .092, .040), 7, -8, -14), (.082, .070, -.014, (.030, .068, .036), 15, -4, -26), (.006, .088, -.052, (.030, .062, .032), 30, -16, -2), (.052, .070, .036, (.024, .046, .026), 33, 12, -16)): rock(m, c+V(dx, dy, dz), r, s, rot((0, 0, 1), tz)@rot((1, 0, 0), tx), n=12)
    c = V(-.212, 1.318, -.006)
    rock(m, c+V(-.024, -.050, .002), (.078, .040, .086), 41, rot((0, 0, 1), 24), cuts=(((0, 1, 0), .72), ((0, -1, 0), .7)), mat=1); rock(m, c+V(-.008, .004, 0), (.094, .050, .098), 44, rot((0, 0, 1), 18), cuts=(((0, 1, 0), .76), ((0, -1, 0), .66))); rock(m, c+V(-.034, .046, -.022), (.044, .034, .050), 47, rot((0, 0, 1), 22), mat=1)
    stone(m, '岩肩', ['岩石', '暗岩'], '岩甲', .0045)
    m = Mesh()
    for s, c, k in ((1, V(.286, 1.306, .060), 1), (-1, V(-.276, 1.302, .054), .85)): rock(m, c, (.016*k, .027*k, .020*k), 60+s, n=10)
    rock(m, (.214, 1.388, .070), (.030, .010, .022), 66, n=10); stone(m, '肩上礦晶', ['礦脈'], '岩甲', .002)
    # 斜背帶：固定左側巨肩
    m = Mesh(); P = [on(x, y, .012) for x, y in ((.118, 1.325), (.062, 1.300), (.0, 1.20), (-.066, 1.09), (-.112, 1.015))]
# ── 腰 ──
def waist():
    N = 24; m = Mesh(); hoop = lambda L: [[around(a, y+(tilt*math.sin(a)), g) for a in AZ(N)] for y, g, tilt in L]
    m.grid(hoop([(.935, -.002, 0), (.934, .012, 0), (.940, .016, 0), (1.010, .015, 0), (1.016, .011, 0), (1.016, -.002, 0)]), wrap=True); m.build('寬腰帶', ['靴子'], '腰', core=axis, half=True, sharp=40)
    m = Mesh(); F = lambda x, y, o: on(x, y, o)
    plate(m, [(-.056, .962), (-.030, .936), (.030, .936), (.056, .962), (.048, 1.000), (.022, 1.004), (.000, 1.034), (-.022, 1.004), (-.048, 1.000)], F, .032, .009, top=.004)
    for s in (1, -1): plate(m, [(s*x, y) for x, y in ((.072, .944), (.106, .944), (.110, .972), (.104, 1.008), (.072, 1.008), (.066, .974))], F, .024, .007, mat=1, top=.003)
    stone(m, '岩石帶釦', ['岩石', '暗岩'], '腰', .0025, core=axis)
    m = Mesh(); plate(m, [(-.022, .958), (.000, .944), (.022, .958), (.014, .982), (.000, 1.008), (-.014, .982)], F, .040, .006, back=-.02, top=.004); m.build('帶釦礦晶', ['礦脈'], '腰', core=axis, sharp=20)
def cloth(m, az, w0, w1, L, flare, y0=.955, n=10, cols=9, tip=.0, sway=0., wave=.012, off=.008, ph=0., mat=0):
    """由腰帶垂下的厚布：上緣貼腰，往下外張，帶大皺褶；tip：下緣中央尖出"""
    rows = []
    for t in np.linspace(0, 1, n):
        row = []
        for s in np.linspace(-1, 1, cols): a = math.radians(az)+s*math.radians(lerp(w0, w1, t))+sway*t; y = y0-t*(L+tip*(1-abs(s))); g = off+flare*t**1.25+wave*t**.7*math.sin(s*6.5+ph+t*.8); p = around(a, max(.90, y), g); row.append(V(p[0], y, p[2]))
        rows.append(row)
    return m.grid(rows, mat=mat if callable(mat) else (lambda r, c: 1 if r == n-2 else 0))
def skirt():
    """後方長腰布到小腿，左右不等長；前方一條窄垂布；兩側是岩石裙甲"""
    m = Mesh(); cloth(m, 160, 38, 32, .44, .085, tip=.045, n=10, cols=9, wave=.014, off=.018, ph=1.2); cloth(m, 207, 34, 27, .56, .120, tip=.06, n=11, cols=8, wave=.016, off=.040); m.build('後腰布', ['赭布', '米白', '內襯', '內襯'], '裙', core=axis, sharp=0, solid=(.005, -1, 2, 0), even=False)  # 左右兩片，不等長
    m = Mesh(); cloth(m, 0, 21, 18, .34, .035, tip=.055, n=8, cols=7, wave=.005); m.build('前垂布', ['赭布', '米白', '內襯', '內襯'], '裙', core=axis, sharp=0, solid=(.005, -1, 2, 0), even=False)
    # 前垂布上的山形紋
    m = Mesh()
    for y, k in ((.790, 1), (.752, .8)):
        for a, b in (((-.034, -.014), (-.012, .016)), ((-.012, .016), (.000, .000)), ((.000, .000), (.014, .022)), ((.014, .022), (.036, -.014))): A_, B_ = [V(q[0]*k, y+q[1]*k, .1215+.035*((.955-y)/.34)**1.25) for q in (a, b)]; m.grid(tube([A_, (A_+B_)/2, B_], lambda t: (.0042, .003), (0, 0, 1), [(-1, 0), (0, 1), (1, 0), (0, -.5)], 3), wrap=True, ends=(True, True))
    m.build('垂布山紋', ['米白'], '裙', sharp=30)
    m = Mesh()
    for s in (1, -1):
        def hip(u, v, o, s=s): a = s*math.radians(u); t = max(0, (.95-v)/.25); p = around(a, max(.90, v), .016+.046*t**1.1+o); return V(p[0], v, p[2])
        big = 1 if s > 0 else .86
        plate(m, [(62, .955), (118, .955), (124, .905), (112, .955-.125*big), (88, .955-.155*big), (66, .955-.120*big), (56, .905)], hip, .022, .010, mat=1, top=.008); plate(m, [(56, .950), (34, .950), (28, .905), (36, .955-.100*big), (52, .955-.118*big), (58, .900)], hip, .019, .008, top=.006)
        plate(m, [(66, .860), (110, .862), (112, .955-.205*big), (88, .955-.240*big), (68, .955-.195*big)], lambda u, v, o: hip(u, v, o-.010), .020, .010, top=.008)
    for p in (m,): p.v = [q for q in p.v]
    stone(m, '岩石裙甲', ['岩石', '暗岩'], '裙', core=lambda p: V(0, p[1], 0))

# ── 腿 ──
LEG = [(.10, .088, .036, .041, .046, -.006), (.16, .088, .042, .045, .052, -.008), (.24, .088, .051, .050, .066, -.010), (.32, .087, .056, .056, .070, -.008), (.40, .087, .055, .060, .062, -.003), (.48, .086, .058, .066, .058, .002), (.56, .088, .067, .074, .068, .002), (.66, .089, .078, .084, .082, .001), (.76, .088, .085, .090, .095, -.001), (.84, .084, .084, .090, .102, -.003), (.90, .074, .072, .088, .102, -.003)]
_L = np.array(LEG); _L[:, 2:5] *= np.interp(_L[:, 0], [.10, .24, .60, .90], [1.04, 1.08, 1.10, 1.0])[:, None]; leg_at = lambda y: [pc(_L[:, 0], _L[:, i], y) for i in range(1, 6)]
def leg_ring(y, g, n=14, power=2.1): x, r, f, b, z = leg_at(y); return ring((x, y, z), (1, 0, 0), (0, 0, 1), r+g, f+g, b+g, n=n, power=power)
def on_leg(a, y, off): x, r, f, b, z = leg_at(y); c = math.cos(a); return V(x+math.sin(a)*(r+off), y, z+c*((f if c > 0 else b)+off))
legcore = lambda p: V(.087*np.sign(p[0]), p[1], 0)
def legs():
    ys = [.36, .40, .42, .44, .46, .48, .50, .52, .55, .60, .66, .72, .76, .79, .82, .85, .88]
    fold = lambda y, a: A.sag(y, a, .385, .530, 3, .14, .012, math.pi*1.4)+A.sag(y, a, .74, .86, 3, .05, .03, 1.2)
    Mesh().grid(A.crumple(np.array([leg_ring(y, .004+.010*float(A.bump(y, .41, .05))) for y in ys]), fold), wrap=True).build('長褲', ['長褲'], '腿', mirror=True, sharp=28, core=legcore)
    Mesh().grid(loft([(.79, .014, .03, .04), (.82, .080, .074, .090), (.87, .134, .096, .112), (.93, .134, .102, .112), (.96, .130, .100, .106)], 20), wrap=True, ends=(True, False)).build('褲腰', ['長褲'], '腿', core=axis, half=True, sharp=0)
    ys = [.085, .10, .12, .14, .16, .19, .23, .28, .33, .375, .40]
    Mesh().grid(A.crumple(np.array([leg_ring(y, .004) for y in ys]), lambda y, a: A.sag(y, a, .09, .17, 2, .07, .006, 1.2)), wrap=True).build('靴筒', ['靴子'], '腿', mirror=True, sharp=30, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, .395+dy, g) for a in AZ(14)] for dy, g in ((-.016, .004), (-.015, .020), (.012, .023), (.020, .016), (.018, .000))], wrap=True); m.build('靴口', ['赭布'], '腿', mirror=True, sharp=0, core=legcore)
    # 岩石脛甲：正面一大塊、外側一塊，膝上一塊
    m = Mesh(); S = lambda u, v, o: on_leg(math.radians(u), v, o+.004)
    plate(m, [(-44, .345), (-20, .385), (22, .385), (46, .340), (40, .230), (24, .140), (-22, .140), (-40, .225)], S, .026, .012, top=.014); plate(m, [(56, .350), (100, .360), (112, .290), (96, .190), (58, .205), (50, .290)], S, .020, .010, mat=1, top=.008); plate(m, [(-54, .345), (-60, .220), (-96, .200), (-104, .340)], S, .014, .008, mat=1, top=.004)
    plate(m, [(-46, .470), (-32, .525), (0, .556), (34, .525), (48, .470), (34, .420), (0, .402), (-32, .420)], S, .026, .012, mat=0, top=.016)
    def thigh(u, v, o): return on_leg(math.radians(u), v, o+.006)
    stone(m, '岩石脛甲', ['岩石', '暗岩'], '腿', mirror=True, core=legcore)
    m = Mesh(); plate(m, [(-9, .262), (0, .236), (9, .262), (0, .318)], S, .046, .004, back=-.02, top=.003); m.build('脛甲礦晶', ['礦脈'], '腿', mirror=True, sharp=20, core=legcore)
def shoes():
    """厚重的方頭靴"""
    X = .088; m = Mesh(); zz = np.array([-.072, -.064, -.040, -.008, .026, .060, .094, .126, .150, .164, .170]); w = pc([-.072, -.06, -.03, .02, .07, .11, .145, .17], [.018, .034, .041, .042, .050, .053, .046, .022], zz); top = pc([-.072, -.05, -.02, .02, .05, .09, .13, .17], [.085, .118, .130, .120, .092, .074, .066, .040], zz); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = top[i]-.016; x = np.sign(cx)*np.abs(cx)**.7*w[i]*(1-.2*np.clip(sy, 0, 1)**2*(h > .06)); y = .016+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x*(1+.05*np.sign(cx)*(z > .03)), y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True)); m.build('鞋身', ['靴子'], '腿', mirror=True, sharp=45)
    m = Mesh(); o = AZ(16); z = .049-np.cos(o)*.126; ww = pc([-.077, -.06, -.03, .02, .07, .11, .145, .175], [.006, .036, .044, .045, .053, .056, .049, .010], z); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001)*(1+.05*np.sign(np.sin(o))*(z > .03))*(np.abs(np.sin(o)) > 1e-6), np.full(16, y), z*(1+g*2)], -1)
    m.grid([S(-.004, .024), S(.002, .022), S(.002, 0), S(-.003, 0)], wrap=True, ends=(False, True)); m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40)
    m = Mesh(); rock(m, (X+.003, .050, .134), (.050, .036, .044), 71, cuts=(((0, -1, 0), .75),)); rock(m, (X+.001, .088, .084), (.040, .026, .034), 73, rot((1, 0, 0), 24), mat=1); rock(m, (X, .066, -.066), (.036, .040, .020), 75); stone(m, '岩石鞋頭', ['岩石', '暗岩'], '腿', .003, mirror=True, core=legcore)

# ── 頭髮：兩側剃短，頭頂厚髮往後往上翻，額前散落兩束；束帶 ──
H, wisp, sweep, FLAT, HUB, C0 = A.H, A.wisp, A.sweep, A.FLAT, A.HUB, A.C0
def hair():
    A.VOL = .74; kw = dict(coll='頭髮', sharp=0, ball=(HUB+V(0, .02, 0), .4), tint=True); done = lambda m, name: m.build(name, ['頭髮'], core=(lambda p: HUB) if name == '頭皮' else None, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(47, -24, float(smooth(44, 88, d)))-16*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.055) for i, a in enumerate(az)] for e in (90, 74, 58, 40, 20, 0, -20, -48)], wrap=True); m.tint(A.shade([.12])[0]); done(m, '頭皮')
    # 兩側與後頸：短、貼、往後
    m = Mesh()
    for r_, (e0, L, w, a0, a1, st) in enumerate(((34, 34, .030, 70, 290, 20), (10, 34, .027, 106, 254, 18.5))):
        for i, a in enumerate(np.arange(a0, a1+1, st)):
            q = 10*np.sign(180-a) if abs(a-180) > 15 else 4; l = L+5*math.sin(i*2.4); wisp(m, [H(a, e0+10, 1.05), H(a+q*.4, e0-l*.3, 1.10), H(a+q*.8, e0-l*.7, 1.10), H(a+q, e0-l, 1.065)], w, n=7, thick=.24, sharp=1.5, base=.7, belly=.3, dark=.26+.08*r_+.05*math.sin(i*1.7))
    done(m, '髮_兩側')
    # 頭頂：粗大的髮束往後往上
    m = Mesh()
    for ro, tip, w, fl, up in (((0, 60), (172, 46, 1.42), .050, .04, .020), ((24, 58), (138, 24, 1.34), .048, .08, .018), ((-26, 58), (-140, 23, 1.34), .048, -.08, .018), ((48, 50), (114, 34, 1.34), .044, .08, .012), ((-50, 50), (-116, 33, 1.34), .044, -.08, .012), ((14, 74), (158, 15, 1.30), .050, .06, .014), ((-14, 74), (-160, 14, 1.30), .050, -.06, .014), ((60, 62), (126, 18, 1.26), .044, .06, .0), ((-60, 62), (-128, 17, 1.26), .044, -.06, .0), ((180, 86), (180, 10, 1.26), .050, .0, .0)): sweep(m, ro, tip, w, R=(1.05, 1.27), flick=fl, up=up*.35, twigs=(((9 if tip[0] > 0 else -9), -8, -.10, .5),), n=9, thick=.46, base=.62, belly=.42, sharp=1.8)
    done(m, '髮_頂部')
    # 前緣：立起來再往後，額前散落兩束
    m = Mesh()
    for a, b, r, w in ((-44, -66, 1.40, .030), (-24, -40, 1.58, .031), (-6, -18, 1.50, .032), (12, 6, 1.66, .034), (30, 34, 1.52, .031), (48, 62, 1.40, .029)): wisp(m, [H(a, 46, 1.04), H(a, 56, 1.34), H((a+b)/2, 66, 1.58), H(b*1.15, 74, r)], w, n=8, thick=.46, base=.6, belly=.4, sharp=1.5, dark=-.08)
    wisp(m, [H(-16, 56, 1.06), H(-24, 48, 1.36), H(-30, 30, 1.36), H(-30, 12, 1.24), H(-25, 1, 1.24)], .0165, n=10, thick=.4, sharp=1.3, dark=-.05); wisp(m, [H(-10, 56, 1.06), H(-13, 46, 1.34), H(-17, 30, 1.32), H(-15, 16, 1.22)], .0115, n=8, thick=.4, sharp=1.3)
    done(m, '髮_瀏海')
    # 鬢角與下顎短鬍
    m = Mesh()
    for s in (1, -1): wisp(m, [H(70*s, 22, 1.05), H(72*s, 4, 1.085), H(70*s, -16, 1.055)], .021, n=6, thick=.26, sharp=1.0, base=.7, dark=.35)
    done(m, '髮_鬢角')
def rugged():
    """方下顎、平下巴、粗平眉、膚色較深：遊戲的臉部參數有上限，這裡再往成熟推一步"""
    Y = [-.150, -.132, -.112, -.085, -.050, -.01]
    for o in bpy.data.collections['臉'].objects:
        V_ = o.data.vertices; y = np.array([v.co[2] for v in V_])-1.555; kx = np.interp(y, Y, [1.42, 1.22, 1.05, .985, .975, 1.0]); dy = np.interp(y, Y, [-.010, -.010, -.008, -.004, 0, 0])
        for v, k, d in zip(V_, kx, dy): v.co[0] *= k; v.co[2] += d
        if 'brow' in o.name:
            for v in V_: v.co[2] = 1.555+y.mean()-.005+(v.co[2]-1.555-y.mean())*1.6
        if o.name.startswith(('face.skin', 'face.ear', '額頭')) and '_TINT' in o.data.attributes:
            t = o.data.attributes['_TINT'].data; q = np.empty(len(t)*3); t.foreach_get('vector', q); t.foreach_set('vector', (q.reshape(-1, 3)*V(.93, .87, .80)).ravel())
def beard():
    """下巴一小撮短鬍，貼著臉；原本就有的特徵"""
    from mathutils.bvhtree import BVHTree
    o = bpy.data.objects['face.skin.00']; t = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
    def at(x, y, off): h = t.ray_cast((x, -.4, y), (0, 1, 0))[0]; return V(x, y, (-h[1] if h else .09)+off)
    m = Mesh(); rows = []
    for y, w in ((1.4345, .004), (1.4300, .0125), (1.4230, .0165), (1.4150, .0150), (1.4080, .0100), (1.4020, .0030)): rows.append([at(x*w, y+.0025*x*x, off) for x, off in ((-1, -.001), (-.5, .0030), (0, .0042), (.5, .0030), (1, -.001))])
    m.grid(rows); m.tint(A.shade([.62])[0]); m.build('短鬍', ['頭髮'], '頭髮', core=lambda p: HUB, sharp=0, tint=True)
def band():
    m = Mesh(); N = 24; el = lambda a: 27-7*(1-math.cos(math.radians(a)))*.5; row = lambda de, r: [H(a, el(a)+de, r) for a in np.linspace(0, 360, N, endpoint=False)]
    m.grid([row(-4.6, 1.02), row(-4.6, 1.255), row(4.6, 1.285), row(4.6, 1.02)], wrap=True); m.build('束帶', ['赭布'], '髮飾', core=lambda p: HUB, sharp=40)
    m = Mesh(); k = H(178, 20, 1.30)
    for dx, L, w in ((.030, .20, .019), (-.026, .27, .021)): m.grid(tube([k, k+V(dx, -.02, -.030), k+V(dx*1.7, -L*.55, -.040), k+V(dx*2.6, -L, -.022)], lambda t: (w*(.55+.6*t), .0032), (0, .2, -1), [(-1, 0), (0, 1), (1, 0), (0, -1)], 8), wrap=True, ends=(True, True))
    rock(m, k+V(0, 0, -.008), (.018, .016, .014), 3, n=10); m.build('束帶結', ['赭布'], '髮飾', sharp=30)
    m = Mesh(); c = H(0, 27, 1.285); rock(m, c, (.030, .021, .012), 81, n=11); stone(m, '束帶岩飾', ['岩石'], '髮飾', .002)

# ── 山稜巨劍 ──
def sword():
    """原點在握把中心，刃朝 +Z；長度與原本相同（到 1.60）。直立的石板：刃口磨亮，刀背保留岩層斷面"""
    Z = [.215, .30, .33, .46, .49, .66, .70, .86, .90, 1.06, 1.10, 1.26, 1.30, 1.42, 1.52, 1.60]; back = [.070, .092, .080, .100, .086, .108, .092, .112, .096, .112, .094, .104, .086, .084, .050, .004]; edge = [.072, .086, .088, .092, .093, .095, .096, .096, .096, .094, .093, .088, .084, .070, .040, .002]
    m = Mesh(); rows = []
    for z, b, e in zip(Z, back, edge): d = .0200*(1-.38*(z-.2)/1.4)*(1 if z < 1.5 else .55 if z < 1.58 else .1); rows.append([(0, b, z), (d*.8, b*.86, z), (d, b*.30, z), (d*.95, -e*.45, z), (d*.30, -e*.80, z), (0, -e, z), (-d*.30, -e*.80, z), (-d*.95, -e*.45, z), (-d, b*.30, z), (-d*.8, b*.86, z)])
    m.grid(rows, wrap=True, mat=lambda r, c: 2 if c in (3, 4, 5, 6) else 1 if c in (0, 9) else 0, ends=(True, True)); m.build('劍_刀身', ['岩石', '暗岩', '刃面'], '劍', sharp=14)
    m = Mesh(); path = [(.02, .25), (.032, .40), (.000, .52), (.030, .68), (.006, .82), (.034, .98), (.008, 1.12), (.022, 1.28), (.006, 1.42)]
    for q in (1, -1):
        for (a, z0), (b, z1) in zip(path, path[1:]): k = lambda z: .0200*(1-.38*(z-.2)/1.4)+.0005; w = lambda z: .0095*(1-.55*(z-.25)/1.2); A_, B_ = V(q*k(z0), a, z0), V(q*k(z1), b, z1); m.grid(tube([A_, (A_+B_)/2, B_], lambda t: (lerp(w(z0), w(z1), t), .0045), (q, 0, 0), [(-1, 0), (0, 1), (1, 0), (0, -1)], 3), wrap=True, ends=(True, True))
    m.build('劍_礦脈', ['礦脈'], '劍', sharp=20)
    m = Mesh(); rock(m, (0, 0, .190), (.036, .142, .034), 91, cuts=(((0, 0, 1), .7), ((0, 0, -1), .7)), n=14, rough=.08); rock(m, (0, .118, .205), (.030, .036, .046), 92, rot((1, 0, 0), -18)); rock(m, (0, -.118, .205), (.030, .036, .046), 93, rot((1, 0, 0), 18)); rock(m, (0, 0, -.315), (.034, .036, .042), 94); stone(m, '劍_護手', ['暗岩'], '劍', .003)
    m = Mesh()
    for q in (1, -1): rock(m, (.030*q, 0, .190), (.014, .026, .022), 95, n=10)
    m.build('劍_晶石', ['礦脈'], '劍', sharp=15)
    m = Mesh(); zz = np.linspace(-.285, .165, 24); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0175+(.0012 if i % 2 else -.0008), .0165+(.0012 if i % 2 else -.0008), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('劍_握把', ['手套'], '劍', sharp=25)
    m = Mesh()
    for z in (-.262, -.075, .148): m.grid([ring((0, 0, z+d), (0, 1, 0), (1, 0, 0), r, r*.95, n=8) for d, r in ((-.010, .017), (-.009, .0225), (.009, .0225), (.010, .017))], wrap=True)
    m.build('劍_箍', ['古銅'], '劍', sharp=35)

def scale_head(k, pivot=(0, 1.412, -.012)):
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            for v in o.data.vertices: v.co = [p[i]+(v.co[i]-p[i])*k+(LIFT if i == 2 else 0) for i in range(3)]

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '多恩骨架'
    for f in (lambda: A.face(data), rugged, hair, beard, band, torso, armor, arms, shoulders, waist, skirt, legs, shoes, sword): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '劍'))
    if '--no-paint' not in sys.argv: import texture; texture.run(out, HEAD, LIFT, data['params'])
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '劍'), ('sword', lambda g: g == '劍')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/dorn.blend', compress=True)
