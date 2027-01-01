"""幻風・莉絲 正式版。執行：python3 lise.py <遊戲資料.json> <輸出資料夾>
和阿爾共用建模工具（../alder/bl.py）與頭髮、手、額頭的做法；座標直接寫成品尺寸，不再另外套比例。"""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
from bl import *
import alder as A

WARP.clear()
COLORS.update(皮膚=0xffe4d4, 頭髮=0x7fcfbf, 黑綠=0x1f302b, 內裡=0x15211e, 翠綠=0x1f7d63, 淺翠=0x4fc3a0, 銀白=0xe6f1ea, 風晶=0x8dffd6, 手套=0x1a2724, 褲襪=0x24352f, 靴子=0x1f5e4c, 鞋底=0x121b18, 薄紗=0xb6f0d8, 紗領=0xa9e3cd, 銀刃=0xd5e6df, 暗銀=0x8fb0a4)
A.SWATCH[:] = [linear(h) for h in (0x2f7f78, 0x58ada2, 0x8ad6c6, 0xc6f4e6)]  # 髮根 → 髮尾
HEAD, LIFT = .83, .005
mirror1 = lambda P: P*V(-1, 1, 1)

# ── 軀幹：女性體型，腰細、胯寬、胸前微起伏 ──
SUIT = [(.80, .062, .050, .068), (.83, .108, .074, .101), (.865, .1180, .079, .109), (.90, .1175, .079, .108), (.94, .107, .074, .094), (.98, .0895, .068, .076), (1.02, .0755, .062, .063), (1.055, .0705, .059, .058), (1.09, .074, .062, .060), (1.13, .083, .070, .066), (1.17, .092, .083, .072), (1.205, .0985, .091, .0755), (1.235, .1015, .091, .077), (1.27, .1035, .080, .0765), (1.30, .1015, .066, .072), (1.325, .091, .055, .064), (1.345, .068, .047, .055), (1.36, .050, .043, .048)]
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
    Mesh().grid(loft([(1.325, .046, .042, .046, 0, -.006), (1.36, .038, .037, .041, 0, -.007), (1.40, .0355, .0355, .0395, 0, -.008), (1.445, .038, .038, .048, 0, -.009), (1.475, .055, .040, .066, 0, -.010), (1.50, .066, .040, .080, 0, -.012)], 16), wrap=True).build('頸', ['皮膚'], '頸', core=axis, half=True, sharp=0)
    def fold(y, a): m = np.where(np.cos(a) >= 0, a, math.pi-a); return A.sag(y, m, 1.005, 1.085, 2, .035, .014, 0, 1.0)-.05*bump(np.cos(a), 0, .14)*(np.sin(a) > 0)*bump(y, 1.05, .05)
    ys = [.945, .975, .995, 1.01, 1.022, 1.034, 1.046, 1.058, 1.070, 1.082, 1.105, 1.13]; Mesh().grid(A.crumple(loft([(y, *girth(y)) for y in ys], 20), fold), wrap=True).build('內衣', ['內裡'], '身體', core=axis, half=True, sharp=0)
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
    lip = [[p-V(*norm(p*V(1, 0, 1)))*.0065+V(0, .004, 0) for p in rows[0]]]; Mesh().grid(lip+rows, wrap=True).build('上衣', ['黑綠'], '身體', core=axis, sharp=0)
    Mesh().grid([[around(a, hem(a)+dy, g) for a in AZ(N)] for dy, g in ((-.0045, .004), (-.005, .0125), (.0005, .0155), (.0065, .0150), (.0080, .010))], wrap=True).build('上衣_下緣', ['翠綠'], '身體', core=axis, sharp=40)
    # 斜襟：從領口滑向左腰，外銀內翠
    C = lambda y: pc([1.09, 1.14, 1.20, 1.27, 1.33, 1.35], [.060, .046, .024, .002, -.012, -.014], y); ys = [1.101, 1.112, 1.13, 1.165, 1.20, 1.235, 1.27, 1.305, 1.335, 1.352]
    for name, lo, hi, mats, off in (('斜襟', -.0165, .0165, ['翠綠', '淺翠'], .0125), ('斜襟銀線', .0195, .0265, ['銀白'], .0135)):
        m = Mesh(); cols = [(lo, -.004), (lo, 0), (lo*.55+hi*.45 if name == '斜襟' else (lo+hi)/2, .003), (hi*.45+lo*.55 if name == '斜襟' else (lo+hi)/2, .003), (hi, 0), (hi, -.004)]
        m.grid([[on(C(y)+w, y, off+h) for w, h in cols] for y in ys], mat=(lambda r, c: 1 if c == 2 else 0) if len(mats) > 1 else 0); m.build(name, mats, '身體', core=axis, sharp=30)
    # 背後的收腰線與一道翠綠中縫
    m = Mesh(); m.grid([[on(w*(1-.35*k), y, .0095+h, True) for w, h in ((-.009, -.004), (-.008, .003), (.008, .003), (.009, -.004))] for k, y in zip(np.linspace(0, 1, 7), np.linspace(1.082, 1.335, 7))]); m.build('背縫', ['翠綠'], '身體', core=axis, sharp=40)

