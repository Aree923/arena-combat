"""水鏡・艾莎 粗模。執行：python3 elsa.py <遊戲資料.json> <輸出資料夾> [--bangs] [--no-paint]
一句話：完美主義的玻璃工匠，連失手都有角度。全身只有直線、切面與平切；圓弧留給別的水系角色。
共用阿爾的建模工具、莉絲的女性體型與臉、艾米的瀏海束、菲爾的看圖姿勢。座標直接寫成品尺寸。"""
import sys, json, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy', 'ethan', 'phil')]
from bl import *
import alder as A, lise as L, amy as M, ethan as E, phil as P_
from lise import AZ, axis, around, on, girth, hoop, arm_ring, leg_ring, on_leg, legcore, lx, grade, fall, H, wisp, C0
from amy import borrow, strip, drop, bang, cut
from phil import remat, comb, scale_head, show, armcore
WARP.clear(); BANGS = '--bangs' in sys.argv
COLORS.update(皮膚=0xffe9e0, 頭髮=0xa9d4f0, 霧白=0xf3f6fb, 冰藍=0xc4def2, 靛藍=0x35508c, 深靛=0x26396a, 銀=0xdfe6f0, 暗銀=0x9fb0c8, 水晶=0x8fe0ff, 虹紫=0xb9a8f5, 玻璃=0xffffff, 薄紗=0xd6ecff, 內襯=0x6f8fc4, 鏡面=0xe6f6ff, 靴子=0xeef3fa, 鞋底=0x9fb8dc, 手套=0xf3f6fb, 弦光=0xdffaff, 握把=0x35508c, 鞋藍=0x6f97dc)
A.SWATCH[:] = [linear(h) for h in (0x5f93c4, 0x8dbfe2, 0xb9def3, 0xe4f6fd)]
L.EYE.update(top=0x2c3c98, mid=0x5d8ff0, low=0xb8ecff, rim=0x28306e, pupil=0x1b2258, glow=0xe6f7ff)
HEAD, LIFT, VOL = .905, -.004, .46
# 稜鏡色：冰白 → 水青 → 藍 → 淡紫，玻璃切面才有折光的感覺
PRISM = [(0, 0xf2f8ff), (.30, 0xc2e6fb), (.58, 0x7fbdf0), (.80, 0x8a9cf0), (1, 0xc9b4fa)]
FROST = [(0, 0xe9f1fb), (.5, 0xf6fafe), (1, 0xbfdcf6)]
def plate(m, K, c, u, v, h=.006, bevel=.72, mat=0, stops=None, n=V(0, 0, 0)):
    """一片切邊玻璃：K 為輪廓（u、v 平面），正反兩面都有斜邊"""
    w = norm(np.cross(u, v)); K = np.asarray(K, float); mid = K.mean(0); R = []
    for k, q in ((bevel, -h), (1, 0), (bevel, h)): R.append([c+u*x+v*y+w*q for x, y in mid+(K-mid)*k])
    m.grid(R, wrap=True, ends=(True, True), mat=mat)
    if stops: y = K[:, 1]; t = (y-y.min())/max(1e-6, np.ptp(y)); m.tint(np.tile(grade(stops, t), (3, 1)))

