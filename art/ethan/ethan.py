"""雷羽・伊森 正式版（粗模階段）。執行：python3 ethan.py <遊戲資料.json> <輸出資料夾>
共用阿爾的建模工具（../alder/bl.py）、臉、褲子與握拳；其餘座標直接寫成品尺寸。"""
import sys, json, os
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
from bl import *
import alder as A

for k in ('軍服', '腰', '下襬', '肩'): WARP.pop(k, None)  # 只留手、腿、脖子的比例
COLORS.update(皮膚=0xffe2d0, 頭髮=0x6558c8, 藍紫=0x2e2d5c, 深藍=0x1c1b36, 內襯=0xb9b0e6, 銀=0xc6cfe8, 雷光=0xb795ff, 皮革=0x3e3350, 羽白=0xf3f0fb, 長褲=0x4b4870, 靴子=0x2c2742, 鞋底=0x15131f, 手套=0x1f1d33, 弦光=0xe4d8ff)
A.SWATCH[:] = [linear(h) for h in (0x332b78, 0x5146ad, 0x7a6ee0, 0xb1a8fa)]
HEAD, LIFT = .84, .006
AZ = lambda n: np.linspace(0, TAU, n, endpoint=False)
axis = lambda p: V(0, p[1], 0)
bump = A.bump
def grade(stops, t): k = np.array([q[0] for q in stops]); C = np.array([linear(q[1]) for q in stops]); t = np.asarray(t, float); return np.stack([np.interp(t, k, C[:, i]) for i in range(3)], -1)
PLUMAGE = [(0, 0x9a90cf), (.30, 0xcdc6ec), (.50, 0xf6f4fd), (.74, 0xefebfc), (.90, 0xb7a4f2), (1, 0x8b6cf0)]

# ── 軀幹：修長、窄腰 ──
BODY = [(.90, .108, .082, .096), (.95, .104, .080, .087), (1.00, .094, .075, .077), (1.045, .0880, .073, .071), (1.09, .0930, .078, .072), (1.14, .1060, .087, .078), (1.19, .1210, .096, .086), (1.235, .1310, .099, .092), (1.28, .1330, .092, .092), (1.315, .1250, .077, .083), (1.345, .1020, .061, .070), (1.368, .0720, .054, .060), (1.388, .0560, .049, .054)]
_B = np.array(BODY); girth = lambda y: [pc(_B[:, 0], _B[:, i], y) for i in (1, 2, 3)]; POW = 2.25
def on(x, y, off=0.0, back=False):
    rx, f, b = girth(y); rx, d = rx+off, (b if back else f)+off; z = d*np.maximum(1e-4, 1-np.minimum(.9999, np.abs(np.asarray(x, float)/rx))**POW)**(1/POW); return np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), -z if back else z), -1)
def around(a, y, off=0.0): rx, f, b = girth(y); c, s = math.cos(a), math.sin(a); e = 2/POW; return V(np.sign(s)*abs(s)**e*(rx+off), y, np.sign(c)*abs(c)**e*((f if c > 0 else b)+off))
def strip(m, P, w, h, out, mat=0, n=None):
    """貼著表面的細滾邊"""
    return m.grid(tube(P, lambda t: (w, h), out, [(-1, -.4), (-.8, .8), (.8, .8), (1, -.4)], n or len(P)*3), wrap=True, mat=mat, ends=(True, True))
def zig(m, P, w, h, out, mat=0):
    """有稜有角的閃電線：每段是直的"""
    P = [np.asarray(p, float) for p in P]
    for a, b in zip(P, P[1:]): e = norm(b-a)*w*.55; strip(m, [a-e, (a+b)/2, b+e], w, h, out, mat, 3)
    return m
