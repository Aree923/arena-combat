"""幻風・莉絲 正式版。執行：python3 lise.py <遊戲資料.json> <輸出資料夾>
和阿爾共用建模工具（../alder/bl.py）與頭髮、手、額頭的做法；座標直接寫成品尺寸，不再另外套比例。"""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
from bl import *
import alder as A

WARP.clear()
COLORS.update(皮膚=0xffe6d8, 頭髮=0x8fdccb, 黑綠=0x1d2c30, 內裡=0x141d20, 翠綠=0x1f8a78, 淺翠=0x6fd3bd, 銀白=0xf1f6f2, 風晶=0x8dffe0, 手套=0x1a2629, 褲襪=0x22343a, 靴子=0x21343a, 鞋底=0x10181a, 薄紗=0xbdf3e2, 紗領=0xe3f7ee, 銀刃=0xe2eeea, 暗銀=0x9cbcb4, 淡金=0xd9c38a)
A.SWATCH[:] = [linear(h) for h in (0x3d958c, 0x6cc4b5, 0xa3e6d5, 0xe2fbf2)]  # 髮根 → 髮尾
HEAD, LIFT = .875, -.004
INK_ = lambda h: linear(h)
def grade(stops, t):
    """沿長度的漸層。stops：[(位置, 色碼)…]"""
    k = np.array([q[0] for q in stops]); C = np.array([linear(q[1]) for q in stops]); t = np.asarray(t, float); return np.stack([np.interp(t, k, C[:, i]) for i in range(3)], -1)
CLOTH = [(0, 0x1f3a3c), (.30, 0x23706a), (.62, 0x46b8a4), (.85, 0x8fe3cf), (1, 0xd6faee)]  # 裙片：由黑綠漸層到薄荷
PALE = [(0, 0x7fd6c2), (.5, 0xc4f2e4), (1, 0xf6fdf9)]
mirror1 = lambda P: P*V(-1, 1, 1)

# ── 軀幹：女性體型，腰細、胯寬、胸前微起伏 ──
SUIT = [(.80, .062, .050, .068), (.83, .108, .074, .101), (.865, .1180, .079, .109), (.90, .1175, .079, .108), (.94, .107, .074, .094), (.98, .0895, .068, .076), (1.02, .0755, .062, .063), (1.055, .0705, .059, .058), (1.09, .074, .062, .060), (1.13, .083, .070, .066), (1.17, .092, .083, .072), (1.205, .0985, .091, .0755), (1.235, .1015, .091, .077), (1.265, .1020, .082, .0765), (1.295, .0950, .066, .072), (1.320, .0800, .055, .064), (1.342, .0590, .047, .055), (1.36, .046, .043, .048)]
_S = np.array(SUIT); girth = lambda y: [pc(_S[:, 0], _S[:, i], y) for i in (1, 2, 3)]
def bust(x, y): x, y = np.asarray(x, float), np.asarray(y, float); g = np.exp(-((y-1.212)/.040)**2); return g*(.0150*(np.exp(-((np.abs(x)-.043)/.030)**2))-.0035*np.exp(-(x/.016)**2))
def on(x, y, off=0.0, back=False):
    rx, f, b = girth(y); rx, d = rx+off, (b if back else f)+off; z = d*np.sqrt(np.maximum(1e-4, 1-np.minimum(.9999, np.abs(np.asarray(x, float)/rx))**2.2)); z = -z if back else z+bust(x, y)
    return np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), z), -1)
def around(a, y, off=0.0):
    """a：0 為正前方，正值往左"""
    rx, f, b = girth(y); c, s = math.cos(a), math.sin(a); d = (f if c > 0 else b)+off; x, z = s*(rx+off), c*d; return V(x, y, z+(float(bust(x, y)) if c > 0 else 0))
AZ = lambda n: np.linspace(0, TAU, n, endpoint=False)
axis = lambda p: V(0, p[1], 0)
hoop = lambda ys, n, w=0: [[around(a, y if not callable(y) else y(a), g) for a in AZ(n)] for y, g in ys]
def torso():
    Mesh().grid(loft([(1.325, .046, .042, .046, 0, -.006), (1.36, .038, .037, .041, 0, -.007), (1.40, .0355, .0355, .0395, 0, -.008), (1.445, .038, .038, .048, 0, -.009), (1.475, .055, .040, .066, 0, -.010), (1.50, .066, .040, .080, 0, -.012)], 16), wrap=True).build('頸', ['皮膚'], '身體', core=axis, half=True, sharp=0)
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.005, 1.085, 2, .035, .014, 0, 1.0)-.05*bump(np.cos(a), 0, .14)*(np.sin(a) > 0)*bump(y, 1.05, .05)
    ys = [.945, .975, .995, 1.01, 1.022, 1.034, 1.046, 1.058, 1.070, 1.082, 1.105, 1.13]; Mesh().grid(A.crumple(loft([(y, *girth(y)) for y in ys], 20), fold), wrap=True).build('內衣', ['內裡'], '服裝', core=axis, half=True, sharp=0)
bump = A.bump