# ── 上身：霧白無袖長衣，靛藍馬甲 ──
def dress():
    ys = [.965, .99, 1.02, 1.05, 1.08, 1.11, 1.145, 1.18, 1.21, 1.24, 1.27, 1.295, 1.315]; N = 22
    Mesh().grid([[around(a, y, .0060) for a in AZ(N)] for y in ys], wrap=True).build('長衣', ['霧白'], '服裝', core=axis, sharp=0)
    top = lambda a: 1.315-.030*max(0, math.cos(a))**6; m = Mesh(); m.grid(hoop([(lambda a: top(a)-.008, .003), (lambda a: top(a)-.0075, .0105), (lambda a: top(a)+.003, .0105), (lambda a: top(a)+.0035, .000)], N), wrap=True); m.build('領緣', ['銀'], '服裝', core=axis, sharp=40)
    yy = np.linspace(1.262, 1.352, 6); m = Mesh(); m.grid([[around(a, y, .0016-.006*float(smooth(1.32, 1.352, y))) for a in AZ(18)] for y in yy], wrap=True); m.build('肩頸肌膚', ['皮膚'], '服裝', core=axis, sharp=0)
    # 馬甲：上緣兩個尖角、下緣一個長尖角，全是直線
    tri = lambda a, c, w: max(0, 1-abs(a-c)/w); W = lambda a: (a+math.pi) % TAU-math.pi
    hi = lambda a: 1.150+.052*max(tri(W(a), .52, .50), tri(W(a), -.52, .50))+.030*tri(abs(W(a)), math.pi, .9); lo = lambda a: .992-.062*tri(W(a), 0, .55)-.030*tri(abs(W(a)), math.pi, .7); q = lambda t: (lambda a: lerp(lo(a), hi(a), t)); N = 24
    m = Mesh(); m.grid(hoop([(q(0), .002), (q(0), .0125)]+[(q(t), .0130) for t in (.06, .30, .55, .80, .94)]+[(q(1), .0125), (q(1), .002)], N), wrap=True, mat=lambda r, c: 1 if r in (0, 1, 6, 7) else 0); m.build('馬甲', ['靛藍', '銀'], '服裝', core=axis, sharp=35)
    m = Mesh()  # 鉛條：像彩繪玻璃的分割線
    for s in (1, -1):
        strip(m, [on(.006*s, .945, .0165), on(.040*s, 1.035, .0150), on(.052*s, 1.185, .0150)], .0026, .0024, lambda p: p*V(1, 0, 1), n=7); strip(m, [on(.040*s, 1.035, .0150), around(1.35*s, 1.090, .0145)], .0022, .0022, lambda p: p*V(1, 0, 1), n=5)
    m.build('馬甲鉛條', ['銀'], '服裝', sharp=30)
    m = Mesh(); c = on(0, 1.232, .0125); plate(m, [(0, .030), (.0165, .006), (0, -.034), (-.0165, .006)], c, V(1, 0, 0), norm(V(0, 1, -.25)), .0065, .5); m.build('胸前水晶', ['水晶'], '服裝', sharp=15)
def choker():
    R = lambda y, r: [V(math.sin(a)*r, y-.006*max(0, math.cos(a)), math.cos(a)*r-.0065) for a in AZ(16)]
    m = Mesh(); m.grid([R(1.392, .034), R(1.3925, .0405), R(1.414, .0405), R(1.4145, .034)], wrap=True); m.build('頸環', ['靛藍'], '服裝', core=axis, half=True, sharp=40)
    m = Mesh(); plate(m, [(0, .013), (.008, 0), (0, -.016), (-.008, 0)], V(0, 1.390, .0375), V(1, 0, 0), V(0, 1, 0), .005, .45); m.build('頸環水晶', ['水晶'], '服裝', sharp=15)
# ── 玻璃披肩：切面摺成的薄片，左長右短（右手要拉弓） ──
FOLD = 9
def mantle(s, t, off=0.):
    a = math.radians(lerp(38, 322, s/FOLD)); left = .5+.5*math.sin(a); back = max(0, -math.cos(a)); k = s-math.floor(s) if s < FOLD else 0.; mid = 1-abs(2*k-1)
    drop_ = lerp(.120, .240, left)+.030*back; y = 1.340-drop_*t*(1+.24*mid*t); r = .066+(.118+.062*left*t)*math.sin(min(1, t*1.15)*math.pi/2)**.9; r += .010*mid*t+off
    return V(math.sin(a)*r*1.06, y, math.cos(a)*r*(.70 if math.cos(a) > 0 else .80)-.010)
