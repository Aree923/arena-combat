"""雨星・艾米 正式版。執行：python3 amy.py <遊戲資料.json> <輸出資料夾>
共用阿爾的建模工具（../alder/bl.py）與莉絲的女性體型、臉、整片式頭髮（../lise/lise.py）；座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '../alder'), os.path.join(_d, '../lise')]
from bl import *
import alder as A, lise as L
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, grade, fall, hang, mane, H, wisp, C0
COLORS.update(皮膚=0xffe6da, 頭髮=0x9ccdf2, 白衣=0xf4f7fd, 深藍=0x2c3f6b, 天藍=0x4a9be8, 淺藍=0xa9d6fa, 水光=0x58c4ff, 星黃=0xffd257, 內裡=0x24345a, 手套=0x2c3f6b, 襪子=0x2e4273, 雨靴=0xf1f5fc, 靴底=0x4a9be8, 薄紗=0xbfe2ff, 灰白=0xc9d6ea, 內襯=0x36508a)
A.SWATCH[:] = [linear(h) for h in (0x5b97d6, 0x80b6ec, 0xa3d1f8, 0xc9e6fd)]
L.EYE.update(top=0x123a86, mid=0x2f86e6, low=0xa4e6ff, rim=0x12306e, pupil=0x0c2354, glow=0xdcf6ff)
HEAD, LIFT = .925, -.004
VOL = .50  # 髮量：使用者說 .86 太膨，要服貼
SKY = [(0, 0xffffff), (.45, 0xe4f1ff), (.8, 0x9fd0fa), (1, 0x5fb0f2)]
def keep(before, names):
    """借用莉絲的函式後，只留下需要的部位"""
    for o in list(bpy.data.objects):
        if o not in before and o.name not in names: bpy.data.objects.remove(o)
def borrow(fn, *names): b = set(bpy.data.objects); fn(); keep(b, names)
def strip(m, P, w, h, out, mat=0, n=None): return m.grid(tube(P, lambda t: (w, h), out, [(-1, -.4), (-.8, .8), (.8, .8), (1, -.4)], n or len(P)*3), wrap=True, mat=mat, ends=(True, True))
def drop(m, c, u, r, up=V(0, 1, 0), mat=0, flat=.55):
    """水滴：下圓上尖，貼在朝 u 的表面上"""
    u = norm(u); s = norm(np.cross(up, u)); v = np.cross(u, s); K = [(0, 2.0), (.34, 1.05), (.80, .30), (1, -.25), (.74, -.80), (0, -1.05), (-.74, -.80), (-1, -.25), (-.80, .30), (-.34, 1.05)]
    return m.grid([[c+(s*x+v*(y if k > .5 else y*.7))*r*k+u*h*r for x, y in K] for k, h in ((1, -.35), (1, flat*.3), (.72, flat*.85), (.12, flat))], wrap=True, ends=(False, True), mat=mat)
def bead(m, c, r):
    """裙緣用的小水滴：面數少，從哪邊看都是水滴"""
    return m.grid([ring(c+V(0, h*r, 0), (1, 0, 0), (0, 0, 1), k*r, k*r, n=6) for h, k in ((-1, .35), (-.45, .95), (.15, .85), (2, .05))], wrap=True, ends=(True, False))
def star(m, c, u, r, up=V(0, 1, 0), mat=0):
    u = norm(u); s = norm(np.cross(up, u)); v = np.cross(u, s); K = [(math.sin(i*math.pi/5)*(1 if i % 2 == 0 else .52), math.cos(i*math.pi/5)*(1 if i % 2 == 0 else .52)) for i in range(10)]
    return m.grid([[c+(s*x+v*y)*r*k+u*h*r for x, y in K] for k, h in ((1, -.3), (1, .22), (.1, .48))], wrap=True, ends=(False, True), mat=mat)

# ── 上身：白色短外衣、深藍前片、兜帽領 ──
def coat():
    N = 20; ys = [.985, .998, 1.012, 1.028, 1.045, 1.062, 1.085, 1.115, 1.15, 1.185, 1.215, 1.245, 1.275, 1.305, 1.33, 1.352]
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.005, 1.095, 2, .05, .018, 0, 1.0)
    Mesh().grid(A.crumple([[around(a, y, .0075) for a in AZ(N)] for y in ys], lambda y, a: fold(y, math.pi/2-a)), wrap=True).build('外衣', ['白衣'], '服裝', core=axis, sharp=0)
    yy = [1.005, 1.012, 1.04, 1.075, 1.11, 1.15, 1.19, 1.225, 1.26, 1.295, 1.325, 1.338]; e = lambda y: pc([1.0, 1.08, 1.16, 1.24, 1.30, 1.34], [.030, .028, .040, .052, .046, .034], y); cols = [(-1, -.005), (-1, .003), (-.86, .0042), (-.4, .0030), (0, .0030), (.4, .0030), (.86, .0042), (1, .003), (1, -.005)]
    m = Mesh(); m.grid([[on(e(y)*w, y, .0085+h) for w, h in cols] for y in yy], mat=lambda r, c: 1 if c in (0, 1, 6, 7) else 0); m.build('前片', ['深藍', '天藍'], '服裝', core=axis, half=True, sharp=35)
    m = Mesh()
    for y in (1.205, 1.135, 1.065): drop(m, on(0, y, .0115), (0, .05, 1), .0078)
    m.build('水滴扣', ['水光'], '服裝', sharp=25)
def hood():
    """立起的寬領連著折在背後的兜帽；領口扣一顆水滴與星星"""
    az = np.radians(np.linspace(20, 340, 27)); rows = []; sect = [(.056, 1.338, 0, 0), (.0575, 1.372, 0, .004), (.066, 1.394, .012, .008), (.080, 1.396, .040, .004), (.094, 1.376, .068, -.022), (.097, 1.350, .074, -.066), (.086, 1.330, .046, -.094), (.064, 1.326, .010, -.060)]
    for r, y, dr, dy in sect:
        row = []
        for a in az: c = math.cos(a); b = float(smooth(.15, -.95, c)); f = max(0, c)**2; R = (r+dr*b); tipv = b**4*max(0, -dy)*.55; row.append((math.sin(a)*R*(1.05+.12*b), y+dy*b-tipv-.018*f, c*R*(.95 if c > 0 else .92)-.010))
        rows.append(row)
    Mesh().grid(rows, mat=lambda r, c: 1 if r < 2 else (2 if r == 2 else 0)).build('兜帽領', ['白衣', '深藍', '天藍'], '服裝', core=lambda p: V(p[0]*.72, 1.362-.03*(p[2] < -.05), p[2]*.78), sharp=50)
    m = Mesh(); c = V(0, 1.338, .083); drop(m, c, (0, .28, 1), .0165, mat=0); m.build('領口水滴', ['水光'], '服裝', sharp=25)
    m = Mesh()
    for s in (1, -1): strip(m, [(.004*s, 1.338, .078), (.026*s, 1.346, .0745), (.046*s, 1.352, .060)], .0065, .0035, (0, .3, 1), n=6)
    m.build('領口帶', ['星黃'], '服裝', sharp=30)
# ── 透明傘形雨披：七片傘面，前面敞開，後面較長 ──
GORE, A0, A1 = 7, 22, 338
def brolly(s, t, off=0.):
    """s：沿傘面 0～GORE；t：由領口到下緣 0～1。傘骨處撐開，傘面中間內凹、下緣上提成弧"""
    a = math.radians(lerp(A0, A1, s/GORE)); k = s-math.floor(s) if s < GORE else 0.; mid = math.sin(k*math.pi); back = max(0, -math.cos(a)); K = np.array([(1.352, .078, .060, .066), (1.335, .125, .084, .094), (1.300, .178, .114, .128), (1.235, .214, .150, .160), (1.150, .243, .180, .192), (1.055, .272, .206, .222)]); q = np.linspace(0, 1, 6); y, rx, zf, zb = [pc(q, K[:, i], t) for i in range(4)]
    w = 1-.055*mid*t**1.5; z = zf if math.cos(a) > 0 else zb; return V(math.sin(a)*(rx*w+off), y-.050*back*t**1.6+.034*mid*t**4+off*.3, math.cos(a)*(z*w+off)-.008)
def poncho():
    S = np.linspace(0, GORE, GORE*4+1); T = np.linspace(0, 1, 8); m = Mesh(); core = lambda p: V(0, p[1]-.08, 0)
    m.grid([[brolly(s, t) for s in S] for t in T]); m.tint(np.repeat(grade([(0, 0xf4faff), (.4, 0xb9dcff), (1, 0x4fa6f0)], T), len(S), 0)); m.build('雨披', ['薄紗'], '披帶', core=core, sharp=0, tint=True)
    P = np.array([brolly(s, 1) for s in S]); U = norm(P*V(1, 0, 1)); m = Mesh(); m.grid([[p+u*h+V(0, y, 0) for p, u in zip(P, U)] for h, y in ((-.003, .004), (.0035, .005), (.0055, -.004), (.0015, -.008), (-.004, -.004))], mat=0); m.build('雨披滾邊', ['天藍'], '服裝', core=core, sharp=45)
    m = Mesh()
    for i in range(GORE+1): strip(m, [brolly(i, t, .0015) for t in (.10, .30, .5, .75, .985)], .0032, .0028, lambda p: V(p[0], .10, p[2]), n=6)
    m.build('傘骨', ['白衣'], '服裝', sharp=30)
    m = Mesh()
    for i in range(GORE+1): p = brolly(i, 1); bead(m, p+V(0, -.026, 0), .0115)
    m.build('雨披水滴', ['水光'], '服裝', sharp=25)
# ── 手臂：白色長袖、喇叭袖口 ──
def sleeves():
    borrow(L.arms, '手'); P, R = np.array(L.ARM), np.array(L.ARAD); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = CubicSpline(d, P); rows = []
    for q in np.array([0, .018, .034, .052, .072, .095, .13, .17, .20, .22, .235, .25, .27, .30, .34, .385]): t = norm(c(q, 1)+V(0, -.35*(q < .05), 0)); g = .0072+.0045*math.exp(-((q-.075)/.035)**2); rows.append(ring(c(q), norm(np.cross(t, (0, 0, 1))), (0, 0, 1), pc(d, R[:, 0], q)+g, pc(d, R[:, 1], q)+g, n=12))
    core = lambda p: V(.165*np.sign(p[0]), p[1], 0); Mesh().grid(A.crumple(rows, lambda y, a: A.sag(y, a, 1.03, 1.12, 3, .07, .006, 2.6)*(y < 1.2)), wrap=True).build('袖', ['白衣'], '手臂', mirror=True, sharp=0)
    m = Mesh(); m.grid([arm_ring(y, g, 14) for y, g in ((.985, .004), (.980, .0095), (.955, .0140), (.925, .0205), (.904, .0265), (.896, .0275), (.895, .0235), (.915, .012))], wrap=True, mat=lambda r, c: 1 if r in (4, 5) else 2 if r == 6 else 0); m.build('喇叭袖口', ['白衣', '天藍', '深藍'], '手臂', mirror=True, core=core, sharp=45)
    m = Mesh(); m.grid([arm_ring(.988+dy, g, 12) for dy, g in ((-.007, .004), (-.0065, .0125), (.0065, .0125), (.007, .004))], wrap=True); m.build('袖帶', ['天藍'], '手臂', mirror=True, core=core, sharp=40)
    m = Mesh(); x = float(pc([.85, .90, .95, 1.02], [.179, .177, .170, .161], .940)); drop(m, V(x+.0395, .936, .002), (1, .28, 0), .0115); m.build('袖口水滴', ['水光'], '手臂', mirror=True, sharp=25)
# ── 腰與蓬裙 ──
def waist():
    N = 24; m = Mesh(); m.grid(hoop([(.976, .002), (.9765, .0125), (.984, .0150), (1.006, .0150), (1.013, .0125), (1.0135, .002)], N), wrap=True); m.build('腰帶', ['天藍'], '腰', core=axis, half=True, sharp=40)
    m = Mesh(); star(m, on(0, .995, .017), (0, 0, 1), .0235); m.build('腰帶星扣', ['星黃'], '腰', sharp=25)
    m, g = Mesh(), Mesh()  # 兩側的小水罐：備用彈藥
    for s in (1, -1):
        for a in (1.02, 1.42): c = around(a*s, .965, .030); cyl = lambda q, R: q.grid([ring(c+V(0, y, 0), (1, 0, 0), (0, 0, 1), r, r, n=7) for y, r in R], wrap=True, ends=(True, True)); cyl(g, ((-.030, .0115), (-.026, .0145), (.022, .0145), (.026, .0115))); cyl(m, ((.021, .0168), (.035, .0168), (.048, .0085))); cyl(m, ((-.040, .0100), (-.035, .0158), (-.025, .0160)))
    g.build('水罐', ['水光'], '腰', sharp=40); m.build('水罐蓋', ['灰白'], '腰', sharp=40)
def bell(a, t, wave, n, r1, y0, y1, r0=.012, back=.018):
    """鐘形裙：腰部收緊、很快往外蓬；n 道圓褶"""
    rx, f, b = girth(.985); c, s = math.cos(a), math.sin(a); g = r0+(r1-r0)*float(pc([0, .18, .45, .75, 1], [0, .36, .70, .92, 1], t)); w = wave*t**.8*math.cos(n*a); return V(s*(rx+g*.80+w), lerp(y0, y1, t)-back*max(0, -c)*t+.35*w*t, c*((f if c > 0 else b)+g+w))
def cut(name):
    """先切成三角形再加厚，內外兩面的貼圖座標才會完全相同"""
    o = bpy.data.objects[name]; o.modifiers.new('三角化', 'TRIANGULATE'); o.modifiers.move(len(o.modifiers)-1, 0)
def skirt():
    N = 60; T = np.array([0, .16, .36, .58, .80, 1]); m = Mesh(); m.grid([[bell(a, t, .0135, 10, .116, .984, .806) for a in AZ(N)] for t in T], wrap=True); m.tint(np.repeat(grade(SKY, T), N, 0)); m.build('裙_外層', ['白衣', '內襯'], '裙', core=axis, sharp=0, solid=(.004, -1, 1, 0), even=False, tint=True); cut('裙_外層')
    m = Mesh(); m.grid([[bell(a, t, .0135, 10, .116, .984, .806)+norm(V(math.sin(a), 0, math.cos(a)))*h+V(0, y, 0) for a in AZ(N)] for t, h, y in ((.94, .0005, 0), (.945, .0045, 0), (1, .0050, 0), (1, .0040, -.005), (1, -.004, -.004))], wrap=True); m.build('裙_滾邊', ['天藍'], '裙', core=axis, sharp=40)
    m = Mesh(); T = np.array([.55, .80, 1]); m.grid([[bell(a, t, .016, 15, .088, .975, .776) for a in AZ(N)] for t in T], wrap=True); m.tint(np.repeat(grade([(0, 0xbfe0fb), (1, 0xf7fbff)], (T-.55)/.45), N, 0)); m.build('裙_內層', ['淺藍'], '裙', core=axis, sharp=0, solid=(.003, -1, 0, 0), even=False, tint=True)
    cut('裙_內層'); m = Mesh()
    for i in range(10): a = TAU*i/10; p = bell(a, 1, .0135, 10, .116, .984, .806); bead(m, p+V(0, -.020, 0)+norm(p*V(1, 0, 1))*.003, .0085)
    m.build('裙_水滴', ['水光'], '裙', sharp=25)
# ── 腿：深藍過膝襪、寬口厚底雨靴 ──
BT = np.array([(.060, .0420, .0480, .0480, -.004), (.10, .0400, .0440, .0480, -.006), (.14, .0410, .0430, .0500, -.008), (.20, .0470, .0480, .0580, -.011), (.26, .0530, .0540, .0670, -.012), (.32, .0590, .0610, .0720, -.011), (.36, .0620, .0650, .0740, -.010), (.40, .0630, .0660, .0745, -.010)])
def on_boot(a, y, off): r, f, b, z = [pc(BT[:, 0], BT[:, i], y) for i in (1, 2, 3, 4)]; c = math.cos(a); return V(lx(y)+math.sin(a)*(r+off), y, z+c*((f if c > 0 else b)+off))
def legs():
    borrow(L.legs, '大腿', '短褲_褲管', '短褲_骨盆'); a14 = AZ(14); top = .648
    m = Mesh(); rows = [leg_ring(y, .0022) for y in (.30, .35, .40, .43, .455, .48, .51, .56, .61, top)]; m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .43, .505, 2, .04, .008, math.pi*1.5)), wrap=True); m.build('過膝襪', ['襪子'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([leg_ring(top+d, g) for d, g in ((-.026, .002), (-.0255, .0058), (.000, .0078), (.004, .0060), (.004, .000))], wrap=True); m.build('襪口', ['天藍'], '腿', mirror=True, sharp=40, core=legcore)
    hem = lambda a: .358+.014*max(0, math.cos(a)); m = Mesh(); m.grid(A.crumple([[on_boot(a, y, 0) for a in a14] for y in (.055, .075, .10, .125, .15, .18, .22, .27, .32)]+[[on_boot(a, hem(a), .001) for a in a14]], lambda y, a: A.sag(y, a, .085, .175, 2, .05, .006, 1.2)), wrap=True); m.build('靴筒', ['雨靴'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([[on_boot(a, hem(a)+d, g) for a in a14] for d, g in ((-.022, .000), (-.0215, .0070), (.000, .0085), (.0035, .0050), (.0035, -.007), (-.030, -.012))], wrap=True, mat=lambda r, c: 1 if r >= 3 else 0); m.build('靴口', ['天藍', '深藍'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); drop(m, on_boot(0, .262, .002), (0, -.1, 1), .0185); m.build('靴水滴', ['水光'], '腿', mirror=True, sharp=25)
    m = Mesh(); m.grid([[on_boot(a, .104+d+.010*math.cos(a), g) for a in a14] for d, g in ((-.008, .000), (-.0075, .0068), (.0075, .0068), (.008, .000))], wrap=True); m.build('靴帶', ['天藍'], '腿', mirror=True, sharp=40, core=legcore)
    X = float(lx(.04)); m = Mesh(); zz = np.array([-.062, -.056, -.042, -.020, .006, .034, .064, .092, .114, .128, .134]); w = pc([-.062, -.052, -.03, .01, .05, .085, .112, .134], [.014, .033, .041, .041, .046, .046, .035, .008], zz); tp = pc([-.062, -.05, -.02, .02, .05, .085, .115, .134], [.085, .108, .118, .112, .098, .086, .068, .046], zz); base = np.full(11, .026); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = tp[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.75*w[i]*(1-.12*np.clip(sy, 0, 1)**2); y = base[i]+h*np.where(sy < 0, .25*(1-np.abs(sy)**.35), .25+.75*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True)); m.build('鞋身', ['雨靴'], '腿', mirror=True, sharp=0)
    m = Mesh(); o = AZ(16); z = .036-np.cos(o)*.104; ww = pc([-.068, -.055, -.03, .01, .05, .085, .115, .140], [0, .034, .044, .044, .049, .049, .037, 0], z); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001), np.full(16, y), .036+(z-.036)*(1+g*9)], -1)
    m.grid([S(-.006, .036), S(.001, .034), S(.0015, .020), S(-.002, .017), S(.0015, .014), S(.0005, .000), S(-.004, 0)], wrap=True, ends=(False, True)); m.build('鞋底', ['靴底'], '腿', mirror=True, sharp=40)

# ── 頭髮：圓頂、平齊瀏海、低雙馬尾 ──
TIE = V(.126, 1.450, -.056)
def bang(m, a, e, w, root, r=1.235, R=1.345, bend=0., n=12, dark=0., thick=.46, belly=.70, sharp=4.2, base=.34, k0=1.30, curl=0.):
    """一束瀏海：由頭頂拱起，額前最鼓，髮尾往額頭內收。寬在下段、末端圓鈍，才是平齊的瀏海而不是尖束"""
    wisp(m, fall(root, (a, e), r, R=R, bend=bend, wind=0, curl=curl, m=10, k0=k0), w, n=n, thick=thick, belly=belly, base=base, sharp=sharp, dark=dark)
def hair():
    A.VOL = VOL; HUB = A.HUB; kw = dict(coll='頭髮', sharp=0, tint=True); done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -26, float(smooth(46, 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    m = Mesh()  # 後腦：中央分線，兩邊各自順著耳後收進髮圈
    for s in (1, -1):
        for i, (r, e0, a, e, w) in enumerate(((177, 84, 173, -20, .031), (170, 82, 160, -25, .038), (155, 82, 147, -27, .041), (138, 82, 132, -28, .041), (119, 80, 118, -24, .039), (100, 78, 104, -17, .036))): wisp(m, fall((r*s, e0), (a*s, e), 1.17+.01*(i % 2), R=1.325, k0=1.30, wind=0)+[TIE*V(s, 1, 1)+V(-.008*s, .004, -.008+.004*i)], w, n=10, thick=.36, belly=.42, base=.45, sharp=2.6, dark=.02 if i % 2 else .10)
    done(m, '髮_後腦', (HUB, .6)); m = Mesh()
    for s in (1, -1):
        for a, e in ((170, -34), (154, -40), (136, -38)): wisp(m, [H(a*s, -4, 1.06), H((a-4)*s, -24, 1.08), TIE*V(s*.86, 1, 1.15)+V(0, -.006, 0)], .026, n=6, thick=.4, sharp=2.2, dark=.42)
    done(m, '髮_內層')
    top = lambda a: (a*.72, 85-abs(a)*.08)
    m = Mesh()  # 瀏海底層：較深、較貼額頭，從上層的縫露出來當厚度
    for a, e in ((-50, 5), (-34, 6), (-19, 5), (-4, 6), (11, 5), (26, 6), (40, 6), (54, 4)): bang(m, a, e, .028, top(a), r=1.16, R=1.27, dark=.34, thick=.34, n=6, k0=1.18)
    done(m, '髮_瀏海底')
    m = Mesh()  # 瀏海上層：七束大的由中央往兩側帶，下緣成一道緩弧；高低相間才有層次
    for k, (a, e, w, bd, cu) in enumerate(((-63, -11, .034, -.10, -.06), (-43, -4, .040, -.08, -.09), (-21, -1, .039, -.05, -.08), (2, -2, .035, .03, .06), (24, -1, .039, .06, .09), (45, -4, .040, .09, .09), (65, -11, .034, .11, .06))): bang(m, a, e, w, top(a), r=1.225+.022*(k % 2), R=1.335+.034*(k % 2), bend=bd, curl=cu, thick=.58, sharp=3.9, belly=.64, n=13, dark=(.06, .0)[k % 2])
    for a, e, w, rt, bd, cu in ((-32, -4, .0175, (-16, 72), -.02, .10), (-9, -5, .0165, (-8, 70), .06, -.12), (13, -3, .0175, (6, 72), .02, -.10), (35, -5, .0165, (18, 72), .04, -.10), (-54, -11, .0160, (-34, 70), -.08, .06), (56, -11, .0160, (36, 70), .10, -.06)): bang(m, a, e, w, rt, r=1.27, R=1.395, bend=bd, curl=cu, n=11, thick=.62, belly=.62, sharp=2.5, base=.12, dark=-.08)
    done(m, '髮_瀏海', (HUB+V(0, .01, 0), .12))
    m = Mesh()  # 兩側：由頭頂帶到臉旁，一層短的接瀏海、一層蓋住耳朵、一束長鬢髮垂過下顎
    for s in (1, -1):
        bang(m, 71*s, -25, .032, (54*s, 82), r=1.27, R=1.375, bend=.07*s, n=11, sharp=2.4, belly=.60, dark=.05); bang(m, 88*s, -38, .037, (74*s, 82), r=1.22, R=1.315, bend=.04*s, n=11, sharp=2.4, belly=.55, dark=.12)
        wisp(m, fall((66*s, 66), (72*s, -34), 1.36, R=1.435, k0=1.30, wind=0, bend=.05*s)+[V(.110*s, 1.405, .062), V(.100*s, 1.340, .076)], .0235, n=15, thick=.46, belly=.5, base=.2, sharp=1.5, dark=-.05)
    done(m, '髮_側面', (HUB, .45))
    m = Mesh()  # 雙馬尾：三大束由髮圈鼓起，往外彎，末端上捲
    for s in (1, -1):
        for dx, dz, y1, w, fl, dk in ((.000, .000, .870, .052, .026, .0), (.026, .015, .935, .037, .044, .14), (-.014, -.023, .905, .039, .008, .12), (.010, -.014, .800, .031, .014, -.10)): wisp(m, [V((TIE[0]-.004)*s, 1.456, -.056), V((.150+dx*.6)*s, 1.385, -.074+dz*.6), V((.176+dx)*s, 1.25, -.096+dz), V((.184+dx)*s, 1.10, -.108+dz), V((.172+dx+fl*.2)*s, lerp(1.10, y1, .55), -.104+dz), V((.176+dx+fl)*s, y1+.03, -.086+dz), V((.190+dx+fl*1.6)*s, y1, -.066+dz)], w, n=16, thick=.56, belly=.40, base=.34, sharp=2.1, dark=dk); m.tint(np.repeat(A.shade(np.linspace(.42, 1, 16), dk), len(A.LOCK), 0))  # 接續後腦髮尾的顏色，不從髮根的深藍重新開始
    done(m, '髮_馬尾', None)
def ornaments():
    m = Mesh()
    for s in (1, -1): c = TIE*V(s, 1, 1)+V(.006*s, -.002, 0); u = norm(V(.45*s, -1, -.15)); k = norm(np.cross(u, (0, 0, 1))); v = np.cross(u, k); m.grid([ring(c+u*h, k, v, r, r, n=10) for h, r in ((-.024, .010), (-.018, .021), (-.004, .0275), (.010, .025), (.020, .015))], wrap=True, ends=(True, True))
    m.build('髮圈', ['水光'], '髮飾', sharp=30)
    m = Mesh()
    for a, e, r in ((50, 33, .0175), (62, 22, .0125)): c = H(a, e, 1.72); drop(m, c, c-C0, r, flat=.7)
    m.build('水滴髮夾', ['水光'], '髮飾', sharp=25); m = Mesh(); c = H(39, 22, 1.68); star(m, c, c-C0, .0170); m.build('星星髮夾', ['星黃'], '髮飾', sharp=25)

# ── 雨星手槍 ──
def pistol():
    """槍管沿 -Y 往前，握把沿 Z，槍頂朝 +Z；和遊戲原本的手槍同位置、同大小"""
    T = lambda m, q, n=10, mat=0, ends=(True, True): m.grid([ring((0, y, z), (1, 0, 0), (0, 0, 1), r, h, n=n) for y, z, r, h in q], wrap=True, mat=mat, ends=ends)
    m = Mesh(); T(m, [(.082, .050, .004, .006), (.074, .050, .018, .022), (.050, .050, .0265, .032), (.000, .050, .0295, .034), (-.070, .051, .0290, .033), (-.135, .053, .0240, .027), (-.175, .055, .0190, .021), (-.180, .055, .0130, .014)], 12)
    m.grid(tube([(0, .002, .030), (0, -.002, -.010), (0, .010, -.050), (0, .022, -.082)], lambda t: (.0150+.002*t, .0205+.0035*t), (1, 0, 0) if 0 else (0, 1, 0), [(math.cos(q), math.sin(q)) for q in AZ(8)], 6), wrap=True, ends=(True, True), mat=1); m.build('槍_機身', ['白衣', '深藍'], '手槍', sharp=35)
    m = Mesh(); T(m, [(-.170, .055, .0135, .0135), (-.290, .056, .0125, .0125)]); T(m, [(-.288, .056, .0130, .0130), (-.292, .056, .0215, .0215), (-.318, .056, .0245, .0245), (-.334, .056, .0230, .0230), (-.336, .056, .0120, .0120)], 12)
    for y in (-.205, -.240): T(m, [(y+.006, .0555, .012, .012), (y+.0055, .0555, .0185, .0185), (y-.0055, .0555, .0185, .0185), (y-.006, .0555, .012, .012)])
    strip(m, [(0, -.018, .024), (0, -.056, .012), (0, -.060, -.018), (0, -.016, -.030)], .0050, .0032, lambda p: V(0, p[1]+.02, p[2]), n=8); m.build('槍_槍管', ['天藍'], '手槍', sharp=35)
    m = Mesh(); T(m, [(.044, .094, .003, .003), (.032, .096, .0165, .0165), (-.010, .099, .0215, .0220), (-.060, .099, .0215, .0220), (-.105, .096, .0160, .0165), (-.118, .094, .003, .003)], 10); T(m, [(-.333, .056, .0135, .0135), (-.342, .056, .0120, .0120)], 8); m.build('槍_水槽', ['水光'], '手槍', sharp=40)
    m = Mesh()
    for y in (.022, -.094): T(m, [(y+.006, .096, .014, .014), (y+.0055, .097, .0215, .0220), (y-.0055, .097, .0215, .0220), (y-.006, .096, .014, .014)])
    m.build('槍_水槽環', ['灰白'], '手槍', sharp=40); m = Mesh()
    for s in (1, -1): star(m, V(.0295*s, -.035, .050), (s, 0, 0), .0165, up=V(0, 0, 1))
    m.build('槍_星徽', ['星黃'], '手槍', sharp=25)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """頭髮與臉一起縮小；馬尾在髮圈以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            tail = '馬尾' in o.name
            for v in o.data.vertices: w = float(smooth(fade-.16, fade, v.co[2])) if tail else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]