def collar():
    """高領：前方小缺口，上緣外翻；領前一顆風晶"""
    m = Mesh(); az = np.radians(np.linspace(13, 180, 12)); rows = []
    for t in (0, .3, .62, .88, 1):
        row = []
        for a in az:
            f = max(0, math.cos(a)); h = .062-.010*f**3; r = .0625-.0125*math.sin(t*math.pi/2)**.8+.006*t**4; y = 1.338+.006*(1-f)+h*t; row.append((math.sin(a)*r*1.04, y, math.cos(a)*r*(.97 if f else 1)-.006))
        rows.append(row)
    m.grid(rows, mat=lambda r, c: 1 if r == 3 or c == 0 else 0); m.build('高領', ['黑綠', '淺翠'], '身體', core=axis, half=True, sharp=45, solid=(.0045, 0, 0, 1))
    # 銀葉座與風晶
    c = V(0, 1.318, .0865); m = Mesh(); leaf = [(0, .030), (.010, .014), (.0165, 0), (.009, -.018), (0, -.036), (-.009, -.018), (-.0165, 0), (-.010, .014)]
    m.grid([[c+V(x*k, y*k, h+.05*max(0, -y)*.5-.10*max(0, y)) for x, y in leaf] for k, h in ((1, -.006), (1, .003), (.72, .0065), (.60, .0045))], wrap=True); m.build('領口銀葉', ['銀白'], '身體', core=lambda p: V(0, p[1], .03), sharp=30)
    m = Mesh(); m.grid([[c+V(x*k, y*k, h-.10*max(0, y*k)) for x, y in leaf] for k, h in ((.60, .003), (.44, .0115), (.06, .0140))], wrap=True, ends=(False, True)); m.build('領口風晶', ['風晶'], '身體', core=lambda p: V(0, p[1], .03), sharp=25)

def shoulders():
    """兩片葉形短袖，前後交疊；外緣一圈翠綠"""
    for name, P0, w, mats in (('短袖_內', [(.080, 1.342, -.002), (.120, 1.344, -.002), (.154, 1.326, -.002), (.182, 1.280, -.001), (.1925, 1.222, 0)], .047, ['黑綠', '淺翠']), ('短袖_外', [(.074, 1.350, -.002), (.118, 1.354, -.002), (.154, 1.337, -.002), (.186, 1.297, -.002), (.199, 1.256, -.002)], .046, ['黑綠', '翠綠'])):
        C, T = spline(P0, 7); rows = []
        for i, (c, t) in enumerate(zip(C, T)):
            k = i/6; n = norm(np.cross((0, 0, 1), t)); n = n if n[1] > 0 or n[0] > 0 else -n; open_ = lerp(1.45, 1.75, smooth(0, .8, k)); ang = open_*np.array([-1, -.90, -.62, -.32, 0, .32, .62, .90, 1]); r = w*lerp(.80, 1.0, smooth(0, .6, k)); depth = lerp(.55, .92, smooth(0, .7, k)); point = .046*smooth(.45, 1, k)
            rows.append([c-n*r*depth+n*r*depth*math.cos(a)+V(0, 0, 1)*r*math.sin(a)*1.02+t*point*(math.cos(a*.95)-.62) for a in ang])
        Mesh().grid(rows, mat=lambda r, c: 1 if r == 5 or c in (0, 7) else 0).build(name, mats, '肩', mirror=True, sharp=40, core=lambda p: V(.130*np.sign(p[0]), 1.24, 0), solid=(.0042, -1, 0, 1))

# ── 手臂 ──
ARM = [(.108, 1.300, -.004), (.134, 1.299, -.004), (.150, 1.262, -.003), (.157, 1.20, -.002), (.163, 1.13, 0), (.167, 1.08, 0), (.1705, 1.03, .001), (.176, .96, .002), (.179, .90, .003), (.180, .872, .003)]
ARAD = [(.033, .038), (.0365, .040), (.0345, .0385), (.0315, .0350), (.0285, .0320), (.0265, .0295), (.0285, .0305), (.0255, .0270), (.0195, .0215), (.0190, .0210)]
def arm_ring(y, g, n=12, power=2.0):
    P, R = np.array(ARM)[::-1], np.array(ARAD)[::-1]; x, z = (pc(P[1:, 1]*1.0 if False else P[:-2, 1], P[:-2, k], y) for k in (0, 2)); a, b = (pc(P[:-2, 1], R[:-2, k], y) for k in (0, 1)); return ring((x, y, z), (1, 0, 0), (0, 0, 1), a+g, b+g, n=n, power=power)