def shawl():
    S = np.linspace(0, FOLD, FOLD*2+1); T = np.array([0, .28, .55, .80, 1]); m = Mesh(); core = lambda p: V(0, p[1]-.10, 0)
    m.grid([[mantle(s, t) for s in S] for t in T]); m.tint(np.repeat(grade([(0, 0xf6fbff), (.45, 0xbfe2fb), (.8, 0x86a8f4), (1, 0xbfa6f8)], T), len(S), 0)); m.build('雨披', ['薄紗'], '披帶', core=core, sharp=12, tint=True)
    Q = [mantle(s, 1) for s in S]; m = Mesh(); m.grid([[p+norm(p*V(1, 0, 1))*h+V(0, y, 0) for p in Q] for h, y in ((-.003, .003), (.0035, .003), (.0035, -.006), (-.003, -.006))]); m.build('披肩銀邊', ['銀'], '服裝', core=core, sharp=30)
    m = Mesh()
    for i in range(FOLD+1): strip(m, [mantle(i, t, .0015) for t in (.03, .28, .55, .80, .99)], .0026, .0024, lambda p: V(p[0], .10, p[2]), n=5)
    m.build('披肩鉛條', ['銀'], '服裝', sharp=30); m = Mesh()
    for a in (38, -38): r = math.radians(a); c = mantle(0 if a > 0 else FOLD, .06, .006); plate(m, [(0, .020), (.012, .004), (0, -.024), (-.012, .004)], c, norm(V(math.cos(r), 0, -math.sin(r))), V(0, 1, 0), .006, .5)
    m.build('披肩扣', ['水晶'], '服裝', sharp=15)
# ── 玻璃裙：一片片切角的長晶片 ──
def shard(m, az, L_, W, y0, off, flare, stops, skew=.5, n=V(0, .22, .55, .80, 1), lo=0., hi=1., ridge=.0075):
    """直邊、斜切的尖端；中央一道偏心的稜，兩側是平的切面。skew：尖端偏左或偏右"""
    rows = []
    for t in n:
        k = lerp(.62, 1, min(1, t/.55)) if t <= .80 else 1.; out = off+.010*float(smooth(.0, .22, t))+flare*t; y = y0-L_*t; yc = max(.885, y); a = math.radians(az); row = []
        for s in (-1, skew*.5, 1):
            x, yy = s*W*k, y
            if t == 1: x = skew*W*.8; yy = y+(0 if s else 0)
            elif t == n[-2] and s*skew < 0: yy = y+L_*.07
            p = around(a+x/(.112+out*.8), yc, out-(.010*abs(s) if s in (-1, 1) else -ridge)*(0.35+t)); row.append(V(p[0], yy, p[2]))
        rows.append(row)
    m.grid(rows); m.tint(np.repeat(grade(stops, lerp(lo, hi, np.asarray(n, float))), 3, 0)); return [q[1] for q in rows]
def skirt():
    Ln = lambda az: .300+.240*max(0, -math.cos(math.radians(az)))**1.2+.030*abs(math.sin(math.radians(az))); m = Mesh()
    for k, az in enumerate((0, 36, 72, 108, 144, 180, 216, 252, 288, 324)): shard(m, az, Ln(az)*.86+.02, .060, 1.000, .0035, .050+.10*Ln(az), FROST, skew=.25*(1 if k % 2 else -1))
    m.build('晶裙_內', ['霧白', '內襯'], '裙', core=axis, sharp=12, solid=(.0026, 1, 1, 0), even=False, tint=True); cut('晶裙_內'); m = Mesh(); spine = []
    for k, az in enumerate((18, 50, 82, 114, 147, 180, 213, 246, 278, 310, 342)): spine.append((az, shard(m, az, Ln(az)*(1.03 if k % 2 else .92)+.03, .057, 1.005, .0095+.004*(k % 2), .085+.13*Ln(az), PRISM, skew=.55*(1 if az < 180 else -1))))
    m.build('晶裙_外', ['玻璃', '內襯'], '裙', core=axis, sharp=12, solid=(.0040, -1, 1, 0), even=False, tint=True); cut('晶裙_外'); m = Mesh()
    for az, Q in spine: u = norm(V(math.sin(math.radians(az)), .25, math.cos(math.radians(az)))); t = np.cross(u, (0, 1, 0)); m.grid([[q-t*w, q+u*.0034, q+t*w] for q, w in zip(np.array(Q)+u*.0004, (.0032, .0032, .0030, .0024, .0006))])
    m.build('晶裙_鉛條', ['銀'], '裙', core=axis, sharp=0)
