"""鳳羽・菲爾 正式版。執行：python3 phil.py <遊戲資料.json> <輸出資料夾>
共用阿爾的建模工具、莉絲的女性體型與臉、艾米的瀏海束、伊森的羽毛；座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy', 'ethan')]
from bl import *
import alder as A, lise as L, amy as M, ethan as E
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, grade, fall, leaf, H, wisp, C0
from amy import borrow, strip, drop, bang, cut
WARP.clear()
QUILL = [(-1, -.3), (0, 1), (1, -.3), (0, -.55)]
COLORS.update(皮膚=0xffe4d4, 頭髮=0xec7038, 緋紅=0xc9342c, 深紅=0x8e2026, 米白=0xfcf1e2, 金=0xf2bd52, 暗金=0xc98a34, 橙焰=0xff8f3a, 內裡=0x7a1f24, 內襯=0xb04a36, 白襪=0xfaf0e4, 靴子=0xb52f2a, 鞋底=0xe0a848, 羽=0xffffff, 弦光=0xfff0c0, 握把=0x7a2a26)
A.SWATCH[:] = [linear(h) for h in (0xa83a20, 0xd9562a, 0xf0803c, 0xffc274)]
L.EYE.update(top=0x8f3c0a, mid=0xf09c2c, low=0xffe690, rim=0x5a2608, pupil=0x4c1e06, glow=0xfff4cc)
HEAD, LIFT, VOL = .915, -.004, .50
OPEN = '--no-bangs' in sys.argv  # 無瀏海版：中分露額頭
WING = [(0, 0xfff6e6), (.30, 0xffe0a0), (.58, 0xff9a42), (.82, 0xdc3e2e), (1, 0x9c2028)]   # 羽袖：根部米白，尖端緋紅
ROBE = [(0, 0xa82a28), (.35, 0xcc372d), (.68, 0xee6a34), (.88, 0xffb850), (1, 0xffe49a)]   # 羽裙：往下燒成金色
LINEN = [(0, 0xf3dcc4), (.5, 0xfcf1e2), (1, 0xffe2b4)]
TAIL = [(0, 0xb02c2a), (.45, 0xe0482e), (.75, 0xff8f3a), (1, 0xffd070)]
armcore = lambda p: V(.165*np.sign(p[0]), p[1], 0)
def feather(m, P, w, out, n=7, thick=.27, stops=None, tip=.16, lo=0., hi=1.):
    """一枚羽毛：和伊森的同一種外形，截面四邊，羽翼枚數多才不會超過面數"""
    k = lambda t: (.34+.66*math.sin(min(1, t/.45)*math.pi/2))*(max(0, 1-max(0, (t-(1-tip*2.6))/(tip*2.6))**2.2))**.8+.012
    m.grid(tube(P, lambda t: (w*k(t), w*thick*k(t)), out, QUILL, n), wrap=True, ends=(True, True)); m.tint(np.repeat(grade(stops, lerp(lo, hi, np.linspace(0, 1, n))), 4, 0))
def remat(name, *mats):
    for i, k in enumerate(mats): bpy.data.objects[name].data.materials[i] = material(k)

# ── 上身：緋紅無袖羽衣、米白交領 ──
def robe():
    ys = [.965, .99, 1.02, 1.05, 1.08, 1.11, 1.145, 1.18, 1.21, 1.24, 1.27, 1.30, 1.325, 1.338]; N = 22
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.085, 1.16, 2, .04, .016, 0, 1.)
    Mesh().grid(A.crumple([[around(a, y, .006-.016*float(smooth(1.20, 1.25, y))*float(math.cos(a) > 0)*(1-float(smooth(.030, .060, abs(girth(y)[0]*math.sin(a)))))) for a in AZ(N)] for y in ys], lambda y, a: fold(y, math.pi/2-a)), wrap=True).build('羽衣', ['緋紅'], '服裝', core=axis, sharp=0)
    # 領口露出的肌膚
    yy = np.linspace(1.225, 1.354, 7); m = Mesh(); m.grid([[on(w*(.008+.056*((y-1.225)/.12)), y, .0082-.030*float(smooth(1.325, 1.354, y))) for w in (-1, -.4, 0, .4, 1)] for y in yy]); m.build('領口肌膚', ['皮膚'], '服裝', core=axis, sharp=0)
def collar():
    """交領：左襟在上，米白寬領加金邊，往上繞過頸後"""
    C = lambda s, k, g: [on(s*.0, 1.005, g+.001)*V(1, 1, 1)+V(-.050*s, .075, -.010)] if 0 else [on(-.046*s, 1.085, g), on(-.030*s, 1.135, g), on(0, 1.205, g+k), on(.022*s, 1.255, g+k), on(.042*s, 1.305, g), V(.058*s, 1.350, .030), V(.054*s, 1.376, -.016), V(.030*s, 1.384, -.050), V(0, 1.386, -.060)]
    out = lambda p: norm(V(p[0]*.8, .25 if p[1] > 1.33 else .05, p[2]))
    sect = [(-1, -.4), (-.92, .7), (0, 1), (.92, .7), (1, -.4)]
    m, g = Mesh(), Mesh()
    for s, k, o in ((-1, 0, .0105), (1, .0035, .0125)):
        P = C(s, k, o); m.grid(tube(P, lambda t: (.0165+.004*math.sin(t*math.pi), .0042), out, sect, 15), wrap=True, ends=(True, True))
        Q, T = spline(P, 20); O = norm(np.array([out(q) for q in Q])); S = norm(np.cross(O, T)); w = np.array([.0165+.004*math.sin(t*math.pi) for t in np.linspace(0, 1, 20)])[:, None]
        e = -s if 1 else s; g.grid(tube(Q[::2]+S[::2]*w[::2]*e, lambda t: (.0036, .0046), out, sect, 14), wrap=True, ends=(True, True))
    m.build('交領', ['米白'], '服裝', sharp=40); g.build('交領金邊', ['金'], '服裝', sharp=40)
def choker():
    R = lambda y, r: [V(math.sin(a)*r, y-.006*max(0, math.cos(a)), math.cos(a)*r-.0065) for a in AZ(16)]
    m = Mesh(); m.grid([R(1.398, .034), R(1.3985, .0415), R(1.416, .0415), R(1.4165, .034)], wrap=True); m.build('頸環', ['金'], '服裝', core=axis, half=True, sharp=40)
    m = Mesh(); drop(m, V(0, 1.388, .0395), (0, .1, 1), .0118, up=V(0, 1, 0)); m.build('頸環焰滴', ['橙焰'], '服裝', sharp=25)
# ── 腰封與日輪扣 ──
def obi():
    N = 24; up = lambda a: .010*max(0, math.cos(a))**2; lo, hi = (lambda a: .978-.012*max(0, math.cos(a))**3), (lambda a: 1.078+up(a)); q = lambda t: (lambda a: lerp(lo(a), hi(a), t))
    m = Mesh(); m.grid(hoop([(q(0), .002), (q(0), .0175)]+[(q(t), .0185-.006*t) for t in (.08, .36, .64, .92)]+[(q(1), .0115), (q(1), .002)], N), wrap=True, mat=lambda r, c: 1 if r in (0, 1, 5, 6) else 0); m.build('腰封', ['緋紅' if 0 else '金', '暗金'], '腰', core=axis, half=True, sharp=40)
    m = Mesh()
    for t in (.30, .66): m.grid(hoop([(q(t-.055), .012), (q(t-.05), .0215-.006*t), (q(t+.05), .0215-.006*t), (q(t+.055), .012)], N), wrap=True)
    m.build('腰封紅繩', ['緋紅'], '腰', core=axis, half=True, sharp=40)
    c = on(0, 1.024, .020); m = Mesh(); K = [((.046 if i % 2 == 0 else .028)*math.sin(i*math.pi/8), (.046 if i % 2 == 0 else .028)*math.cos(i*math.pi/8)) for i in range(16)]
    m.grid([[c+V(x*k, y*k, h) for x, y in K] for k, h in ((1, -.010), (1, .002), (.62, .0075))], wrap=True, ends=(False, True)); m.build('日輪扣', ['金'], '腰', sharp=22)
    m = Mesh(); m.grid([ring(c+V(0, 0, h), (1, 0, 0), (0, 1, 0), r, r, n=10) for h, r in ((.005, .0185), (.011, .0170), (.0145, .008))], wrap=True, ends=(False, True)); m.build('日輪寶石', ['橙焰'], '腰', sharp=25)
# ── 羽裙：前短後長，內層米白、外層緋紅燒成金 ──
def skirt():
    Ln = lambda az: .290+.230*max(0, -math.cos(math.radians(az)))**1.3+.045*abs(math.sin(math.radians(az))); m = Mesh()
    for az in (0, 40, 78, 118, 158, 202, 242, 282, 320): leaf(m, az, Ln(az)*1.09+.036, .060, y0=1.012, off=.0060, top=.006, flare=.10+.10*Ln(az), n=6, stops=LINEN, fold=.005, belly=.62)
    m.build('羽裙_內', ['米白'], '裙', core=axis, sharp=0, solid=(.0026, 1, 0, 0), even=False, tint=True); cut('羽裙_內'); m = Mesh(); spine = []
    for k, az in enumerate((17, 50, 82, 114, 147, 180, 213, 246, 278, 310, 343)): Q = leaf(m, az, Ln(az)*(.80 if az == 180 else 1 if k % 2 else .94)+.038, .056, y0=1.030, off=.0100+.003*(k % 2), top=.010, flare=.13+.12*Ln(az), n=8, curl=.010, stops=ROBE, fold=.007, belly=.56); spine.append((az, Q))
    m.build('羽裙_外', ['緋紅'], '裙', core=axis, sharp=0, solid=(.0034, -1, 0, 0), even=False, tint=True); cut('羽裙_外'); m = Mesh()
    for az, Q in spine: u = norm(V(math.sin(math.radians(az)), .25, math.cos(math.radians(az)))); Q = np.array(Q)[2:-1]; w = np.linspace(.0030, .0008, len(Q)); t = np.cross(u, (0, 1, 0)); m.grid([[q-t*a-u*.001, q+u*.0030, q+t*a-u*.001] for q, a in zip(Q+u*.0012, w)])
    m.build('羽裙_中脈', ['金'], '裙', core=axis, sharp=0)
def train():
    """三枚鳳尾：由腰封後方垂到小腿，末端有眼紋，中間最長"""
    m, g, e = Mesh(), Mesh(), Mesh()
    for s, y1, w in ((0, .255, .040), (1, .360, .036), (-1, .360, .036)):
        P = [V(.034*s, 1.000, -.098), V(.052*s, .88, -.172-.012*(s == 0)), V(.078*s, .66, -.232-.016*(s == 0)), V(.108*s, lerp(.66, y1, .55), -.262-.020*(s == 0)), V(.130*s, y1, -.270-.026*(s == 0))]; o = (.30*s, .12, -1)
        feather(m, P, w, o, n=14, thick=.13, stops=TAIL, tip=.13); C, T = spline(P, 24); c = C[19]; t = T[19]; O = norm(np.array(o)-t*(np.array(o)@t)); S = np.cross(O, t)
        K = [(0, -1.5), (.72, -.35), (.80, .35), (0, 1.15), (-.80, .35), (-.72, -.35)]; f = lambda M_, r, h: M_.grid([[c+(S*x+t*y)*r*k+O*q for x, y in K] for k, q in ((1, h-.006), (1, h), (.7, h+.0022))], wrap=True, ends=(False, True)); f(g, .030, .0068); f(e, .0165, .0100)
    m.build('鳳尾', ['羽'], '鳳尾', sharp=28, tint=True); g.build('鳳尾眼紋', ['金'], '鳳尾', sharp=25); e.build('鳳尾眼心', ['深紅'], '鳳尾', sharp=25)
# ── 手臂：露肩，前臂外側是收起的羽翼 ──
def arms():
    borrow(L.arms, '手臂', '手'); remat('手', '皮膚'); ax = lambda y: float(pc([.85, .90, .95, 1.02, 1.08, 1.13, 1.205], [.179, .177, .170, .161, .155, .149, .1375], y))
    m = Mesh(); m.grid([arm_ring(y, g, 12) for y, g in ((.884, .002), (.8845, .0085), (.91, .0085), (.95, .0085), (1.0, .0090), (1.05, .0100), (1.09, .0105), (1.122, .0095), (1.1225, .001))], wrap=True); m.build('束袖', ['米白'], '手臂', mirror=True, core=armcore, sharp=40)
    m = Mesh()
    for y, g, h in ((.892, .0085, .0075), (1.118, .0098, .0085)): m.grid([arm_ring(y+d, g+k, 12) for d, k in ((-h, -.006), (-h+.0005, .0035), (h-.0005, .0035), (h, -.006))], wrap=True)
    m.build('束袖金環', ['金'], '手臂', mirror=True, core=armcore, sharp=40)
    m = Mesh(); m.grid([arm_ring(1.190+dy, g, 12) for dy, g in ((-.0055, -.001), (-.005, .0040), (.005, .0040), (.0055, -.001))], wrap=True); m.build('臂環', ['金'], '手臂', mirror=True, sharp=40, core=armcore)
    for name, n, y0, y1, l0, l1, a0, a1, w, off, lo, hi in (('羽翼_長', 7, 1.100, .915, .215, .345, 64, 20, .0270, .004, .08, 1.), ('羽翼_中', 6, 1.108, .930, .150, .215, 62, 22, .0255, .011, .05, .80), ('羽翼_短', 5, 1.108, .945, .088, .125, 60, 24, .0235, .018, 0, .50)):
        m = Mesh()
        for i in range(n):
            t = i/(n-1); y = lerp(y0, y1, t); a = math.radians(lerp(a0, a1, t)); l = lerp(l0, l1, t**.9); b = norm(V(.80, 0, -1)); d = b*math.sin(a)+V(0, -math.cos(a), 0); N_ = norm(V(1, 0, .80)); p = V(ax(y)+.016, y, -.004)+N_*(off+.0012*(i % 2)); sag = V(0, -1, 0)*l
            feather(m, [p, p+d*l*.34+N_*.006, p+d*l*.70+N_*.007+sag*.015, p+d*l+N_*.001+sag*.06], w, N_, n=7, thick=.15, stops=WING, tip=.15, lo=lo, hi=hi)
        m.build(name, ['羽'], '手臂', mirror=True, sharp=28, tint=True)
    m = Mesh(); y = 1.082; drop(m, V(ax(y)+.040, y, .004), (1, .1, .2), .0150); m.build('羽翼寶石', ['橙焰'], '手臂', mirror=True, sharp=25)
# ── 腿：米白長襪、緋紅短靴 ──
def legs():
    borrow(L.legs, '大腿', '短褲_褲管', '短褲_骨盆'); remat('短褲_褲管', '米白'); remat('短褲_骨盆', '米白'); top = .668
    m = Mesh(); m.grid([leg_ring(y, .0022) for y in (.26, .32, .40, .44, .48, .54, .61, top)], wrap=True); m.build('長襪', ['白襪'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([leg_ring(top+d, g) for d, g in ((-.016, .002), (-.0155, .0062), (.000, .0072), (.003, .0056), (.003, .000))], wrap=True); m.build('襪口', ['金'], '腿', mirror=True, sharp=40, core=legcore)
    hem = lambda a: .318+.050*max(0, math.cos(a))**2.2-.008*max(0, -math.cos(a)); a14 = AZ(14); rows = [leg_ring(y, .0028+.0017*float(smooth(.09, .16, y))) for y in (.064, .085, .104, .125, .155, .19, .225, .26, .29)]+[np.array([leg_ring(hem(a), .0060)[i] for i, a in enumerate(math.pi/2-a14)])]
    m = Mesh(); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .075, .145, 2, .06, .006, 1.2)), wrap=True); m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, hem(a)+dy, g) for a in AZ(14)] for dy, g in ((-.012, .003), (-.0118, .0100), (.005, .0120), (.0056, .003))], wrap=True); m.build('靴口', ['金'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); q = on_leg(1.75, .322, .010)  # 靴口外側三枚小羽
    for l, el, w in ((.118, 62, .0145), (.092, 36, .0130), (.066, 10, .0110)): a = math.radians(el); d = norm(V(.30, math.sin(a), -math.cos(a))); feather(m, [q, q+d*l*.5+V(.006, 0, 0), q+d*l+V(0, .006, 0)], w, (1, 0, .25), n=6, thick=.18, stops=WING, lo=.10, hi=.95)
    m.build('靴羽', ['羽'], '腿', mirror=True, sharp=28, tint=True)
    borrow(L.boots, '鞋身', '鞋底'); remat('鞋身', '靴子'); remat('鞋底', '鞋底')
    m = Mesh(); drop(m, on_leg(0, .292, .008), (0, -.05, 1), .0165); m.build('靴焰滴', ['橙焰'], '腿', mirror=True, sharp=25)

# ── 頭髮：平齊瀏海（或中分露額頭）、及腰大波浪 ──
def comb(*a, **k):
    """往後梳的髮束：整束色階平均，髮尾才接得上後面的長髮"""
    keep = A.shade; A.shade = lambda t, dark=0.: keep(.44+.22*np.asarray(t, float), dark)
    try: A.sweep(*a, **k)
    finally: A.shade = keep
def parted(done):
    """無瀏海：中分，由髮際往兩側、往後梳成柔和的弧線，經過耳朵上緣收進長髮"""
    m = Mesh()
    for s in (1, -1):
        for a, e, ta, te in ((2, 47, 112, 12), (18, 45, 116, 0), (33, 40, 114, -10), (46, 31, 112, -18), (57, 18, 110, -26)): comb(m, (a*s, e), (ta*s, te, 1.20), .032, R=(1.03, 1.18), bend=.05*s, n=6, thick=.30, belly=.40, base=.42, sharp=2.0, dark=.34)
    done(m, '髮_梳底'); m = Mesh()
    for s in (1, -1):
        for k, (a, e, ta, te, w, dk) in enumerate(((3, 51, 106, 20, .035, .10), (20, 48, 113, 6, .037, .0), (35, 42, 116, -8, .037, .12), (48, 31, 114, -17, .035, .0), (60, 15, 106, -23, .031, .08))): comb(m, (a*s, e), ((ta+16)*s, te-4, 1.06), w*1.08, R=(1.05, 1.36+.05*(k % 2)), bend=.09*s, n=10, thick=.42, belly=.42, base=.34, sharp=2.4, dark=dk)
        for k, (e, ta, te) in enumerate(((64, 104, 27), (74, 112, 37))): comb(m, (3*s, e), ((ta+10)*s, te-6, 1.08), .042, R=(1.16, 1.38+.03*(k % 2)), bend=.05*s, n=9, thick=.38, belly=.45, base=.40, sharp=2.4, dark=(.05, .0)[k % 2])
    comb(m, (0, 47), (0, 89, 1.06), .020, R=(1.02, 1.07), n=7, thick=.30, belly=.4, base=.35, sharp=3, dark=.42); done(m, '髮_後梳', (A.HUB+V(0, .01, 0), .12))
def bangs(done):
    top = lambda a: (a*.72, 85-abs(a)*.08); m = Mesh()
    for a, e in ((-50, 4), (-34, 5), (-19, 5), (-4, 5), (11, 5), (26, 5), (40, 5), (54, 3)): bang(m, a, e, .028, top(a), r=1.16, R=1.27, dark=.34, thick=.34, n=6, k0=1.18)
    done(m, '髮_瀏海底'); m = Mesh()  # 平齊：九束等高、圓鈍內收，下緣一道緩弧
    for k, (a, e, w) in enumerate(((-64, -9, .032), (-48, -4, .032), (-32, -2, .032), (-16, -1, .031), (0, -1, .031), (16, -1, .031), (32, -2, .032), (48, -4, .032), (64, -9, .032))): bang(m, a, e, w, top(a), r=1.225+.018*(k % 2), R=1.335+.026*(k % 2), bend=.0015*a, curl=.0015*a, thick=.54, sharp=4.6, belly=.68, n=12, dark=(.06, .0)[k % 2])
    done(m, '髮_瀏海', (A.HUB+V(0, .01, 0), .12))
def hair():
    A.VOL = VOL; HUB = A.HUB; done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], '頭髮', core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, sharp=0, tint=True)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(47 if OPEN else 66, -26, float(smooth(30 if OPEN else 46, 100 if OPEN else 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    if OPEN: parted(done)
    else: bangs(done)
    m = Mesh()
    for s in (1, -1):
        if not OPEN: bang(m, 73*s, -25, .032, (54*s, 82), r=1.27, R=1.375, bend=.07*s, n=11, sharp=2.4, belly=.60, dark=.05)
        bang(m, 90*s, -40, .038, (76*s, 82), r=1.22, R=1.315, bend=.04*s, n=11, sharp=2.4, belly=.55, dark=.12)
        # 胸前兩束波浪鬢髮，順著飄動骨
        wisp(m, fall((68*s, 66), (76*s, -32), 1.36, R=1.435, k0=1.30, wind=0, bend=.05*s)+[V(.120*s, 1.400, .060), V(.100*s, 1.330, .092), V(.112*s, 1.255, .108), V(.090*s, 1.180, .112), V(.098*s, 1.110, .104)], .0270, n=20, thick=.46, belly=.5, base=.2, sharp=1.9, dark=-.02)
        wisp(m, fall((74*s, 62), (84*s, -34), 1.30, R=1.38, k0=1.25, wind=0)+[V(.128*s, 1.395, .030), V(.118*s, 1.320, .062), V(.126*s, 1.240, .074)], .0190, n=14, thick=.46, belly=.5, base=.2, sharp=1.9, dark=.18)
    done(m, '髮_側面', (HUB, .45))
    def long(m, a, yend, w, lift, dark, n=17, root=84, ph=0., amp=.019):
        """一束大波浪：貼著背落下，左右擺幅往下越大，髮尾微微外捲"""
        q = math.radians(a); x, b = math.sin(q), max(0, -math.cos(q)); P = [H(180+(a-180)*.5, root, 1.24), H(a, 54, 1.33), H(a, 20, 1.34), H(a, -14, 1.30)]; K = np.linspace(1.425, yend, 9)
        for i, y in enumerate(K): t = (1.425-y)/.5; wv = amp*(.35+t)*math.sin(i*1.15+ph); P.append(V(x*(.108+.022*t)+wv, y, -.052-.064*b-lift-.050*t*(1 if t < .7 else 1)+.35*wv))
        wisp(m, P, w, n=n, thick=.36, belly=.55, base=.55, sharp=2.6, dark=dark)
    m = Mesh()
    for a, y in ((114, 1.02), (138, .97), (164, .94), (196, .94), (222, .97), (246, 1.02)): long(m, a, y, .041, -.024, .42, n=10, ph=(a-180)*.022+.2)
    done(m, '髮_長髮內', None); m = Mesh()
    for k, (a, y, w) in enumerate(((100, 1.05, .035), (120, .96, .039), (141, .91, .041), (161, .88, .041), (180, .865, .041), (199, .88, .041), (219, .91, .041), (240, .96, .039), (260, 1.05, .035))): long(m, a, y, w, .008+.006*(k % 2), (.12, .0)[k % 2], ph=(a-180)*.022+(.25 if k % 2 else 0))
    done(m, '髮_長髮', None)
def crown():
    """鳳冠：瀏海上方的細金環，額前一枚焰形主飾，兩側各三枚往後上方展開的金羽，耳側垂珠"""
    def P(a, y=0):
        if OPEN: return H(a, lerp(35, 25, abs(a)/96)+y, lerp(1.24, 1.74, float(smooth(8, 62, abs(a)))))  # 沒有瀏海：貼著額頭，位置低一點
        e = lerp(40, 27, abs(a)/96); return H(a, e+y, 1.80 if abs(a) < 70 else 1.76)
    m = Mesh(); C = [P(a) for a in np.linspace(-96, 96, 13)]; m.grid(tube(C, lambda t: (.0068, .0042), lambda c: c-C0, [(-1, -.5), (-.7, .9), (.7, .9), (1, -.5)], 20), wrap=True, ends=(True, True)); c = P(0); u = norm(c-C0)
    K = [(0, .050), (.010, .024), (.026, .030), (.019, .004), (.012, -.014), (0, -.024), (-.012, -.014), (-.019, .004), (-.026, .030), (-.010, .024)]; v = norm(V(0, 1, 0)-u*u[1]); m.grid([[c+V(x*k, 0, 0)+v*y*k+u*h for x, y in K] for k, h in ((1, -.006), (1, .004), (.7, .0085))], wrap=True, ends=(False, True)); m.build('鳳冠', ['金'], '髮飾', sharp=28)
    m = Mesh(); drop(m, c+v*.002+u*.006, u, .0105, up=v, flat=.7); m.build('鳳冠焰心', ['橙焰'], '髮飾', sharp=25); m = Mesh(); GOLD = [(0, 0xd89a3a), (.45, 0xf6cd6a), (.8, 0xffa048), (1, 0xe2482e)]
    for s in (1, -1):
        c = P(78*s); o = norm(V(s, .1, .12))
        o = norm(V(.62*s, .05, .80))
        for l, el, w, k in ((.158, 58, .0200, 0), (.150, 32, .0195, 1), (.124, 6, .0175, 2)): a = math.radians(el); d = norm(V(.80*s*math.cos(a)+.10*s, math.sin(a), -.62*math.cos(a)-.25)); q = c+o*(.006-.003*k); feather(m, [q, q+d*l*.36+o*.014, q+d*l*.72+o*.013+V(0, .006, 0), q+d*l+V(0, .016, 0)], w, o, n=7, thick=.20, stops=GOLD)
    m.build('鳳冠羽', ['羽'], '髮飾', sharp=28, tint=True); m = Mesh()
    for s in (1, -1):
        c = P(78*s)+norm(V(s, .1, .12))*.014; m.grid([ring(c+V(s*h, 0, 0), (0, 1, 0), (0, 0, 1), r, r, n=8) for h, r in ((-.010, .015), (.003, .0155), (.009, .009))], wrap=True, ends=(False, True))
        for i, (dz, n) in enumerate(((.006, 3), (-.010, 2))):
            for j in range(n): b = c+V(s*.003, -.026-.021*j, dz); m.grid([ring(b+V(0, h, 0), (1, 0, 0), (0, 0, 1), r, r, n=5) for h, r in ((.0075, .002), (0, .0066), (-.0075, .002))], wrap=True, ends=(True, True))
    m.build('鳳冠垂珠', ['金'], '髮飾', sharp=30)

# ── 鳳翎弓 ──
def bow():
    """弓身沿 Z 展開，-Y 朝前，弦在 +Y；握把、弓梢位置和伊森的弓相同，拉弓的骨骼可以共用"""
    BR = E.BRACE; R = [(-1, 0), (-.5, .8), (.5, .8), (1, 0), (.5, -.8), (-.5, -.8)]; m = Mesh(); FIRE = [(0, 0xffe9a8), (.35, 0xffb04a), (.7, 0xe84c30), (1, 0xa8222a)]
    for s in (1, -1): m.grid(tube([(0, -.012, .050*s), (0, -.072, .150*s), (0, -.070, .300*s), (0, .004, .470*s), (0, .100, .590*s), (0, .178, .655*s)], lambda t: (.0240*(1-.78*t), .0135*(1-.55*t)), (1, 0, 0), R, 14), wrap=True, ends=(True, True))
    m.build('弓_弓臂', ['金'], '弓', sharp=22); m = Mesh()
    for s in (1, -1):  # 五枚火羽由握把往弓梢展開，像鳳凰張開的翅膀
        for z, y, l, w, up in ((.085, -.044, .175, .0230, -.95), (.150, -.070, .215, .0250, -.72), (.225, -.078, .225, .0240, -.50), (.305, -.070, .205, .0215, -.30), (.390, -.040, .165, .0180, -.12)): d = norm(V(0, up, 1*s)); p = V(0, y+.012, z*s); feather(m, [p, p+d*l*.5+V(0, -.012, 0), p+d*l+V(0, .012, 0)], w, (1, 0, 0), n=7, thick=.20, stops=FIRE)
    m.build('弓_火羽', ['羽'], '弓', sharp=25, tint=True); m = Mesh()
    m.grid(tube([(0, .178, -.655), (0, .172, 0), (0, .178, .655)], lambda t: (.0028, .0028), (1, 0, 0), CIRCLE(5), 3), wrap=True, ends=(True, True)); m.build('弓_弦', ['弦光'], '弓', sharp=25); m = Mesh()
    for q in (1, -1): m.grid([[(q*h, -.030+y*k, z*k) for y, z in ((0, .036), (.014, 0), (0, -.036), (-.016, 0))] for k, h in ((1, .012), (.85, .019), (.1, .022))], wrap=True, ends=(False, True))
    m.build('弓_焰心', ['橙焰'], '弓', sharp=25); m = Mesh(); zz = np.linspace(-.062, .062, 9); m.grid([ring((0, -.002, z), (0, 1, 0), (1, 0, 0), .0168+(.001 if i % 2 else -.0006), .0150+(.001 if i % 2 else -.0006), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('弓_握把', ['握把'], '弓', sharp=25)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """頭髮與臉一起縮放；長髮與鬢髮在下巴以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            free = any(q in o.name for q in ('長髮', '側面'))
            for v in o.data.vertices: w = float(smooth(fade-.16, fade, v.co[2])) if free else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]
def show(deg=15):
    """只給看圖用：手臂張開，弓直立握在左手。存檔之後才做，不影響正式模型"""
    M.spread(deg); q = math.radians(deg); h = V(.15+.03*math.cos(q)+.485*math.sin(q), 1.30-.485*math.cos(q)+.03*math.sin(q), .012)
    for o in list(bpy.data.collections['弓'].objects): k = o.copy(); k.data = o.data.copy(); collection('手臂').objects.link(k); P = to_game(np.array([v.co[:] for v in k.data.vertices])); k.data.vertices.foreach_set('co', to_bl(np.stack([P[:, 0], P[:, 2], -P[:, 1]], -1)+h).ravel()); k.data.update()

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '菲爾骨架'
    for f in (lambda: L.face(data), hair, crown, lambda: borrow(L.torso, '頸'), robe, collar, choker, obi, skirt, train, arms, legs, bow): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '弓'))
    if '--no-paint' not in sys.argv: sys.path.insert(0, _d); import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/phil.blend', compress=True); show()
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '弓'), ('sword', lambda g: g == '弓')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