def jacket():
    """短上衣：下襬前高後低，左右斜襟；布料順著胸腰起皺"""
    hem = lambda a: 1.096-.018*max(0, -math.cos(a))-.012*max(0, math.cos(a))**6; N = 24; rows = []
    for t in (0, .05, .12, .20, .29, .38, .47, .56, .65, .74, .82, .89, .95, 1):
        row = []
        for a in AZ(N):
            y = lerp(hem(a), 1.352, t); c = math.cos(a); cr = float(A.sag(y, math.pi/2-a if math.sin(a) >= 0 else math.pi/2+a, 1.095, 1.185, 3, .045, .018, 0, .9))*(1 if c < .2 else .6); g = .0075+.0025*(1-t)+(.078*cr)-(.010 if c < 0 else 0)*bump(math.sin(a), 0, .16)*bump(y, 1.17, .06)
            row.append(around(a, y, g))
        rows.append(row)
    lip = [[p-V(*norm(p*V(1, 0, 1)))*.0065+V(0, .004, 0) for p in rows[0]]]; Mesh().grid(lip+rows, wrap=True).build('上衣', ['黑綠'], '服裝', core=axis, sharp=0)
    Mesh().grid([[around(a, hem(a)+dy, g) for a in AZ(N)] for dy, g in ((-.0045, .004), (-.005, .0125), (.0005, .0155), (.0065, .0150), (.0080, .010))], wrap=True).build('上衣_下緣', ['翠綠'], '服裝', core=axis, sharp=40)
    # 胸前：白色葉形嵌片，淡金滾邊，中央一道薄荷漸層
    ys = [1.100, 1.106, 1.122, 1.145, 1.17, 1.195, 1.22, 1.245, 1.27, 1.295, 1.318, 1.336, 1.342]; e = lambda y: pc([1.098, 1.14, 1.19, 1.235, 1.28, 1.32, 1.345], [.010, .024, .045, .060, .058, .044, .030], y); m = Mesh(); cols = [(-1, -.006), (-1, .0005), (-.90, .0022), (-.45, .0020), (0, .0020), (.45, .0020), (.90, .0022), (1, .0005), (1, -.006)]
    m.grid([[on(e(y)*w, y, .0105+h-(.007 if k in (0, len(ys)-1) else 0)) for w, h in cols] for k, y in enumerate(ys)], mat=lambda r, c: 1 if c in (0, 1, 6, 7) or r in (0, 11) else 0); m.build('胸前嵌片', ['銀白', '淡金'], '服裝', core=axis, half=True, sharp=35)
    m = Mesh(); yy = np.linspace(1.112, 1.296, 9); m.grid([[on(w*(.0165*math.sin(min(1, k/3.2)*math.pi/2)*(1-max(0, (k-3)/5)**1.6)+.0012), y, .0152+h) for w, h in ((-1, 0), (0, .0016), (1, 0))] for k, y in enumerate(yy)]); m.tint(np.repeat(grade([(0, 0x1d6f66), (1, 0x8fe6d0)], np.linspace(0, 1, 9)), 3, 0)); m.build('胸前葉紋', ['翠綠'], '服裝', core=axis, half=True, sharp=0, tint=True)
    # 背後的收腰線與一道翠綠中縫
    m = Mesh(); m.grid([[on(w*(1-.35*k), y, .0095+h, True) for w, h in ((-.009, -.004), (-.008, .003), (.008, .003), (.009, -.004))] for k, y in zip(np.linspace(0, 1, 7), np.linspace(1.082, 1.335, 7))]); m.build('背縫', ['翠綠'], '服裝', core=axis, sharp=40)

def collar():
    """高領：前方小缺口，上緣外翻；領前一顆風晶"""
    m = Mesh(); az = np.radians(np.linspace(13, 180, 12)); rows = []
    for t in (0, .3, .62, .88, 1):
        row = []
        for a in az:
            f = max(0, math.cos(a)); h = .062-.010*f**3; r = .0625-.0125*math.sin(t*math.pi/2)**.8+.006*t**4; y = 1.338+.006*(1-f)+h*t; row.append((math.sin(a)*r*1.04, y, math.cos(a)*r*(.97 if f else 1)-.006))
        rows.append(row)
    m.grid(rows, mat=lambda r, c: 1 if r == 3 or c == 0 else 0); m.build('高領', ['黑綠', '淺翠'], '服裝', core=axis, half=True, sharp=45, solid=(.0045, 0, 0, 1))
    # 銀葉座與風晶
    c = V(0, 1.318, .0865); m = Mesh(); leaf = [(0, .030), (.010, .014), (.0165, 0), (.009, -.018), (0, -.036), (-.009, -.018), (-.0165, 0), (-.010, .014)]
    m.grid([[c+V(x*k, y*k, h+.05*max(0, -y)*.5-.10*max(0, y)) for x, y in leaf] for k, h in ((1, -.006), (1, .003), (.72, .0065), (.60, .0045))], wrap=True); m.build('領口銀葉', ['銀白'], '服裝', core=lambda p: V(0, p[1], .03), sharp=30)
    m = Mesh(); m.grid([[c+V(x*k, y*k, h-.10*max(0, y*k)) for x, y in leaf] for k, h in ((.60, .003), (.44, .0115), (.06, .0140))], wrap=True, ends=(False, True)); m.build('領口風晶', ['風晶'], '服裝', core=lambda p: V(0, p[1], .03), sharp=25)

def shoulders():
    """露肩；上臂一圈細環，後方垂一小片薄羽"""
    m = Mesh(); m.grid([arm_ring(1.168+dy, g, 12) for dy, g in ((-.0055, -.001), (-.005, .0042), (.005, .0042), (.0055, -.001))], wrap=True); m.build('臂環', ['淡金'], '手臂', mirror=True, sharp=40, core=lambda p: V(.15*np.sign(p[0]), p[1], 0))
# ── 手臂 ──
ARM = [(.070, 1.3015, -.004), (.100, 1.2930, -.004), (.1235, 1.262, -.003), (.1375, 1.205, -.002), (.149, 1.13, 0), (.155, 1.08, 0), (.161, 1.02, .001), (.170, .95, .002), (.177, .90, .003), (.179, .872, .003)]
ARAD = [(.024, .030), (.0285, .0345), (.0300, .0340), (.0270, .0300), (.0245, .0270), (.0228, .0250), (.0240, .0258), (.0215, .0230), (.0172, .0192), (.0168, .0188)]
def arm_ring(y, g, n=12, power=2.0):
    P, R = np.array(ARM)[::-1], np.array(ARAD)[::-1]; x, z = (pc(P[:-2, 1], P[:-2, k], y) for k in (0, 2)); a, b = (pc(P[:-2, 1], R[:-2, k], y) for k in (0, 1)); return ring((x, y, z), (1, 0, 0), (0, 0, 1), a+g, b+g, n=n, power=power)