HALO = (V(0, 1.555, -.235), .375, .365, (29, 82, 135))   # 中心（頭的高度、在頭後方）、橫向與縱向半徑、由正上方往兩側的角度
def crystals():
    """背後六塊水晶石：以頭為中心環繞，尖端朝外；下方留缺口，六塊從正面都看得到。大招時就是這六塊飛出去排成鏡陣"""
    O, rx, ry, angles = HALO; m, g = Mesh(), Mesh(); ICE = np.array([0, .16, .50, .80, 1]); col = [(0, 0x5a7fe0), (.25, 0x6fb6f2), (.55, 0xa8e8ff), (.80, 0xd9f6ff), (1, 0xcdb8fb)]
    for s in (1, -1):
        for i, a in enumerate(angles):
            a = math.radians(a); d = V(s*math.sin(a), math.cos(a), 0); c = O+d*V(rx, ry, 0); u = V(d[1], -d[0], 0); w = V(0, 0, 1); l, r = (.220, .0520) if i != 1 else (.240, .0560)
            K = [(-.46, .22), (-.28, .86), (.10, 1), (.26, .84), (.54, .03)]   # 內端短、外端長的尖；六角柱，轉半格讓正面是一個大平面
            m.grid([[c+d*(l*y)+(u*math.cos(q)+w*math.sin(q)*.82)*r*k for q in AZ(6)] for y, k in K], wrap=True, ends=(True, True)); m.tint(np.repeat(grade(col, ICE), 6, 0))
            for q0, h, k in ((.5, .50, .46), (3.6, .36, .40)):   # 基部長出的小晶，才像礦石而不是一塊牌子
                e = norm(d+u*math.cos(q0)*.16+w*.05); b = c-d*l*.24+u*math.cos(q0)*r*.92+w*math.sin(q0)*r*.3; m.grid([[b+e*(l*h*y)+(np.cross(e, w)*math.cos(q)+w*math.sin(q))*r*k*x for q in AZ(5)] for y, x in ((-.25, .5), (.35, 1), (1, .04))], wrap=True, ends=(True, True)); m.tint(np.repeat(grade(col, np.array([.1, .45, .9])), 5, 0))
    m.build('水晶石', ['玻璃'], '水鏡', sharp=12, tint=True)
    m = Mesh(); c = on(0, 1.020, .018, True); plate(m, [(.026*math.sin(i*TAU/6), .030*math.cos(i*TAU/6)) for i in range(6)], c, V(1, 0, 0), V(0, 1, 0), .009, .6); m.build('後腰水晶', ['水晶'], '水鏡', sharp=15)