def arms():
    P, R = np.array(ARM), np.array(ARAD); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = CubicSpline(d, P); rows = []
    for q in np.array([0, .03, .06, .09, .14, .19, .225, .255, .31])/.31*(d[-1]-.16): t = norm(c(q, 1)) if q else V(1, 0, 0); rows.append(ring(c(q), norm(np.cross(t, (0, 0, 1))), (0, 0, 1), pc(d, R[:, 0], q), pc(d, R[:, 1], q), n=12))
    Mesh().grid(rows, wrap=True).build('手臂', ['皮膚'], '手臂', mirror=True, sharp=0)
    # 長手套：布面、外側一片翠綠護甲、上緣銀白，手腕束口
    def fold(y, a): return A.sag(y, a, .895, .955, 2, .10, .008, .4)+A.sag(y, a, .985, 1.045, 2, .07, .010, 2.2)
    ys = [.872, .890, .903, .914, .926, .938, .950, .985, 1.002, 1.016, 1.030, 1.048]; m = Mesh(); m.grid(A.crumple([arm_ring(y, .0045) for y in ys], fold), wrap=True); m.build('長手套', ['黑綠'], '手臂', mirror=True, sharp=0, core=lambda p: V(.174*np.sign(p[0]), p[1], 0))
    top = lambda a: .012*max(0, math.cos(a))**3
    for name, y0, prof, mat in (('手套上緣', 1.046, ((-.008, .003), (-.0075, .0095), (.002, .0125), (.011, .0115), (.0125, .005)), '銀白'), ('手套束腕', .884, ((-.0065, .002), (-.006, .0085), (.006, .0085), (.0065, .002)), '淺翠')):
        m = Mesh(); m.grid([arm_ring(y0+dy, g, 12)+np.array([(0, top(a)*(dy > 0 or name != '手套束腕')*(name == '手套上緣'), 0) for a in AZ(12)]) for dy, g in prof], wrap=True); m.build(name, [mat], '手臂', mirror=True, sharp=40, core=lambda p: V(.174*np.sign(p[0]), p[1], 0))
    m = Mesh(); rows = []
    for t in np.linspace(0, 1, 9):
        y = lerp(.902, 1.060, t); w = (.20+.62*math.sin(min(1, t/.45)*math.pi/2))*(1-max(0, (t-.45)/.55)**2)+.05; yy = min(y, 1.046); P = np.array(ARM)[::-1]; x, z, rx, rz = pc(P[:-2, 1], P[:-2, 0], yy), pc(P[:-2, 1], P[:-2, 2], yy), pc(P[:-2, 1], np.array(ARAD)[::-1][:-2, 0], yy), pc(P[:-2, 1], np.array(ARAD)[::-1][:-2, 1], yy)
        rows.append([V(x+math.cos(a*w)*(rx+o), y, z+math.sin(a*w)*(rz+o)) for a, o in ((-1.06, .002), (-1, .0095), (0, .0150), (1, .0095), (1.06, .002))])
    m.grid(rows); m.build('手套護甲', ['翠綠'], '手臂', mirror=True, sharp=28, core=lambda p: V(.174*np.sign(p[0]), p[1], 0))
    # 手：共用阿爾的握拳，縮成女性尺寸；握把中心不變（x 0.18、y 0.815）
    WARP['袖與手'] = lambda P: V(.180, .815, .002)+(A.w_arm(P)-V(.180, .815, .002))*V(.80, .88, .80); A.hand(); bpy.data.objects.remove(bpy.data.objects['手背金片']); o = bpy.data.objects['手']; k = o.modifiers.new('減面', 'DECIMATE'); k.ratio = .66; o.modifiers.move(len(o.modifiers)-1, 0)

# ── 腰與裙 ──
def waist():
    N = 22; m = Mesh(); dip = lambda a: -.014*max(0, math.cos(a))**2
    m.grid(hoop([(lambda a: .944+dip(a), .002), (lambda a: .943+dip(a), .0105), (lambda a: .952+dip(a), .0125), (.978, .0105), (1.004, .0105), (1.022, .0115), (1.028, .0095), (1.029, .002)], N), wrap=True, mat=lambda r, c: 1 if r in (0, 1, 5, 6) else 0); m.build('腰封', ['翠綠', '淺翠'], '腰', core=axis, half=True, sharp=40)
    m = Mesh()  # 腰封正面的交叉綁帶
    for k in range(3):
        for s in (1, -1): y = .956+k*.020; m.grid(tube([on(-.017*s, y, .0135), on(0, y+.010, .0160), on(.017*s, y+.020, .0135)], lambda t: (.0032, .0024), (0, 0, 1), CIRCLE(4), 4), wrap=True, ends=(True, True))
    m.build('腰封綁帶', ['銀白'], '腰', core=axis, sharp=0)
    m = Mesh(); y0 = lambda a: .962+.016*math.sin(a)  # 斜掛的銀白腰繩
    m.grid([[around(a, y0(a)+dy, .0135+g) for a in AZ(N)] for dy, g in ((-.0055, -.003), (-.0045, .0035), (0, .0055), (.0045, .0035), (.0055, -.003))], wrap=True); m.build('腰繩', ['銀白'], '腰', core=axis, sharp=0)
    # 右胯的結與兩條垂穗
    c = around(-1.15, .950, .020); u = norm(c*V(1, 0, 1)); s = np.cross((0, 1, 0), u); m = Mesh(); m.grid([ring(c+u*h, s, (0, 1, 0), r, r*1.1, n=8) for h, r in ((-.008, .010), (0, .0135), (.009, .0125), (.015, .006))], wrap=True, ends=(False, True))
    for q in (1, -1): m.grid(tube([c+u*.004, c+s*.024*q+V(0, .018, 0)+u*.006, c+s*.040*q+V(0, .004, 0)+u*.004, c+s*.022*q-V(0, .010, 0)+u*.006, c+u*.006], lambda t: (.0085*(.5+math.sin(t*math.pi)), .0035), u, [(-1, 0), (0, 1), (1, 0), (0, -1)], 9), wrap=True)
    for q, l, o in ((.010, .17, .02), (-.012, .23, .034)): m.grid(tube([c+s*q, c+s*q*1.6+u*.014-V(0, l*.3, 0), c+s*q*2.2+u*(.020+o*.5)-V(0, l*.7, 0), c+s*q*3.6+u*(.018+o)-V(0, l, 0)], lambda t: (.0062+.0085*t-max(0, t-.82)*.075, .0028), u, [(-1, 0), (0, 1), (1, 0), (0, -1)], 9), wrap=True, ends=(True, True))
    m.build('腰結', ['銀白'], '裙', sharp=25)