def coat():
    ys = [.955, .98, 1.0, 1.015, 1.03, 1.045, 1.06, 1.075, 1.09, 1.11, 1.14, 1.18, 1.22, 1.26, 1.295, 1.325, 1.348, 1.366, 1.382]
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.005, 1.115, 3, .055, .022, 0, 1.0)-.02*bump(np.cos(a), 0, .10)*(np.sin(a) < 0)
    Mesh().grid(A.crumple(loft([(y, *girth(y)) for y in ys], 24, POW), fold), wrap=True).build('外衣', ['藍紫'], '服裝', core=axis, half=True, sharp=26)
    # 左襟往右斜蓋，邊緣是一道閃電
    edge = [(.030, 1.352), (-.010, 1.300), (-.052, 1.262), (-.018, 1.222), (-.058, 1.160), (-.030, 1.118), (-.052, 1.040), (-.050, .985)]; E = np.array(edge); ex = lambda y: float(np.interp(y, E[::-1, 1], E[::-1, 0]))
    yy = [.985, 1.01, 1.040, 1.07, 1.095, 1.118, 1.140, 1.160, 1.19, 1.222, 1.242, 1.262, 1.281, 1.300, 1.325, 1.345]; m = Mesh(); R = len(yy)
    m.grid([[on(lerp(ex(y), girth(y)[0]*.93, s), y, (.0100 if 0 < c else -.004)*(1-.9*(c == 5))) for c, s in enumerate((0, 0, .2, .5, .94, 1))] for y in yy]); m.build('左襟', ['藍紫'], '服裝', core=axis, sharp=30)
    m = Mesh(); m.grid([[on(ex(y)+d, y, h) for d, h in ((-.006, .001), (-.0055, .0130), (.0035, .0140), (.0045, .006))] for y in yy]); m.build('閃電滾邊', ['雷光'], '服裝', core=axis, sharp=30)
    # 銀扣
    m = Mesh()
    for y in (1.285, 1.190, 1.085): x = ex(y)+.030; c = on(x, y, .0095); n = norm(on(x, y, .03)-c); u = norm(np.cross((0, 1, 0), n)); v = np.cross(n, u); m.grid([ring(c+n*h, u, v, r, r, n=4) for h, r in ((0, .0105), (.004, .0088), (.007, .003))], wrap=True, ends=(False, True))
    m.build('銀扣', ['銀'], '服裝', sharp=30)
    m = Mesh(); m.grid(loft([(1.370, .0560, .0500, .0560, 0, -.008), (1.392, .0475, .0455, .0500, 0, -.0085), (1.408, .0455, .0445, .0485, 0, -.009), (1.411, .0430, .0420, .0460, 0, -.009)], 16), wrap=True); m.build('內搭領', ['內襯'], '服裝', core=axis, half=True, sharp=0)
    # 立領：前方敞開的高領，銀邊，內面淡紫
    m = Mesh(); az = np.radians(np.linspace(20, 180, 11)); rows = []
    for t in (0, .35, .7, .93, 1):
        row = []
        for a in az: f = max(0, math.cos(a)); h = .058+.014*f**2; r = .066+.010*t**1.4+.010*f*t**2; row.append((math.sin(a)*r*1.02, 1.354+h*t+.006*(1-f), math.cos(a)*r*(.90-.03*t)-.009-.003*t))
        rows.append(row)
    m.grid(rows, mat=lambda r, c: 2 if r == 3 or c == 0 else 0); m.build('立領', ['藍紫', '內襯', '銀'], '服裝', core=axis, half=True, sharp=45, solid=(.0055, 0, 1, 1))
def sleeves():
    out = A.sleeve(); bpy.data.objects.remove(bpy.data.objects['袖口']); o = bpy.data.objects['袖']; o.data.materials.clear(); o.data.materials.append(material('藍紫')); A.hand(); bpy.data.objects.remove(bpy.data.objects['手背金片'])
    for v in o.data.vertices: y = v.co[2]; k = 1-.22*float(smooth(1.085, 1.035, y)); cx = float(np.interp(y, [.86, .90, .95, 1.0, 1.05], [.1800, .178, .1745, .170, .1665])); v.co[0] = cx+(v.co[0]-cx)*k; v.co[1] *= k
    h = bpy.data.objects['手']; q = h.modifiers.new('減面', 'DECIMATE'); q.ratio = .68; h.modifiers.move(len(h.modifiers)-1, 0)
    # 收在右手腕的銀邊翻袖；左前臂是皮革護臂（承受弓弦）
    P = np.array([(.868, .1795, .0265, .030), (.90, .178, .030, .034), (.95, .1745, .0330, .0365), (1.00, .1700, .0350, .0385), (1.045, .1665, .0345, .0375), (1.08, .1640, .0340, .037)]); at = lambda y: [pc(P[:, 0], P[:, i], y) for i in (1, 2, 3)]
    def R(y, g, s, n=12, dy=None): x, a, b = at(y); q = ring((s*x, y, .002), (s, 0, 0), (0, 0, 1), a+g, b+g, n=n); 
    def RR(y, g, s, n=12, tip=0): x, a, b = at(y); q = ring((s*x, y, .002), (s, 0, 0), (0, 0, 1), a+g, b+g, n=n); q[:, 1] += tip*np.maximum(0, np.cos(AZ(n)))**2.5; return q
    core = lambda s: (lambda p: V(s*.172, p[1], 0)); m = Mesh(); m.grid([RR(.900, .000, -1), RR(.899, .0085, -1), RR(.925, .0105, -1), RR(.950, .0135, -1, tip=.028), RR(.958, .0125, -1, tip=.028), RR(.955, .002, -1, tip=.028)], wrap=True, mat=lambda r, c: 1 if r >= 3 else 0); m.build('右袖口', ['深藍', '銀'], '袖與手_', core=core(-1), sharp=40)
    m = Mesh(); m.grid([RR(.893, .000, 1), RR(.892, .0070, 1), RR(.94, .0082, 1), RR(.99, .0085, 1), RR(1.03, .0125, 1, tip=.035), RR(1.032, .001, 1, tip=.035)], wrap=True); m.build('左護臂', ['皮革'], '袖與手_', core=core(1), sharp=40)
    m = Mesh()
    for y, tip, g in ((.900, 0, .009), (.945, 0, .0095), (1.028, .035, .0130)): m.grid([RR(y+d, g+h, 1, tip=tip) for d, h in ((-.006, -.004), (-.005, .0025), (.005, .0025), (.006, -.004))], wrap=True)
    m.build('護臂銀環', ['銀'], '袖與手_', core=core(1), sharp=40)
    m = Mesh(); q = lambda y, a, g: (lambda x, r, b: V(x+math.cos(a)*(r+g), y, .002+math.sin(a)*(b+g)))(*at(y)); zig(m, [q(.955, .25, .010), q(.975, -.22, .010), q(.984, .24, .010), q(1.016, -.12, .011)], .0040, .0032, (1, 0, 0)); m.build('護臂雷紋', ['雷光'], '袖與手_', sharp=30)
    # 右肩：貼身銀邊肩片，沒有羽毛，維持左重右輕
    m = Mesh(); rows = []
    for t in np.linspace(0, 1, 6): e = math.radians(lerp(84, -14, t)); rows.append([V(-.142-math.cos(e)*math.cos(q)*.0625, 1.297+math.sin(e)*.0640-(.022*t**3 if abs(u) < .1 else 0), -.004+(math.cos(e)*.85+.15)*math.sin(q)*.0675) for u in (-1, -.86, 0, .86, 1) for q in (math.radians(58)*u,)])
    m.grid(rows, mat=lambda r, c: 1 if c in (0, 3) or r == 4 else 0); m.build('右肩片', ['深藍', '銀', '內襯'], '服裝', core=lambda p: V(-.135, 1.28, 0), sharp=40, solid=(.006, 1, 2, 1))

