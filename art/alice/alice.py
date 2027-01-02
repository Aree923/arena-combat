"""白銀・艾莉絲 粗模。執行：python3 alice.py <遊戲資料.json> <輸出資料夾>
一句話：安靜的書法家，全身只有紙白、墨黑與銀；線條一筆到底，收筆乾淨。
保留舊模型的軍帽、左撥瀏海、及胸長鬢、及腿平切長髮、斜襟、黑白十片裙、右肩銀結、左肩銀帶與籠手軍刀。座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy')]
from bl import *
import alder as A, lise as L, amy as M
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, grade, fall, H, C0
from amy import borrow, strip, bang, cut
WARP.clear()
COLORS.update(皮膚=0xffe9df, 頭髮=0xe6e9f2, 紙白=0xf5f6fa, 墨黑=0x25272f, 深墨=0x1a1c23, 銀=0xd3dae6, 暗銀=0x9aa6bb, 手套=0x20222a, 褲襪=0x2b2d36, 靴子=0x1c1e25, 鞋底=0x8f99ab, 刀刃=0xe9eef6, 白鋼=0xffffff)
A.SWATCH[:] = [linear(h) for h in (0x8f99b6, 0xb9c1d5, 0xdbe0ec, 0xf3f5fa)]
L.EYE.update(top=0x3f475c, mid=0x8896b2, low=0xdde7f5, rim=0x2c3242, pupil=0x20242f, glow=0xf6faff)
HEAD, LIFT, VOL = .985, -.004, .44
armcore = lambda p: V(.165*np.sign(p[0]), p[1], 0)
def remat(name, *mats):
    for i, k in enumerate(mats): bpy.data.objects[name].data.materials[i] = material(k)
def cross(m, c, u, r, up=V(0, 1, 0), h=.004, foot=1.35):
    """銀十字：四臂往外略寬，直臂下端較長"""
    u = norm(u); s = norm(np.cross(up, u)); v = np.cross(u, s); a, b = .17, .30
    K = [(-b, 1), (b, 1), (a, a), (1, b), (1, -b), (a, -a), (b, -foot), (-b, -foot), (-a, -a), (-1, -b), (-1, b), (-a, a)]
    R = lambda k, q: [c+(s*x*k+v*y*k)*r+u*q for x, y in K]; m.grid([R(1, -h), R(1, h*.6), R(.86, h)], wrap=True, ends=(False, True))

# ── 上身：白色斜襟長制服 ──
SL = lambda y: pc([.985, 1.05, 1.12, 1.20, 1.27, 1.315, 1.345], [-.014, -.026, -.044, -.054, -.049, -.034, -.020], y)   # 斜襟的走向：由右頸側往下，到腰再收回中間
def coat():
    ys = [.965, .99, 1.02, 1.05, 1.08, 1.11, 1.145, 1.18, 1.21, 1.24, 1.27, 1.30, 1.325, 1.345]; N = 24
    Mesh().grid([[around(a, y, .0075) for a in AZ(N)] for y in ys], wrap=True).build('制服', ['紙白'], '服裝', core=axis, sharp=0)
    Y = np.linspace(1.342, 1.050, 14); m = Mesh(); m.grid([[on(SL(y)+x, y, .0078+h) for x, h in ((-.0085, -.003), (-.0080, .0035), (.0080, .0045), (.0088, -.003))] for y in Y]); m.build('斜襟', ['墨黑'], '服裝', core=axis, sharp=35)
    m = Mesh(); m.grid([[on(SL(y)+.0108+x, y, .0078+h) for x, h in ((-.0024, -.002), (0, .0040), (.0024, -.002))] for y in Y]); m.build('斜襟銀線', ['銀'], '服裝', core=axis, sharp=0)
    m = Mesh()
    for y in (1.285, 1.235, 1.185, 1.135, 1.088): c = on(SL(y)-.019, y, .0085); u = norm(c*V(1, 0, 1)); s = norm(np.cross((0, 1, 0), u)); m.grid([ring(c+u*h, s, (0, 1, 0), r, r, n=8) for h, r in ((-.002, .0060), (.0028, .0060), (.0045, .0030))], wrap=True, ends=(False, True))
    m.build('銀釦', ['銀'], '服裝', sharp=30)
    m = Mesh()
    for x0, x1 in ((.056, .040), (-.056, -.040)): m.grid([[on(lerp(x0, x1, t)*(1-.25*math.sin(t*math.pi))+x, lerp(1.30, 1.05, t), .0078+h, True) for x, h in ((-.0022, -.002), (0, .0026), (.0022, -.002))] for t in np.linspace(0, 1, 8)])
    m.build('背縫', ['暗銀'], '服裝', core=axis, sharp=0)
def collar():
    def R(y, r): return [V(math.sin(a)*r*1.05, y-.005*max(0, math.cos(a)), math.cos(a)*r-.005) for a in AZ(20)]
    m = Mesh(); m.grid([[around(a, y, g) for a in AZ(20)] for y, g in ((1.333, .0060), (1.334, .0110), (1.346, .0100))]+[R(1.365, .0555), R(1.384, .0530), R(1.3845, .0455), R(1.365, .046)], wrap=True); m.build('高領', ['墨黑'], '服裝', core=axis, sharp=40)
    m = Mesh(); m.grid([R(1.380, .0490), R(1.3805, .0562), R(1.3885, .0562), R(1.389, .0450)], wrap=True); m.build('領緣', ['銀'], '服裝', core=axis, sharp=40)
def waist():
    N = 24; lo, hi = (lambda a: .992), (lambda a: 1.058+.010*max(0, math.cos(a))**3); q = lambda t: (lambda a: lerp(lo(a), hi(a), t))
    m = Mesh(); m.grid(hoop([(q(0), .004), (q(0), .0150)]+[(q(t), .0150) for t in (.2, .5, .8)]+[(q(1), .0150), (q(1), .004)], N), wrap=True); m.build('束腰', ['墨黑'], '腰', core=axis, sharp=40)
    m = Mesh()
    for y in (1.006, 1.023, 1.040): strip(m, [on(x, y+h, .0165) for x, h in ((.006, -.006), (.021, .0005), (.036, .007))], .0030, .0028, (0, 0, 1), n=5)
    m.build('束腰銀帶', ['銀'], '腰', sharp=30)
    m = Mesh(); m.grid(hoop([(.974, .006), (.9745, .0170), (.9905, .0170), (.991, .006)], N), wrap=True); m.build('銀腰帶', ['銀'], '腰', core=axis, sharp=40)
    m = Mesh(); cross(m, around(.72, .974, .0215), around(.72, .974, .02)*V(1, 0, 1), .0200); m.build('腰間十字', ['銀'], '腰', sharp=25)

def stud(m, c, u, r, h=.0045):
    u = norm(u); s = norm(np.cross((0, 1, 0) if abs(u[1]) < .9 else (0, 0, 1), u)); m.grid([ring(c+u*k, s, np.cross(u, s), q, q, n=8) for k, q in ((-.002, r), (h*.6, r), (h, r*.5))], wrap=True, ends=(False, True))
def trims():
    """小五金：腰扣、束腰背後綁帶、左肩章、帽側釦"""
    m = Mesh(); c = on(0, .9825, .0170); K = lambda a, b, z: [c+V(x*a, y*b, z) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; m.grid([K(.019, .0125, -.003), K(.019, .0125, .0045), K(.0125, .0070, .0045), K(.0125, .0070, .0010)], wrap=True); m.grid([K(.0028, .0110, .001), K(.0028, .0110, .0060)], wrap=True, ends=(False, True)); m.build('腰扣', ['銀'], '腰', sharp=30)
    m = Mesh()
    for i in range(4):
        for q in (1, -1): y = 1.000+i*.0135; strip(m, [on(-.014*q, y, .0160, True), on(0, y+.0065, .0178, True), on(.014*q, y+.013, .0160, True)], .0017, .0018, (0, 0, -1), n=3)
    m.build('束腰綁繩', ['銀'], '腰', sharp=30)
    m = Mesh(); P = [V(.072, 1.337, .002), V(.100, 1.333, .001), V(.123, 1.3215, .000), V(.142, 1.3060, .000)]; C, T = spline(P, 6); m.grid([[q+V(0, h*t[0], 0)+V(-t[1]*h, 0, 0)+V(0, 0, z*(.019+.004*i/5)) for z, h in ((-1, .000), (-1, .0065), (0, .0095), (1, .0065), (1, .000))] for i, (q, t) in enumerate(zip(C, T))], ends=(True, True)); m.build('左肩章', ['墨黑'], '服裝', core=lambda p: V(p[0], 1.2, 0), sharp=35)

# ── 黑白十片褶裙 ──
PLEAT = [(-19.5, 1), (-10, 1), (0, 1.12), (10, 1), (19.5, 1), (16.5, 0), (27, 0), (36, .12), (45, 0), (55.5, 0)]   # 一組：白片在外，黑片折進裡面
def hemline(t, a, k):
    y = lerp(.984, .482-.012*max(0, -math.cos(a))+.010*(k < .5), t); out = .0085+.006*float(smooth(0, .30, t))+.122*t**1.12+(k-.5)*(.005+.027*t); p = around(a, max(.895, y), out); return V(p[0], y, p[2])
def skirt():
    col = [(math.radians(18+72*i+a), k) for i in range(5) for a, k in PLEAT]; T = [0, .10, .24, .44, .66, .86, .925, .945, 1]; m = Mesh(); W = len(col)
    def mat(r, c): q = c % 10; white = q < 4; return (1 if r == 6 else 0) if white else (2 if r == 6 and q in (5, 6, 7, 8) else 1)
    m.grid([[hemline(t, a, k) for a, k in col] for t in T], wrap=True, mat=mat); m.build('褶裙', ['紙白', '墨黑', '銀', '深墨'], '裙', core=axis, sharp=30, solid=(.0036, -1, 0, 0), even=False); cut('褶裙')

# ── 手臂：合身白袖、黑色翻口袖 ──
def arms():
    borrow(L.arms, '手'); remat('手', '手套'); P, R = np.array(L.ARM), np.array(L.ARAD); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = CubicSpline(d, P); rows = []
    for q in np.array([-.006, .012, .030, .048, .068, .092, .125, .165, .20, .225, .25, .28, .32, .37]): t = norm(c(q, 1)+V(0, -.35*(q < .05), 0)); g = .0078+.0050*math.exp(-((q-.055)/.030)**2); q_ = max(0, q); rows.append(ring(c(q), norm(np.cross(t, (0, 0, 1))), (0, 0, 1), pc(d, R[:, 0], q_)+g, pc(d, R[:, 1], q_)+g, n=14))
    Mesh().grid(A.crumple(rows, lambda y, a: A.sag(y, a, 1.03, 1.11, 2, .07, .006, 2.6)*(y < 1.2)), wrap=True).build('袖', ['紙白'], '手臂', mirror=True, sharp=0)
    Mesh().grid([arm_ring(y, .002, 12) for y in (.862, .885, .91, .95)], wrap=True).build('手套腕', ['手套'], '手臂', mirror=True, sharp=0, core=armcore)
    m = Mesh(); m.grid([arm_ring(y, g, 16) for y, g in ((.975, .006), (.9745, .0135), (.950, .0160), (.920, .0210), (.905, .0240), (.904, .0160), (.925, .010))], wrap=True); m.build('翻口袖', ['墨黑'], '手臂', mirror=True, sharp=40, core=armcore)
    m = Mesh()
    for y, g in ((.904, .0240), (.974, .0130)): m.grid([arm_ring(y+dy, g+h, 16) for dy, h in ((-.0045, -.007), (-.004, .0032), (.004, .0026), (.0045, -.007))], wrap=True)
    m.build('袖口銀邊', ['銀'], '手臂', mirror=True, sharp=40, core=armcore)
    m = Mesh()
    for y in (.925, .950): a = math.radians(38); q = arm_ring(y, .0185, 36)[4]; stud(m, q, q-V(float(pc([.9, 1], [.177, .163], y)), y, .002), .0052)
    m.build('袖釦', ['銀'], '手臂', mirror=True, sharp=30)
# ── 腿：黑褲襪、短靴 ──
def legs():
    Mesh().grid([leg_ring(y, .0015) for y in (.37, .40, .44, .48, .53, .60, .67, .74, .80, .86)], wrap=True).build('褲襪', ['褲襪'], '腿', mirror=True, sharp=0, core=legcore); borrow(L.legs, '短褲_骨盆'); remat('短褲_骨盆', '褲襪')
    top = lambda a: .425+.016*max(0, math.cos(a)); a14 = AZ(14); ys = [.064, .085, .104, .125, .155, .20, .25, .30, .35, .39]
    m = Mesh(); m.grid(A.crumple([leg_ring(y, .0050) for y in ys]+[np.array([leg_ring(top(a), .0062)[i] for i, a in enumerate(math.pi/2-a14)])], lambda y, a: A.sag(y, a, .075, .140, 2, .05, .006, 1.2)), wrap=True); m.build('軍靴', ['靴子'], '腿', mirror=True, sharp=0, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, top(a)+dy, g) for a in a14] for dy, g in ((-.016, .003), (-.0158, .0110), (.003, .0120), (.0036, .002))], wrap=True); m.build('靴口', ['銀'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); m.grid([[on_leg(s*.10, lerp(.120, .400, t), o) for s, o in ((-1, .003), (0, .0092), (1, .003))] for t in np.linspace(0, 1, 8)]); m.build('靴前銀線', ['暗銀'], '腿', mirror=True, sharp=20, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, .118+dy+.010*math.cos(a), g) for a in AZ(12)] for dy, g in ((-.0085, .004), (-.008, .0095), (.008, .0095), (.0085, .004))], wrap=True); m.build('靴帶', ['墨黑'], '腿', mirror=True, sharp=40, core=legcore)
    m = Mesh(); a = 1.05; q = on_leg(a, .118+.010*math.cos(a), .0100); stud(m, q, V(math.sin(a), 0, math.cos(a)), .0085, .0040); m.build('靴帶扣', ['銀'], '腿', mirror=True, sharp=30)
    borrow(L.boots, '鞋身', '鞋底'); remat('鞋身', '靴子'); remat('鞋底', '鞋底')

# ── 右肩銀結、左肩銀帶 ──
def cord(m, P, r, n, k=6): m.grid(tube(P, lambda t: (r, r), (.3, 1, .2), CIRCLE(k), n), wrap=True, ends=(True, True))
def knot():
    c = V(-.158, 1.312, .020); u = norm(V(-.62, .62, .48)); s = norm(np.cross((0, 1, 0), u)); v = np.cross(u, s); m = Mesh()
    P = [c+(s*(math.sin(a)+2*math.sin(2*a))+v*(math.cos(a)-2*math.cos(2*a)))*.0118-u*math.sin(3*a)*.0062+u*.006 for a in np.linspace(0, TAU, 25)]; cord(m, P, .0056, 40, 5)   # 三葉結：一條繩一筆編完
    cord(m, [c+u*.004, V(-.150, 1.262, .070), V(-.118, 1.205, .102), V(-.082, 1.222, .112), V(-.060, 1.290, .098)], .0044, 15, 5)   # 飾繩繞過胸前，收在斜襟上
    cord(m, [c+u*.002, V(-.163, 1.240, .058), V(-.128, 1.165, .104), V(-.083, 1.178, .118), V(-.063, 1.240, .112)], .0038, 15, 5)
    for x, z, y1 in ((-.186, .034, 1.150), (-.190, .012, 1.115)):
        cord(m, [c+u*.004, V(x-.006, 1.270, z), V(x-.006, (1.27+y1)/2, z), V(x-.004, y1, z)], .0036, 8, 5); q = V(x-.004, y1, z); m.grid([ring(q+V(0, y, 0), (1, 0, 0), (0, 0, 1), r, r, n=7) for y, r in ((.012, .003), (.006, .0078), (-.004, .0072), (-.008, .0060), (-.052, .0098))], wrap=True, ends=(True, True))
    m.build('肩結', ['銀'], '披帶', sharp=35)
def sash():
    """左肩往後垂到膝的銀帶：像一筆長捺，起筆窄、中段飽、尾端斜收"""
    P = [V(.100, 1.335, -.022), V(.116, 1.318, -.078), V(.136, 1.18, -.130), V(.160, .98, -.178), V(.182, .76, -.226), V(.196, .50, -.262)]; n = 18; C, T = spline(P, n); m = Mesh(); rows = []
    for i, (c, t) in enumerate(zip(C, T)):
        k = i/(n-1); w = .018+.012*math.sin(min(1, k/.7)*math.pi/2); s = norm(V(1, 0, .42)-t*(V(1, 0, .42)@t)); o = np.cross(s, t); rows.append([c+s*q*w+o*(.006*math.sin(k*7+q*1.6)*k**.6-.004*(1-q*q))+t*.030*q*(i == n-1) for q in (-1, -.5, 0, .5, 1)])
    m.grid(rows); m.tint(np.repeat(grade([(0, 0xeef1f7), (.6, 0xd5dce8), (1, 0x8c98b0)], np.linspace(0, 1, n)), 5, 0)); m.build('銀帶', ['白鋼'], '披帶', core=lambda p: V(p[0]*.6, p[1], 0), sharp=0, solid=(.0030, 0, 0, 0), even=False, tint=True); cut('銀帶')
    m = Mesh(); c = V(.108, 1.337, .002); u = norm(V(.45, .80, .35)); s = norm(np.cross((0, 0, 1), u)); m.grid([ring(c+u*h, s, np.cross(u, s), r, r, n=10) for h, r in ((-.004, .0160), (.004, .0160), (.0065, .0125), (.0080, .004))], wrap=True, ends=(False, True)); m.build('銀帶扣', ['銀'], '披帶', sharp=28)

# ── 頭髮：左撥瀏海、及胸長鬢、平切長髮 ──
def slab(m, P, w, n=12, thick=.30, root=.55, dark=0., end=.96):
    """平切的髮束：寬度一路維持到髮尾，末端一刀切平"""
    r = lambda t: (w*lerp(root, 1, min(1, t/.35))*(1 if t < .9 else lerp(1, end, (t-.9)/.1)), w*thick*(1-.25*t)); m.grid(tube(P, r, lambda c: c-A.HUB, A.LOCK, n), wrap=True, ends=(True, True), usc=[1]*(len(A.LOCK)-2)+[.15, .15]); m.tint(np.repeat(A.shade(np.linspace(.25, 1, n), dark), len(A.LOCK), 0))
def hair():
    A.VOL = VOL; HUB = A.HUB; done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], '頭髮', core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, sharp=0, tint=True)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -26, float(smooth(46, 112, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.35])[0]); done(m, '頭皮')
    # 分線在右前（-20 度），整片往左撥成一道連續的斜弧；髮尾只有淺淺的分縫，不做尖束
    SWEEP = [(-72, -52, -63, -22, -15, 0), (-52, -35, -45, -8, -1, .003), (-35, -20, -30, 3, 9, 0), (-20, -2, -5, 5, 9, 0), (-2, 16, 13, 2, 5, .003), (16, 34, 31, -3, 1, 0), (34, 52, 49, -10, -5, .003), (52, 72, 66, -21, -13, 0)]
    def path(a, e, n): d = a+20; return fall((-20+d*.30, 76), (a, e), 1.215, R=1.325, bend=.13*min(1, max(-.5, d/40))*(1-max(0, (a-40)/40)), wind=0, m=n, k0=1.28)
    m = Mesh(); L.mane(m, SWEEP, path, 10, end=-24, tint=(.3, .95), groove=.0042)
    done(m, '髮_瀏海', (HUB+V(0, .01, 0), .2)); m = Mesh()
    for a in (-40, -20, 0, 20, 40): slab(m, fall((a*.7, 80), (a, 6), 1.13, R=1.24, k0=1.18, wind=0), .030, n=6, thick=.30, dark=.30)
    done(m, '髮_瀏海底'); m = Mesh()
    for s in (1, -1):
        bang(m, 90*s, -40, .038, (76*s, 82), r=1.20, R=1.295, bend=.03*s, n=10, sharp=2.4, belly=.55, dark=.12)
        slab(m, fall((56*s, 62), (67*s, -14), 1.27, R=1.35, k0=1.22, wind=0)+[V(.1170*s, 1.430, .056), V(.1110*s, 1.360, .070), V(.1040*s, 1.290, .086), V(.0980*s, 1.225, .098)], .0235, n=18, thick=.38, root=.30, dark=-.04)
        slab(m, fall((74*s, 60), (85*s, -14), 1.25, R=1.33, k0=1.2, wind=0)+[V(.1230*s, 1.420, .030), V(.1180*s, 1.350, .048)], .0210, n=13, thick=.38, root=.35, dark=.12)
    done(m, '髮_側面', (HUB, .45))
    def long(m, a, yend, w, lift, dark, n=14, root=84, k=1.):
        q = math.radians(a); x, b = math.sin(q), max(0, -math.cos(q)); P = [H(180+(a-180)*.5, root, 1.24*k), H(a, 54, 1.32*k), H(a, 20, 1.33*k), H(a, -14, 1.29*k)]
        for y in np.linspace(1.425, yend, 7): t = (1.425-y)/.65; P.append(V(x*(.106+.022*t), y, -.052-.064*b-lift-.050*t))
        slab(m, P, w, n=n, dark=dark, root=.86)
    m = Mesh()
    for a in (116, 142, 168, 192, 218, 244): long(m, a, .80, .040, -.016, .42, n=10, k=.86)
    done(m, '髮_長髮內', None); m = Mesh()
    for k, a in enumerate((103, 121, 138, 152, 166, 180, 194, 208, 222, 239, 257)): long(m, a, .742, .0345, .016+.005*(k % 2), (.12, .0)[k % 2], n=18)
    done(m, '髮_長髮', None)
# ── 軍帽 ──
def cap():
    N = 32; az = AZ(N); lean = lambda p: p+V(0, -.10*(p[2]+.008), 0)*-1   # 前緣略高
    def R(y, rx, rf, rb, up=0.): return [lean(V(math.sin(a)*rx, y+up*max(0, math.cos(a))**1.5, math.cos(a)*(rf if math.cos(a) > 0 else rb)-.006)) for a in az]
    b0 = 1.632; m = Mesh(); m.grid([R(b0, .132, .136, .138), R(b0-.001, .1430, .1475, .1500), R(b0+.019, .1440, .1485, .1510), R(b0+.039, .1430, .1475, .1500), R(b0+.040, .134, .138, .140)], wrap=True); m.build('帽圈', ['銀'], '髮飾', core=lambda p: V(0, p[1], 0), sharp=35)
    m = Mesh(); m.grid([R(b0+.036, .138, .142, .145), R(b0+.052, .1490, .1540, .1560, .004), R(b0+.074, .1720, .1760, .1800, .010), R(b0+.088, .1800, .1840, .1880, .014), R(b0+.096, .1785, .1825, .1865, .015), R(b0+.103, .150, .153, .157, .012), R(b0+.108, .080, .082, .084, .005), R(b0+.109, .004, .004, .004, 0)], wrap=True, ends=(False, True)); m.build('帽冠', ['墨黑'], '髮飾', core=lambda p: V(0, 1.70, 0), sharp=45)
    m = Mesh(); m.grid([R(b0+.0865, .1770, .1810, .1850, .014), R(b0+.0868, .1822, .1862, .1902, .014), R(b0+.0915, .1822, .1862, .1902, .0145), R(b0+.0918, .1770, .1810, .1850, .0145)], wrap=True); m.build('帽冠銀邊', ['銀'], '髮飾', core=lambda p: V(0, p[1], 0), sharp=40)
    m = Mesh(); A_ = np.radians(np.linspace(-66, 66, 15)); rows = []
    for t in (0, .35, .7, 1):
        row = []
        for a in A_: k = max(0, math.cos(a/math.radians(66)*math.pi/2))**.62; d = (.066*k+.002)*t; x, z = math.sin(a)*.1440, math.cos(a)*.1480-.006; row.append(V(x+math.sin(a)*d*.35, b0+.008-.004*t-.030*k*t**1.25-.014*(1-k), z+d))
        rows.append(row)
    m.grid(rows); m.build('帽簷', ['深墨'], '髮飾', core=lambda p: V(0, p[1]-.2, 0), sharp=0, solid=(.0050, 0, 0, 0), even=False); cut('帽簷')
    m = Mesh(); P = [lean(V(math.sin(a)*.1480, b0+.008, math.cos(a)*.1525-.006)) for a in np.radians(np.linspace(-66, 66, 9))]; m.grid(tube(P, lambda t: (.0036, .0036), (0, 1, 0), CIRCLE(5), 14), wrap=True, ends=(True, True)); m.build('帽繩', ['暗銀'], '髮飾', sharp=30)
    m = Mesh()
    for q in (1, -1): a = math.radians(66*q); stud(m, lean(V(math.sin(a)*.1455, b0+.008, math.cos(a)*.150-.006)), V(math.sin(a), 0, math.cos(a)), .0068, .0060)
    m.build('帽釦', ['銀'], '髮飾', sharp=30)
    m = Mesh(); cross(m, lean(V(0, b0+.050, .1560)), V(0, -.25, 1), .0230, h=.0055); m.build('帽徽', ['暗銀'], '髮飾', sharp=25)

# ── 籠手軍刀：原點在握把中心，刀刃朝 +Z，刀背 +Y ──
def sword():
    Z = [.072, .12, .20, .30, .42, .54, .66, .78, .88, .96, 1.02, 1.06, 1.08]; rows = []; bend = lambda z: .034*max(0, (z-.07)/1.01)**2
    for z in Z: t = (z-.072)/1.008; w = float(pc([0, .5, .85, .94, 1], [.0190, .0175, .0160, .0110, .0006], t)); b = .0052*(1-.45*t)*min(1, (1-t)*9+.05); y = bend(z); rows.append([(x, y+q*w, z) for x, q in ((0, 1), (b, .78), (b*.55, .45), (b, .10), (0, -1), (-b, .10), (-b*.55, .45), (-b, .78))])
    m = Mesh(); m.grid(rows, wrap=True, mat=lambda r, c: 0 if c in (3, 4) else 1, ends=(True, True)); m.build('劍_刀身', ['刀刃', '銀'], '劍', sharp=18)
    m = Mesh(); zz = np.linspace(-.082, .056, 12); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0150+(.0010 if i % 2 else -.0008), .0130+(.0010 if i % 2 else -.0008), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); m.build('劍_握把', ['深墨'], '劍', sharp=25)
    m = Mesh(); D = []   # 護手盤：往刀刃那側張大的淺碗
    for h, k in ((.058, .18), (.060, .70), (.050, 1), (.047, .98), (.064, .68), (.067, .18)): D.append([V(math.cos(a)*.036*k, -.016*k+math.sin(a)*.046*k, h) for a in AZ(16)])
    m.grid(D, wrap=True, ends=(True, True))
    for x0, r in ((0, .0048), (.022, .0036), (-.022, .0036)): cord(m, [V(x0, -.052, .052), V(x0*1.35, -.064, .018), V(x0*1.1, -.060, -.040), V(x0*.4, -.034, -.080), V(0, -.004, -.094)], r, 12, 5)
    m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r*.9, n=8) for z, r in ((-.080, .0145), (-.085, .0185), (-.100, .0180), (-.108, .009))], wrap=True, ends=(True, True)); m.build('劍_籠手', ['銀'], '劍', sharp=32)

def scale_head(k, pivot=(0, 1.412, -.012), fade=1.44):
    """頭髮、軍帽與臉一起縮放；長髮與長鬢在下巴以下不縮，才會停在飄動骨的位置"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮', '髮飾'):
        for o in bpy.data.collections[c].objects:
            free = any(q in o.name for q in ('長髮', '側面'))
            for v in o.data.vertices: w = float(smooth(fade-.16, fade, v.co[2])) if free else 1; q = 1-(1-k)*w; v.co = [p[i]+(v.co[i]-p[i])*q+(LIFT*w if i == 2 else 0) for i in range(3)]