def leaf(m, az, L, W, y0=.958, flare=(.052, .118), curl=.0, hang=.0, vein=True, off=.012, sway=0.0, n=8):
    """葉形裙片：中脈微隆、兩側往內包，末端尖起外翻"""
    rows = []
    for t in np.linspace(0, 1, n):
        w = W*(.50+.50*math.sin(min(1, t/.46)*math.pi/2))*(1-max(0, (t-.40)/.60)**2.2)+.0016; a = math.radians(az)+sway*t**1.5; out = off+flare[0]*math.sin(min(1, t/.42)*math.pi/2)+(flare[1]-flare[0])*max(0, t-.15)**1.5+curl*max(0, t-.72)**2*4; y = y0-L*t; yc = max(.905, y); row = []
        for s in (-1, -.52, 0, .52, 1):
            da = s*w/max(.07, .100+out); g = out-.016*(abs(s)**1.6)*(.3+t)+(.0055 if s == 0 else 0)*(1-t*.4)+.004*math.sin(s*2.6+az)*t; p = around(a+da, yc, g); row.append(V(p[0], y+.012*abs(s)*t, p[2]))
        rows.append(row)
    m.grid(rows); return [q[2] for q in rows]
def skirt():
    """花瓣裙：外層八片、內層六片，左後最長；正前方敞開，看得到短褲"""
    L = lambda az: .185+.165*max(0, math.cos(math.radians(az-150)))**1.2
    out = [(k, az) for k, az in enumerate((38, 76, 112, 147, 182, 217, 252, 288, 322))]
    spine = []
    for name, pick, mats in (('裙片_翠', 0, ['翠綠', '淺翠']), ('裙片_黑', 1, ['黑綠', '翠綠'])):
        m = Mesh()
        for k, az in out:
            if k % 2 == pick: spine.append((az, leaf(m, az, L(az)+(.012 if k % 2 else 0), .056, off=.0135+.003*(k % 2), curl=.012, sway=.05*math.sin(math.radians(az)))))
        m.build(name, mats, '裙', core=axis, sharp=0, solid=(.0045, 0, 1, 1), even=False)
    m = Mesh()
    for az in (94, 130, 165, 200, 235, 270): leaf(m, az, L(az)*.84+.02, .046, off=.0065, flare=(.040, .092), n=6)
    m.build('裙片_內層', ['淺翠', '淺翠'], '裙', core=axis, sharp=0, solid=(.003, 0, 1, 1), even=False)
    m = Mesh()  # 中脈：沿裙片自己的中線，略高於布面
    for az, Q in spine: u = norm(V(math.sin(math.radians(az)), .25, math.cos(math.radians(az)))); Q = np.array(Q)[1:-1]; n = len(Q); w = np.linspace(.0046, .0010, n); t = np.cross(u, (0, 1, 0)); m.grid([[q-t*a-u*.001, q+u*.0062, q+t*a-u*.001] for q, a in zip(Q+u*.0015, w)])
    m.build('裙片_中脈', ['銀白'], '裙', core=axis, sharp=0)