# ── 羽毛：大而少，根白尾紫 ──
RIB = [(-1, -.35), (-.5, .35), (0, 1), (.5, .35), (1, -.35), (0, -.6)]
def feather(m, P, w, out, n=7, thick=.27, stops=PLUMAGE, tip=.16, lo=0., hi=1.):
    """一枚羽毛：中段最寬，末端圓中帶尖，中脈微凸"""
    k = lambda t: (.34+.66*math.sin(min(1, t/.45)*math.pi/2))*(max(0, 1-max(0, (t-(1-tip*2.6))/(tip*2.6))**2.2))**.8+.012
    T = np.linspace(0, 1, n); m.grid(tube(P, lambda t: (w*k(t), w*thick*k(t)), out, RIB, n), wrap=True, ends=(True, True)); m.tint(np.repeat(grade(stops, lerp(lo, hi, T)), len(RIB), 0))
def mantle():
    """只蓋住左肩的羽毛短披：由左鎖骨繞過肩頭到後背中央，三層，越外層越長"""
    c0 = V(.072, 0, -.008)
    def top(x, z):  # 肩膀的表面高度
        r = math.hypot(x, z*1.15); return float(pc([0, .06, .10, .135, .165, .195], [1.405, 1.392, 1.372, 1.362, 1.335, 1.285], min(r, .195)))
    def at(a, s): q = V(c0[0]*min(1, s*1.1)+math.sin(a)*.130*s, 0, c0[2]+math.cos(a)*.112*s); q[1] = top(q[0], q[2])+.010; return q
    g = np.random.default_rng(8)
    for name, n, s0, L, w, a0, a1, hi in (('下', 8, .80, .200, .0335, 24, 206, 1.), ('中', 7, .56, .150, .034, 20, 200, .95), ('上', 6, .34, .105, .033, 8, 214, .90)):
        m = Mesh()
        for i in range(n):
            a = math.radians(lerp(a0, a1, i/(n-1))); d = norm(V(math.sin(a), 0, math.cos(a))); p0 = at(a, s0-.16); p1 = at(a, s0+.10); edge = at(a, min(1.12, s0+.34)); l = L*(1+g.uniform(-.06, .06)+(.10 if i % 2 else -.08))*(1+.25*max(0, -math.cos(a))); edge = edge+d*(.004 if i % 2 else -.003); p2 = edge+d*.012+V(0, -l*.42, 0); p3 = edge+d*(.016+.020*(name == '下'))+V(0, -l, 0)
            feather(m, [p0, p1+V(0, .006, 0), p2, p3], w*(1+g.uniform(-.05, .08)), lambda q, d=d: d+V(0, .75*max(0, (q[1]-1.25)/.12), 0), hi=hi)
        m.build(f'羽披_{name}', ['羽白'], '羽毛', sharp=28, tint=True)
    # 背後的長翎：四枚，不等長，順著遊戲的飄動骨
    m = Mesh()
    for x0, x1, y1, w, zz in ((.040, .060, .800, .036, 0), (.072, .128, .640, .041, .006), (.100, .190, .720, .038, .003), (.010, .010, .930, .032, .008)): feather(m, [(x0, 1.345, -.088), (lerp(x0, x1, .42), 1.19, -.128-zz), (lerp(x0, x1, .8), lerp(1.19, y1, .55), -.160-zz), (x1*1.08, y1, -.205-zz)], w, (.25, .05, -1), n=11, thick=.12, tip=.13)
    m.build('長翎', ['羽白'], '羽毛', sharp=28, tint=True)
    # 扣住羽披的雷晶
    m = Mesh(); c = on(.052, 1.318, .030); K = [(0, .026), (.0125, .004), (.005, .002), (.010, -.014), (0, -.032), (-.012, -.006), (-.004, -.004), (-.011, .010)]
    m.grid([[c+V(x*k, y*k, h) for x, y in K] for k, h in ((1.35, -.014), (1.35, .002), (1.05, .006))], wrap=True, ends=(False, True), mat=0); m.grid([[c+V(x*k, y*k, h) for x, y in K] for k, h in ((.95, .004), (.80, .012), (.1, .014))], wrap=True, ends=(False, True), mat=1); m.build('羽披扣', ['銀', '雷光'], '服裝', sharp=25)