def arms():
    P, R = np.array(ARM), np.array(ARAD); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = CubicSpline(d, P); rows = []
    for q in np.array([0, .018, .034, .050, .066, .084, .11, .145, .18, .22])/.22*(d[-1]-.20): t = norm(c(q, 1)+V(0, -.35*(q < .05), 0)); rows.append(ring(c(q), norm(np.cross(t, (0, 0, 1))), (0, 0, 1), pc(d, R[:, 0], q), pc(d, R[:, 1], q), n=12))
    Mesh().grid(rows, wrap=True).build('手臂', ['皮膚'], '手臂', mirror=True, sharp=0)
    # 過肘長手套：貼身，上緣外側尖起；由黑綠往上漸層
    ys = [.872, .892, .906, .920, .945, .985, 1.02, 1.045, 1.058, 1.070, 1.082, 1.094, 1.112]; A12 = AZ(12); tip = lambda a: .030*max(0, math.cos(a))**2.5
    rows = np.array([arm_ring(y, .0028) for y in ys]); rows[-1, :, 1] += [tip(a) for a in A12]; rows = A.crumple(rows, lambda y, a: A.sag(y, a, 1.040, 1.095, 2, .07, .006, 2.6)+A.sag(y, a, .895, .925, 1, .07, .006, .5))
    m = Mesh(); m.grid(rows, wrap=True); m.build('長手套', ['黑綠'], '手臂', mirror=True, sharp=0, core=lambda p: V(.16*np.sign(p[0]), p[1], 0))
    m = Mesh(); m.grid([arm_ring(1.112, g)+np.array([(0, tip(a)+dy, 0) for a in A12]) for dy, g in ((-.006, .001), (-.0055, .0060), (.003, .0060), (.0035, .001))], wrap=True); m.build('手套上緣', ['淡金'], '手臂', mirror=True, sharp=40, core=lambda p: V(.15*np.sign(p[0]), p[1], 0))
    # 前臂的葉形護片：兩片相疊，白底翠邊
    for name, y0, y1, w0, o0, mat in (('護片_下', .893, 1.030, .92, .0045, '翠綠'), ('護片_上', .903, 1.005, .62, .0085, '銀白')):
        m = Mesh(); rows = []; PP, RR = np.array(ARM)[::-1], np.array(ARAD)[::-1]
        for t in np.linspace(0, 1, 8):
            y = lerp(y0, y1, t); w = w0*(.35+.65*math.sin(min(1, t/.42)*math.pi/2))*(1-max(0, (t-.42)/.58)**1.8)+.03; x, z = pc(PP[:-2, 1], PP[:-2, 0], y), pc(PP[:-2, 1], PP[:-2, 2], y); rx, rz = pc(PP[:-2, 1], RR[:-2, 0], y), pc(PP[:-2, 1], RR[:-2, 1], y)
            rows.append([V(x+math.cos(a*w)*(rx+o), y, z+math.sin(a*w)*(rz+o)) for a, o in ((-1.05, 0), (-1, o0), (0, o0+.0055), (1, o0), (1.05, 0))])
        m.grid(rows); m.build(name, [mat], '手臂', mirror=True, sharp=25, core=lambda p: V(.17*np.sign(p[0]), p[1], 0))
    WARP['袖與手'] = lambda P: V(.180, .815, .002)+(A.w_arm(P)-V(.180, .815, .002))*V(.74, .86, .74); A.hand(); bpy.data.objects.remove(bpy.data.objects['手背金片']); o = bpy.data.objects['手']; k = o.modifiers.new('減面', 'DECIMATE'); k.ratio = .66; o.modifiers.move(len(o.modifiers)-1, 0)
# ── 腰與裙 ──
def waist():
    N = 24; m = Mesh(); up = lambda a: .016*max(0, math.cos(a))**4-.004*max(0, -math.cos(a)); dn = lambda a: -.030*max(0, math.cos(a))**3-.018*max(0, -math.cos(a))
    lo, hi = (lambda a: .962+dn(a)), (lambda a: 1.030+up(a)); rows = [(lo, 0), (lo, .0070)]+[((lambda a, t=t: lerp(lo(a), hi(a), t)), .0068) for t in (.1, .36, .64, .9)]+[(hi, .0070), (hi, 0)]
    m.grid(hoop(rows, N), wrap=True, mat=lambda r, c: 1 if r in (0, 1, 5, 6) else 0); m.build('腰封', ['翠綠', '淡金'], '腰', core=axis, half=True, sharp=40)
    m = Mesh()
    for k in range(4):
        for s in (1, -1): y = .948+k*.0205; w = .013+.002*k; m.grid(tube([on(-w*s, y, .0085), on(0, y+.0085, .0115), on(w*s, y+.017, .0085)], lambda t: (.0026, .0020), (0, 0, 1), CIRCLE(4), 4), wrap=True, ends=(True, True))
    m.build('腰封綁帶', ['銀白'], '腰', core=axis, sharp=0)
    # 左後腰的大蝴蝶結：薄荷白，兩長帶往後飄
    c = around(-2.35, .990, .012); u = norm(c*V(1, 0, 1)); s = np.cross((0, 1, 0), u); m = Mesh(); R4 = [(-1, 0), (-.5, .55), (.5, .55), (1, 0), (0, -.35)]; T = lambda n: np.repeat(grade(PALE, np.linspace(.15, 1, n)), 5, 0)
    for q, L, up_ in ((1, .108, .044), (-1, .108, .038), (1, .078, -.018), (-1, .078, -.020)): m.grid(tube([c+u*.004, c+s*L*.55*q+V(0, up_, 0)+u*.022, c+s*L*q+V(0, up_*.6, 0)+u*.014, c+s*L*.6*q+V(0, up_*.1-.010, 0)+u*.012, c+u*.006], lambda t: (.026*(.25+math.sin(t*math.pi)), .012*(.3+math.sin(t*math.pi))), u, R4, 9), wrap=True); m.tint(T(9))
    m.grid([ring(c+u*h, s, (0, 1, 0), w, w*1.1, n=8) for h, w in ((-.004, .008), (.006, .012), (.016, .010), (.021, .004))], wrap=True, ends=(False, True)); m.tint(linear(0xf1f6f2)); m.build('腰結', ['銀白'], '裙', sharp=25, tint=True)
def leaf(m, az, L, W, y0=.974, top=.010, flare=.10, curl=0.0, off=.008, sway=0.0, n=9, stops=CLOTH, belly=.5, fold=.006):
    """葉形裙片：上段貼著胯，下段才往外飄；中脈微隆，兩側往內包，末端尖起"""
    rows = []; T = np.linspace(0, 1, n)
    for t in T:
        w = W*(.62+.38*math.sin(min(1, t/belly)*math.pi/2))*(1-max(0, (t-belly)/(1-belly))**2.1)+.0014; a = math.radians(az)+sway*t**1.5; on_ = float(smooth(.034, .070, L*t)); out = (off+.001)*on_-.001+top*on_*float(smooth(.04, .30, t))+flare*max(0, t-.12)**1.35+curl*max(0, t-.7)**2*6; y = y0-L*t; yc = max(.885, y); row = []
        for s in (-1, -.5, 0, .5, 1): da = s*w/(.108+out*.8); g = out-.012*abs(s)**1.6*(.2+t)+((.005 if s == 0 else 0)*(1-.5*t)+fold*math.sin(s*3.1+az)*t)*on_; p = around(a+da, yc, g); row.append(V(p[0], y+.016*abs(s)*t, p[2]))
        rows.append(row)
    m.grid(rows); m.tint(np.repeat(grade(stops, T), 5, 0)); return [q[2] for q in rows]