# ── 腿 ──
lx = lambda y: .0655+max(0, .86-y)*.0225
LEG = [(.40, .0420, .045, .047, -.002), (.44, .0430, .047, .0455, .001), (.48, .0455, .051, .046, .003), (.53, .0505, .054, .0515, .001), (.60, .0590, .0620, .0600, .001), (.68, .0660, .0680, .0680, .001), (.76, .0695, .0715, .0755, -.001), (.82, .0685, .0715, .0825, -.002), (.86, .0665, .0720, .0890, -.003), (.90, .0580, .068, .088, -.003)]
_L = np.array(LEG)
def thigh_ring(y, g, n=14): r, f, b, z = [pc(_L[:, 0], _L[:, i], y) for i in (1, 2, 3, 4)]; return ring((lx(y), y, z), (1, 0, 0), (0, 0, 1), r+g, f+g, b+g, n=n, power=2.05)
legcore = lambda p: V(lx(p[1])*np.sign(p[0]), p[1], 0)
def legs():
    ys = [.434, .443, .452, .464, .476, .488, .500, .515, .535, .57, .61, .65, .69, .735, .78]; m = Mesh(); m.grid(A.crumple([thigh_ring(y, 0) for y in ys], lambda y, a: bump(y, .474, .024)*.035*np.clip(np.sin(a), 0, 1)**2+A.sag(y, a, .445, .505, 2, .035, .008, math.pi*1.5)), wrap=True); m.build('褲襪', ['褲襪'], '腿', mirror=True, sharp=0)
    # 短褲：褲管斜裁，外側較高；上半接骨盆
    hem = lambda a: .742+.022*max(0, math.cos(a)); m = Mesh(); rows = []
    for t in (0, .12, .26, .42, .60, .8, 1): R = [thigh_ring(lerp(hem(a), .875, t), .0055+.0035*(1-t))[i] for i, a in enumerate(AZ(14))]; rows.append(R)
    rows = np.array(rows); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .775, .865, 3, .045, .020, 1.3)), wrap=True); m.build('短褲_褲管', ['黑綠'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([np.array([thigh_ring(hem(a)+dy, g)[i] for i, a in enumerate(AZ(14))]) for dy, g in ((-.0035, .002), (-.004, .0120), (.0075, .0125), (.0085, .006))], wrap=True); m.build('短褲_滾邊', ['淺翠'], '腿', mirror=True, sharp=45, core=legcore)
    m = Mesh(); m.grid(loft([(.792, .010, .028, .040), (.812, .062, .060, .080), (.838, .112, .0775, .104), (.868, .1225, .083, .114), (.90, .1215, .083, .112), (.935, .111, .077, .099), (.965, .097, .073, .083)], 20), wrap=True, ends=(True, False)); m.build('短褲_骨盆', ['黑綠'], '腰', core=axis, half=True, sharp=0)
    # 右大腿的束帶與小風晶
    m = Mesh(); m.grid([thigh_ring(.655+dy, g) for dy, g in ((-.008, -.002), (-.0075, .0045), (.0075, .0045), (.008, -.002))], wrap=True); c = V(lx(.655)+.064+.005, .655, 0); 
    m.v = [mirror1(p) for p in m.v]; m.build('大腿束帶', ['銀白'], '腿', core=legcore, sharp=40)
    m = Mesh(); k = [(0, .016), (.008, 0), (0, -.016), (-.008, 0)]; m.grid([[V(c[0]+h, c[1]+y*s, c[2]+z*s) for z, y in k] for s, h in ((1, -.006), (1, .003), (.1, .0075))], wrap=True, ends=(False, True)); m.v = [mirror1(p) for p in m.v]; m.build('大腿風晶', ['風晶'], '腿', core=legcore, sharp=20)
BOOT = [(.075, .0280, .0320, .0320, -.006), (.105, .0258, .0290, .0315, -.007), (.15, .0275, .0300, .0355, -.008), (.21, .0350, .0345, .0480, -.010), (.27, .0430, .0405, .0595, -.012), (.33, .0470, .0450, .0610, -.011), (.38, .0465, .0475, .0545, -.006), (.425, .0470, .0505, .0505, -.002), (.455, .0505, .0545, .0530, .001)]
_B = np.array(BOOT)
def on_boot(a, y, off): r, f, b, z = [pc(_B[:, 0], _B[:, i], y) for i in (1, 2, 3, 4)]; c = math.cos(a); return V(lx(y)+math.sin(a)*(r+off), y, z+c*((f if c > 0 else b)+off))
def boots():
    m = Mesh(); ys = [.070, .086, .100, .114, .128, .144, .165, .20, .24, .285, .33, .375, .42, .448]; rows = np.array([[on_boot(math.pi/2-a, y, 0) for a in AZ(14)] for y in ys]); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .082, .150, 3, .075, .006, 1.2)), wrap=True); m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=0, core=legcore)
    az = AZ(14); up = lambda a: .440+.030*max(0, math.cos(a))**3-.012*max(0, -math.cos(a))  # 反摺靴口：前高後低，外側有一道缺口
    m = Mesh(); m.grid([[on_boot(a, .448, g)*V(1, 0, 1)+V(0, up(a)+dy, 0) for a in az] for dy, g in ((-.034, .001), (-.0345, .0085), (-.012, .0140), (.006, .0135), (.007, .0085), (0, .002))], wrap=True); m.build('靴口', ['銀白'], '腿', mirror=True, sharp=40, core=legcore)
    # 正面的淺翠脊線與兩側刺繡條
    m = Mesh()
    for a0, w, y0, y1 in ((0, .125, .135, .412), (1.55, .075, .20, .395)):
        m.grid([[on_boot(a0+w*s*(1-.55*abs(t-.55)*1.6), lerp(y0, y1, t), o) for s, o in ((-1.05, -.002), (-.9, .0042), (0, .0068), (.9, .0042), (1.05, -.002))] for t in np.linspace(0, 1, 8)])
    m.build('靴_脊線', ['淺翠'], '腿', mirror=True, sharp=30, core=legcore)
    m = Mesh(); m.grid([[on_boot(a, .112+dy+.010*math.cos(a), g) for a in az] for dy, g in ((-.0075, .000), (-.007, .0065), (.007, .0065), (.0075, .000))], wrap=True); m.build('踝環', ['銀白'], '腿', mirror=True, sharp=40, core=legcore)
    # 腳踝的小翅膀：三根羽片，由踝環外側往後上方展開
    m = Mesh(); q = on_boot(1.75, .118, .006)
    for L, el, back, w in ((.120, 62, .55, .0150), (.096, 40, .75, .0130), (.070, 16, .90, .0110)):
        e = math.radians(el); d = norm(V(.34, math.sin(e)*1.3, -math.cos(e)*back-.15)); P = [q, q+d*L*.35+V(.010, .002, -.004), q+d*L*.7+V(.011, .008, -.004), q+d*L+V(.005, .018, .004)]
        m.grid(tube(P, lambda t: (w*(.55+.6*math.sin(min(1, t/.4)*math.pi/2))*(1-max(0, (t-.35)/.65)**2)+.0006, .0026*(1-t)+.0005), (1, 0, -.1), [(-1, 0), (-.2, 1), (1, 0), (-.2, -1)], 6), wrap=True, ends=(True, True))
    m.build('踝翅', ['銀白'], '腿', mirror=True, sharp=25)
    # 鞋：尖頭、低跟
    X = lx(.04); m = Mesh(); zz = np.array([-.052, -.046, -.030, -.008, .018, .046, .076, .104, .126, .142, .149]); w = pc([-.052, -.044, -.025, .01, .05, .085, .118, .142, .149], [.008, .0205, .0265, .0265, .0300, .0325, .0250, .0120, .003], zz); top = pc([-.052, -.04, -.01, .02, .05, .09, .125, .149], [.072, .098, .112, .096, .068, .049, .037, .020], zz); base = pc([-.052, -.03, 0, .03, .06, .149], [.040, .040, .034, .018, .010, .011], zz); rows = []; a = AZ(12)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz): h = top[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.8*w[i]*(1-.20*np.clip(sy, 0, 1)**2*(h > .05)); y = base[i]+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x, y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, mat=lambda r, c: 1 if r >= 7 else 0, ends=(True, True)); m.build('鞋身', ['靴子', '翠綠'], '腿', mirror=True, sharp=0)
    m = Mesh(); o = AZ(14); z = .0485-np.cos(o)*.1030; ww = pc([-.055, -.044, -.025, .01, .05, .085, .118, .152], [0, .0220, .0285, .0285, .0320, .0345, .0270, 0], z); bz = pc([-.055, -.03, 0, .03, .06, .152], [.043, .043, .037, .021, .013, .014], z); lo = np.maximum(0, bz-.011); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .0006), y, z*(1+g*2)], -1)
    m.grid([S(-.004, bz+.001), S(.001, bz), S(.001, lo), S(-.003, lo)], wrap=True, ends=(False, True)); m.grid(loft([(0, .0125, .0125, .0125, X, -.036), (.016, .0135, .0135, .0135, X, -.035), (.036, .0225, .020, .0175, X, -.031)], 8, 2.4), wrap=True, ends=(True, False)); m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40)