# ── 手臂：過肘白手套、稜角護腕 ──
def arms():
    borrow(L.arms, '手臂', '手'); remat('手', '手套'); A12 = AZ(12); tip = lambda a: .036*max(0, 1-abs(a-math.pi/2)/.9)
    ys = [.872, .892, .920, .955, 1.0, 1.045, 1.070, 1.094, 1.125, 1.150]; rows = np.array([arm_ring(y, .0026) for y in ys]); m = Mesh(); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, 1.040, 1.100, 2, .05, .006, 2.6)), wrap=True); m.build('長手套', ['手套'], '手臂', mirror=True, sharp=0, core=armcore)
    m = Mesh(); m.grid([arm_ring(1.150+d, g, 12) for d, g in ((-.007, .000), (-.0065, .0060), (.004, .0060), (.0045, -.001))], wrap=True); m.build('手套銀邊', ['銀'], '手臂', mirror=True, sharp=40, core=armcore)
    ax = lambda y: float(pc([.85, .90, .95, 1.02, 1.08], [.179, .177, .170, .161, .155], y)); m, g = Mesh(), Mesh()
    for a0, l, w, off in ((-62, .125, .019, .024), (0, .165, .023, .029), (62, .125, .019, .024)):   # 前臂外側三片玻璃護片
        a = math.radians(a0-8); o = V(math.cos(a), 0, math.sin(a)); u = V(-math.sin(a), 0, math.cos(a)); y = .900; K = np.array([(-w*.55, 0), (w*.55, 0), (w, l*.45), (w*.25, l), (-w, l*.60)]); c = V(ax(y+.05), y, .002)+o*off*V(.96, 1, 1.02); plate(g, K, c, u, norm(V(0, 1, 0)+o*.07), .0030, .88); plate(m, K*.80+V(0, l*.085)[:2], c+o*.0012, u, norm(V(0, 1, 0)+o*.07), .0050, .78, stops=PRISM)
    g.build('護片框', ['銀'], '手臂', mirror=True, sharp=15); m.build('護片', ['玻璃'], '手臂', mirror=True, sharp=15, tint=True)
    m = Mesh(); m.grid([arm_ring(.896+d, g_, 12) for d, g_ in ((-.008, .001), (-.0075, .0085), (.0075, .0085), (.008, .001))], wrap=True); m.build('腕環', ['靛藍'], '手臂', mirror=True, sharp=40, core=armcore)
# ── 腿：過膝白靴、水晶鞋跟 ──
def legs():
    borrow(L.legs, '大腿', '短褲_褲管', '短褲_骨盆'); remat('短褲_褲管', '深靛'); remat('短褲_骨盆', '深靛'); a14 = AZ(14); tri = lambda a: max(0, 1-abs((a+math.pi) % TAU-math.pi)/.95); top = lambda a: .600+.055*tri(a)
    ys = [.064, .085, .104, .125, .155, .20, .25, .30, .35, .40, .440, .484, .53, .57]; rows = [leg_ring(y, .0036) for y in ys]+[np.array([leg_ring(top(a), .0040)[i] for i, a in enumerate(math.pi/2-a14)])]
    m = Mesh(); m.grid(A.crumple(rows, lambda y, a: A.sag(y, a, .075, .140, 2, .05, .006, 1.2)+A.sag(y, a, .430, .505, 2, .035, .008, math.pi*1.5)), wrap=True); m.tint(np.repeat(grade([(0, 0x6f97dc), (.35, 0xb4d6f4), (.75, 0xf1f6fc), (1, 0xffffff)], np.linspace(0, 1, len(rows))), 14, 0)); m.build('長靴', ['靴子'], '腿', mirror=True, sharp=0, core=legcore, tint=True)
    m = Mesh(); m.grid([[on_leg(a, top(a)+dy, g) for a in a14] for dy, g in ((-.012, .002), (-.0118, .0085), (.004, .0095), (.0046, .002))], wrap=True); m.build('靴口', ['銀'], '腿', mirror=True, sharp=40, core=legcore)
    m, g = Mesh(), Mesh()
    for M_, k, o in ((g, 1, .0062), (m, .76, .0094)):   # 脛前一片長晶、膝上一片菱形
        for y0, y1, w, s in ((.150, .415, .46, .62), (.432, .560, .44, .42)):
            c = (y0+y1)/2; Y = lambda t: c+(lerp(y0, y1, t)-c)*(.90 if k < 1 else 1); M_.grid([[on_leg(x*w_*k, Y(t), h) for x, h in ((-1, o-.004), (-.15, o+.0052), (1, o-.004))] for t, w_ in ((0, .03), (s, w), (1, .03))])
    g.build('脛甲框', ['銀'], '腿', mirror=True, sharp=12, core=legcore); m.build('脛甲', ['水晶'], '腿', mirror=True, sharp=12, core=legcore)
    m = Mesh(); m.grid([[on_leg(a, .104+dy, g_) for a in AZ(12)] for dy, g_ in ((-.0055, .002), (-.005, .0080), (.005, .0080), (.0055, .002))], wrap=True); m.build('踝環', ['靛藍'], '腿', mirror=True, sharp=40, core=legcore)
    borrow(L.boots, '鞋身', '鞋底'); remat('鞋身', '鞋藍'); remat('鞋底', '水晶')