# ── 腰、斜背帶、箭袋、長擺 ──
def belts():
    N = 20; m = Mesh(); hoop = lambda L: [[around(a, y+k*math.sin(a), g) for a in AZ(N)] for y, g, k in L]
    m.grid(hoop([(.962, 0, 0), (.961, .0085, 0), (.966, .0105, 0), (.996, .0105, 0), (1.001, .0085, 0), (1.001, 0, 0)]), wrap=True); m.grid(hoop([(.938, .004, -.022), (.9385, .0135, -.022), (.957, .0125, -.022), (.9575, .003, -.022)]), wrap=True); m.build('腰帶', ['皮革'], '腰', core=axis, sharp=40)
    m = Mesh(); c = on(0, .981, .010); m.grid([[c+V(x*k, y*k, h) for x, y in ((-.026, .012), (.004, .022), (.026, .010), (.020, -.014), (-.006, -.022), (-.024, -.010))] for k, h in ((1, -.006), (1, .004), (.72, .008))], wrap=True, ends=(False, True)); m.build('腰帶釦', ['銀'], '腰', sharp=30)
    m = Mesh(); Q = [(-.108, 1.335, 0), (-.078, 1.285, 0), (-.030, 1.205, 0), (.020, 1.120, 0), (.062, 1.040, 0), (.092, .985, 0)]; strip(m, [on(x, y, .0125) for x, y, _ in Q], .0135, .0040, lambda p: V(p[0]*.5, 0, 1), n=14); Q = [(-.108, 1.335), (-.070, 1.265), (-.010, 1.160), (.050, 1.050), (.088, .985)]; strip(m, [on(x, y, .008, True) for x, y in Q], .0135, .0040, lambda p: V(p[0]*.5, 0, -1), n=11); m.build('斜背帶', ['皮革'], '服裝', sharp=40)
def quiver():
    """腰後斜掛的箭袋，口朝右上；袋身有發光的縫，三枝雷箭"""
    a, b = V(.120, .880, -.150), V(-.118, 1.055, -.150); u = norm(b-a); o = V(0, 0, -1); m = Mesh(); s = np.cross(u, o); at = lambda t: lerp(a, b, t); L = np.linalg.norm(b-a)
    def rng(t, r, f=.84): return ring(at(t), s, o, r, r*f, n=10)
    m.grid([rng(0, .020), rng(.03, .031), rng(.35, .036), rng(.94, .043), rng(.97, .0435), rng(.97, .034), rng(.80, .030)], wrap=True, ends=(True, True)); m.build('箭袋', ['皮革'], '箭袋', sharp=35)
    m = Mesh()
    for t, r in ((.02, .0325), (.30, .0380), (.93, .0460)): m.grid([rng(t+d, r+h) for d, h in ((-.030, -.006), (-.026, .0015), (.026, .0025), (.030, -.006))], wrap=True)
    m.build('箭袋銀環', ['銀'], '箭袋', sharp=40)
    m = Mesh(); k = lambda t, w: at(t)+o*(pc([0, .35, .95], [.030, .034, .040], t)*.84+.004)+s*w
    zig(m, [k(.38, .012), k(.56, -.012), k(.60, .012), k(.84, -.008)], .0062, .0035, (0, 0, -1))
    for w, d, l in ((.016, .004, .135), (-.015, .006, .110), (.000, -.015, .165)):
        p = at(.86)+s*w-o*d; m.grid(tube([p, p+u*l*.6, p+u*l], lambda t: (.0038, .0038), o, CIRCLE(5), 3), wrap=True, ends=(True, True))
        for an in (90, 210, 330): q = s*math.cos(math.radians(an))+o*math.sin(math.radians(an)); e = p+u*l; m.grid(tube([e-u*.052, e-u*.020+q*.008, e+u*.020+q*.011], lambda t: (.0125*(.35+.65*math.sin(min(1, t/.6)*math.pi/2))*(1-max(0, (t-.72)/.28)**2*.75), .0016), np.cross(u, q), [(-1, 0), (0, 1), (1, 0), (0, -1)], 5), wrap=True, ends=(True, True))
    m.build('雷箭', ['雷光'], '箭袋', sharp=25)