# ── 薄紗披帶 ──
def veil():
    """肩後兩條長披帶，不等長；順著遊戲的飄動骨走，布面有縱向皺褶。另有一圈披在肩上的窄紗"""
    D = json.load(open(sys.argv[1]))['bones']; B = {b['name']: V(*b['at']) for b in D}
    for s, tip, last in (('L', (.400, .355, -.315), 9), ('R', (-.385, .675, -.262), 8)):
        k = 1 if s == 'L' else -1; P = [V(.052*k, 1.338, -.078)]+[B[f'veil{s}{i}'] for i in (1, 2, 3, 4)]+([V(.31, .52, -.285)] if s == 'L' else [])+[V(*tip)]; m = Mesh(); sect = [(u, .17*math.sin(u*7.2+.6)) for u in np.linspace(-1, 1, 9)]
        W = lambda t: (.022+.066*math.sin(min(1, t/.62)*math.pi/2)**1.2)*(1-max(0, (t-.70)/.30)**1.8)+.0015
        m.grid(tube(P, lambda t: (W(t), W(t)*(.35+.65*t)), lambda c: V(c[0]*.35, .12, -1), sect, 14, twist=lambda t: .55*k*np.asarray(t)**1.3)); m.build(f'披帶{s}', ['薄紗'], '披帶', core=lambda p: V(0, p[1]-.1, .2), sharp=0)
    m = Mesh(); Q = [V(math.sin(a)*(.078+.006*math.sin(3*a)), 1.352-.030*max(0, math.cos(a))**2+.004*math.sin(2*a+.5), math.cos(a)*(.066 if math.cos(a) > 0 else .068)+.014*max(0, math.cos(a))-.006) for a in AZ(24)]; rows = []
    for i, c in enumerate(Q): n = norm(c*V(1, 0, 1)); t = norm(Q[(i+1) % 24]-Q[i-1]); u = np.cross(t, n); w = .015+.004*math.sin(i*2.1); rows.append([c+n*x+u*y*w/.015 for x, y in ((-.010, .013), (.004, .015), (.009, .004), (.005, -.002), (.0085, -.009), (-.002, -.017), (-.012, -.008))])
    m.grid(np.array(rows+rows[:1]).transpose(1, 0, 2)[:, :-1], wrap=True); m.build('紗巾', ['紗領'], '身體', core=lambda p: V(p[0]*.93, 1.345, p[2]*.93), sharp=0)
    m = Mesh()  # 固定披帶的銀葉扣
    for k in (1, -1): c = on(.052*k, 1.330, .020, True); m.grid([[c+V(x*q+.006*k*h*100*0, y*q, -h) for x, y in ((0, .024), (.0105, .006), (.008, -.012), (0, -.026), (-.008, -.012), (-.0105, .006))] for q, h in ((1, -.006), (1, .004), (.35, .010))], wrap=True, ends=(False, True))
    m.build('披帶扣', ['銀白'], '身體', core=lambda p: V(p[0], p[1], -.05), sharp=25)