# ── 頭髮：刀切般整齊的長直髮 ──
def slab(m, P, w, n=12, thick=.30, root=.55, dark=0., end=.96):
    """平切的髮束：寬度一路維持到髮尾，末端是一刀切平的面"""
    r = lambda t: (w*lerp(root, 1, min(1, t/.35))*(1 if t < .9 else lerp(1, end, (t-.9)/.1)), w*thick*(1-.25*t)); m.grid(tube(P, r, lambda c: c-A.HUB, A.LOCK, n), wrap=True, ends=(True, True), usc=[1]*(len(A.LOCK)-2)+[.15, .15]); m.tint(np.repeat(A.shade(np.linspace(0, 1, n), dark), len(A.LOCK), 0))
def hair():
    A.VOL = VOL; HUB = A.HUB; done = lambda m, name, ball=(HUB+V(0, .02, 0), .5): m.build(name, ['頭髮'], '頭髮', core=(lambda p: HUB) if name == '頭皮' else None, ball=ball, sharp=0, tint=True)
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False)
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66 if BANGS else 47, -26, float(smooth(46 if BANGS else 30, 112 if BANGS else 100, d)))-12*max(0, -math.cos(math.radians(d)))**.5
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in (90, 74, 58, 38, 14, -12, -46)], wrap=True); m.tint(A.shade([.10])[0]); done(m, '頭皮')
    if BANGS:
        top = lambda a: (a*.72, 85-abs(a)*.08); m = Mesh()
        for a in (-48, -32, -16, 0, 16, 32, 48): slab(m, fall(top(a), (a, 8), 1.15, R=1.25, k0=1.18, wind=0), .0235, n=7, thick=.34, dark=.34)
        done(m, '髮_瀏海底'); m = Mesh()
        for k, a in enumerate((-56, -40, -24, -8, 8, 24, 40, 56)): slab(m, fall(top(a), (a, 2.5-6*(abs(a)/56)**3), 1.225+.008*(k % 2), R=1.325+.012*(k % 2), k0=1.30, wind=0), .0235, n=11, thick=.44, dark=(.05, .0)[k % 2])
        done(m, '髮_瀏海', (HUB+V(0, .01, 0), .12))
    else: P_.parted(done)
    m = Mesh()
    for s in (1, -1):
        bang(m, 90*s, -40, .038, (76*s, 82), r=1.20, R=1.295, bend=.03*s, n=10, sharp=2.4, belly=.55, dark=.12)
        # 臉側的平切短鬢（姬髮）：左右等長，一刀切在下顎
        slab(m, fall((54*s, 62), (66*s, -14), 1.27, R=1.36, k0=1.22, wind=0)+[V(.1085*s, 1.455, .064), V(.1060*s, 1.410, .068), V(.1040*s, 1.360, .070)], .0235, n=14, thick=.40, root=.30, dark=-.04)
        slab(m, fall((72*s, 60), (84*s, -14), 1.25, R=1.33, k0=1.2, wind=0)+[V(.1165*s, 1.455, .034), V(.1140*s, 1.410, .036), V(.1120*s, 1.345, .038)], .0210, n=13, thick=.40, root=.35, dark=.12)
    done(m, '髮_側面', (HUB, .45))
    def long(m, a, yend, w, lift, dark, n=14, root=84):
        q = math.radians(a); x, b = math.sin(q), max(0, -math.cos(q)); P = [H(180+(a-180)*.5, root, 1.24), H(a, 54, 1.33), H(a, 20, 1.34), H(a, -14, 1.30)]
        for y in np.linspace(1.425, yend, 7): t = (1.425-y)/.5; P.append(V(x*(.108+.030*t), y, -.052-.064*b-lift-.042*t))
        slab(m, P, w, n=n, dark=dark)
    m = Mesh()
    for a in (116, 142, 168, 192, 218, 244): long(m, a, .925, .040, -.022, .42, n=9)
    done(m, '髮_長髮內', None); m = Mesh()
    for k, a in enumerate((102, 122, 142, 161, 180, 199, 218, 238, 258)): long(m, a, .885, .0365, .008+.005*(k % 2), (.10, .0)[k % 2])
    done(m, '髮_長髮', None)
