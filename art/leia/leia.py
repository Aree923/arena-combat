"""戰歌・蕾雅 正式版。執行：python3 leia.py <遊戲資料.json> <輸出資料夾>
共用阿爾的建模工具、莉絲的女性體型與臉、艾米的瀏海束；座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy')]
from bl import *
import alder as A, lise as L, amy as M
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, fall, H, wisp, C0
from amy import borrow, strip, bang, cut
COLORS.update(皮膚=0xffe2d2, 頭髮=0x626374, 戰衣=0x35262c, 緋紅=0xb5222e, 鋼=0xb9c0ce, 黑鋼=0x4b4c5a, 內裡=0x231a1f, 手套=0x2a2024, 褲襪=0x2f2429, 靴子=0x33262b, 鞋底=0x191315, 戰紅=0xe23440, 旗紅=0xa81e2a, 刃白=0xe6ebf4, 纏布=0x8e1c27)
A.SWATCH[:] = [linear(h) for h in (0x3b3c48, 0x535463, 0x6b6d7e, 0x8d90a2)]
L.EYE.update(top=0x5a0c18, mid=0xd02a38, low=0xff9a86, rim=0x4a0c16, pupil=0x36060e, glow=0xffd2c4)
HEAD, LIFT, VOL = .905, -.003, .48
ARAD0 = list(L.ARAD); L.ARAD[:] = [(a*1.07, b*1.07) for a, b in ARAD0]
RIM = ((-.9, 1), (.9, 1))
armcore = lambda p: V(.165*np.sign(p[0]), p[1], 0)
def remat(name, *mats):
    for i, k in enumerate(mats): bpy.data.objects[name].data.materials[i] = material(k)

# ── 上身 ──
def suit():
    """貼身戰衣：胸甲與束腰板甲之下"""
    ys = [.965, .99, 1.02, 1.055, 1.09, 1.13, 1.17, 1.205, 1.235, 1.265, 1.295, 1.32, 1.345]
    Mesh().grid([[around(a, y, .004) for a in AZ(20)] for y in ys], wrap=True).build('戰衣', ['戰衣'], '服裝', core=axis, half=True, sharp=0)
def cuirass():
    """胸甲：前方 V 口，中央起稜，下緣尖向腹部；上下緣包紅邊"""
    N = 28; c = math.cos
    hi = lambda a: 1.236+.064*abs(c(a))**.75-.052*max(0, c(a))**9; lo = lambda a: 1.150-.026*max(0, c(a))**7
    ridge = lambda a: .0045*math.exp(-(math.sin(a)/.10)**2)*(c(a) > 0)
    def row(t, g, dy=0): return [around(a, lerp(lo(a), hi(a), t)+dy, g+ridge(a)) for a in AZ(N)]
    m = Mesh(); m.grid([row(0, .004), row(0, .0165), row(.16, .0155), row(.38, .0160), row(.60, .0165), row(.80, .0150), row(1, .0130), row(1, .004)], wrap=True); m.build('胸甲', ['鋼'], '服裝', core=axis, half=True, sharp=42)
    m = Mesh()
    for t, g in ((0, .0165), (1, .0130)): m.grid([row(t, g-.004, -.0065), row(t, g+.0040, -.0055), row(t, g+.0045, .0045), row(t, g-.004, .0055)], wrap=True)
    m.build('胸甲紅邊', ['緋紅'], '服裝', core=axis, half=True, sharp=40)
    # 胸前戰徽：紅寶石嵌在尖菱鋼座上，下方留白，讓紅邊的弧線說話
    c0 = V(0, 1.222, float(on(0, 1.222, .0165)[2])+.004); dia = [(0, .030), (.0135, .004), (0, -.036), (-.0135, .004)]
    m = Mesh(); m.grid([[c0+V(x*k, y*k, h) for x, y in dia] for k, h in ((1.35, -.008), (1.35, .0025), (.95, .0065))], wrap=True, ends=(False, True)); m.build('戰徽座', ['黑鋼'], '服裝', core=axis, half=True, sharp=20)
    m = Mesh(); m.grid([[c0+V(x*k, y*k, h) for x, y in dia] for k, h in ((.85, .004), (.80, .010), (.25, .0145))], wrap=True, ends=(False, True)); m.build('戰徽', ['戰紅'], '服裝', core=axis, half=True, sharp=20)
def corset():
    """束腰板甲：三片由下往上疊，腰身收緊"""
    N = 22; m = Mesh(); red = Mesh(); dip = lambda a: -.016*max(0, math.cos(a))**5-.005*max(0, -math.cos(a))**4
    for k, (y0, y1) in enumerate(((1.002, 1.060), (1.046, 1.104), (1.090, 1.160))):
        P = lambda y, g: [around(a, y+dip(a), g) for a in AZ(N)]
        m.grid([P(y0, .003), P(y0, .0098), P(lerp(y0, y1, .5), .0078), P(y1, .0060), P(y1, .001)], wrap=True, mat=0 if k != 1 else 1)
        red.grid([P(y0-.0030, .006), P(y0-.0026, .0122), P(y0+.0026, .0122), P(y0+.0030, .006)], wrap=True)
    m.build('束腰板甲', ['鋼', '黑鋼'], '腰', core=axis, half=True, sharp=38); red.build('束腰紅線', ['緋紅'], '腰', core=axis, half=True, sharp=40)
def gorget():
    """護頸：黑布高領，外圍一圈上緣外翻的鋼領"""
    def R(y, r, dy=0): return [V(math.sin(a)*r*1.04, y+dy*max(0, math.cos(a))**2, math.cos(a)*r*.96-.006) for a in AZ(18)]
    Mesh().grid([R(1.332, .066), R(1.352, .054), R(1.385, .0495), R(1.404, .0515), R(1.405, .046)], wrap=True).build('高領', ['內裡'], '服裝', core=axis, half=True, sharp=45)
    m = Mesh(); m.grid([R(1.322, .080, -.014), R(1.326, .086, -.016), R(1.346, .076, -.014), R(1.366, .0655, -.012), R(1.380, .0665, -.012), R(1.381, .0615, -.012)], wrap=True); m.build('護頸', ['鋼'], '服裝', core=axis, half=True, sharp=40)
    m = Mesh(); m.grid([R(1.374, .063, -.012), R(1.3745, .0695, -.012), R(1.3825, .0695, -.012), R(1.383, .061, -.012)], wrap=True); m.build('護頸紅邊', ['緋紅'], '服裝', core=axis, half=True, sharp=40)

# ── 肩甲：左肩三層疊甲加三道尖角，右肩一片小甲 ──
def shells(m, red, c, tilt, size, layers, N=18):
    """layers：(下緣仰角, 上緣仰角, 外擴, 外側尖出, 材質)，由下往上疊"""
    q = math.radians(tilt); Rz = np.array([[math.cos(q), -math.sin(q), 0], [math.sin(q), math.cos(q), 0], [0, 0, 1]]); a = AZ(N); out = np.maximum(0, np.cos(a)); wx = lerp(.70, 1, smooth(-.75, .45, np.cos(a))); rx, ry, rz = size; s = np.sign(c[0]); flip = V(s, 1, 1)
    def at(e, r, dy, g=0): e = math.radians(e); k = math.cos(e)*r; return (np.stack([np.cos(a)*(k*rx+g)*wx, math.sin(e)*ry*r+dy, np.sin(a)*(k*rz+g)], -1)@Rz.T)*flip+c
    for lo, hi, grow, point, mat in layers:
        rows = [at(lerp(hi, lo, t), 1+grow*t, -point*out**3*t**2) for t in (0, .35, .7, 1)]; e = at(lo, 1+grow, -point*out**3, -.008); m.grid(rows+[e+V(0, .006, 0)], wrap=True, mat=mat, ends=(hi > 80, False))
        b = lambda g, y: at(lo, 1+grow, -point*out**3+y, g); red.grid([b(-.003, .0060), b(.0030, .0055), b(.0036, -.0030), b(-.003, -.0035)], wrap=True)
def pauldrons():
    m, r = Mesh(), Mesh(); shells(m, r, V(.160, 1.288, -.004), -20, (.074, .084, .088), [(-46, -8, .30, .050, 0), (-20, 20, .24, .042, 1), (8, 88, .20, .034, 0)]); K = lambda p: V(.158, 1.27, 0)
    m.build('左肩甲', ['鋼', '黑鋼'], '肩', core=K, sharp=35); r.build('左肩甲紅邊', ['緋紅'], '肩', core=K, sharp=40); m = Mesh()
    for P, w in (([(.196, 1.338, -.038), (.252, 1.382, -.056), (.290, 1.456, -.078), (.302, 1.556, -.110)], .040), ([(.210, 1.332, .002), (.264, 1.358, -.004), (.308, 1.412, -.016), (.332, 1.490, -.036)], .035), ([(.212, 1.316, .038), (.258, 1.328, .046), (.300, 1.364, .046), (.328, 1.418, .036)], .029)): A.blade(m, P, w, (.3, .1, 1), 8, thick=.50)
    m.build('左肩尖角', ['鋼'], '肩', sharp=28); m, r = Mesh(), Mesh(); shells(m, r, V(-.152, 1.284, -.004), -20, (.058, .066, .072), [(-24, 14, .20, .026, 1), (4, 88, .17, .022, 0)], 16); K = lambda p: V(-.15, 1.27, 0)
    m.build('右肩甲', ['鋼', '黑鋼'], '肩', core=K, sharp=35); r.build('右肩甲紅邊', ['緋紅'], '肩', core=K, sharp=40)
# ── 手臂：露出上臂，臂環，尖肘護臂 ──
def arms():
    borrow(L.arms, '手臂', '手'); remat('手', '手套'); m = Mesh(); m.grid([arm_ring(1.150+dy, g, 12) for dy, g in ((-.010, -.001), (-.0095, .0048), (.0095, .0048), (.010, -.001))], wrap=True); m.build('臂環', ['緋紅'], '手臂', mirror=True, sharp=40, core=armcore)
    tip = lambda a: .050*max(0, math.cos(a))**4; A12 = AZ(14)
    Mesh().grid([arm_ring(y, .003, 12) for y in (.872, .90, .94, 1.0, 1.04, 1.075)]+[arm_ring(1.088, .004, 12), arm_ring(1.088, -.001, 12)], wrap=True).build('長手套', ['內裡'], '手臂', mirror=True, sharp=40, core=armcore)
    def G(y, g, k=0): R = arm_ring(y, g, 14); R[:, 1] += [k*tip(a) for a in A12]; return R
    m = Mesh(); m.grid([G(.886, .004), G(.8865, .0195), G(.915, .0165), G(.955, .0150), G(1.0, .0140), G(1.030, .0165, .5), G(1.052, .0200, 1), G(1.052, .010, 1)], wrap=True, mat=lambda r, c: 1 if 2 <= r <= 3 else 0); m.build('護臂', ['鋼', '黑鋼'], '手臂', mirror=True, sharp=38, core=armcore)
    m = Mesh()
    for y, g, k in ((.888, .0195, 0), (1.050, .0200, 1)): m.grid([G(y-.005, g-.006, k), G(y-.0045, g+.0035, k), G(y+.0045, g+.0035, k), G(y+.005, g-.006, k)], wrap=True)
    m.build('護臂紅邊', ['緋紅'], '手臂', mirror=True, sharp=40, core=armcore)
# ── 腰 ──
def waist():
    N = 24; m = Mesh(); m.grid(hoop([(.952, .003), (.9525, .0165), (.960, .0190), (.986, .0175), (.992, .0150), (.9925, .003)], N), wrap=True); m.build('腰帶', ['緋紅'], '腰', core=axis, half=True, sharp=40)
    c = V(0, .970, float(on(0, .970, .0190)[2])); K = [(0, .034), (.020, .020), (.034, .004), (.022, -.014), (0, -.040), (-.022, -.014), (-.034, .004), (-.020, .020)]
    m = Mesh(); m.grid([[c+V(x*k, y*k, h) for x, y in K] for k, h in ((1, -.010), (1, .004), (.80, .0095))], wrap=True, ends=(False, True)); m.build('腰扣', ['鋼'], '腰', core=axis, half=True, sharp=25)
    m = Mesh(); m.grid([[c+V(x*k, y*k-.001, h) for x, y in K] for k, h in ((.50, .008), (.44, .0135), (.12, .0165))], wrap=True, ends=(False, True)); m.build('腰扣寶石', ['戰紅'], '腰', core=axis, half=True, sharp=20)
    borrow(L.legs, '短褲_骨盆'); remat('短褲_骨盆', '內裡')
def tassets():
    """寬腰甲：每側三片長盾形甲片，由前往後疊，下緣收尖；越往外側越長"""
    m, r = Mesh(), Mesh(); T = np.array([0, .10, .32, .56, .78, 1])
    for az, Ln, W, off in ((38, .180, .050, .0200), (118, .215, .058, .0210), (78, .250, .062, .0285)):
        def P(t, s, g=0): w = W*(.80+.32*t)*(1 if t < .5 else 1-.10*(t-.5)*2); out = off+.072*t**1.15+g; y = .966-Ln*t*(1-.20*abs(s)**1.7*t); a = math.radians(az)+s*w/(.112+out); q = around(a, max(.885, y), out+.0070*(1-abs(s))); return V(q[0], y, q[2])
        S = (-1, -.55, 0, .55, 1); G = [[P(t, s) for s in S] for t in T]; m.grid(G, mat=lambda i, c: 1 if 1 <= i <= 3 and c in (1, 2) else 0)
        E = [(t, -1) for t in T]+[(1, s) for s in S[1:-1]]+[(t, 1) for t in T[::-1]]; Q = np.array([P(t, s, .0015) for t, s in E]); mid = np.array(P(.45, 0)); inn = norm(mid-Q)*.0085; u = norm(Q*V(1, 0, 1)); r.grid([Q+u*-.003, Q+u*.0035, Q+inn+u*.0035, Q+inn-u*.003])
    m.build('腰甲', ['鋼', '黑鋼'], '腰甲', core=axis, mirror=True, sharp=30, solid=(.0050, -1, 0, 0), even=False); cut('腰甲'); r.build('腰甲紅邊', ['緋紅'], '腰甲', core=axis, mirror=True, sharp=40)
def cloth(m, P, W, out, fold=.006, n=12, tail_=.10, ph=0.):
    """一條垂布：縱向皺褶，末端剪成燕尾"""
    C, _ = spline(P, n); t = np.linspace(0, 1, n); S = np.linspace(-1, 1, 7); side = norm(np.cross((0, 1, 0), out)); u = norm(np.asarray(out, float)); m.grid([[c+side*s*W(k)+u*fold*(.3+k)*math.sin(s*5.2+ph)+V(0, tail_*(1-abs(abs(s)-.66)/.66)*-k**6+tail_*k**6*.5, 0) for s in S] for c, k in zip(C, t)])
def banners():
    """後腰兩條長旗與正面短布"""
    m = Mesh(); W = lambda t: .050+.022*t
    for s in (1, -1): cloth(m, [(.050*s, .968, -.116), (.060*s, .86, -.152), (.074*s, .66, -.196), (.090*s, .44 if s > 0 else .48, -.226)], W, (.22*s, 0, -1), ph=.6*s)
    m.build('長旗', ['旗紅'], '旗', core=lambda p: V(0, p[1], .3), sharp=0, solid=(.0036, 0, 0, 0), even=False); cut('長旗')
    m = Mesh()
    for s in (1, -1): cloth(m, [(.050*s, .962, -.1215), (.0605*s, .86, -.1580), (.0745*s, .66, -.2020), (.088*s, .50 if s > 0 else .54, -.2260)], lambda t: .0155*(1-.35*t), (.22*s, 0, -1), fold=.001, n=9, tail_=-.05)
    m.build('長旗黑條', ['戰衣'], '旗', core=lambda p: V(0, p[1], .3), sharp=0)
    m = Mesh(); cloth(m, [(0, .955, .104), (0, .88, .122), (0, .79, .128), (0, .69, .124)], lambda t: .040+.004*t, (0, 0, 1), fold=.003, n=8, tail_=.05, ph=math.pi/2); m.build('前布', ['旗紅'], '旗', core=axis, sharp=0, solid=(.0036, 0, 0, 0), even=False); cut('前布')
# ── 腿：深色褲襪、膝甲、脛甲、鐵靴 ──
def legs():
    Mesh().grid([leg_ring(y, .0015) for y in (.42, .455, .49, .53, .58, .64, .70, .76, .82, .875)], wrap=True).build('褲襪', ['褲襪'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([leg_ring(.690+d-0, g) for d, g in ((-.011, .0005), (-.0105, .0062), (.0105, .0062), (.011, .0005))], wrap=True); m.build('腿環', ['緋紅'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); m.grid([leg_ring(y, g) for y, g in ((.075, .008), (.10, .0065), (.14, .006), (.20, .006), (.27, .006), (.34, .006), (.40, .007), (.435, .0095), (.4355, .002))], wrap=True); m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=40, core=legcore)
    def plate(m, ys, half, off, ridge, mat=0, lip=.006, fit=lambda y: 0): m.grid([[on_leg(s*half(y), y, g+(ridge if s == 0 else 0)-fit(y)) for s, g in ((-1.04, off-lip), (-1, off), (-.5, off+.0035), (0, off+.004), (.5, off+.0035), (1, off), (1.04, off-lip))] for y in ys], mat=mat)
    m = Mesh(); plate(m, [.098, .105, .16, .22, .28, .34, .395, .400], lambda y: float(pc([.09, .20, .32, .40], [1.15, 1.25, 1.30, 1.15], y)), .0125, .006); m.build('脛甲', ['鋼'], '腿', mirror=True, sharp=26, core=legcore)
    m = Mesh(); plate(m, [.120, .135, .22, .31, .372, .384], lambda y: float(pc([.12, .15, .30, .384], [.03, .17, .24, .03], y)), .0205, .0025, lip=.012); m.build('脛甲紅紋', ['緋紅'], '腿', mirror=True, sharp=26, core=legcore)
    m = Mesh(); plate(m, [.384, .396, .425, .458, .490, .530, .572, .606], lambda y: float(pc([.384, .42, .46, .50, .55, .606], [.55, 1.05, 1.10, .86, .46, .03], y)), .0185, .0075, fit=lambda y: .013*float(smooth(.49, .60, y))); m.build('膝甲', ['鋼'], '腿', mirror=True, sharp=26, core=legcore)
    m = Mesh(); plate(m, [.370, .380, .400, .408], lambda y: 1.22, .0215, .005); m.build('膝甲紅邊', ['緋紅'], '腿', mirror=True, sharp=30, core=legcore)
    X = float(lx(.04)); m = Mesh(); zz = np.array([-.058, -.052, -.036, -.014, .008, .036, .064, .090, .114, .134, .144]); w = pc([-.058, -.048, -.03, .01, .05, .085, .115, .144], [.012, .029, .036, .036, .041, .040, .029, .004], zz); tp = pc([-.058, -.045, -.02, .02, .05, .085, .115, .144], [.085, .112, .122, .112, .090, .070, .052, .030], zz); base = np.full(11, .020); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): step = (0, 0, 0, 0, 0, .004, 0, .004, 0, .003, 0)[i]; h = tp[i]-base[i]+step; x = np.sign(cx)*np.abs(cx)**.8*(w[i]+step*.5)*(1-.16*np.clip(sy, 0, 1)**2); y = base[i]+h*np.where(sy < 0, .22*(1-np.abs(sy)**.35), .22+.78*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True), mat=lambda r, c: 1 if r >= 4 else 0); m.build('鐵靴', ['靴子', '鋼'], '腿', mirror=True, sharp=24)
    m = Mesh(); o = AZ(16); z = .042-np.cos(o)*.103; ww = pc([-.062, -.051, -.03, .01, .05, .085, .118, .146], [0, .030, .039, .039, .044, .043, .031, 0], z); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001), np.full(16, y), .041+(z-.041)*(1+g*9)], -1); m.grid([S(-.006, .028), S(.000, .026), S(.0005, .004), S(-.003, 0)], wrap=True, ends=(False, True)); m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40)

# ── 頭髮：露額頭往後梳、右側單辮、及腰長髮 ──
PART = 14  # 分線在左側
def comb(*a, **k):
    """往後梳的髮束：整束色階平均，髮尾才會和後面長髮的髮根接得起來"""
    keep = A.shade; A.shade = lambda t, dark=0.: keep(.30-.12*np.asarray(t, float), dark)
    try: A.sweep(*a, **k)
    finally: A.shade = keep
def hair():
    A.VOL = VOL; HUB = A.HUB; done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], '頭髮', core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, sharp=0, tint=True)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(51, -26, float(smooth(30, 100, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    # 露額頭：由左側分線與髮際往兩側、往後梳，經過耳朵上緣收進後面的長髮。髮根交錯兩層，髮際才自然
    m = Mesh()
    for s, rows in ((-1, ((PART-1, 50, -112, 12), (-10, 50, -116, 2), (-27, 46, -114, -8), (-43, 37, -112, -18), (-56, 24, -110, -26))), (1, ((PART+3, 50, 112, 12), (32, 45, 114, -2), (46, 35, 112, -14), (58, 22, 110, -25)))):
        for a, e, ta, te in rows: comb(m, (a, e), (ta, te, 1.20), .032, R=(1.03, 1.18), bend=.04*s, n=8, thick=.30, belly=.40, base=.42, sharp=2.0, dark=.30)
    done(m, '髮_梳底'); m = Mesh()
    for s, rows in ((-1, ((PART-2, 54, -108, 24, .034, .10), (2, 52, -114, 10, .036, .00), (-18, 50, -117, -3, .037, .08), (-35, 43, -116, -15, .036, .00), (-50, 31, -113, -20, .034, .08), (-62, 15, -104, -24, .030, .02))), (1, ((PART+5, 54, 108, 22, .034, .00), (27, 50, 115, 6, .037, .09), (41, 41, 116, -9, .036, .00), (54, 29, 113, -18, .034, .08), (64, 13, 104, -23, .030, .02)))):
        for k, (a, e, ta, te, w, dk) in enumerate(rows): comb(m, (a, e), (ta+16*s, te-4, 1.06), w*1.06, R=(1.05, 1.36+.05*(k % 2)), bend=.07*s, n=11, thick=.42, belly=.42, base=.34, sharp=2.4, dark=dk)
    # 頭頂：沿分線往兩側蓋過去
    for s, rows in ((-1, ((64, -104, 28), (74, -112, 38))), (1, ((64, 104, 26), (74, 112, 36)))):
        for k, (e, ta, te) in enumerate(rows): comb(m, (PART+3*s, e), (ta+10*s, te-6, 1.08), .042, R=(1.16, 1.38+.03*(k % 2)), bend=.05*s, n=10, thick=.38, belly=.45, base=.40, sharp=2.4, dark=(.05, .0)[k % 2])
    comb(m, (PART, 47), (PART-4, 89, 1.06), .020, R=(1.02, 1.07), n=7, thick=.30, belly=.4, base=.35, sharp=3, dark=.42)  # 墊在分線底下，縫裡不會露出頭皮
    done(m, '髮_後梳', (HUB+V(0, .01, 0), .12)); m = Mesh()
    for s in (1, -1): bang(m, 92*s, -46, .040, (80*s, 70), r=1.20, R=1.28, bend=.04*s, n=11, sharp=2.4, belly=.55, dark=.14)  # 耳後墊一束，側面不會看到頭皮
    wisp(m, fall((66, 34), (76, -34), 1.36, R=1.42, k0=1.16, wind=0, bend=.05)+[V(.116, 1.405, .046), V(.108, 1.320, .078), V(.100, 1.215, .108)], .0250, n=16, thick=.46, belly=.5, base=.2, sharp=1.5, dark=-.05); done(m, '髮_側面', (HUB, .45))
    # 及腰長髮：貼著背落下，三層，髮尾收尖
    def long(m, a, yend, w, lift, dark, n=16, root=84, dx=0.):
        q = math.radians(a); x, b = math.sin(q), max(0, -math.cos(q)); P = [H(180+(a-180)*.5, root, 1.24), H(a, 54, 1.33), H(a, 20, 1.34), H(a, -14, 1.30), V(x*.108, 1.425, -.052-.066*b-lift), V(x*.084, 1.300, -.062-.058*b-lift), V(x*.096, 1.160, -.072-.052*b-lift), V(x*.110, 1.02, -.084-.052*b-lift), V(x*.112+dx*.5, lerp(1.02, yend, .55), -.094-.052*b-lift), V(x*.104+dx, yend, -.100-.050*b-lift)]; wisp(m, P, w, n=n, thick=.34, belly=.45, base=.55, sharp=2.3, dark=dark)
    m = Mesh()
    for a, y in ((118, .99), (142, .935), (166, .905), (194, .900), (218, .94), (242, 1.0)): long(m, a, y, .037, -.010, .40, n=12)
    done(m, '髮_長髮內', None); m = Mesh()
    for k, (a, y, w, dx) in enumerate(((103, 1.06, .034, .016), (122, .96, .037, .010), (143, .90, .039, .004), (164, .865, .038, -.004), (184, .845, .037, .006), (205, .88, .039, .0), (226, .92, .038, -.006), (245, .985, .036, -.012), (260, 1.08, .032, -.016))): long(m, a, y, w, .008+.005*(k % 2), (.10, .0)[k % 2], dx=dx)
    done(m, '髮_長髮', None); m = Mesh()
    for a, y, dx in ((132, 1.00, .020), (174, .93, -.014), (214, .965, .014)): long(m, a, y, .0155, .020, -.10, n=14, dx=dx)
    done(m, '髮_長髮細', None)
    # 右側單辮：三股交織，紅布束尾
    m = Mesh(); C, T_ = spline([H(-66, 27, 1.30), H(-75, -6, 1.50), V(-.126, 1.420, .064), V(-.112, 1.330, .096), V(-.103, 1.235, .116), V(-.100, 1.130, .116)], 25); t = np.linspace(0, 1, 25); side = norm(np.cross((0, 0, 1), T_)); out = norm(np.cross(T_, side)); ph = t*TAU*3.6
    for k in range(3):
        f = ph+k*TAU/3; r = .0125*(1-.25*t)*(.55+.45*smooth(0, .16, t)); P = C+side*(np.cos(f)*r*.92)[:, None]+out*(np.sin(2*f)*r*.46)[:, None]; m.grid([ring(p, s, o, q*.86, q*.72, n=6) for p, s, o, q in zip(P, side, out, r)], wrap=True, ends=(True, True)); m.tint(np.repeat(A.shade(.45+.30*np.cos(2*f+1)), 6, 0))
    e = C[-1]; wisp(m, [e+V(0, .006, 0), e+V(-.002, -.030, .004), e+V(.002, -.072, .002)], .0135, n=7, thick=.8, belly=.35, sharp=1.4, dark=-.1); done(m, '髮_單辮', None)
    m = Mesh(); m.grid([ring(e+V(0, h, 0), (1, 0, 0), (0, 0, 1), r, r*.9, n=8) for h, r in ((.012, .008), (.0115, .0145), (-.008, .0145), (-.0085, .008))], wrap=True); m.build('辮環', ['緋紅'], '髮飾', sharp=40)
def crown():
    """額冠：橫過額頭的細鋼環，正中一顆紅寶石，兩端收進側髮"""
    m = Mesh(); Q = [(80, 20), (62, 27), (42, 32), (22, 34), (0, 33), (-22, 34), (-42, 32), (-62, 27), (-80, 20)]; P = [H(a, e, float(pc([0, 40, 62, 80], [1.15, 1.20, 1.52, 1.66], abs(a)))) for a, e in Q]; strip(m, P, .0078, .0050, lambda p: p-C0, n=17); c = H(0, 33.5, 1.22); u = norm(c-C0); v = norm(V(0, 1, 0)-u*u[1]); s = np.cross(v, u); K = [(0, .034), (.015, .006), (0, -.024), (-.015, .006)]
    m.grid([[c+(s*x+v*y)*k+u*h for x, y in K] for k, h in ((1.2, -.010), (1.2, .003), (.85, .006))], wrap=True, ends=(False, True))
    m.build('額冠', ['鋼'], '髮飾', sharp=30); m = Mesh(); m.grid([[c+(s*x+v*y)*k+u*h for x, y in K] for k, h in ((.74, .004), (.70, .010), (.2, .014))], wrap=True, ends=(False, True)); m.build('額冠寶石', ['戰紅'], '髮飾', sharp=20)

# ── 戰歌斧 ──
def axe():
    """握把中心為原點，柄沿 +Z，主刃朝 -Y；長度與位置和遊戲原本的戰斧相同"""
    R = lambda m, q, n=8, mat=0: m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r*k, n=n) for z, r, k in q], wrap=True, ends=(True, True), mat=mat)
    m = Mesh(); R(m, [(-.20, .0165, 1), (.30, .0165, 1), (1.10, .0165, 1)]); m.build('斧_柄', ['黑鋼'], '戰斧', sharp=40); m = Mesh()
    for a, b, k in ((-.185, .085, 15), (.30, .42, 7)): R(m, [(z, .0190+(.0014 if i % 2 else -.0008), 1) for i, z in enumerate(np.linspace(a, b, k))])
    m.build('斧_纏布', ['纏布'], '戰斧', sharp=25); m = Mesh()
    for z in (.285, .435, .735): R(m, [(z-.014, .017, 1), (z-.0135, .025, 1), (z+.0135, .025, 1), (z+.014, .017, 1)])
    R(m, [(-.245, .006, 1), (-.232, .024, 1), (-.210, .028, 1), (-.192, .018, 1)]); R(m, [(.775, .018, 1), (.785, .030, 1.0), (.84, .034, 1), (.95, .037, 1), (1.06, .034, 1), (1.115, .030, 1), (1.125, .018, 1)])
    m.grid([[V(x*w*.55, y*w, z) for x, y in ((0, 1), (1, 0), (0, -1), (-1, 0))] for z, w in ((1.11, .016), (1.14, .030), (1.19, .022), (1.30, .0008))], wrap=True, ends=(True, True)); m.build('斧_鋼環', ['黑鋼'], '戰斧', sharp=30)
    def blade(m, s, reach, half, root, mid, cv, n=15):
        """新月刃：柄端窄、上下緣內凹，刃口外弧；斜面另一個材質"""
        rows = []
        for u in np.linspace(-1, 1, n):
            p = lambda f: (-s*(.020+(reach-cv*u*u-.020)*f), mid+u*lerp(root, half, f**1.7)+.012*s*f*(u > 0)); q = [(0, .0190), (.34, .0150), (.72, .0120), (1, .0006)]; e = .35+.65*(1-abs(u)**6); S_ = [(d*e, *p(f)) for f, d in q]; rows.append(S_+[(-x, y, z) for x, y, z in S_[::-1][1:]])
        m.grid(rows, wrap=True, ends=(True, True), mat=lambda r, c: 1 if c in (2, 3) else 0)
    m = Mesh(); blade(m, 1, .305, .245, .085, .955, .105); blade(m, -1, .165, .125, .055, .955, .070, 9); m.build('斧_刃', ['鋼', '刃白'], '戰斧', sharp=22); m = Mesh()
    for x in (1, -1):  # 刃面的紅色戰紋與中央寶石
        for P in ([(-.060, 1.000), (-.120, 1.020), (-.170, 1.075), (-.190, 1.125)], [(-.060, .910), (-.120, .890), (-.170, .835), (-.190, .785)], [(-.060, .955), (-.110, .955), (-.160, .955), (-.200, .955)]): C, _ = spline([(0, *p) for p in P], 7); w = [.0075, .0085, .0085, .0075, .006, .004, .0008]; m.grid([[V(x*(float(pc([.02, .11, .22, .30], [.0190, .0152, .0124, .001], -q[1]))+h), q[1]+(k*w[i] if abs(P[-1][1]-.955) > .01 else 0), q[2]+(k*w[i]*.6 if abs(P[-1][1]-.955) > .01 else k*w[i])) for k, h in ((-1, -.001), (0, .0030), (1, -.001))] for i, q in enumerate(C)])
        m.grid([[(x*h, y*k, .955+z*k) for y, z in ((0, .034), (.022, 0), (0, -.034), (-.022, 0))] for k, h in ((1, .030), (.9, .042), (.2, .050))], wrap=True, ends=(False, True))
    m.build('斧_戰紋', ['戰紅'], '戰斧', core=lambda p: V(0, p[1], p[2]), sharp=25)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """頭髮與臉一起縮放；長髮、單辮與鬢髮在下巴以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            free = any(q in o.name for q in ('長髮', '單辮', '側面', '辮環'))
            for v in o.data.vertices: w = float(smooth(fade-.16, fade, v.co[2])) if free else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]
def show():
    """只給看圖用：手臂張開，戰斧直立握在右手。存檔之後才做，不影響正式模型"""
    M.spread(14); q = math.radians(14); h = V(-.15-.03*math.cos(q)-.485*math.sin(q), 0, .002)
    for o in list(bpy.data.collections['戰斧'].objects): k = o.copy(); k.data = o.data.copy(); collection('手臂').objects.link(k); P = to_game(np.array([v.co[:] for v in k.data.vertices])); G = np.stack([P[:, 1], P[:, 2]+.40, P[:, 0]], -1)+h; k.data.vertices.foreach_set('co', to_bl(G).ravel()); k.data.update()

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '蕾雅骨架'
    for f in (lambda: L.face(data), hair, crown, lambda: borrow(L.torso, '頸'), suit, cuirass, corset, gorget, pauldrons, arms, waist, tassets, banners, legs, axe): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '戰斧'))
    if '--no-paint' not in sys.argv: sys.path.insert(0, _d); import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/leia.blend', compress=True); show()
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '戰斧'), ('sword', lambda g: g == '戰斧')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