# ── 頭髮 ──
H, wisp, fork, sweep, FLAT, C0 = A.H, A.wisp, A.fork, A.sweep, A.FLAT, A.C0
def hair():
    """不對稱短髮：髮旋偏右後，頭頂往四周散開；後腦短而蓬，髮尾往右後方翹；左側一道長鬢髮到胸口"""
    A.VOL = .86; kw = dict(coll='頭髮', sharp=0, ball=(A.HUB+V(0, .02, 0), .45), tint=True); done = lambda m, name: m.build(name, ['頭髮'], core=(lambda p: A.HUB) if name == '頭皮' else None, **kw)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -24, float(smooth(46, 112, d)))-10*max(0, -math.cos(math.radians(d)))**.5+(8 if i % 2 and d > 95 else 0)
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    # 內層：貼頸的深色髮束
    m = Mesh()
    for a, lo, r, w in ((108, -40, 1.12, .030), (130, -50, 1.05, .032), (154, -55, 1.06, .033), (178, -60, 1.0, .034), (202, -56, 1.05, .033), (226, -50, 1.08, .032), (248, -42, 1.14, .030)): wisp(m, [H(a, 8, 1.05), H(a, -16, 1.13), H(a-2, lo*.66, 1.10), H(a-7, lo, r)], w, n=6, thick=.40, sharp=1.2, dark=.60)
    done(m, '髮_內層')
    # 下層：髮尾在耳下往外翹，越往右後翹越高（像被風帶著走）
    m = Mesh()
    for a, el, r, w, fl, tw in ((96, -38, 1.32, .038, -.06, ((8, 6, .05, .5),)), (120, -43, 1.36, .040, -.07, ((9, 8, .07, .5),)), (146, -45, 1.42, .043, -.09, ((-9, 8, .08, .5),)), (172, -44, 1.48, .044, -.11, ((9, 9, .08, .5),)), (198, -41, 1.56, .044, -.13, ((-9, 9, .08, .5),)), (224, -36, 1.62, .042, -.15, ((-10, 9, .08, .5),)), (248, -30, 1.60, .038, -.15, ((9, 8, .06, .5),)), (268, -30, 1.46, .032, -.10, ())):
        sweep(m, (a, 40), (a-3, el, r), w, R=(1.05, 1.20), flick=fl*1.5, up=.030, twigs=tw, n=8, dark=.26)
    done(m, '髮_下層'); m = Mesh()
    # 上層：由髮旋散開，包住後腦；長短交錯
    for ro, tip, w, fl, tw in (((70, 78), (92, -14, 1.30), .042, -.03, ((9, 8, .04, .48),)), ((104, 80), (116, -22, 1.36), .045, -.05, ((-10, 9, .05, .48),)), ((136, 80), (140, -16, 1.42), .047, -.07, ((10, 9, .05, .48),)), ((164, 80), (165, -24, 1.44), .048, -.08, ((-10, 10, .05, .48),)), ((192, 80), (189, -17, 1.48), .048, -.10, ((10, 9, .05, .48),)), ((220, 80), (213, -23, 1.52), .047, -.11, ((-11, 9, .05, .48),)), ((246, 79), (236, -14, 1.52), .044, -.11, ((10, 9, .05, .48),)), ((270, 78), (258, -18, 1.42), .040, -.07, ((-9, 8, .04, .48),))):
        sweep(m, ro, tip, w, R=(1.06, 1.27), flick=fl*1.3, up=.016, twigs=tw, n=9, dark=.08)
    done(m, '髮_上層'); m = Mesh()
    for ro, tip, w, bd in (((20, 84), (64, 26, 1.33), .038, .05), ((-30, 84), (-70, 28, 1.33), .038, -.05), ((120, 86), (128, 30, 1.40), .040, .06), ((200, 86), (176, 26, 1.42), .041, .05), ((240, 86), (222, 30, 1.42), .040, -.06)): sweep(m, ro, tip, w, R=(1.09, 1.33), bend=bd, n=9, belly=.45, sharp=1.6)
    done(m, '髮_頂部')
    # 瀏海：三大束由右側分線往左掃，束與束互相重疊；髮尾往同一邊彎，只在眉上留兩個小空隙
    m = Mesh()
    for Q, w, tw, k in (
        ([(-22, 74, 1.06), (-10, 62, 1.27), (2, 42, 1.30), (13, 24, 1.23), (22, 9, 1.17)], .040, ((-10, 5, .0, .55),), dict(n=11)),
        ([(-20, 72, 1.06), (6, 62, 1.31), (26, 44, 1.34), (39, 23, 1.26), (48, 3, 1.20)], .044, ((-10, 6, .0, .55), (5, 4, .05, .34)), dict(n=12)),
        ([(-24, 73, 1.06), (-24, 60, 1.28), (-18, 42, 1.31), (-9, 26, 1.24), (0, 13, 1.19)], .036, ((9, 5, .02, .5),), dict(n=10)),
        ([(-25, 73, 1.06), (-38, 60, 1.30), (-38, 41, 1.33), (-31, 23, 1.25), (-22, 8, 1.19)], .040, ((-9, 5, .0, .55),), dict(n=11)),
        ([(-18, 71, 1.06), (24, 66, 1.32), (50, 46, 1.38), (60, 18, 1.30), (66, -14, 1.24)], .044, ((-9, 8, .0, .5),), dict(n=12)),
        ([(-26, 72, 1.06), (-54, 60, 1.33), (-63, 40, 1.37), (-61, 15, 1.28), (-53, -12, 1.21)], .042, ((-9, 9, .02, .5),), dict(n=12))): fork(m, Q, w, tw, sharp=1.15, **k)
    done(m, '髮_瀏海')
    # 鬢髮：右側到下巴；左側長至胸口，三束纏成一道
    m = Mesh()
    wisp(m, [H(-66, 46, 1.06), H(-73, 16, 1.22), H(-73, -12, 1.20), H(-69, -34, 1.14), H(-63, -50, 1.10)], .026, n=10, sharp=1.2); wisp(m, [H(-84, 44, 1.06), H(-91, 12, 1.24), H(-91, -14, 1.24), H(-90, -36, 1.22), H(-97, -54, 1.26)], .034, n=10, sharp=1.2, dark=.14)
    wisp(m, [H(86, 44, 1.06), H(92, 12, 1.24), H(92, -14, 1.24), H(90, -38, 1.20), H(86, -56, 1.18)], .034, n=10, sharp=1.2, dark=.16)
    L = [H(64, 48, 1.06), H(71, 18, 1.24), H(71, -10, 1.24), V(.128, 1.416, .074), V(.118, 1.302, .104), V(.128, 1.190, .112), V(.112, 1.078, .110)]
    wisp(m, L, .033, n=17, thick=.36, belly=.30, base=.50, sharp=1.9, dark=-.55)
    wisp(m, [H(78, 46, 1.05), H(83, 14, 1.20), H(81, -14, 1.19), V(.140, 1.408, .044), V(.138, 1.300, .070), V(.152, 1.196, .078), V(.148, 1.120, .082)], .028, n=16, thick=.36, belly=.32, base=.55, sharp=1.7, dark=-.15)
    wisp(m, [L[2]+V(-.010, 0, .004), V(.106, 1.420, .086), V(.096, 1.322, .112), V(.098, 1.235, .124), V(.084, 1.158, .124)], .013, n=12, thick=.5, belly=.35, sharp=1.5, sect=FLAT, dark=.05)
    done(m, '髮_鬢髮')
    m = Mesh()  # 呆毛與細髮
    wisp(m, [H(190, 82, 1.16), C0+V(-.010, .190, -.034), C0+V(-.036, .204, -.050), C0+V(-.060, .192, -.060)], .0085, n=9, thick=.55, sect=FLAT); wisp(m, [H(40, 80, 1.16), C0+V(.026, .182, .016), C0+V(.046, .183, .022)], .0060, n=7, thick=.55, sect=FLAT)
    wisp(m, [H(-16, 70, 1.14), H(-2, 58, 1.42), H(6, 38, 1.42), H(3, 20, 1.33), H(-2, 10, 1.27)], .0075, n=8, thick=.6, sect=FLAT); done(m, '髮_細髮')