def crown():
    """水晶頭冠：銀環上七支切面水晶，中間最高；右側第二支故意斜了一個角度"""
    P = lambda a: H(a, lerp(44 if BANGS else 34, 32, abs(a)/80), lerp(1.66 if BANGS else 1.26, 1.72, float(smooth(8, 55, abs(a))) if not BANGS else abs(a)/80)); m = Mesh(); m.grid(tube([P(a) for a in np.linspace(-74, 74, 13)], lambda t: (.0062, .0042), lambda c: c-C0, [(-1, -.5), (-.7, .9), (.7, .9), (1, -.5)], 20), wrap=True, ends=(True, True)); m.build('頭冠', ['銀'], '髮飾', sharp=28); m = Mesh()
    for a, h, w, tl in ((0, .118, .0165, 0), (20, .070, .0120, .14), (-20, .070, .0120, -.14), (38, .092, .0140, .28), (-38, .092, .0140, -.28), (58, .060, .0115, .42), (-58, .060, .0115, -.75)):
        c = P(a); u = norm((c-C0)*V(1, .35, 1)); s = norm(np.cross(V(0, 1, 0), u)); v = norm(V(0, 1, 0)+s*tl-u*.10); s = norm(np.cross(v, u)); m.grid([[c+v*(y*h-.010)+(s*x+u*z)*w*k for x, z in ((1, 0), (.35, .75), (-.65, .65), (-1, 0), (0, -.7))] for y, k in ((0, .55), (.30, 1), (.62, .86), (1, .04))], wrap=True, ends=(True, True)); m.tint(np.repeat(grade([(0, 0x7fb4f2), (.5, 0xbdebff), (1, 0xf6fdff)], np.array([0, .3, .62, 1])), 5, 0))
    m.build('頭冠水晶', ['玻璃'], '髮飾', sharp=12, tint=True); m = Mesh()
    for s in (1, -1): c = V(.113*s, 1.462, .030); plate(m, [(0, .012), (.008, -.004), (0, -.034), (-.008, -.004)], c+V(.012*s, -.012, 0), V(0, 0, 1), V(0, 1, 0), .005, .5)
    m.build('耳墜', ['水晶'], '髮飾', sharp=15)