def skirt():
    """前短後長的葉片裙：正前方敞開，左後方拖成燕尾；外層黑綠漸層到薄荷，內層薄荷白"""
    L = lambda az: .165+.335*max(0, math.cos(math.radians(az-165)/1.15))**1.6; spine = []
    m = Mesh()
    for k, az in enumerate((52, 88, 122, 152, 180, 208, 238, 272, 308)): Q = leaf(m, az, L(az)*(1 if k % 2 else .93), .060, off=.0075+.003*(k % 2), flare=.060+.16*L(az), curl=.010, sway=.07*math.sin(math.radians(az)), fold=.008); spine.append((az, Q))
    m.build('裙片_外層', ['黑綠'], '裙', core=axis, sharp=0, solid=(.0036, -1, 0, 0), even=False, tint=True)
    m = Mesh()
    for az in (70, 105, 137, 166, 194, 223, 255, 290): leaf(m, az, L(az)*1.10+.010, .050, y0=.950, off=.0045, top=.004, flare=.045+.13*L(az), n=7, stops=PALE, sway=.05*math.sin(math.radians(az)), fold=.006)
    m.build('裙片_內層', ['淺翠'], '裙', core=axis, sharp=0, solid=(.0024, 1, 0, 0), even=False, tint=True)
    for n_ in ('裙片_外層', '裙片_內層'): o = bpy.data.objects[n_]; o.modifiers.new('三角化', 'TRIANGULATE'); o.modifiers.move(len(o.modifiers)-1, 0)  # 先切好再加厚，內外兩面的貼圖座標才會完全相同
    m = Mesh()
    for az, Q in spine: u = norm(V(math.sin(math.radians(az)), .25, math.cos(math.radians(az)))); Q = np.array(Q)[2:-1]; n = len(Q); w = np.linspace(.0030, .0008, n); t = np.cross(u, (0, 1, 0)); m.grid([[q-t*a-u*.001, q+u*.0030, q+t*a-u*.001] for q, a in zip(Q+u*.0012, w)])
    m.build('裙片_中脈', ['淡金'], '裙', core=axis, sharp=0)
# ── 腿 ──
lx = lambda y: pc([0, .09, .30, .48, .70, .86, .95], [.0735, .0725, .0705, .0665, .0655, .0650, .0640], y)
LEG = [(.06, .0235, .0270, .0270, -.008), (.10, .0222, .0255, .0285, -.009), (.15, .0240, .0265, .0330, -.011), (.21, .0315, .0315, .0450, -.014), (.27, .0385, .0365, .0555, -.016), (.33, .0415, .0405, .0560, -.014), (.39, .0400, .0425, .0475, -.007), (.44, .0392, .0440, .0410, .000), (.48, .0410, .0465, .0405, .003), (.53, .0455, .0500, .0450, .003), (.60, .0530, .0575, .0545, .002), (.67, .0600, .0645, .0635, .001), (.74, .0655, .0695, .0725, -.001), (.80, .0685, .0715, .0810, -.002), (.86, .0670, .0720, .0900, -.003), (.90, .0580, .068, .088, -.003)]
_L = np.array(LEG)
def leg_ring(y, g, n=14): r, f, b, z = [pc(_L[:, 0], _L[:, i], y) for i in (1, 2, 3, 4)]; return ring((lx(y), y, z), (1, 0, 0), (0, 0, 1), r+g, f+g, b+g, n=n, power=2.03)
def on_leg(a, y, off): r, f, b, z = [pc(_L[:, 0], _L[:, i], y) for i in (1, 2, 3, 4)]; c = math.cos(a); return V(lx(y)+math.sin(a)*(r+off), y, z+c*((f if c > 0 else b)+off))
legcore = lambda p: V(lx(p[1])*np.sign(p[0]), p[1], 0)
def legs():
    Mesh().grid([leg_ring(y, 0) for y in (.625, .655, .69, .73, .77)], wrap=True).build('大腿', ['皮膚'], '腿', mirror=True, sharp=0, core=legcore)
    hem = lambda a: .760+.014*max(0, math.cos(a)); a14 = AZ(14); m = Mesh(); rows = np.array([[leg_ring(lerp(hem(a), .875, t), .0035+.003*(1-t))[i] for i, a in enumerate(a14)] for t in (0, .14, .34, .58, .8, 1)]); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .785, .865, 2, .035, .018, 1.3)), wrap=True); m.build('短褲_褲管', ['內裡'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([np.array([leg_ring(hem(a)+dy, g)[i] for i, a in enumerate(a14)]) for dy, g in ((-.003, .001), (-.0032, .0088), (.0045, .0088), (.0052, .004))], wrap=True); m.build('短褲_滾邊', ['淺翠'], '腿', mirror=True, sharp=45, core=legcore)
    m = Mesh(); m.grid(loft([(.792, .010, .028, .040), (.812, .066, .060, .080), (.838, .111, .0775, .104), (.868, .1210, .0825, .113), (.90, .1200, .0825, .111), (.935, .1095, .0765, .098), (.975, .093, .071, .080)], 20), wrap=True, ends=(True, False)); m.build('短褲_骨盆', ['內裡'], '腰', core=axis, half=True, sharp=0)
def boots():
    """過膝長靴：上緣前高後低成尖葉形，白邊；靴面由黑綠往腳踝漸層成翠"""
    top = lambda a: .640+.034*max(0, math.cos(a))**2.2-.010*max(0, -math.cos(a)); a14 = AZ(14); ys = [.064, .082, .098, .114, .135, .17, .21, .25, .29, .33, .38, .415, .440, .462, .484, .508, .55, .60]
    rows = [leg_ring(y, .0030) for y in ys]+[np.array([leg_ring(top(a), .0034)[i] for i, a in enumerate(math.pi/2-a14)])]
    m = Mesh(); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .072, .140, 2, .07, .006, 1.2)+A.sag(y, a, .430, .505, 2, .045, .008, math.pi*1.5)), wrap=True); m.tint(np.repeat(grade([(0, 0x1f8a78), (.18, 0x1f6a62), (.42, 0x21343a), (1, 0x1d2c30)], np.linspace(0, 1, len(rows))), 14, 0)); m.build('長靴', ['靴子'], '腿', mirror=True, sharp=0, core=legcore, tint=True)
    m = Mesh(); m.grid([[on_leg(a, top(a)+dy, g) for a in AZ(14)] for dy, g in ((-.009, .002), (-.0088, .0075), (.005, .0090), (.0056, .002))], wrap=True); m.build('靴上緣', ['銀白'], '腿', mirror=True, sharp=40, core=legcore)
    # 膝上的葉形飾片與脛前一道淡金脊線
    m = Mesh(); rows = []
    for t in np.linspace(0, 1, 9): y = lerp(.405, .575, t); w = .52*math.sin(min(1, t/.45)*math.pi/2)**.9*(1-max(0, (t-.45)/.55)**1.7)+.02; rows.append([on_leg(s*w, y, o) for s, o in ((-1.05, .001), (-1, .0068), (0, .0125), (1, .0068), (1.05, .001))])
    m.grid(rows); m.build('膝飾', ['翠綠'], '腿', mirror=True, sharp=25, core=legcore)
    m = Mesh(); m.grid([[on_leg(s*.10*(1-.7*abs(2*t-1)), lerp(.125, .395, t), o) for s, o in ((-1, .002), (0, .0068), (1, .002))] for t in np.linspace(0, 1, 7)]); m.grid([[on_leg(s*.11*math.sin(t*math.pi), lerp(.445, .540, t), o) for s, o in ((-1, .0105), (0, .0160), (1, .0105))] for t in np.linspace(0, 1, 5)]); m.build('靴_金線', ['淡金'], '腿', mirror=True, sharp=30, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, .104+dy+.012*math.cos(a), g) for a in AZ(12)] for dy, g in ((-.0055, .002), (-.005, .0075), (.005, .0075), (.0055, .002))], wrap=True); m.build('踝環', ['淡金'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); q = on_leg(1.9, .112, .006)  # 腳踝的小翅膀：往後上方展開
    for L, el, back, w in ((.150, 58, .62, .0165), (.120, 36, .82, .0145), (.088, 12, .95, .0120)):
        e = math.radians(el); d = norm(V(.26, math.sin(e)*1.25, -math.cos(e)*back-.2)); P = [q, q+d*L*.35+V(.008, .000, -.004), q+d*L*.7+V(.009, .006, -.004), q+d*L+V(.004, .018, .004)]
        m.grid(tube(P, lambda t: (w*(.5+.6*math.sin(min(1, t/.4)*math.pi/2))*(1-max(0, (t-.35)/.65)**2)+.0006, .0026*(1-t)+.0005), (1, 0, -.1), [(-1, 0), (-.2, 1), (1, 0), (-.2, -1)], 7), wrap=True, ends=(True, True)); m.tint(np.repeat(grade(PALE, np.linspace(1, .35, 7)), 4, 0))
    m.build('踝翅', ['銀白'], '腿', mirror=True, sharp=25, tint=True)
    # 鞋：尖頭細跟
    X = float(lx(.04)); m = Mesh(); zz = np.array([-.050, -.044, -.030, -.010, .014, .040, .068, .094, .114, .128, .134]); w = pc([-.050, -.042, -.025, .01, .045, .078, .108, .128, .134], [.006, .0175, .0225, .0215, .0250, .0270, .0195, .0085, .002], zz); tp = pc([-.050, -.04, -.01, .02, .05, .085, .115, .134], [.082, .104, .114, .094, .063, .043, .030, .016], zz); base = pc([-.050, -.03, 0, .03, .055, .134], [.054, .054, .046, .025, .011, .010], zz); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = tp[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.8*w[i]*(1-.20*np.clip(sy, 0, 1)**2*(h > .045)); y = base[i]+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, ends=(True, True)); m.build('鞋身', ['翠綠'], '腿', mirror=True, sharp=0)
    m = Mesh(); o = AZ(14); z = .042-np.cos(o)*.0945; ww = pc([-.053, -.042, -.025, .01, .045, .078, .108, .137], [0, .0185, .0240, .0230, .0265, .0285, .0210, 0], z); bz = pc([-.053, -.03, 0, .03, .055, .137], [.056, .056, .048, .027, .0125, .012], z); lo = np.maximum(0, bz-.009); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .0006), y, z*(1+g*2)], -1)
    m.grid([S(-.004, bz+.001), S(.001, bz), S(.001, lo), S(-.003, lo)], wrap=True, ends=(False, True)); m.grid(loft([(0, .0070, .0070, .0070, X, -.038), (.022, .0078, .0078, .0078, X, -.037), (.050, .0190, .0170, .0130, X, -.030)], 8, 2.4), wrap=True, ends=(True, False)); m.build('鞋底', ['淡金'], '腿', mirror=True, sharp=40)

