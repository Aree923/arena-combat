"""嵐刃・凱爾 正式版。執行：python3 kyle.py <遊戲資料.json> <輸出資料夾> [--no-paint]
共用阿爾的建模工具、臉、手、褲子，伊森的身形與頭髮走向；其餘座標直接寫成品尺寸。
保留舊模型的配件與位置：兩圈白圍巾、左後方兩條長尾（米、白，尾端翠綠）、左肩往右腰的斜背帶、風紋腰扣、兩手繃帶、腰後四片下襬、翼形護手的彎刀。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '../alder'), os.path.join(_d, '../ethan')]
from bl import *
import alder as A, ethan as E
from ethan import AZ, axis, around, on, girth, strip, fall, H, wisp, HUB, C0, grade, bump

COLORS.update(皮膚=0xffe2d0, 頭髮=0xa9cdbd, 墨綠=0x24695b, 深綠=0x164238, 米白=0xf3f5ea, 黑衣=0x1d2c2d, 銀=0xd3dedb, 翠光=0x3fdca0, 皮革=0x5a4231, 繃帶=0xefe6cd, 米黃=0xe9d9ae, 長褲=0x3a4a45, 靴子=0x54402f, 鞋底=0x1f1a17, 手套=0x1e2a2b, 刀刃=0xe6efec)
A.SWATCH[:] = [linear(h) for h in (0x678d80, 0x95b8aa, 0xbcd5c9, 0xe2f0e9)]
HEAD, LIFT = .950, .004
TIP = .60  # 圍巾長尾下方的翠綠從哪裡開始由布料上算起（貼圖用）

# ── 上衣：短外套，斜襟白邊 ──
EDGE = [(-.030, 1.365), (-.040, 1.31), (-.046, 1.25), (-.038, 1.18), (-.018, 1.11), (.010, 1.045), (.016, 1.00)]
_E = np.array(EDGE)[::-1]; ex = lambda y: float(pc(_E[:, 1], _E[:, 0], y))
def low(a):
    """下緣：左襟在衣襟處最低，往左側斜斜收高"""
    x, f = math.sin(a), math.cos(a); return 1.046+.006*max(0, -f)-(.040*float(1-smooth(.02, .80, x))*float(smooth(-.10, .03, x)) if f > 0 else 0)
def jacket():
    ys = [.955, .985, 1.01, 1.035, 1.06]; Mesh().grid(loft([(y, *girth(y)) for y in ys], 24, E.POW), wrap=True).build('內搭', ['黑衣'], '服裝', core=axis, half=True, sharp=30)
    az = AZ(28); rows = []; K = [0, .05, .12, .19, .26, .34, .44, .56, .68, .79, .88, .94, 1]
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.055, 1.165, 3, .060, .022, 0, 1.0)-.018*bump(np.cos(a), 0, .10)*(np.sin(a) < 0)
    for t in K: rows.append([around(a, lerp(low(a), 1.382, t), lerp(.0125, .0035, min(1, t*4))) for a in az])
    R = A.crumple(rows, fold); inner = [[around(a, low(a)+.012, .001) for a in az]]; m = Mesh(); m.grid(np.concatenate([inner, R]), wrap=True); m.build('外套', ['墨綠'], '服裝', core=axis, sharp=28)
    yy = [1.006, 1.04, 1.065, 1.09, 1.115, 1.14, 1.17, 1.20, 1.235, 1.27, 1.305, 1.335, 1.362]; m = Mesh()
    m.grid([[on(ex(y)+d, y, h) for d, h in ((-.0110, .004), (-.0100, .0180), (.0060, .0195), (.0075, .008))] for y in yy]); m.build('斜襟白邊', ['米白'], '服裝', core=axis, sharp=35)
    m = Mesh(); m.grid([[around(a, low(a)+d, g) for a in az] for d, g in ((-.003, .002), (-.005, .0155), (.001, .0190), (.016, .0185), (.019, .010))], wrap=True); m.build('下襬白邊', ['米白'], '服裝', core=axis, sharp=40)
ARM = np.array([(.868, .1795, .002, .0205, .0235), (.90, .178, .002, .0225, .0260), (.94, .1752, .002, .0262, .0300), (.985, .1718, .002, .0312, .0350), (1.03, .1680, .001, .0330, .0365), (1.075, .1650, .000, .0310, .0345), (1.11, .1632, -.001, .0325, .0365), (1.15, .1610, -.002, .0355, .0400), (1.20, .1580, -.003, .0370, .0420), (1.25, .1530, -.004, .0370, .0420)])
def arm(y, g=0, n=14, s=1, tip=0): x, z, a, b = [pc(ARM[:, 0], ARM[:, i], y) for i in (1, 2, 3, 4)]; q = ring((s*x, y, z), (s, 0, 0), (0, 0, 1), a+g, b+g, n=n); q[:, 1] += tip*np.cos(AZ(n)); return q
acore = lambda p: V(.165*np.sign(p[0]), p[1], 0)
def arms():
    """短袖、光著的前臂、手腕纏布、露指手套"""
    A.sleeve(); bpy.data.objects.remove(bpy.data.objects['袖口']); o = bpy.data.objects['袖']; o.data.materials.clear(); o.data.materials.append(material('墨綠'))
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co[2] < 1.128], context='VERTS'); bm.to_mesh(o.data); bm.free()
    for v in o.data.vertices:  # 往袖口收成手臂的形狀，外面留一點空隙
        k = float(smooth(1.265, 1.185, v.co[2])); v.co[2] = y = max(v.co[2], 1.166); x0, z0, ra, rb = [pc(ARM[:, 0], ARM[:, i], y) for i in (1, 2, 3, 4)]; an = math.atan2((-v.co[1]-z0)/rb, (v.co[0]-x0)/ra); v.co[0] = lerp(v.co[0], x0+math.cos(an)*(ra+.0125), k); v.co[1] = lerp(v.co[1], -z0-math.sin(an)*(rb+.0125), k)
    m = Mesh(); m.grid([arm(y, g, 16, tip=t) for y, g, t in ((1.185, .000, -.006), (1.150, .0030, -.006), (1.147, .0170, -.006), (1.153, .0200, -.006), (1.176, .0195, -.006), (1.181, .010, -.006))], wrap=True); m.build('袖口白邊', ['米白'], '袖與手_', core=acore, mirror=True, sharp=40)
    Mesh().grid([arm(y) for y in (.90, .93, .96, .99, 1.02, 1.05, 1.08, 1.11, 1.158)], wrap=True).build('手臂', ['皮膚'], '袖與手_', core=acore, mirror=True, sharp=0)
    A.hand(); bpy.data.objects.remove(bpy.data.objects['手背金片']); h = bpy.data.objects['手']; me = h.data; me.materials.append(material('皮膚')); uv = me.uv_layers[0].data; isl = [d.value for d in me.attributes['isl'].data]; first = min(isl)
    for p in me.polygons:
        k = isl[p.index]-first
        if 1 <= k <= 5: v = np.mean([uv[l].uv[1] for l in p.loop_indices]); p.material_index = 1 if v > ISLANDS[isl[p.index]]['V'][-1]*(.36 if k < 5 else .5) else 0
    q = h.modifiers.new('減面', 'DECIMATE'); q.ratio = .72; h.modifiers.move(len(h.modifiers)-1, 0)
    # 繃帶：四圈斜斜疊起，鬆開的一截垂在外側
    m = Mesh()
    for i, (y, g, t) in enumerate(((.905, .0060, .006), (.932, .0066, -.007), (.959, .0070, .006), (.986, .0074, -.007))): m.grid([arm(y+d, g+h, 12, tip=t) for d, h in ((-.017, -.006), (-.0155, .0008), (-.002, .0030), (.0125, .0015), (.015, -.006))], wrap=True, mat=1 if i % 2 else 0)
    m.build('手腕繃帶', ['米白', '繃帶'], '袖與手_', core=acore, mirror=True, sharp=32)
    m = Mesh(); x = .2035
    for dz, L, w, mt in ((.004, .085, .0095, 0), (-.012, .060, .0085, 1)): ribbon(m, [(x, .978, dz), (x+.014, .955, dz-.004), (x+.016, .925, dz-.012), (x+.024, .978-L, dz-.020)], lambda t: w*(1-.1*t), (0, 0, 1), 6, 3, cut=.010, mat=mt)
    m.build('繃帶尾', ['米白', '繃帶'], '袖與手_', core=lambda p: V(.15*np.sign(p[0]), p[1], 0), mirror=True, sharp=0, solid=(.0028, 0))
def ribbon(m, P, w, side, n=12, cols=5, wave=.0, ph=0., cut=.0, cup=.0, mat=0):
    """一條布：P 中線，w(t) 半寬，side 寬的方向。wave 直向的波浪；cut 尾端斜剪；cup 兩側往內捲"""
    C, T = spline(P, n); S0 = np.asarray(side, float); rows = []
    for i, (c, t) in enumerate(zip(C, T)):
        u = i/(n-1); s = norm(S0-t*(S0@t)); o = np.cross(s, t); rows.append([c+s*q*w(u)+o*(wave*u**.6*math.sin(u*8+q*1.7+ph)+cup*(1-q*q))+t*cut*q*(u > .999) for q in np.linspace(-1, 1, cols)])
    return m.grid(rows, mat=mat)

# ── 圍巾 ──
def scarf():
    """兩圈厚布，前面垂下一點；往左後方打結，長尾由結後面出來"""
    N = 30; az = AZ(N); SEC = [(-.2, -1), (.45, -.86), (.92, -.38), (1, .15), (.72, .72), (.1, 1), (-.7, .75), (-1, 0), (-.8, -.7)]
    def wrap(m, y0, R, h, d, droop, seed, lean, mat=0):
        rows = []
        for i, a in enumerate(az):
            s, c = math.sin(a), math.cos(a); r = R*(1+.02*math.sin(3*a+seed)); k = 1+.09*math.sin(4*a+seed*2)+.05*math.sin(7*a+seed); f = max(0, c)
            ce = V(s*r*1.06, y0-droop*f**2+lean*s+.004*math.sin(4*a+seed), c*r*(.98 if c > 0 else .97)-.010+.010*f); o = norm(V(s, 0, c)); rows.append([ce+o*q[0]*d*(1+.25*f)*(1+.05*math.sin(7*a+j))+V(0, q[1]*h*k, 0) for j, q in enumerate(SEC)])
        rows.append(rows[0]); m.grid(rows, wrap=True, mat=mat)
    m = Mesh(); wrap(m, 1.371, .0840, .0285, .0230, .016, .6, -.005); wrap(m, 1.411, .0700, .0260, .0200, .010, 2.3, .006); m.build('圍巾', ['米白'], '圍巾', core=lambda p: norm(V(p[0], 0, p[2]+.010))*.076+V(0, p[1], -.010), sharp=34)
    m = Mesh(); c = V(.066, 1.384, -.082); u = norm(V(.75, .1, .66)); o = norm(V(.62, 0, -.78)); m.grid([ring(c+V(0, d, 0)+o*.010, u, o, a, b, n=10) for d, a, b in ((-.034, .012, .010), (-.028, .0235, .019), (-.006, .0285, .023), (.016, .0255, .021), (.030, .012, .010))], wrap=True, ends=(True, True)); m.build('圍巾結', ['米白'], '圍巾', sharp=36)
    wa = lambda t: .026+.019*min(1, t*2.2); wb = lambda t: .028+.021*min(1, t*2.0); side = norm(V(.94, 0, .34))
    m = Mesh(); ribbon(m, [(.088, 1.375, -.094), (.104, 1.33, -.116), (.132, 1.16, -.158), (.160, .94, -.204), (.190, .670, -.236)], wa, norm(V(.90, 0, .42)), 15, 6, .012, .8, .016, .007); m.build('圍巾尾_米', ['米黃'], '圍巾尾', core=lambda p: V(p[0], p[1], 0), sharp=0, solid=(.006, 0))
    m = Mesh(); ribbon(m, [(.060, 1.375, -.100), (.060, 1.33, -.126), (.072, 1.12, -.176), (.094, .82, -.232), (.128, .450, -.268)], wb, side, 17, 6, .013, 2.4, -.018, .008); m.build('圍巾尾_白', ['米白'], '圍巾尾', core=lambda p: V(p[0], p[1], 0), sharp=0, solid=(.006, 0))

# ── 斜背帶、腰帶、風紋扣、下襬 ──
def belts():
    N = 22; m = Mesh(); hoop = lambda L: [[around(a, y, g) for a in AZ(N)] for y, g in L]; m.grid(hoop([(.955, .001), (.954, .0095), (.960, .0120), (.990, .0120), (.996, .0095), (.995, .001)]), wrap=True); m.build('腰帶', ['皮革'], '腰', core=axis, sharp=40)
    Q = [(.112, 1.345), (.086, 1.300), (.044, 1.235), (-.006, 1.160), (-.052, 1.085), (-.085, 1.018), (-.093, .990), (-.096, .975)]; m = Mesh(); so = lambda y, h: h-.016*float(smooth(1.012, .992, y)); strip(m, [on(x, y, so(y, .0205)) for x, y in Q], .0150, .0046, lambda p: V(p[0]*.5, 0, 1), n=15); B = [(.112, 1.345), (.074, 1.270), (.010, 1.165), (-.052, 1.055), (-.082, 1.010), (-.092, .978)]; strip(m, [on(x, y, so(y, .0175), True) for x, y in B], .0150, .0046, lambda p: V(p[0]*.5, 0, -1), n=12)
    m.grid(tube([on(.112, 1.345, .020), V(.116, 1.366, -.004), on(.112, 1.345, .0165, True)], lambda t: (.0150, .0046), lambda p: V(.2, 1, 0), [(-1, -.4), (-.8, .8), (.8, .8), (1, -.4)], 6), wrap=True); m.build('斜背帶', ['皮革'], '服裝', sharp=40)
    m = Mesh(); c = on(.019, 1.198, .0250); d = norm(V(-.56, -.83, 0)); s = V(-d[1], d[0], 0); n = norm(V(.06, 0, 1)); sq = lambda k, h: [c+(s*x+d*y)*k+n*h for x, y in ((-.021, -.012), (-.017, -.017), (.017, -.017), (.021, -.012), (.021, .012), (.017, .017), (-.017, .017), (-.021, .012))]; m.grid([sq(1, -.008), sq(1.05, .004), sq(.88, .0085), sq(.70, .0080), sq(.62, .003)], wrap=True, ends=(False, True)); m.build('背帶扣', ['銀'], '服裝', sharp=32)
    # 風紋扣：一道捲進去的風
    m = Mesh(); c = on(0, .975, .0135); P = []
    for t in np.linspace(0, 1, 9): a = 2.5+t*TAU*1.30; r = .0275*(1-.80*t)+.002; P.append(c+V(math.cos(a)*r, math.sin(a)*r, .006+.006*t))
    P = [c+V(-.040, .004, -.002), c+V(-.034, .017, .003)]+P; m.grid(tube(P, lambda t: (.0066*(.25+.75*min(1, t*4))*(1-.35*t), .0066), (0, 0, 1), [(-1, 0), (-.6, .8), (.6, .8), (1, 0), (0, -.8)], 30), wrap=True, ends=(True, True)); m.build('風紋扣', ['銀'], '腰', sharp=36)
    m = Mesh(); m.grid([ring(c+V(.002, -.001, h), (1, 0, 0), (0, 1, 0), r, r, n=10) for h, r in ((-.004, .0285), (.002, .0285), (.0035, .025))], wrap=True, ends=(False, True)); m.build('扣底', ['深綠'], '腰', core=None, sharp=36)
def hem():
    """腰後四片尖下襬（左右各兩片），內側米白；外片短、內片長"""
    m = Mesh()
    for a0, L, w, off, ph in ((210, .285, .062, .016, 1.1), (150, .285, .062, .016, .3), (246, .215, .054, .009, 2.0), (114, .215, .054, .009, 2.9)):
        a = math.radians(a0); rows = []; n = 9
        for i in range(n):
            t = i/(n-1); y = .972-L*t; k = (.80+.20*math.sin(min(1, t/.5)*math.pi/2))*(1-max(0, (t-.58)/.42)**1.7)+.012; c = around(a, max(y, .905), off+.075*t**1.2); o = norm(V(c[0], 0, c[2])); s = V(o[2], 0, -o[0]); rows.append([V(c[0], y, c[2])+s*q*w*k+o*(.012*(1-q*q)-.010*q*q*t+.006*math.sin(t*6+q*2+ph)*t) for q in (-1, -.86, -.4, 0, .4, .86, 1)])
        m.grid(rows, mat=lambda r, c: 2 if c in (0, 5) or r == n-2 else 0)
    m.build('下襬', ['深綠', '墨綠', '米白'], '下襬', core=axis, sharp=34, solid=(.0055, -1, 1, 2), even=False)

# ── 褲、靴 ──
def boots():
    az = AZ(14); core = lambda p: V(A.leg_x(.3)*np.sign(p[0]), p[1], 0); m = Mesh(); ys = [.085, .10, .115, .13, .15, .175, .205, .235, .27, .31, .35, .385]
    m.grid(A.crumple([[A.on_boot(a, y, .002) for a in az] for y in ys], lambda y, a: A.sag(y, a, .09, .175, 2, .07, .006, 1.2)+A.sag(y, a, .205, .29, 2, .05, .012, -1.4)), wrap=True); m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=30, core=core)
    top = lambda a: .392+.014*max(0, math.cos(a))**2; m = Mesh(); m.grid([[A.on_boot(a, .40, g)*V(1, 0, 1)+V(0, top(a)+d, 0) for a in az] for d, g in ((-.032, .001), (-.031, .0125), (-.010, .0160), (.006, .0155), (.010, .010), (.006, .000))], wrap=True); m.build('靴口', ['米白'], '腿', mirror=True, sharp=40, core=core)
    m = Mesh()
    for y, t in ((.315, .008), (.235, -.008), (.140, .006)): m.grid([[A.on_boot(a, y+d+t*math.sin(a), g) for a in az] for d, g in ((-.0125, .000), (-.0115, .0070), (.0115, .0078), (.0125, .000))], wrap=True)
    m.build('靴帶', ['米白'], '腿', mirror=True, sharp=40, core=core)
    X = A.leg_x(.05); m = Mesh(); zz = np.array([-.062, -.054, -.034, -.008, .022, .055, .090, .122, .148, .164, .171]); w = pc([-.062, -.05, -.03, .02, .07, .105, .145, .171], [.010, .027, .034, .034, .040, .040, .029, .004], zz); tp = pc([-.062, -.05, -.02, .02, .05, .09, .13, .171], [.080, .110, .126, .112, .082, .062, .050, .026], zz); base = pc([-.062, -.03, .02, .06, .171], [.030, .030, .022, .012, .013], zz); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = tp[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.8*w[i]*(1-.22*np.clip(sy, 0, 1)**2*(h > .06)); y = base[i]+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True)); m.build('鞋身', ['靴子'], '腿', mirror=True, sharp=45)
    m = Mesh(); o = AZ(14); z = .0545-np.cos(o)*.1185; ww = pc([-.065, -.05, -.03, .02, .07, .105, .145, .174], [0, .030, .036, .036, .042, .042, .031, 0], z); bz = pc([-.065, -.03, .02, .06, .18], [.034, .033, .024, .015, .016], z); lo = np.maximum(0, bz-.014); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001), y, z*(1+g*2)], -1)
    m.grid([S(-.004, bz+.002), S(.0015, bz), S(.0015, lo), S(-.003, lo)], wrap=True, ends=(False, True)); m.grid(loft([(0, .025, .020, .023, X, -.040), (.032, .030, .027, .025, X, -.038)], 8, 2.6), wrap=True, ends=(True, False)); m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40)
def trousers():
    A.legs(); bpy.data.objects.remove(bpy.data.objects['褲腰']); o = bpy.data.objects['長褲']
    for v in o.data.vertices: k = 1-.16*float(smooth(.425, .400, v.co[2])); cx = A.leg_x(v.co[2])-.0045; v.co[0] = cx+(v.co[0]-cx)*k; v.co[1] *= k
    Mesh().grid(loft([(.795, .010, .028, .034), (.815, .060, .058, .068), (.845, .098, .074, .088), (.885, .1050, .079, .094), (.925, .1030, .078, .088), (.958, .098, .075, .081)], 18), wrap=True, ends=(True, False)).build('褲腰', ['長褲'], '腿', core=axis, half=True, sharp=0)

# ── 頭髮：往上、往後炸開的短刺髮；瀏海尖而亂；兩側長鬢到下顎。髮尖一律被風帶向左後方 ──
def spike(m, root, mid, tip, w, n=9, lift=0., **k):
    """由頭皮長出去的一根刺：先貼著頭，再翹向 tip。三個點都是（方位, 仰角, 半徑）"""
    a, b, c = H(root[0], root[1], 1.0), H(*mid), C0+(H(tip[0], tip[1], 1.03)-C0)*tip[2]; wisp(m, [a, lerp(a, b, .5)+norm(b-C0)*.006, b, lerp(b, c, .55)+V(0, lift, 0), c], w, n=n, **{**dict(thick=.46, belly=.36, base=.42, sharp=1.25), **k})
def hair():
    A.VOL = .80; kw = dict(coll='頭髮', sharp=0, tint=True); done = lambda m, name, ball=(HUB+V(0, .02, 0), .45): m.build(name, ['頭髮'], core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def lo(i): d = abs((az[i]+180) % 360-180); return lerp(64, -26, float(smooth(46, 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, lo(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    m = Mesh()  # 後頸：貼著脖子的短尖髮
    for a, e, r, w in ((112, -36, 1.12, .027), (134, -46, 1.06, .031), (157, -53, 1.04, .032), (180, -58, 1.02, .033), (203, -52, 1.05, .032), (226, -47, 1.06, .031), (248, -36, 1.12, .027)): wisp(m, [H(a, 12, 1.06), H(a, -12, 1.14), H(a+2, e*.66, 1.10), H(a+(5 if a < 180 else -2), e, r)], w, n=7, thick=.42, sharp=1.2, dark=.46)
    done(m, '髮_後頸'); m = Mesh()  # 後腦下層、中層：一根根往外翹
    for r0, mid, tip, w in (((104, 30), (106, 2, 1.26), (112, -16, 1.52), .037), ((132, 30), (133, 0, 1.27), (138, -22, 1.56), .040), ((162, 32), (162, -2, 1.28), (164, -26, 1.56), .042), ((192, 32), (192, -2, 1.28), (192, -24, 1.58), .042), ((222, 30), (221, 0, 1.27), (217, -21, 1.52), .040), ((252, 30), (252, 2, 1.25), (244, -15, 1.44), .036)): spike(m, r0, mid, tip, w, dark=.26)
    done(m, '髮_下層', (HUB, .4)); m = Mesh()
    for r0, mid, tip, w in (((90, 62), (98, 34, 1.27), (106, 14, 1.66), .036), ((120, 64), (122, 32, 1.30), (124, 10, 1.76), .041), ((150, 66), (150, 34, 1.31), (148, 12, 1.82), .043), ((180, 66), (180, 33, 1.31), (176, 8, 1.80), .043), ((210, 66), (210, 34, 1.31), (204, 13, 1.78), .042), ((240, 64), (238, 32, 1.29), (230, 9, 1.66), .040), ((270, 62), (264, 34, 1.26), (252, 16, 1.52), .035)): spike(m, r0, mid, tip, w, dark=.10)
    done(m, '髮_中層', (HUB, .38)); m = Mesh()  # 頭頂：高高豎起，往左後方倒
    for r0, mid, tip, w in (((58, 44), (66, 40, 1.33), (82, 30, 1.60), .038), ((96, 50), (102, 48, 1.33), (110, 36, 1.74), .046), ((140, 56), (144, 50, 1.34), (140, 36, 1.80), .048), ((188, 56), (188, 50, 1.34), (178, 37, 1.82), .048), ((234, 54), (234, 48, 1.33), (222, 36, 1.72), .046), ((-82, 48), (-78, 44, 1.32), (-96, 32, 1.56), .040),
        ((22, 42), (30, 58, 1.40), (70, 62, 1.62), .046), ((-20, 42), (-26, 58, 1.40), (-96, 72, 1.58), .046), ((46, 50), (66, 62, 1.38), (100, 54, 1.72), .046), ((-50, 50), (-66, 60, 1.37), (-116, 54, 1.62), .045), ((2, 44), (2, 62, 1.41), (110, 84, 1.64), .044), ((80, 70), (120, 70, 1.38), (132, 58, 1.80), .048), ((-90, 72), (-140, 70, 1.38), (-172, 60, 1.78), .048)): spike(m, r0, mid, tip, w, n=10, dark=-.02, thick=.50, base=.55 if r0[1] in (48, 54, 56) or mid[1] < 50 else .22, belly=.42, sharp=1.15)
    done(m, '髮_頭頂', (HUB, .36)); m = Mesh()  # 瀏海：七束長短不一的尖髮，中央一束落在兩眼之間
    for (ta, te, tr), w, rt, bd, n in (((-66, -20, 1.30), .033, (-34, 76), -.06, 11), ((-46, -7, 1.29), .034, (-22, 73), -.05, 11), ((-27, 1, 1.28), .031, (-12, 70), -.04, 10), ((-7, -11, 1.26), .032, (-3, 68), -.05, 11), ((13, 3, 1.25), .030, (6, 69), .05, 10), ((32, -6, 1.28), .034, (15, 71), .06, 11), ((52, -2, 1.30), .031, (24, 74), .08, 11), ((68, -24, 1.31), .033, (34, 76), .08, 11)): wisp(m, fall(rt, (ta, te), tr, R=1.33, bend=bd, k0=1.03), w, n=n, thick=.40, belly=.50, base=.38, sharp=1.25)
    done(m, '髮_瀏海', (HUB+V(0, .01, 0), .45)); m = Mesh()
    for (ta, te, tr), w, rt, bd in (((-18, -5, 1.33), .0125, (-8, 70), -.10), ((42, -14, 1.35), .0130, (20, 71), .12), ((-57, -24, 1.36), .0125, (-28, 74), .04)): wisp(m, fall(rt, (ta, te), tr, R=1.49, bend=bd), w, n=10, thick=.4, belly=.6, base=.15, sharp=1.3, dark=-.05)
    done(m, '髮_細束'); m = Mesh()  # 兩側長鬢：前一束尖到下顎，後一束短而外翹
    for s in (1, -1): wisp(m, fall((82*s, 66), (80*s, -44), 1.24, R=1.27, k0=1.04)+[V(.088*s, 1.424, .034)], .034, n=12, thick=.38, belly=.48, sharp=1.35, dark=.06); wisp(m, fall((92*s, 64), (100*s, -40), 1.20, R=1.22, k0=1.04), .038, n=10, thick=.36, belly=.45, sharp=1.5, dark=.22); spike(m, (86*s, 52), (96*s, 18, 1.28), (104*s if s > 0 else -98, -4, 1.56), .029, n=8, dark=.04)
    done(m, '髮_兩側')

# ── 臉 ──
EYE = [(0, 0xb8ffdc), (.44, 0x2fc48c), (.80, 0x0d5f4c), (1, 0x083a31)]
def face(data):
    A.face(data)
    for o in bpy.data.collections['臉'].objects:
        k = o.data.attributes['_TINT'].data; n = o.name.split('.')[1] if '.' in o.name else ''; h = np.array([v.co[2] for v in o.data.vertices])
        if n == 'iris': k.foreach_set('vector', grade(EYE, (h-h.min())/np.ptp(h)).ravel())
        for q, c in (('irisRim', 0x0b463a), ('pupil', 0x07302a), ('irisGlow', 0xa6ffd6)):
            if n == q: k.foreach_set('vector', np.tile(linear(c), len(h)))
        if n == 'brow': k.foreach_set('vector', np.tile(linear(0x3f6055), len(h)))

# ── 彎刀 ──
def bend(z): return .055*max(0, (z-.10)/.98)**1.9
def sword():
    """原點在握把中心，刀刃朝 +Z，刀尖 1.08；刀身往刀背（+Y）彎。長度、位置和遊戲原本相同"""
    Z = [.085, .12, .18, .26, .35, .45, .55, .65, .75, .84, .92, .98, 1.03, 1.065, 1.08]; rows = []
    for z in Z:
        t = (z-.085)/.995; w = float(pc([0, .2, .55, .8, .92, 1], [.0250, .0240, .0265, .0275, .0200, .0008], t)); b = .0074*(1-.4*t)*min(1, (1-t)*8+.05); y = bend(z)+.012*max(0, (t-.80)/.2)**2
        rows.append([(x, y+q*w, z) for x, q in ((0, .86), (b, .78), (b, .30), (b*.62, .12), (b*.62, -.04), (b, -.20), (0, -1), (-b, -.20), (-b*.62, -.04), (-b*.62, .12), (-b, .30), (-b, .78))])
    col = (1, 1, 1, 2, 1, 0, 0, 1, 2, 1, 1, 1); m = Mesh(); m.grid(rows, wrap=True, mat=lambda r, c: 1 if col[c] == 2 and r > 11 else col[c], ends=(True, True)); m.build('劍_刀身', ['刀刃', '銀', '翠光'], '劍', sharp=20)
    m = Mesh()  # 翼形護手：上下各三片羽，往刀身方向張開
    for q in (1, -1):
        for y1, z1, y2, z2, w in ((.060, .078, .118, .160, .0150), (.048, .100, .086, .178, .0130), (.032, .116, .052, .182, .0105)): A.blade(m, [(0, .006*q, .070), (0, y1*q*.62, z1-.012), (0, y1*q, z1+.008), (0, y2*q, z2)], w, (1, 0, 0), 8, thick=.50)
    m.build('劍_護手', ['米白'], '劍', sharp=30); m = Mesh()
    m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), a, b, n=10) for z, a, b in ((.052, .0165, .0150), (.058, .0240, .0190), (.082, .0265, .0200), (.100, .0230, .0150))], wrap=True, ends=(True, True)); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r*.9, n=8) for z, r in ((-.088, .0165), (-.093, .0215), (-.106, .0215), (-.116, .012))], wrap=True, ends=(True, True)); m.build('劍_金屬', ['銀'], '劍', sharp=32); m = Mesh()
    for q in (1, -1): m.grid([[(h*q, math.cos(a)*r, .078+math.sin(a)*r*1.1) for a in AZ(8)] for h, r in ((.014, .0125), (.0215, .0105), (.0235, .003))], wrap=True, ends=(False, True))
    m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r, n=8) for z, r in ((-.112, .009), (-.120, .0125), (-.130, .0085), (-.136, .001))], wrap=True, ends=(True, True)); m.build('劍_風晶', ['翠光'], '劍', sharp=28); m = Mesh(); zz = np.linspace(-.092, .056, 11); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0165+(.0011 if i % 2 else -.0007), .0148+(.0011 if i % 2 else -.0007), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('劍_握把', ['皮革'], '劍', sharp=25)

def scale_head(k, pivot=(0, 1.412, -.012)):
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮'):
        for o in bpy.data.collections[c].objects:
            for v in o.data.vertices: v.co = [p[i]+(v.co[i]-p[i])*k+(LIFT if i == 2 else 0) for i in range(3)]
def show():
    """看圖用：把刀放進右手，刀尖朝前下方"""
if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '凱爾骨架'
    for f in (lambda: face(data), hair, A.neck, jacket, arms, scarf, belts, hem, trousers, boots, sword): f()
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
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/kyle.blend', compress=True)