def ornament():
    """右側髮飾：銀白風渦與三片薄羽"""
    c = H(-76, 26, 1.42); u = norm(c-C0); s = norm(np.cross((0, 1, 0), u)); v = np.cross(u, s); m = Mesh()
    m.grid(tube([c+u*.004*(1-i/9)+(s*math.cos(i*1.0)+v*math.sin(i*1.0))*(.005+i*.0026) for i in range(10)], lambda t: (.0042*(1-.55*t), .0036), u, CIRCLE(5), 20), wrap=True, ends=(True, True)); 
    for L, an, w in ((.150, -1.15, .0150), (.118, -.72, .0135), (.088, -1.58, .0115)):
        d = s*math.cos(an)*-1+v*math.sin(an); P = [c-u*.002, c+d*L*.35+u*.010, c+d*L*.7+u*.008, c+d*L-u*.006+v*.008]; m.grid(tube(P, lambda t: (w*(.45+.65*math.sin(min(1, t/.45)*math.pi/2))*(1-max(0, (t-.45)/.55)**2)+.0005, .0024), u, [(-1, 0), (-.15, 1), (1, 0), (-.15, -1)], 9), wrap=True, ends=(True, True))
    m.build('髮飾_銀羽', ['銀白'], '頭髮', sharp=25); m = Mesh(); m.grid([[c+(s*x+v*y)*k+u*h for x, y in ((0, 1), (.7, 0), (0, -1), (-.7, 0))] for k, h in ((.009, 0), (.009, .004), (.001, .009))], wrap=True, ends=(False, True)); m.build('髮飾_風晶', ['風晶'], '頭髮', sharp=20)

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
        ex, ey = q['eyeSpacing']/2, q['eyeHeight']; squint = .07*np.exp(-((np.abs(P[:, 0])-ex)/.036)**2-np.maximum(0, np.abs(P[:, 1]-ey)-.014)**2/.017**2); P[:, 1] = ey-.002+(P[:, 1]-ey+.002)*(1-squint)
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
    for c in ('臉', '頭髮'):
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
    for o in bpy.data.objects:  # 預覽檔：匕首放進兩隻手
        o.select_set(o.type == 'MESH' and o.users_collection[0].name != '匕首')
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    bpy.ops.export_scene.gltf(filepath=f'{out}/blockout.glb', **opt)
    for o in bpy.data.objects: o.select_set(o.type == 'MESH' and o.users_collection[0].name == '匕首')
    bpy.ops.export_scene.gltf(filepath=f'{out}/sword.glb', **opt); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/lise.blend', compress=True)