# ── 薄紗披帶 ──
def veil():
    """肩後兩條長披帶，不等長；順著遊戲的飄動骨走，布面有縱向皺褶。另有一圈披在肩上的窄紗"""
    D = json.load(open(sys.argv[1]))['bones']; B = {b['name']: V(*b['at']) for b in D}
    for s, tip, last in (('L', (.400, .355, -.315), 9), ('R', (-.385, .675, -.262), 8)):
        k = 1 if s == 'L' else -1; P = [V(.052*k, 1.338, -.078)]+[B[f'veil{s}{i}'] for i in (1, 2, 3, 4)]+([V(.31, .52, -.285)] if s == 'L' else [])+[V(*tip)]; m = Mesh(); sect = [(u, .17*math.sin(u*7.2+.6)) for u in np.linspace(-1, 1, 9)]
        W = lambda t: (.022+.066*math.sin(min(1, t/.62)*math.pi/2)**1.2)*(1-max(0, (t-.70)/.30)**1.8)+.0015
        m.grid(tube(P, lambda t: (W(t), W(t)*(.35+.65*t)), lambda c: V(c[0]*.35, .12, -1), sect, 14, twist=lambda t: .55*k*np.asarray(t)**1.3)); m.tint(np.repeat(grade([(0, 0xf6fdf9), (.45, 0xbdf3e2), (1, 0x58c9b4)], np.linspace(0, 1, 14)), 9, 0)); m.build(f'披帶{s}', ['薄紗'], '披帶', core=lambda p: V(0, p[1]-.1, .2), sharp=0, tint=True)
    N = 24; A_ = AZ(N); m = Mesh(); Q = [V(math.sin(a)*.0735, 1.350-.030*max(0, math.cos(a))**1.5+.003*math.sin(a+.6), math.cos(a)*.064+.012*max(0, math.cos(a))-.006) for a in A_]; rows = []
    for i, c in enumerate(Q): n = norm(c*V(1, 0, 1)); k = .85+.25*max(0, math.cos(A_[i])); w = .0022*math.sin(3*A_[i]+1); rows.append([c+n*x*k+V(0, (y+w)*k, 0) for x, y in ((-.010, .012), (.002, .0155), (.0085, .0075), (.0055, .0010), (.0095, -.0060), (.0020, -.0150), (-.010, -.0120))])
    m.grid(np.array(rows).transpose(1, 0, 2), wrap=True); m.build('紗巾', ['紗領'], '服裝', core=lambda p: V(p[0]*.93, 1.345, p[2]*.93), sharp=0)
    m = Mesh()  # 固定披帶的銀葉扣
    for k in (1, -1): c = on(.052*k, 1.330, .020, True); m.grid([[c+V(x*q+.006*k*h*100*0, y*q, -h) for x, y in ((0, .024), (.0105, .006), (.008, -.012), (0, -.026), (-.008, -.012), (-.0105, .006))] for q, h in ((1, -.006), (1, .004), (.35, .010))], wrap=True, ends=(False, True))
    m.build('披帶扣', ['銀白'], '服裝', core=lambda p: V(p[0], p[1], -.05), sharp=25)