def tails():
    """外衣長擺：左短右長，右後方拖成三片燕尾；內面淡紫"""
    def panel(m, a0, a1, L0, L1, tipat, tip, flare, n=10, cols=7, off=.006, ph=0.):
        rows = []
        for t in np.linspace(0, 1, n):
            row = []
            for s in np.linspace(0, 1, cols):
                a = math.radians(lerp(a0, a1, s)+(lerp(a0, a1, s)-(a0+a1)/2)*.06*t); L = lerp(L0, L1, s)+tip*max(0, 1-abs(s-tipat)/max(tipat, 1-tipat))-tip*.35; y = .972-L*t; g = off*(1+t)+flare*max(0, t-.06)**1.15+.011*t**.7*math.sin(s*7+ph); p = around(a, max(.905, y), g); row.append(V(p[0], y, p[2]))
            rows.append(row)
        m.grid(rows, mat=lambda r, c: 2 if r == n-2 else 0)
    m = Mesh(); panel(m, 48, 118, .15, .22, .55, .05, .045, 7, 7); panel(m, 104, 171, .27, .33, .6, .08, .080, 9, 8, .0030, 1.2); panel(m, 168, 238, .44, .54, .62, .12, .125, 11, 8, .006, 2.4); panel(m, 226, 300, .50, .38, .30, .11, .118, 11, 8, .0115, 1.9)
    m.build('長擺', ['藍紫', '內襯', '銀'], '下襬', core=axis, sharp=0, solid=(.005, -1, 1, 0), even=False)

# ── 靴 ──
_K = np.array(A.BOOT)
def boots():
    """及膝窄靴：靴口前高後低、銀邊，側面一道雷紋；外側兩枚小羽"""
    top = lambda a: .455+.040*max(0, math.cos(a))**2-.012*max(0, -math.cos(a)); az = AZ(14); m = Mesh(); ys = [.085, .10, .115, .13, .15, .175, .205, .235, .27, .31, .35, .40]
    core = lambda p: V(A.leg_x(.3)*np.sign(p[0]), p[1], 0)
    m.grid(A.crumple([[A.on_boot(a, y, .001) for a in az] for y in ys]+[[A.on_boot(a, .44, .004)*V(1, 0, 1)+V(0, top(a), 0) for a in az]], lambda y, a: A.sag(y, a, .09, .175, 2, .07, .006, 1.2)+A.sag(y, a, .205, .27, 2, .035, .012, -1.4)), wrap=True); m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=30, core=core)
    m = Mesh(); m.grid([[A.on_boot(a, .44, g)*V(1, 0, 1)+V(0, top(a)+d, 0) for a in az] for d, g in ((-.014, .002), (-.013, .0095), (.004, .0120), (.006, .008), (.003, .000))], wrap=True); m.build('靴口', ['銀'], '腿', mirror=True, sharp=40, core=core)
    m = Mesh(); zig(m, [A.on_boot(a, y, .0040) for a, y in ((.16, .420), (-.16, .345), (.14, .322), (-.06, .225))], .0058, .0040, (0, 0, 1)); m.build('靴雷紋', ['雷光'], '腿', mirror=True, sharp=30)
    m = Mesh(); m.grid([[A.on_boot(a, .125+d+.010*math.cos(a), g) for a in az] for d, g in ((-.008, .000), (-.0075, .0065), (.0075, .0065), (.008, .000))], wrap=True); m.build('靴帶', ['皮革'], '腿', mirror=True, sharp=40, core=core)
    X = A.leg_x(.05); m = Mesh(); zz = np.array([-.062, -.054, -.034, -.008, .022, .055, .090, .122, .150, .168, .176]); w = pc([-.062, -.05, -.03, .02, .07, .105, .145, .176], [.010, .026, .033, .033, .038, .037, .024, .003], zz); tp = pc([-.062, -.05, -.02, .02, .05, .09, .13, .176], [.080, .110, .126, .112, .080, .058, .044, .024], zz); base = pc([-.062, -.03, .02, .06, .176], [.036, .036, .024, .012, .013], zz); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = tp[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.8*w[i]*(1-.22*np.clip(sy, 0, 1)**2*(h > .06)); y = base[i]+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True), mat=lambda r, c: 1 if r >= 7 else 0); m.build('鞋身', ['靴子', '銀'], '腿', mirror=True, sharp=45)
    m = Mesh(); o = AZ(14); z = .057-np.cos(o)*.121; ww = pc([-.065, -.05, -.03, .02, .07, .105, .145, .179], [0, .028, .035, .034, .040, .039, .026, 0], z); bz = pc([-.065, -.03, .02, .06, .18], [.039, .038, .026, .015, .016], z); lo = np.maximum(0, bz-.013); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001), y, z*(1+g*2)], -1)
    m.grid([S(-.004, bz+.002), S(.0015, bz), S(.0015, lo), S(-.003, lo)], wrap=True, ends=(False, True)); m.grid(loft([(0, .023, .019, .022, X, -.040), (.037, .028, .026, .023, X, -.038)], 8, 2.6), wrap=True, ends=(True, False)); m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40)