def show(deg=7, down=52):
    """只給看圖用：手臂自然垂下，右手握刀、刀尖朝前下方。存檔之後才做，不影響正式模型"""
    M.spread(deg); q = math.radians(deg); h = V(-.15-.03*math.cos(q)-.485*math.sin(q), 1.30-.485*math.cos(q)+.03*math.sin(q), .004); e = math.radians(down); f, b = V(0, -math.sin(e), math.cos(e)), V(0, math.cos(e), math.sin(e))
    for o in list(bpy.data.collections['劍'].objects): k = o.copy(); k.data = o.data.copy(); collection('手臂').objects.link(k); P = to_game(np.array([v.co[:] for v in k.data.vertices])); k.data.vertices.foreach_set('co', to_bl(P[:, :1]*V(1, 0, 0)+P[:, 1:2]*b+P[:, 2:3]*f+h).ravel()); k.data.update()

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '艾莉絲骨架'
    for f in (lambda: L.face(data), hair, cap, lambda: borrow(L.torso, '頸'), coat, collar, waist, trims, skirt, arms, legs, knot, sash, sword): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '劍'))
    if '--no-paint' not in sys.argv: sys.path.insert(0, _d); import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/alice.blend', compress=True); show()
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '劍'), ('sword', lambda g: g == '劍')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