# ── 頭髮 ──
H, wisp, fork, sweep, FLAT, C0 = A.H, A.wisp, A.fork, A.sweep, A.FLAT, A.C0
PART, WHORL = -17, (182, 80)  # 分線方位（右側）、髮旋位置
WIND = V(-.030, .006, -.020)  # 髮尾一律往右後方飄
def unit(a, e): a, e = math.radians(a), math.radians(e); return V(math.sin(a)*math.cos(e), math.sin(e), math.cos(a)*math.cos(e))
def fall(root, tip, r, R=1.25, bend=0.0, wind=1.0, curl=0.0, m=9, k0=1.05):
    """一束自然落下的頭髮：由髮根沿頭型走到髮尾，後段才離開頭皮並順著風。bend：中段往側面鼓；curl：髮尾往臉內側收"""
    a, b = unit(*root), unit(*tip); ang = math.acos(np.clip(a@b, -1, 1)); side = norm(np.cross(a, b)); P = []
    for t in np.linspace(0, 1, m):
        d = norm((math.sin((1-t)*ang)*a+math.sin(t*ang)*b)/math.sin(ang)+side*(bend*math.sin(t*math.pi)+curl*max(0, t-.6)**2*6)); k = lerp(k0, R, float(smooth(0, .30, t)))+(r-R)*max(0, (t-.3)/.7)**1.5; k = 1.03+(k-1.03)*A.VOL; y = d[1]; kk = k if y > 0 else k*(1+.16*min(1, -y*2))
        P.append(C0+V(d[0]*.118*kk, y*(.146 if y > 0 else .160)*(k if y > 0 else lerp(1, k, .35)), d[2]*.122*kk)+WIND*wind*max(0, (t-.5)/.5)**2)
    return P
# 女角的頭髮是整片的，不是一束一束的尖角。分束：(方位, 縫深)；下緣大致齊平，只有細長的縫
FRINGE = [(-76, 0), (-60, 5), (-46, 9), (-32, 6), (PART, 9), (-4, 6), (7, 10), (24, 6), (37, 10), (51, 6), (66, 0)]
BACK = [(70, 0), (92, 9), (118, 13), (139, 9), (166, 15), (189, 10), (212, 14), (238, 9), (262, 12), (288, 0)]
def sheet(m, slits, hem, path, n, tip=(1.1, -1.2, -2.0, .9), tint=(0, .84), groove=.0032):
    """一整片頭髮。hem(方位) → 下緣仰角；path(方位, 仰角) → 由髮根到髮尾的點。縫只在下半段裂開，縫的上方接一道淺溝"""
    col = []
    for (a, d), (b, e) in zip(slits, slits[1:]): g = b-a; col += [(a, hem(a)+d, 1.)]+[(a+g*k, hem(a+g*k)+h, 0.) for k, h in zip((.07, .34, .64, .93), tip)]
    col.append((slits[-1][0], hem(slits[-1][0]), 1.)); out, inn = [], []; t = np.linspace(0, 1, n)[:, None]
    for a, e, slit in col: P = np.array(path(a, e, n)); u = P-A.HUB; u[:, 1] = np.maximum(u[:, 1], 0); u = norm(u); P = P-u*(groove*slit*smooth(.15, .7, t))-u*.0015*t**4; out.append(P); inn.append(P-u*(.0055*(1-.75*t**2)))
    c = len(out); m.grid(np.array(out+inn[::-1]).transpose(1, 0, 2), wrap=True, usc=[1]*(c-1)+[.1]*(c+1)); b0 = m.n-2*c*n
    for r in (0, n-1):
        for i in range(c-1): k = [b0+r*2*c+q for q in (i, i+1, 2*c-2-i, 2*c-1-i)]; m.face(k if r else k[::-1], 0, [(0, 0)]*4, m.uv[-1][0])
    m.tint(np.repeat(A.shade(np.linspace(*tint, n), 0), 2*c, 0))
def fringe(m):
    """瀏海：由分線往兩側蓋住額頭，下緣落在眉眼之間，兩側漸長包住臉"""
    def path(a, e, n): q = a-PART; s = abs(q)/80; R = 1.335-.055*float(smooth(34, 66, abs(a))); return fall((PART+math.copysign(4, q or 1)*min(1, s*4), 66+20*min(1, s)**.7), (a, e), R-.015, R=R, bend=.05*(1 if q > 0 else -1)*min(1, s*3), wind=0, m=n, k0=1.11)
    sheet(m, FRINGE, lambda q: 4.5-29*float(smooth(26, 66, abs(q+2)))+1.2*math.sin(q*.13), path, 9)
def back(m):
    """後腦：由髮旋往下一整片，髮尾順著右後方的風，長短只差一點"""
    def path(a, e, n):
        P = np.array(fall((WHORL[0]+(a-WHORL[0])*.35, WHORL[1]-2), (a, e), 1.36, R=1.315, wind=0, m=n, k0=1.17)); q = P[:, [0, 2]]-C0[[0, 2]]; h = np.hypot(*q.T); k = np.maximum.accumulate(h)/np.maximum(h, 1e-6); t = np.linspace(0, 1, n)
        P[:, [0, 2]] = C0[[0, 2]]+q*k[:, None]; return P+WIND*.7*(np.maximum(0, (t-.5)/.5)**2)[:, None]  # 過了最寬處就垂直往下，不往脖子捲
    sheet(m, BACK, lambda q: -36-3*math.sin((q-60)*.045)+1.5*math.sin(q*.11), path, 10, tip=(3.2, -1.6, -4.6, 1.2), tint=(.0, .78), groove=.0045)