def trousers():
    A.legs(); bpy.data.objects.remove(bpy.data.objects['褲腰']); o = bpy.data.objects['長褲']
    for v in o.data.vertices: k = 1-.24*float(smooth(.462, .440, v.co[2])); cx = A.leg_x(v.co[2])-.0045; v.co[0] = cx+(v.co[0]-cx)*k; v.co[1] *= k  # 塞進靴子裡的那段收細
    Mesh().grid(loft([(.795, .010, .028, .034), (.815, .060, .058, .068), (.845, .098, .074, .088), (.885, .1050, .079, .094), (.925, .1030, .078, .088), (.958, .098, .075, .081)], 18), wrap=True, ends=(True, False)).build('褲腰', ['長褲'], '腿', core=axis, half=True, sharp=0)

# ── 頭髮：左側分線，尖長的瀏海往右掃；低馬尾到腰 ──
H, wisp, FLAT, HUB, C0 = A.H, A.wisp, A.FLAT, A.HUB, A.C0
TIE = V(0, 1.440, -.128)
def unit(a, e): a, e = math.radians(a), math.radians(e); return V(math.sin(a)*math.cos(e), math.sin(e), math.cos(a)*math.cos(e))
def fall(root, tip, r, R=1.25, bend=0., m=8, k0=1.05, end=None):
    """由髮根沿頭型落到髮尾；end：最後再接到某個空間點（束起的頭髮）"""
    a, b = unit(*root), unit(*tip); ang = math.acos(np.clip(a@b, -1, 1)); side = norm(np.cross(a, b)); P = []
    for t in np.linspace(0, 1, m):
        d = norm((math.sin((1-t)*ang)*a+math.sin(t*ang)*b)/math.sin(ang)+side*bend*math.sin(t*math.pi)); k = lerp(k0, R, float(smooth(0, .30, t)))+(r-R)*max(0, (t-.3)/.7)**1.5; k = 1.03+(k-1.03)*A.VOL; y = d[1]; kk = k if y > 0 else k*(1+.16*min(1, -y*2)); P.append(C0+V(d[0]*.118*kk, y*(.146 if y > 0 else .160)*(k if y > 0 else lerp(1, k, .35)), d[2]*.122*kk))
    return P+([V(*end)] if end is not None else [])