def spread(deg):
    """只給看圖用：手臂張開一點，手槍放進右手。存檔之後才做，不影響正式模型"""
    dg = bpy.context.evaluated_depsgraph_get(); q = math.radians(deg)
    for o in list(bpy.data.objects):
        g = o.users_collection[0].name
        if o.type != 'MESH' or g not in ('手臂', '袖與手', '手槍'): continue
        k = o
        if g == '手槍': k = o.copy(); k.data = o.data.copy(); collection('手臂').objects.link(k)
        else: me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        P = np.array([v.co[:] for v in k.data.vertices])+(to_bl(V(-.18, .815, .002)) if g == '手槍' else 0); S = np.sign(P[:, :1]); P[:, 0] = np.abs(P[:, 0]) if g != '手槍' else P[:, 0]
        if g == '手槍': P[:, 0] *= -1
        c = np.array([.15, 0, 1.30]); P = (P-c)@np.array([[math.cos(q), 0, math.sin(q)], [0, 1, 0], [-math.sin(q), 0, math.cos(q)]])+c; P[:, :1] *= S if g != '手槍' else -1
        k.data.vertices.foreach_set('co', P.ravel()); k.data.update()

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '艾米骨架'
    for f in (lambda: L.face(data), hair, ornaments, lambda: borrow(L.torso, '頸'), coat, hood, poncho, sleeves, waist, skirt, legs, pistol): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '手槍'))
    if '--no-paint' not in sys.argv: import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/amy.blend', compress=True); spread(16)
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '手槍'), ('sword', lambda g: g == '手槍')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