def hair():
    """不對稱短髮。髮流：由右側分線往兩邊落、由後方髮旋往下落，相鄰髮束同向、不交叉；髮尾一律順著右後方的風。左側一道長鬢髮到胸口"""
    A.VOL = .86; kw = dict(coll='頭髮', sharp=0, ball=(A.HUB+V(0, .02, 0), .5), tint=True); done = lambda m, name: m.build(name, ['頭髮'], core=(lambda p: A.HUB) if name == '頭皮' else None, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -24, float(smooth(46, 112, d)))-10*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    def lay(m, L, **k):
        """L：(髮根, 髮尾, 髮尾離頭皮, 寬, 分岔)。分岔與主束同根同向，只在末段稍微散開"""
        for root, tip, r, w, tw in L:
            kk = {q: v for q, v in k.items() if q not in ('R', 'bend', 'wind', 'curl')}; f = {q: k[q] for q in ('R', 'bend', 'wind', 'curl') if q in k}; b = f.pop('bend', 0)*(1 if tip[0] > PART else -1); c = f.pop('curl', 0)*(1 if tip[0] > PART else -1)
            wisp(m, fall(root, tip, r, bend=b, curl=c, **f), w, **kk)
            for da, de, s_ in tw: wisp(m, [q-norm(q-A.HUB)*.006*(1-t) for q, t in zip(fall(root, (tip[0]+da, tip[1]+de), r+.03, bend=b, curl=c, **f), np.linspace(0, 1, 9))], w*s_, **{**kk, 'sect': FLAT, 'n': kk.get('n', 10)-2})
    # 內層：從下緣露出一點深色，當作厚度
    m = Mesh(); lay(m, [((a, 14), (a+2, e), 1.06, .042, ()) for a, e in ((106, -34), (138, -41), (172, -43), (206, -42), (242, -36))], R=1.05, wind=.2, n=6, thick=.40, sharp=2.6, dark=.50); done(m, '髮_內層')
    m = Mesh(); back(m); kw['ball'] = (A.HUB-V(0, .07, 0), .6); done(m, '髮_上層'); kw['ball'] = (A.HUB+V(0, .02, 0), .5)
    m = Mesh(); lay(m, [((PART+14, 80), (80, -24), 1.37, .060, ()), ((PART-14, 80), (-82, -28), 1.37, .060, ())], R=1.28, bend=.05, wind=.2, n=12, sharp=2.2, dark=.12, base=.5); done(m, '髮_側面')
    m = Mesh(); fringe(m); kw['ball'] = (A.HUB-V(0, .03, 0), .6); done(m, '髮_瀏海'); kw['ball'] = (A.HUB+V(0, .02, 0), .5)
    # 鬢髮：右側到下巴；左側長至胸口，兩束並行再加一縷細髮
    m = Mesh(); wisp(m, [H(-76, 46, 1.08), H(-82, 14, 1.25), H(-82, -14, 1.23), H(-80, -32, 1.19), H(-78, -46, 1.17)], .046, n=11, sharp=2.2, dark=.04)
    L = [H(70, 30, 1.06), H(75, 10, 1.16), H(75, -12, 1.22), V(.130, 1.416, .072), V(.122, 1.300, .102), V(.126, 1.186, .112), V(.112, 1.074, .108)]; off = lambda k: [q+V(.016, -.002, -.027)*k for q in L]
    wisp(m, off(1), .034, n=16, thick=.36, belly=.32, base=.50, sharp=1.8, dark=-.22); wisp(m, L, .036, n=17, thick=.36, belly=.30, base=.50, sharp=1.9, dark=-.40); done(m, '髮_鬢髮')
    m = Mesh(); wisp(m, [H(186, 82, 1.16), C0+V(-.006, .188, -.030), C0+V(-.030, .202, -.046), C0+V(-.054, .194, -.062)], .0085, n=9, thick=.55, sect=FLAT); done(m, '髮_細髮')  # 髮旋上的一撮呆毛，同樣順著風
def ornament():
    """右側髮飾：銀白風渦與三片薄羽"""
    c = H(-76, 24, 1.50); u = norm(c-C0); s = norm(np.cross((0, 1, 0), u)); v = np.cross(u, s); m = Mesh()
    m.grid(tube([c+u*.004*(1-i/9)+(s*math.cos(i*1.0)+v*math.sin(i*1.0))*(.005+i*.0026) for i in range(10)], lambda t: (.0042*(1-.55*t), .0036), u, CIRCLE(5), 20), wrap=True, ends=(True, True)); 
    for L, an, w in ((.150, -1.15, .0150), (.118, -.72, .0135), (.088, -1.58, .0115)):
        d = s*math.cos(an)*-1+v*math.sin(an); P = [c-u*.002, c+d*L*.35+u*.010, c+d*L*.7+u*.008, c+d*L-u*.006+v*.008]; m.grid(tube(P, lambda t: (w*(.45+.65*math.sin(min(1, t/.45)*math.pi/2))*(1-max(0, (t-.45)/.55)**2)+.0005, .0024), u, [(-1, 0), (-.15, 1), (1, 0), (-.15, -1)], 9), wrap=True, ends=(True, True))
    m.build('髮飾_銀羽', ['銀白'], '髮飾', sharp=25); m = Mesh(); m.grid([[c+(s*x+v*y)*k+u*h for x, y in ((0, 1), (.7, 0), (0, -1), (-.7, 0))] for k, h in ((.009, 0), (.009, .004), (.001, .009))], wrap=True, ends=(False, True)); m.build('髮飾_風晶', ['風晶'], '髮飾', sharp=20)