def hair():
    A.VOL = .80; kw = dict(coll='頭髮', sharp=0, tint=True); done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(64, -26, float(smooth(46, 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    # 後腦：全部順著收到頸後的髮束
    m = Mesh()
    for i, a in enumerate((100, 122, 142, 161, 180, 199, 218, 238, 260)): q = math.radians(a); wisp(m, fall((lerp(a, 180, .10), 82), (lerp(a, 180, .42), -32), 1.10, R=1.25, k0=1.10, end=TIE+V(math.sin(q)*.014, .006, .012)), .039, n=10, thick=.44, belly=.40, base=.35, sharp=2.4, dark=.08 if i % 2 else .26)
    for a, e in ((150, -46), (172, -52), (192, -50), (212, -45)): wisp(m, [H(a, -6, 1.04), H(a, -24, 1.06), H(a+(3 if a < 180 else -3), e, .98)], .020, n=6, thick=.4, sharp=1.3, dark=.50)
    done(m, '髮_後腦', (HUB, .45))
    # 後腦上層：短而尖的髮束往後下方翹開，打破圓頂
    m = Mesh()
    for (a0, e0), (a, e, r), w, bd in (((70, 80), (112, 4, 1.47), .033, .10), ((110, 82), (138, -6, 1.56), .035, .08), ((150, 84), (163, 2, 1.62), .036, .05), ((200, 84), (191, -8, 1.60), .036, -.05), ((240, 82), (218, 1, 1.58), .035, -.08), ((285, 80), (246, -3, 1.48), .033, -.10), ((120, 86), (150, 34, 1.66), .030, .08), ((230, 86), (206, 32, 1.66), .030, -.08), ((60, 84), (118, 32, 1.56), .028, .08), ((300, 84), (240, 30, 1.56), .028, -.08)): wisp(m, fall((a0, e0), (a, e), r, R=1.33, bend=bd), w, n=9, thick=.42, belly=.45, base=.35, sharp=1.5, dark=-.02)
    done(m, '髮_後層', (HUB, .4))
    # 瀏海：由左側分線拱起，往右掃，三段長短不同的尖束；右邊最長，壓過右眼外側
    m = Mesh(); P0 = 27
    for (ta, te, tr), w, rt, bd, n in (((-88, -36, 1.30), .036, (P0-14, 76), -.14, 13), ((-71, -27, 1.29), .038, (P0-11, 73), -.08, 13), ((-54, -15, 1.28), .038, (P0-8, 71), .0, 12), ((-37, -8, 1.26), .036, (P0-5, 69), .07, 12), ((-20, -3, 1.24), .032, (P0-2, 67), .12, 11), ((-3, 5, 1.22), .026, (P0+1, 65), .14, 10), ((62, -12, 1.27), .035, (P0+6, 70), .12, 12), ((82, -32, 1.30), .034, (P0+12, 75), .16, 12), ((43, 4, 1.25), .027, (P0+2, 66), .06, 10)): wisp(m, fall(rt, (ta, te), tr, R=1.38, bend=bd, k0=1.05), w, n=n, thick=.38, belly=.48, base=.36, sharp=1.35)
    done(m, '髮_瀏海', (HUB+V(0, .01, 0), .45))
    m = Mesh()  # 浮在上層的細束
    for (ta, te, tr), w, rt, bd in (((-63, -36, 1.36), .0145, (P0-12, 74), -.02), ((-27, -14, 1.31), .0125, (P0-4, 69), .12), ((72, -36, 1.38), .0135, (P0+10, 72), .22)): wisp(m, fall(rt, (ta, te), tr, R=1.44, bend=bd), w, n=11, thick=.4, belly=.6, base=.15, sharp=1.35, dark=-.05)
    done(m, '髮_細束')
    # 兩側：蓋住耳朵上緣，一束垂到下顎
    m = Mesh()
    for s in (1, -1):
        wisp(m, fall((88*s, 66), (84*s, -44), 1.24, R=1.25, k0=1.04)+[V(.078*s, 1.395+.012*s, .030)], .027, n=12, thick=.36, belly=.42, sharp=1.5, dark=.10); wisp(m, fall((92*s, 66), (118*s, -26), 1.06, R=1.20, k0=1.04, end=TIE+V(.016*s, .010, .016)), .040, n=10, thick=.34, belly=.45, sharp=1.9, dark=.28)
    done(m, '髮_兩側')
    # 低馬尾：三大束加兩道細束，髮尾散開成羽狀
    m = Mesh(); e = TIE
    for dx, y1, w, tx, zz, dk in ((0, .905, .036, .012, 0, .0), (.020, .975, .029, .046, .006, .20), (-.020, .955, .029, -.030, .006, .20), (.010, .860, .020, -.008, -.008, -.08), (-.010, 1.020, .018, .030, -.010, -.05)): wisp(m, [TIE+V(dx*.25, .010, .022), e+V(dx*.5, 0, -.012), V(dx, 1.365, -.172+zz), V(dx*1.5, 1.24, -.192+zz), V(dx*1.3+tx*.3, 1.10, -.190+zz), V(tx, y1, -.176+zz)], w, n=14, thick=.52, belly=.40, base=.42, sharp=1.5, dark=dk)
    done(m, '髮_馬尾', (V(0, 1.15, .10), .35))
def pin():
    """銀色髮束環與右側的閃電髮夾"""
    d = norm(V(0, -.45, -1)); u = V(1, 0, 0); v = np.cross(d, u); m = Mesh(); m.grid([ring(TIE+d*h, u, v, r, r*.9, n=10) for h, r in ((-.014, .018), (-.013, .0255), (.013, .0255), (.014, .018))], wrap=True); m.build('髮束環', ['銀'], '髮飾', sharp=40)
    m = Mesh(); c = H(-50, 30, 1.46); n = norm(c-C0); s = norm(np.cross((0, 1, 0), n)); w = np.cross(n, s); m.grid([[c+(s*x+w*y)*k+n*h for x, y in ((.004, .034), (.014, .030), (.006, .006), (.016, .004), (-.008, -.036), (-.001, -.006), (-.012, -.004))] for k, h in ((1, -.006), (1, .003), (.5, .005))], wrap=True, ends=(False, True)); m.build('閃電髮夾', ['雷光'], '髮飾', sharp=30)

# ── 臉 ──
EYE = [(0, 0xd9c6ff), (.44, 0x8a63f0), (.80, 0x2a1a6e), (1, 0x1d114e)]
def face(data):
    A.face(data)
    for o in bpy.data.collections['臉'].objects:
        k = o.data.attributes['_TINT'].data; n = o.name.split('.')[1] if '.' in o.name else ''; h = np.array([v.co[2] for v in o.data.vertices])
        if n == 'iris': T = grade(EYE, (h-h.min())/np.ptp(h)); k.foreach_set('vector', T.ravel())
        for q, c in (('irisRim', 0x22145a), ('pupil', 0x150c3c), ('irisGlow', 0xcdb6ff)):
            if n == q: k.foreach_set('vector', np.tile(linear(c), len(h)))
        if n == 'brow': k.foreach_set('vector', np.tile(linear(0x3b3186), len(h)))

# ── 雷羽弓 ──
BRACE = .172  # 弦到握把的距離，和 src/animation/bowBones.js 相同
def bow():
    """原點在握把；弓身沿 Z 展開，-Y 朝前，弦在 +Y .17（和遊戲原本的弓同位置、同大小）"""
    m = Mesh(); R = [(-1, 0), (-.5, .8), (.5, .8), (1, 0), (.5, -.8), (-.5, -.8)]
    for s in (1, -1): m.grid(tube([(0, -.012, .050*s), (0, -.066, .160*s), (0, -.072, .290*s), (0, .004, .470*s), (0, .100, .590*s), (0, .178, .655*s)], lambda t: (.0250*(1-.80*t), .0125*(1-.55*t)), (1, 0, 0), R, 14), wrap=True, ends=(True, True))
    m.build('弓_弓臂', ['銀'], '劍', sharp=22); m = Mesh()
    for s in (1, -1):
        for z, y, L, w, k in ((.105, -.050, .230, .027, 0), (.190, -.082, .215, .025, 1), (.285, -.082, .185, .022, 2), (.375, -.055, .140, .018, 3)): feather(m, [(0, y+.014, z*s), (0, y-L*.20, (z+L*.42)*s), (0, y-L*.18+.030*k*.5, (z+L)*s)], w, (1, 0, 0), n=7, thick=.20)
    m.build('弓_羽翼', ['羽白'], '劍', sharp=25, tint=True); m = Mesh()
    for s in (1, -1): strip(m, [(0, -.040, .075*s), (0, -.050, .165*s), (0, -.054, .280*s), (0, .012, .440*s)], .0055, .0150, (1, 0, 0), n=12)
    m.grid(tube([(0, .178, -.655), (0, .172, 0), (0, .178, .655)], lambda t: (.0028, .0028), (1, 0, 0), CIRCLE(5), 3), wrap=True, ends=(True, True))
    for q in (1, -1): m.grid([[(q*h, -.030+y*k, z*k) for y, z in ((0, .036), (.014, 0), (0, -.036), (-.016, 0))] for k, h in ((1, .012), (.85, .019), (.1, .022))], wrap=True, ends=(False, True))
    m.build('弓_雷光', ['雷光'], '劍', sharp=25); m = Mesh(); zz = np.linspace(-.062, .062, 9); m.grid([ring((0, -.002, z), (0, 1, 0), (1, 0, 0), .0168+(.001 if i % 2 else -.0006), .0150+(.001 if i % 2 else -.0006), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('弓_握把', ['皮革'], '劍', sharp=25)
    # 搭在弦上的雷箭：由弦往 -Y，平常由骨骼縮成看不見，拉弓時才出現
    m = Mesh(); m.grid(tube([(0, BRACE, 0), (0, -.2, 0), (0, BRACE-.69, 0)], lambda t: (.0042, .0042), (1, 0, 0), CIRCLE(5), 3), wrap=True, ends=(True, True)); m.build('箭_身', ['雷光'], '劍', sharp=25); m = Mesh(); y0 = BRACE-.655
    m.grid([[(x*k, y0-h, z*k) for x, z in ((.017, 0), (0, .006), (-.017, 0), (0, -.006))] for k, h in ((.25, -.030), (1, .004), (.55, .036), (.04, .078))], wrap=True, ends=(True, True)); m.build('箭_鏃', ['銀'], '劍', sharp=20); m = Mesh()
    for a in (90, 210, 330): d = V(math.cos(math.radians(a)), 0, math.sin(math.radians(a))); feather(m, [V(0, BRACE-.145, 0)+d*.004, V(0, BRACE-.07, 0)+d*.016, V(0, BRACE-.006, 0)+d*.021], .0165, np.cross(d, V(0, 1, 0)), n=4, thick=.10)
    m.build('箭_羽', ['羽白'], '劍', sharp=25, tint=True)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """馬尾在髮束以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            tail = '馬尾' in o.name
            for v in o.data.vertices: w = float(smooth(fade-.12, fade, v.co[2])) if tail else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '伊森骨架'
    for f in (lambda: face(data), hair, pin, A.neck, coat, sleeves, mantle, belts, quiver, tails, trousers, boots, bow): f()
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
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/ethan.blend', compress=True)
