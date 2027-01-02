"""深淵・娜塔 正式版。執行：python3 nata.py <遊戲資料.json> <輸出資料夾>
共用阿爾的建模工具、莉絲的女性體型與臉、艾米的瀏海束、蕾雅的甲片；座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy', 'leia')]
from bl import *
import alder as A, lise as L, amy as M, leia as R  # 匯入 leia 時手臂已加粗 1.07
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, grade, fall, H, wisp, C0
from amy import borrow, strip, bang, cut, drop
COLORS.update(皮膚=0xffe9e0, 頭髮=0x2b4796, 深甲=0x222f56, 藍甲=0x2f5cb4, 銀藍=0xb4cdf0, 內裡=0x161d38, 手套=0x1b2444, 襪=0x1c2647, 鞋底=0x10152a, 晶光=0x4fe3ff, 珍珠=0xf0f4ff, 觸手=0x3f7fe0, 薄膜=0x6fb4f4, 刃白=0xdcf3ff, 刀身=0x2a4a98)
A.SWATCH[:] = [linear(h) for h in (0x131d4a, 0x1c2e6a, 0x294691, 0x4270c4)]
L.EYE.update(top=0x12205e, mid=0x2c6fd8, low=0x8ff4ff, rim=0x0e1a4a, pupil=0x0a1440, glow=0xd8fbff)
HEAD, LIFT, VOL = .995, .000, .48  # 使用者：臉可以大一點（原本 .915）
TENT = [(0, 0x1d2950), (.35, 0x2a4f9f), (.72, 0x3f92e4), (1, 0x7ff0ff)]
BELL = [(0, 0x1b2547), (.50, 0x22356a), (.82, 0x2f5ca8), (1, 0x4a9ada)]
TAIL = [(0, 0x1c2e6a), (.35, 0x274288), (.68, 0x3a6fcb), (.88, 0x55b0ec), (1, 0x93f2ff)]
armcore = R.armcore
def drop(m, c, u, r, up=V(0, 1, 0), mat=0, flat=.55):
    """水滴寶石：六邊，面數少"""
    u = norm(u); s_ = norm(np.cross(up, u)); v = np.cross(u, s_); K = [(0, 2.0), (.62, .62), (1, -.25), (.62, -.92), (-.62, -.92), (-1, -.25), (-.62, .62)]
    return m.grid([[c+(s_*x+v*y*(1 if k > .5 else .6))*r*k+u*h*r for x, y in K] for k, h in ((1, -.35), (1, flat*.3), (.5, flat))], wrap=True, ends=(False, True), mat=mat)
def remat(name, *mats): R.remat(name, *mats)

# ── 上身：深海黑甲 ──
def suit(): Mesh().grid([[around(a, y, .004) for a in AZ(18)] for y in (.985, 1.02, 1.10, 1.17, 1.215, 1.25, 1.28, 1.31, 1.34)], wrap=True).build('貼身衣', ['內裡'], '服裝', core=axis, half=True, sharp=0)
def cuirass():
    """胸甲：上緣心形，下緣貝殼弧；中央一道稜線"""
    N = 28; c = math.cos
    hi = lambda a: 1.262+.034*abs(math.sin(a))**1.5-.030*max(0, c(a))**14-.012*max(0, -c(a))**4; lo = lambda a: 1.142-.020*max(0, c(a))**6
    def row(t, g, dy=0): return [around(a, lerp(lo(a), hi(a), t)+dy, g+.0035*math.exp(-(math.sin(a)/.10)**2)*(c(a) > 0)) for a in AZ(N)]
    m = Mesh(); m.grid([row(0, .004), row(0, .0250), row(.16, .0270), row(.38, .0290), row(.60, .0290), row(.80, .0265), row(1, .0225), row(1, .004)], wrap=True); m.build('胸甲', ['深甲'], '服裝', core=axis, half=True, sharp=42)
    m = Mesh()
    for t, g in ((0, .0250), (1, .0225)): m.grid([row(t, g-.005, -.0080), row(t, g+.0050, -.0065), row(t, g+.0055, .0060), row(t, g-.005, .0075)], wrap=True)
    m.build('胸甲銀邊', ['銀藍'], '服裝', core=axis, half=True, sharp=40)
    c0 = V(0, 1.232, float(on(0, 1.232, .0290)[2])+.003); m = Mesh(); drop(m, c0+V(0, -.002, -.001), (0, .05, 1), .0300, flat=.28); m.build('晶石座', ['銀藍'], '服裝', sharp=25); m = Mesh(); drop(m, c0+V(0, -.002, .005), (0, .05, 1), .0215, flat=.60); m.build('深海晶石', ['晶光'], '服裝', sharp=22)
def corset():
    """束腰：三道往下疊的弧形甲片，像魚鱗"""
    N = 18; m = Mesh(); e = Mesh(); dip = lambda a: -.013*abs(math.cos(a*2))**2*(math.cos(a) > -2)-.010*max(0, math.cos(a))**5
    for k, (y0, y1) in enumerate(((1.008, 1.066), (1.052, 1.110), (1.096, 1.160))):
        P = lambda y, g: [around(a, y+dip(a), g) for a in AZ(N)]
        m.grid([P(y0, .003), P(y0, .0185), P(lerp(y0, y1, .5), .0165), P(y1, .0135), P(y1, .001)], wrap=True, mat=k % 2); e.grid([P(y0-.0034, .014), P(y0-.0030, .0215), P(y0+.0030, .0215), P(y0+.0034, .014)], wrap=True)
    m.build('束腰甲', ['深甲', '藍甲'], '腰', core=axis, half=True, sharp=38); e.build('束腰銀線', ['銀藍'], '腰', core=axis, half=True, sharp=40)
def collar():
    """黑布高領，外圍一圈厚鋼護頸"""
    Q = lambda y, r, dy=0: [V(math.sin(a)*r*1.04, y+dy*max(0, math.cos(a))**2, math.cos(a)*r*.96-.006) for a in AZ(18)]
    Mesh().grid([Q(1.300, .088), Q(1.332, .066), Q(1.352, .054), Q(1.380, .0495), Q(1.396, .0510), Q(1.397, .046)], wrap=True).build('高領', ['內裡'], '服裝', core=axis, half=True, sharp=45)
    m = Mesh(); m.grid([Q(1.382, .0485), Q(1.3825, .0545), Q(1.392, .0545), Q(1.3925, .0485)], wrap=True); m.build('頸環', ['銀藍'], '服裝', core=axis, half=True, sharp=40); m = Mesh(); drop(m, V(0, 1.352, .0665), (0, .25, 1), .0125, flat=.6); m.build('頸環晶', ['晶光'], '服裝', sharp=22)
def gorget():
    Q = lambda y, r, dy=0: [V(math.sin(a)*r*1.04, y+dy*max(0, math.cos(a))**2, math.cos(a)*r*.96-.006) for a in AZ(18)]
    m = Mesh(); m.grid([Q(1.296, .100, -.014), Q(1.300, .108, -.016), Q(1.326, .094, -.014), Q(1.348, .0745, -.010), Q(1.366, .0720, -.008), Q(1.366, .064, -.008)], wrap=True); m.build('護頸', ['深甲'], '服裝', core=axis, half=True, sharp=40)
    m = Mesh(); m.grid([Q(1.360, .068, -.008), Q(1.3605, .0765, -.008), Q(1.3705, .0765, -.008), Q(1.371, .066, -.008)], wrap=True); m.build('護頸銀邊', ['銀藍'], '服裝', core=axis, half=True, sharp=40)
# ── 肩甲：水母傘 ──
def bell_at(s, c, tilt, size, e, r, dy=0., a=0., wave=0., n=6):
    q = math.radians(tilt); e = math.radians(e); k = math.cos(e)*r*(1+wave*math.cos(n*a)); p = V(math.cos(a)*k*size[0]*(1 if math.cos(a) > -.2 else .82), math.sin(e)*size[1]*r+dy-wave*.05*(1-math.cos(n*a)), math.sin(a)*k*size[2])
    return V((p[0]*math.cos(q)-p[1]*math.sin(q))*s, p[0]*math.sin(q)+p[1]*math.cos(q), p[2])+c*V(s, 1, 1)
def pauldrons():
    """圓圓的傘頂、波浪下緣，底下垂著發光的短觸手與珍珠"""
    c, tilt, size, N = V(.178, 1.278, -.004), -17, (.120, .112, .122), 18; B = lambda e, r, dy=0., w=0.: [bell_at(1, c, tilt, size, e, r, dy, a, w) for a in AZ(N)]; K = lambda p: V(.158*np.sign(p[0]), 1.255, 0)
    rows = [B(88, 1), B(62, 1), B(36, 1), B(10, 1.02, 0, .02), B(-14, 1.12, -.016, .08)]; m = Mesh(); m.grid(rows, wrap=True, ends=(True, False)); m.tint(np.repeat(grade(BELL, np.linspace(0, 1, len(rows))), N, 0)); m.build('水母肩甲', ['深甲'], '肩', mirror=True, core=K, sharp=0, tint=True, solid=(.006, -1, 0, 0), even=False); cut('水母肩甲')
    lc = V(.176, 1.262, -.004); lz = (.098, .100, .104); D = lambda e, r, dy=0.: [bell_at(1, lc, tilt, lz, e, r, dy-.020*max(0, math.cos(a))**3, a) for a in AZ(N)]; m = Mesh(); m.grid([D(0, .98), D(-14, 1.08, -.010), D(-30, 1.20, -.022), D(-31, 1.13, -.022)], wrap=True); m.build('肩甲下片', ['深甲'], '肩', mirror=True, core=K, sharp=40)
    m = Mesh(); m.grid([D(-28, 1.16, -.018), D(-28, 1.235, -.018), D(-31, 1.245, -.028), D(-32, 1.16, -.030)], wrap=True); m.build('肩甲下片銀邊', ['銀藍'], '肩', mirror=True, core=K, sharp=40)
    m = Mesh(); m.grid([B(-11, 1.10, -.010, .08), B(-11, 1.170, -.011, .08), B(-16, 1.185, -.024, .08), B(-17, 1.11, -.028, .08)], wrap=True); m.build('肩甲銀邊', ['銀藍'], '肩', mirror=True, core=K, sharp=40)
    m = Mesh()
    for i in range(6): a = TAU*i/6; strip(m, [bell_at(1, c, tilt, size, e, r+.012, dy, a, w) for e, r, dy, w in ((84, 1, 0, 0), (50, 1, 0, 0), (15, 1.02, 0, .02), (-12, 1.11, -.014, .08))], .0060, .0048, lambda p: p-c, n=4)
    m.build('肩甲脊', ['薄膜'], '肩', mirror=True, sharp=30)
    c1 = bell_at(1, c, tilt, size, 89, 1.03); u = norm(c1-c); m = Mesh(); m.grid([ring(c1+u*h, norm(np.cross(u, (0, 0, 1))), (0, 0, 1), r, r, n=8) for h, r in ((-.004, .016), (.004, .0155), (.013, .009), (.016, .001))], wrap=True, ends=(False, True)); m.build('肩甲晶', ['晶光'], '肩', mirror=True, sharp=25)
# ── 手臂：露出上臂，長手套、魚鰭護臂 ──
def arms():
    borrow(L.arms, '手臂', '手'); remat('手', '手套'); A14 = AZ(14); tip = lambda a: .046*max(0, math.cos(a))**4
    Mesh().grid([arm_ring(y, .003, 12) for y in (.872, .90, .94, 1.0, 1.04, 1.075, 1.11)]+[arm_ring(1.124, .004, 12), arm_ring(1.124, -.001, 12)], wrap=True).build('長手套', ['內裡'], '手臂', mirror=True, sharp=40, core=armcore);
    def G(y, g, k=0): q = arm_ring(y, g, 14); q[:, 1] += [k*tip(a) for a in A14]; return q
    m = Mesh(); m.grid([G(.886, .004), G(.8865, .0270), G(.915, .0250), G(.955, .0265), G(1.0, .0290), G(1.030, .0335, .5), G(1.058, .0400, 1), G(1.058, .012, 1)], wrap=True, mat=lambda r, c: 1 if r >= 5 else 0); m.build('護臂', ['深甲', '藍甲'], '手臂', mirror=True, sharp=38, core=armcore); m = Mesh()
    for y, g, k in ((.889, .0270, 0), (1.056, .0400, 1)): m.grid([G(y-.0065, g-.007, k), G(y-.006, g+.0045, k), G(y+.006, g+.0045, k), G(y+.0065, g-.007, k)], wrap=True)
    m.build('護臂銀邊', ['銀藍'], '手臂', mirror=True, sharp=40, core=armcore)
    m = Mesh(); x = lambda y: float(pc([.85, .90, .95, 1.02, 1.06], [.179, .177, .170, .161, .157], y)); drop(m, V(x(.965)+.0655, .966, .002), (1, .1, 0), .0165); m.build('護臂晶', ['晶光'], '手臂', mirror=True, sharp=22)
# ── 腰 ──
def waist():
    N = 24; m = Mesh(); m.grid(hoop([(.952, .003), (.9525, .0250), (.962, .0280), (.996, .0265), (1.004, .0235), (1.0045, .003)], N), wrap=True); m.build('腰帶', ['藍甲'], '腰', core=axis, half=True, sharp=40); m = Mesh()
    for y in (.9540, 1.0030): m.grid(hoop([(y-.0045, .016), (y-.004, .0310 if y < .98 else .0285), (y+.004, .0310 if y < .98 else .0285), (y+.0045, .016)], N), wrap=True)
    m.build('腰帶銀邊', ['銀藍'], '腰', core=axis, half=True, sharp=40); c = V(0, .972, float(on(0, .972, .0280)[2])+.003); m = Mesh(); drop(m, c, (0, .05, 1), .0310, flat=.28); m.build('腰晶座', ['銀藍'], '腰', sharp=25); m = Mesh(); drop(m, c+V(0, 0, .006), (0, .05, 1), .0215, flat=.6); m.build('腰晶', ['晶光'], '腰', sharp=22); borrow(L.legs, '短褲_骨盆'); remat('短褲_骨盆', '內裡')
def skirt():
    """水母傘裙：短而蓬、下緣波浪；底下是一圈長短不一、末端捲起的觸手裙片"""
    N = 40; T = np.array([0, .18, .45, .74, 1]); W = 8; B = lambda a, t: M.bell(a, t, .0120, W, .104, .962, .822, r0=.022)+V(0, -.012*t**3*(.5+.5*math.cos(W*a)), 0)
    m = Mesh(); m.grid([[B(a, t) for a in AZ(N)] for t in T], wrap=True); m.tint(np.repeat(grade(BELL, T), N, 0)); m.build('傘裙', ['深甲', '內裡'], '裙', core=axis, sharp=0, solid=(.006, -1, 1, 0), even=False, tint=True); cut('傘裙')
    m = Mesh(); u = lambda a: norm(V(math.sin(a), 0, math.cos(a))); m.grid([[B(a, t)+u(a)*h+V(0, y, 0) for a in AZ(N)] for t, h, y in ((.91, .0005, 0), (.915, .0060, 0), (1, .0065, 0), (1, .0050, -.008), (1, -.005, -.006))], wrap=True); m.build('傘裙銀邊', ['銀藍'], '裙', core=axis, sharp=40); m = Mesh()
    for i in range(W): a = TAU*i/W; strip(m, [B(a, t)+u(a)*.0025 for t in (.04, .5, .98)], .0060, .0050, lambda p: V(p[0], .05, p[2]), n=3)
    m.build('傘裙脊', ['薄膜'], '裙', sharp=30)
    def tentacle(az, Ln, w, ph, out_, n=9):
        """扁的觸手：寬處在上段，往下收細、左右擺動，末端往外捲"""
        a0 = math.radians(az); rows = []; t = np.linspace(0, 1, n)
        o = u(a0); s_ = np.cross((0, 1, 0), o); base = B(a0, .62)-o*.016; P = []
        for k in t: P.append(base+V(0, -Ln*(k-.06*max(0, k-.86)**1*6), 0)+o*(.030*k+out_*k**1.6+.05*max(0, k-.72)**1.5*4)+s_*(.016*math.sin(k*5.2+ph)*k))
        P = np.array(P); Tn = norm(np.gradient(P, axis=0))
        for p, d, k in zip(P, Tn, t): ww = w*(.72+.28*math.sin(min(1, k/.35)*math.pi/2))*(1-k**2.2)+.0022; nn = norm(np.cross(s_, d)); nn = nn*np.sign(nn@o); rows.append([p-s_*ww, p-s_*ww*.5+nn*.0045, p+nn*.0075*(1-.5*k), p+s_*ww*.5+nn*.0045, p+s_*ww])
        return rows, o
    m, g = Mesh(), Mesh(); t13 = np.linspace(0, 1, 9)
    for az, Ln, w, out_ in ((48, .31, .036, .060), (92, .43, .041, .085), (136, .54, .043, .090), (180, .48, .043, .075), (224, .54, .043, .090), (268, .43, .041, .085), (312, .31, .036, .060)):
        rows, o = tentacle(az, Ln, w, math.radians(az)*2.0, out_); m.grid(rows); m.tint(np.repeat(grade(TENT, t13), 5, 0)); Q = np.array([r[2] for r in rows])[1:-1]+o*.0022; sid = np.cross((0, 1, 0), o); ww = np.linspace(.0042, .0010, len(Q)); g.grid([[q-sid*b-o*.001, q+o*.0026, q+sid*b-o*.001] for q, b in zip(Q, ww)])
    m.build('觸手裙片', ['觸手'], '裙', core=axis, sharp=0, solid=(.0034, -1, 0, 0), even=False, tint=True); cut('觸手裙片'); g.build('觸手光脈', ['晶光'], '裙', core=axis, sharp=0)
# ── 腿：大腿露一截，長襪、膝甲、尖頭鐵靴 ──
def legs():
    borrow(L.legs, '大腿'); top = .735; m = Mesh(); m.grid([leg_ring(y, .0020) for y in (.42, .47, .53, .60, .67, top)], wrap=True); m.build('過膝襪', ['襪'], '腿', mirror=True, sharp=0, core=legcore); m = Mesh(); m.grid([leg_ring(top+d, g) for d, g in ((-.018, .002), (-.0175, .0062), (.002, .0072), (.005, .0055), (.005, .000))], wrap=True); m.build('襪口', ['銀藍'], '腿', mirror=True, sharp=40, core=legcore)
    borrow(R.legs, '靴筒', '脛甲', '脛甲紅紋', '膝甲', '鐵靴', '鞋底')
    for a, b, mats in (('靴筒', '靴筒', ['內裡']), ('脛甲', '脛甲', ['深甲']), ('脛甲紅紋', '脛甲藍紋', ['藍甲']), ('膝甲', '膝甲', ['深甲']), ('鐵靴', '鐵靴', ['內裡', '深甲']), ('鞋底', '鞋底', ['鞋底'])): remat(a, *mats); bpy.data.objects[a].name = b
    for n_, k, kz in (('靴筒', 1.13, 1.10), ('脛甲', 1.20, 1.16), ('脛甲藍紋', 1.20, 1.17), ('膝甲', 1.16, 1.14), ('鐵靴', 1.15, 1.08), ('鞋底', 1.13, 1.07)):  # 使用者：盔甲要壯一點
        for v in bpy.data.objects[n_].data.vertices: cx = float(lx(v.co[2])); v.co[0] = cx+.003+(v.co[0]-cx)*k; v.co[1] *= lerp(kz, 1, float(smooth(.50, .60, v.co[2])))
    m = Mesh(); wv = lambda a: .010*math.cos(a*3); m.grid([[on_leg(a, y+wv(a), g) for a in AZ(16)] for y, g in ((.396, .010), (.3965, .0330), (.421, .0365), (.4215, .010))], wrap=True); m.grid([leg_ring(.112+d, g, 12) for d, g in ((-.010, .004), (-.0095, .0235), (.0095, .0235), (.010, .004))], wrap=True); m.build('靴銀邊', ['銀藍'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); drop(m, on_leg(0, .474, .038), (0, .15, 1), .0165); m.build('膝晶', ['晶光'], '腿', mirror=True, sharp=22)

# ── 頭髮：平齊厚瀏海、姬髮式側髮、及膝雙馬尾 ──
TIE = V(.118, 1.520, -.066)
def hair():
    A.VOL = VOL; HUB = A.HUB; done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], '頭髮', core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, sharp=0, tint=True)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -26, float(smooth(46, 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    m = Mesh()  # 後腦：由中央分線往兩側、往上梳進髮圈；頸後的髮際也是順著往上收
    for s in (1, -1):
        for i, (e0, am, em, w) in enumerate(((84, 128, 50, .040), (66, 140, 40, .040), (46, 148, 28, .039), (26, 152, 15, .038), (6, 152, 1, .037), (-14, 149, -12, .035), (-33, 142, -24, .032))): wisp(m, [H(183*s, e0+2, 1.06), H(170*s, e0, 1.27), H(am*s, em, 1.325), H((am*.55+112*.45)*s, em*.55+5, 1.33), TIE*V(s, 1, 1)+V(-.004*s, 0, -.004)], w, n=7, thick=.36, belly=.45, base=.50, sharp=2.6, dark=(.02, .10)[i % 2])
        for i, (a, e, w) in enumerate(((118, 84, .038), (98, 80, .036))): wisp(m, fall((a*s, e), (a*.98*s, 12), 1.22, R=1.33, k0=1.30, wind=0)+[TIE*V(s, 1, 1)+V(-.004*s, .002, .002)], w, n=7, thick=.36, belly=.42, base=.45, sharp=2.6, dark=(.12, .04)[i])
    done(m, '髮_後腦', (HUB, .6)); top = lambda a: (a*.72, 85-abs(a)*.08)
    m = Mesh()  # 瀏海底層：較深，從縫裡露出來當厚度
    for a, e in ((-52, 4), (-37, 4), (-22, 4), (-7, 4), (8, 4), (23, 4), (38, 4), (53, 4)): bang(m, a, e-2.5, .032, top(a), r=1.17, R=1.28, dark=.22, thick=.34, n=6, k0=1.18, sharp=9)
    done(m, '髮_瀏海底'); m = Mesh()  # 瀏海上層：平齊，末端圓鈍，只用前後深淺交疊出層次
    for k, (a, e, w, bd) in enumerate(((-56, 1, .036, -.04), (-37, 1, .038, -.02), (-18, 2, .037, -.01), (1, 1, .038, .01), (20, 2, .037, .01), (39, 1, .038, .02), (57, 1, .036, .04))): bang(m, a, e, w, top(a), r=1.225+.024*(k % 2), R=1.335+.036*(k % 2), bend=bd, thick=.58, sharp=20, belly=.60, n=11, dark=(.06, .0)[k % 2])
    for a, e, w, rt in ((-28, 0, .0150, (-18, 74)), (10, 0, .0150, (8, 74)), (48, 0, .0145, (34, 72))): bang(m, a, e, w, rt, r=1.275, R=1.400, n=9, thick=.60, belly=.58, sharp=6.0, base=.12, dark=-.08)
    done(m, '髮_瀏海', (HUB+V(0, .01, 0), .12)); m = Mesh()  # 姬髮式：臉旁到下巴的平剪側髮，前後兩層
    for s in (1, -1):
        bang(m, 90*s, -24, .038, (76*s, 82), r=1.20, R=1.315, bend=.02*s, n=11, sharp=3.0, belly=.55, dark=.14)
        for a0, x1, z1, y1, w, dk in ((82, .124, .022, 1.412, .030, .08), (72, .120, .048, 1.396, .029, .0)): wisp(m, fall((a0*.8*s, 80), (a0*s, -30), 1.34, R=1.40, k0=1.30, wind=0)+[V(x1*s, 1.440, z1), V((x1-.006)*s, y1, z1+.004)], w, n=12, thick=.44, belly=.55, base=.34, sharp=24, dark=dk)
    done(m, '髮_側面', (HUB, .45)); m = Mesh()  # 及膝雙馬尾：大波浪，往下變亮，末端像發光的觸手
    for s in (1, -1):
        for dx, dz, y1, w, ph, dk in ((.000, .000, .600, .054, .0, .0), (.030, .012, .700, .036, .7, .08), (-.016, -.026, .660, .040, -.6, .05), (.012, -.016, .540, .028, .3, -.08)):
            P = [V((TIE[0]-.004)*s, 1.524, -.064), V((.150+dx*.6)*s, 1.470, -.084+dz*.6)]
            for k in np.linspace(.10, 1, 8): y = lerp(1.455, y1, k); P.append(V((.168+dx+.036*min(1, k*1.5)+.034*math.sin(k*9.2+ph)*k**.6+.030*max(0, k-.8)*3)*s, y, -.098+dz-.016*math.sin(k*3)+.012*math.sin(k*7+ph)+.05*max(0, k-.75)))
            wisp(m, P, w, n=17, thick=.54, belly=.30, base=.34, sharp=1.9, dark=dk); m.tint(np.repeat(grade(TAIL, np.linspace(.05, 1, 17)), len(A.LOCK), 0))
    done(m, '髮_馬尾', None)
def ornaments():
    """髮圈是扇貝與珍珠；頭頂垂下一盞鮟鱇魚的小燈"""
    shell, pearl = Mesh(), Mesh()
    for s in (1, -1):
        c = TIE*V(s, 1, 1)+V(.010*s, .004, .006); u = norm(V(.80*s, .30, .55)); v = norm(V(0, 1, 0)-u*u[1]); k = np.cross(v, u); rows = []
        for r, h in ((.10, .010), (.45, .017), (.85, .012), (1, .002), (1, -.006)): rows.append([c+(k*math.sin(q)*r+v*math.cos(q)*r)*.040*(1+.07*math.cos(q*9)*r)+v*.008+u*(h+.0022*math.cos(q*9)*r) for q in np.linspace(-2.1, 2.1, 19)])
        shell.grid(rows); pc_ = c-v*.006+u*.016; pearl.grid([ring(pc_+u*h*.0115, k, v, r*.0115, r*.0115, n=8) for h, r in ((-.6, .8), (0, 1), (.6, .8), (.95, .3))], wrap=True, ends=(False, True))
    shell.build('扇貝', ['銀藍'], '髮飾', sharp=0, core=lambda p: C0); pearl.build('珍珠', ['珍珠'], '髮飾', sharp=0)
    P = [H(20, 74, 1.20), H(22, 66, 1.85), V(.056, 1.778, .104), V(.078, 1.750, .152), V(.085, 1.708, .166)]; m = Mesh(); m.grid(tube(P, lambda t: (.0062*(1-.55*t), .0062*(1-.55*t)), (1, 0, 0), CIRCLE(5), 8), wrap=True, ends=(True, True)); m.build('燈柄', ['藍甲'], '髮飾', sharp=0); e = P[-1]
    m = Mesh(); m.grid([ring(e+V(0, h, 0), (1, 0, 0), (0, 0, 1), r, r, n=8) for h, r in ((.006, .004), (.004, .010), (-.005, .011), (-.007, .006))], wrap=True, ends=(True, True)); m.build('燈帽', ['銀藍'], '髮飾', sharp=40); m = Mesh(); m.grid([ring(e+V(0, h, 0), (1, 0, 0), (0, 0, 1), r, r, n=10) for h, r in ((-.004, .008), (-.012, .0165), (-.024, .0190), (-.036, .0140), (-.046, .0045))], wrap=True, ends=(True, True)); m.build('小燈', ['晶光'], '髮飾', sharp=0)

# ── 深淵大劍 ──
def sword():
    """握把中心為原點，刃尖朝 +Z（到 1.60），刃口朝 -Y；彎弧與長度和遊戲原本相同"""
    bend = lambda z: .12*max(0, (z-.2)/1.4)**2.2; Z = np.array([.205, .26, .34, .46, .60, .76, .92, 1.08, 1.22, 1.34, 1.44, 1.53, 1.60])
    edge = pc([.2, .30, .50, .80, 1.10, 1.30, 1.44, 1.53, 1.60], [.050, .080, .074, .088, .104, .108, .088, .052, .002], Z); back = pc([.2, .30, .50, .80, 1.10, 1.30, 1.44, 1.53, 1.60], [.046, .058, .052, .050, .052, .054, .050, .034, .002], Z); rows = []
    for z, e, b in zip(Z, edge, back): d = .0200*(1-.40*(z-.2)/1.4)*(1 if z < 1.5 else .6 if z < 1.58 else .1); y = bend(z); rows.append([(0, y+b, z), (d*.7, y+b*.86, z), (d, y+b*.30, z), (d*.92, y-e*.42, z), (d*.35, y-e*.76, z), (0, y-e, z), (-d*.35, y-e*.76, z), (-d*.92, y-e*.42, z), (-d, y+b*.30, z), (-d*.7, y+b*.86, z)])
    m = Mesh(); m.grid(rows, wrap=True, ends=(True, True), mat=lambda r, c: 1 if c in (3, 4, 5, 6) else 2 if c in (0, 9) else 0); m.build('劍_刀身', ['刀身', '刃白', '銀藍'], '劍', sharp=20)
    th = lambda z: .0200*(1-.40*(z-.2)/1.4)+.0006; m = Mesh()
    for q in (1, -1):  # 刀身中央的光脈與三道浪
        m.grid([[(q*(th(z)-.002), bend(z)+.004-w, z), (q*(th(z)+.0032), bend(z)+.004, z), (q*(th(z)-.002), bend(z)+.004+w, z)] for z, w in zip(np.linspace(.30, 1.36, 12), np.linspace(.0095, .0012, 12))])
    m.build('劍_光脈', ['晶光'], '劍', core=lambda p: V(0, p[1], p[2]), sharp=0); m = Mesh()
    for s in (1, -1):  # 護手：兩片往刃尖彎的魚鰭爪
        for P, w in (([(0, .020*s, .185), (0, .075*s, .182), (0, .128*s, .205), (0, .150*s, .262), (0, .140*s, .330)], .0230), ([(0, .018*s, .165), (0, .058*s, .140), (0, .092*s, .138), (0, .118*s, .156)], .0150)): m.grid(tube(P, lambda t, w=w: (w*(1-.9*t**1.6), w*.62*(1-.9*t**1.6)), (1, 0, 0), [(1, 0), (.45, .8), (-.45, .8), (-1, 0), (-.45, -.8), (.45, -.8)], 10), wrap=True, ends=(True, True))
    m.grid([[V(x*w, y*w*1.35, z) for x, y in [(math.cos(a), math.sin(a)) for a in AZ(8)]] for z, w in ((.150, .018), (.162, .030), (.205, .032), (.225, .022))], wrap=True, ends=(True, True)); m.build('劍_護手', ['銀藍'], '劍', sharp=30)
    m = Mesh()
    for q in (1, -1): drop(m, V(q*.030, 0, .182), (q, 0, 0), .0190, up=V(0, 0, 1), flat=.6)
    drop(m, V(0, 0, -.318), (0, -1, 0), .0150, up=V(0, 0, -1), flat=1.0); drop(m, V(0, 0, -.318), (0, 1, 0), .0150, up=V(0, 0, -1), flat=1.0); m.build('劍_晶石', ['晶光'], '劍', sharp=22)
    m = Mesh(); zz = np.linspace(-.280, .155, 24); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0178+(.0012 if i % 2 else -.0008), .0168+(.0012 if i % 2 else -.0008), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('劍_握把', ['手套'], '劍', sharp=25); m = Mesh()
    for z, r in ((-.285, .026), (-.070, .0225), (.140, .0235)): m.grid([ring((0, 0, z+d), (0, 1, 0), (1, 0, 0), k, k*.95, n=8) for d, k in ((-.012, .016), (-.011, r), (.009, r), (.010, .016))], wrap=True)
    m.build('劍_箍', ['銀藍'], '劍', sharp=35)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """頭髮與臉一起縮小；馬尾在髮圈以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            tail = '馬尾' in o.name
            for v in o.data.vertices: w = float(smooth(fade-.16, fade, v.co[2])) if tail else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]
def show():
    """只給看圖用：手臂張開。存檔之後才做，不影響正式模型"""
    M.spread(14)

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '娜塔骨架'
    for f in (lambda: L.face(data), hair, ornaments, lambda: borrow(L.torso, '頸'), suit, cuirass, corset, collar, gorget, pauldrons, arms, waist, skirt, legs, sword): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '劍'))
    if '--no-paint' not in sys.argv: sys.path.insert(0, _d); import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/nata.blend', compress=True); show()
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '劍'), ('sword', lambda g: g == '劍')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