# ── 臉 ──
EYE = dict(top=0x0b4a44, mid=0x1fa58c, low=0x9df5d4, rim=0x0a3a38, pupil=0x07302f, glow=0xd6fff0)
def face(data):
    c = V(*data['center']); q = data['params']; lin = linear; drop = []
    for i, p in enumerate(data['face']):
        P = np.array(p['position']); T = np.array(p['color']); n = p['name']; F = []
        if n in ('irisRim', 'iris', 'irisGlow', 'pupil', 'shine'):
            cy = q['eyeHeight']+.1*q['eyeWidth']*q['eyeScale']/2*math.sin(q['eyeTilt']); k = q['eyeWidth']*.74*1.0/(q['eyeOpen']*.97)*.98; P[:, 1] = cy+(P[:, 1]-cy)*max(1, k)
            if n == 'shine': P[:, 1] -= .0030*np.sign(P[:, 1]-cy)
        if n in ('white', 'irisRim', 'iris', 'irisGlow', 'pupil', 'shine'):  # 眼球外側往前貼近臉皮；凹太深時，斜看會從眼白旁邊看到後面的描邊
            o = np.clip((np.abs(P[:, 0])-q['eyeSpacing']/2)/.033, 0, 1); P += np.array(p['normal'])*(.0056*o+(0 if n == 'white' else .0006*(o > 0)))[:, None]
        if n == 'iris': y = np.array(p['position'])[:, 1]; t = ((y-y.min())/np.ptp(y))[:, None]; T = np.where(t < .46, lerp(lin(EYE['low']), lin(EYE['mid']), t/.46), lerp(lin(EYE['mid']), lin(EYE['top']), np.clip((t-.46)/.34, 0, 1)))
        for k, h in (('irisRim', 'rim'), ('pupil', 'pupil'), ('irisGlow', 'glow')):
            if n == k: T = np.tile(lin(EYE[h]), (len(P), 1))
        P[:, 0] *= 1+.07*smooth(.70, .94, -P[:, 1]/q['chinLength'])
        ex, ey = q['eyeSpacing']/2, q['eyeHeight']; squint = .09*np.exp(-((np.abs(P[:, 0])-ex)/.036)**2-np.maximum(0, np.abs(P[:, 1]-ey)-.014)**2/.017**2); P[:, 1] = ey-.002+(P[:, 1]-ey+.002)*(1-squint)
        if n in ('lash', 'crease', 'brow'): P[:, 2] -= .00025
        if n in ('skin', 'ear'): base = np.array([1, .775, .645]); T = base+(T-T[0])*.55
        if n == 'skin': A.forehead(P, np.array(p['normal']), T, c)
        for a, b, d, e in p['quads']: F += [(a, b, e), (b, d, e)] if sum(P[k][0] for k in (a, b, d, e)) < 0 else [(a, b, d), (a, d, e)]
        F = [f for f in F if np.linalg.norm(np.cross(P[f[1]]-P[f[0]], P[f[2]]-P[f[0]])) > 1e-12]; me = bpy.data.meshes.new(f'face.{n}'); me.from_pydata(to_bl(P+c).tolist(), [], F); me.polygons.foreach_set('use_smooth', [True]*len(F)); me.normals_split_custom_set_from_vertices(to_bl(np.array(p['normal'])).tolist())
        k = me.attributes.new('_PART', 'FLOAT', 'POINT'); k.data.foreach_set('value', [float(i+1)]*len(P)); k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', T.ravel()); me.materials.append(material('臉', 0xffffff)); o = bpy.data.objects.new(f'face.{n}.{i:02d}', me); collection('臉').objects.link(o)

# ── 風刃匕首 ──
def dagger():
    """原點在握把中心，刀刃朝 +Z；彎刃如羽，刃背有兩道缺口。左右手共用同一把"""
    axis_ = lambda t: (.060*t**2.1, .058+.385*t); rows = []
    for i, t in enumerate(np.linspace(0, 1, 15)):
        y, z = axis_(t); up = .0190*(1-t**2.6)+(.0075 if i == 4 else .0035 if i == 3 else 0)-(.0055 if i == 5 else 0); lo = .0255*(1-t**2.2)+.0006; w = .0058*(1-t**2)+.0004; rows.append([(0, y+up, z), (w, y+up*.34, z), (w*.50, y+up*.02, z), (w*.85, y-lo*.20, z), (0, y-lo, z), (-w*.85, y-lo*.20, z), (-w*.50, y+up*.02, z), (-w, y+up*.34, z)])
    m = Mesh(); m.grid(rows, wrap=True, mat=lambda r, c: 1 if c in (1, 2, 5, 6) and 0 < r < 11 else (2 if c in (3, 4) else 0), ends=(True, True)); m.build('匕首_刀身', ['暗銀', '風晶', '銀刃'], '匕首', sharp=18)
    m = Mesh(); R = [(-1, 0), (0, 1), (1, 0), (0, -1)]
    for P, w in (([(0, .010, .056), (0, .036, .058), (0, .058, .078), (0, .066, .112)], .0105), ([(0, -.010, .056), (0, -.036, .050), (0, -.056, .028), (0, -.058, -.004)], .0105), ([(0, .014, .050), (0, .034, .044), (0, .050, .050), (0, .062, .070)], .0065)): m.grid(tube(P, lambda t: (w*(1-.85*t**1.6), w*.55*(1-.8*t**1.6)), (1, 0, 0), R, 7), wrap=True, ends=(True, True))
    m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), a, b, n=8) for z, a, b in ((.044, .012, .011), (.050, .019, .0135), (.060, .0195, .0125), (.068, .014, .008))], wrap=True, ends=(True, True)); m.build('匕首_護手', ['銀白'], '匕首', sharp=30)
    m = Mesh(); zz = np.linspace(-.055, .046, 10); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0138+(.001 if i % 2 else -.0006), .0118+(.001 if i % 2 else -.0006), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('匕首_握把', ['手套'], '匕首', sharp=25)
    m = Mesh(); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r*.85, n=6) for z, r in ((-.054, .0125), (-.059, .0155), (-.070, .0130), (-.090, .0008))], wrap=True, ends=(True, True))
    for q in (1, -1): m.grid([[(h*q, y*k, .059+z*k) for y, z in ((0, .012), (.0075, 0), (0, -.012), (-.0075, 0))] for k, h in ((1, .010), (.9, .0155), (.1, .018))], wrap=True, ends=(False, True))
    m.build('匕首_風晶', ['風晶'], '匕首', sharp=25)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.40):
    """頭髮與臉一起縮小；垂到胸前的長鬢髮在下巴以下逐漸不縮，才會停在原來的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            for v in o.data.vertices: w = float(smooth(fade-.10, fade, v.co[2])); q = 1-(1-k)*max(w, .0); v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '莉絲骨架'
    for f in (lambda: face(data), hair, ornament, torso, jacket, collar, shoulders, arms, waist, skirt, legs, boots, veil, dagger): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '匕首'))
    if '--no-paint' not in sys.argv: import texture; texture.run(out, HEAD, LIFT, data['params'])
    for o in bpy.data.objects:  # 預覽檔：匕首放進兩隻手
        o.select_set(o.type == 'MESH' and o.users_collection[0].name != '匕首')
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    bpy.ops.export_scene.gltf(filepath=f'{out}/blockout.glb', **opt)
    for o in bpy.data.objects: o.select_set(o.type == 'MESH' and o.users_collection[0].name == '匕首')
    bpy.ops.export_scene.gltf(filepath=f'{out}/sword.glb', **opt); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/lise.blend', compress=True)