# ── 鏡弓 ──
def bow():
    """弓身沿 Z 展開，-Y 朝前，弦在 +Y；握把、弓梢位置和伊森的弓相同。弓臂是一截一截的晶體，轉折處是直角"""
    BR = E.BRACE; R = [(-1, 0), (0, .9), (1, 0), (0, -.9)]; m, g = Mesh(), Mesh(); ICE = [(0, 0xf2fbff), (.4, 0x9fdcfa), (.75, 0x86a4f2), (1, 0xd2bcfa)]
    for s in (1, -1):
        J = [V(0, -.012, .050), V(0, -.082, .150), V(0, -.072, .320), V(0, .016, .490), V(0, .178, .655)]; W = [.022, .030, .027, .020, .005]; up = V(1, 0, 0); rows = []
        for i, p in enumerate(J): d = norm(J[min(i+1, 4)]-J[max(i-1, 0)]); o = norm(np.cross(d, up)); rows.append([(p+up*x*W[i]*.72+o*y*W[i])*V(1, 1, s) for x, y in R])
        m.grid(rows, wrap=True, ends=(True, True)); m.tint(np.repeat(grade(ICE, np.linspace(0, 1, 5)), 4, 0))
        for i in (1, 2, 3): p = J[i]; d = norm(J[i+1]-J[i-1]); o = np.cross(d, up); g.grid([[(p+d*h+(up*x*.72+o*y)*(W[i]*1.14))*V(1, 1, s) for x, y in R] for h in (-.010, .010)], wrap=True, ends=(True, True))
        for p, d, l, w in ((J[1], V(0, -.80, .60), .130, .017), (J[2], V(0, -.92, .25), .105, .015), (J[1], V(0, -.95, -.15), .080, .013)): d = norm(d); o = np.cross(d, up); q = p+d*.012; m.grid([[(q+d*l*t+(up*x*.6+o*y)*w*k)*V(1, 1, s) for x, y in R] for t, k in ((0, .6), (.35, 1), (1, .03))], wrap=True, ends=(True, True)); m.tint(np.repeat(grade(ICE, np.array([.1, .5, 1])), 4, 0))
    m.build('弓_弓臂', ['玻璃'], '弓', sharp=12, tint=True); g.build('弓_銀節', ['銀'], '弓', sharp=20)
    m = Mesh(); m.grid(tube([(0, .178, -.655), (0, .172, 0), (0, .178, .655)], lambda t: (.0028, .0028), (1, 0, 0), CIRCLE(5), 3), wrap=True, ends=(True, True)); m.build('弓_弦', ['弦光'], '弓', sharp=25)
    m = Mesh(); m.grid([ring((0, -.002, z), (0, 1, 0), (1, 0, 0), .0165, .0150, n=8) for z in np.linspace(-.062, .062, 4)], wrap=True, ends=(True, True)); m.build('弓_握把', ['握把'], '弓', sharp=25)
    m = Mesh(); m.grid(tube([(0, BR, 0), (0, -.2, 0), (0, BR-.69, 0)], lambda t: (.0042, .0042), (1, 0, 0), CIRCLE(5), 3), wrap=True, ends=(True, True)); m.build('箭_身', ['弦光'], '弓', sharp=25); m = Mesh(); y0 = BR-.655
    m.grid([[(x*k, y0-h, z*k) for x, z in ((.018, 0), (0, .0085), (-.018, 0), (0, -.0085))] for k, h in ((.25, -.030), (1, .010), (.04, .085))], wrap=True, ends=(True, True)); m.build('箭_鏃', ['水晶'], '弓', sharp=15); m = Mesh()
    for a in (90, 210, 330): d = V(math.cos(math.radians(a)), 0, math.sin(math.radians(a))); plate(m, [(0, -.14), (.020, -.09), (.022, -.010), (0, -.030)], V(0, BR, 0), d, V(0, 1, 0), .0016, .8)
    m.build('箭_羽', ['虹紫'], '弓', sharp=20)

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'; armature(data['bones']); bpy.data.objects['阿爾骨架'].name = '艾莎骨架'
    for f in (lambda: L.face(data), hair, crown, lambda: borrow(L.torso, '頸'), dress, choker, shawl, skirt, crystals, arms, legs, bow): f()
    scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); count.setdefault(o.users_collection[0].name, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'部位 {g} {sum(v.values())}', '' if g == '臉' else v)
    print('部位 合計', sum(sum(v.values()) for g, v in count.items() if g != '弓'))
    if '--no-paint' not in sys.argv: sys.path.insert(0, _d); import texture; texture.run(out, HEAD, LIFT, data['params'])
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/elsa.blend', compress=True); show()
    opt = dict(export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for name, pick in (('blockout', lambda g: g != '弓'), ('sword', lambda g: g == '弓')):
        for o in bpy.data.objects: o.select_set(o.type == 'MESH' and pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', **opt)
