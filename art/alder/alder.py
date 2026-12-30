"""焰心・阿爾 正式版。執行：python3 alder.py <遊戲資料.json> <輸出資料夾>"""
import sys, json
from bl import *

COLORS.update(皮膚=0xffe0cb, 頭髮=0xc9242c, 髮根=0x8c1420, 軍服=0x3f2e39, 內襯=0xa81c2a, 緋紅=0xb3202c, 金屬=0xd99a35, 餘燼=0xff6a1e, 暗金=0xb5792b, 刃光=0xf4d38c, 皮革=0x5a3328, 手套=0x2e2429, 長褲=0x33272f, 靴子=0x3a262c, 鞋底=0x1d1518)
C0 = V(0, 1.557, -.004)  # 頭部中心
SH = .176                # 肩關節 X

# ── 全身比例 ──
# 參考：7 頭身左右、肩寬約為頭寬的 1.5 倍、腰細、四肢修長、腰線高
TX, TZ = .80, .86      # 軀幹寬、厚
ARM_K, LEG_K = .80, .84  # 手臂、腿的粗細
WAIST = 1.04           # 腰線（原本 1.00）
def _up(y): y = np.asarray(y, float); return np.where(y > 1, WAIST+(y-1)*(1.38-WAIST)/.38, y+WAIST-1)
def w_coat(P):
    y = P[:, 1]; slim = 1-.07*np.exp(-((y-1.05)/.07)**2); P[:, 0] *= TX*slim; P[:, 2] *= TZ*slim; top = y > 1.38; P[:, 1] = np.where(top, 1.38+(y-1.38)*.62, _up(y)); return P
def w_waist(P): P[:, 0] *= TX*.94; P[:, 2] *= TZ*.95; P[:, 1] = WAIST-.0+(P[:, 1]-1)*.86; return P
def w_skirt(P): t = np.clip((.992-P[:, 1])/.6, 0, 1); P[:, 0] *= lerp(TX*.94, .80, t); P[:, 2] *= lerp(TZ*.95, .86, t); P[:, 1] = WAIST-.008-(.992-P[:, 1])*.86; return P
def w_arm(P):
    a = np.array(ARM); y = P[:, 1]; c = np.interp(-y, -a[2:, 1], a[2:, 0]); c = np.where(y < .925, .2075, c); k = np.where(y < .885, .86, ARM_K); top = np.clip((y-1.24)/.07, 0, 1)
    x = c-.026+(P[:, 0]-c)*k; P[:, 0] = lerp(x, P[:, 0]*.80+.002, top); P[:, 2] *= k; P[:, 1] = np.where(y > 1.24, 1.24+(y-1.24)*.93, y); P[:, 1] = np.where(y < .86, .86+(y-.86)*.9, P[:, 1]); return P
def w_shoulder(P):
    L = P[:, 0].mean() > 0
    if L: c = V(.196, 1.292, -.003); return V(.166, 1.284, -.003)+(P-c)*.78
    P[:, 0] *= .815; P[:, 2] *= .82; P[:, 1] = np.where(P[:, 1] > 1.24, 1.24+(P[:, 1]-1.24)*.93, P[:, 1]); return P
def w_leg(P):
    y = P[:, 1]; c = np.where(np.abs(P[:, 0]) < .02, 0, .0815+np.maximum(0, .86-y)*.008); foot = np.clip((.10-y)/.05, 0, 1); k = lerp(LEG_K, .90, foot)
    if (np.abs(P[:, 0]) < 1e-6).any(): P[:, 0] *= .80; P[:, 2] *= .86; P[:, 1] += .055*smooth(.86, .95, y); return P  # 褲腰
    P[:, 0] = c-.0045+(P[:, 0]-c)*k; h = 1-.20*smooth(.76, .92, y); P[:, 0] *= h; P[:, 2] = np.where(y < .09, P[:, 2]*.93, P[:, 2]*k*h); return P
def w_neck(P): P[:, 0] *= .79; P[:, 2] = -.012+(P[:, 2]+.006)*.80; return P
WARP.update(軍服=w_coat, 腰=w_waist, 下襬=w_skirt, 袖與手=w_arm, 肩=w_shoulder, 腿=w_leg, 身體=w_neck)
VOL = .78  # 髮量：頭髮離頭皮的距離

# ── 頭髮 ──
def H(az, el, r=1.0):
    """頭型外的點。az：0 為正前方、正值往左；el：仰角。低於眼睛後不往內縮，頭髮才會垂下來"""
    r = 1.03+(r-1.03)*VOL if r > 1.03 else r; a, e = math.radians(az), math.radians(el); k = math.cos(e) if e > 0 else math.cos(e*.42); y = math.sin(e)
    return C0+V(math.sin(a)*k*.118, y*(.146 if y > 0 else .175), math.cos(a)*k*(.121 if math.cos(a) > 0 else .124))*V(r, r if y > 0 else 1, r)
LOCK = [(-1, 0), (-.5, .62), (.12, 1), (.62, .55), (1, 0), (0, -.3)]
SWATCH = [linear(h) for h in (0x7d111d, 0xa81b27, 0xcf2a2f, 0xe8483a)]  # 髮根 → 髮尾
def shade(t, dark=0.0):
    """髮色漸層：根深尾淺；dark 越大整束越深（內層）"""
    t = np.clip(np.asarray(t, float)*(1-dark), 0, 1)*3; k = np.minimum(2, t.astype(int)); f = (t-k)[:, None]; S = np.array(SWATCH); return S[k]*(1-f)+S[k+1]*f
HUB = C0+V(0, -.045, -.01)
def wisp(m, P, w, thick=.34, n=10, belly=.38, sharp=1.35, base=.45, dark=0.0, roll=0.0, sect=None):
    """一束頭髮：外側有稜、內側平，中段最寬，末端收成尖。P 為三維控制點"""
    def r(t): k = (base+(1-base)*math.sin(min(1, t/belly)*math.pi/2))*(1-max(0, (t-belly*.8)/(1-belly*.8))**sharp); k = max(k, .012); return (w*k, w*thick*max(k**.8, .03))
    sect = sect or LOCK; m.grid(tube(P, r, lambda c: c-HUB, sect, n, twist=roll), wrap=True, ends=(True, True), usc=[1]*(len(sect)-2)+[.15, .15]); m.tint(np.repeat(shade(np.linspace(0, 1, n), dark), len(sect), 0))
FLAT = [(-1, 0), (-.35, .8), (.45, .85), (1, 0), (0, -.25)]
def fork(m, Q, w, twigs=(), **k):
    """主髮束加分岔：分岔與主束同根，後半段才散開。Q：(az, el, r)…；twigs：(方位偏移, 仰角偏移, 半徑偏移, 寬度比)"""
    wisp(m, [H(*q) for q in Q], w, **k)
    for da, de, dr, s in twigs:
        L = len(Q)-1; k2 = {**k, 'n': max(6, k.get('n', 10)-2), 'sect': FLAT, 'dark': min(1, k.get('dark', 0)+.10)}
        wisp(m, [H(a+da*(i/L)**1.4, e+de*(i/L)**1.6, r-.055+(dr+.02)*(i/L)**1.5) for i, (a, e, r) in enumerate(Q)], w*s, **k2)
def sweep(m, root, tip, w, R=(1.05, 1.24), bend=0.0, up=.0, flick=.0, twigs=(), n=11, **k):
    """往後翻的大髮束：由髮際 root 沿頭型繞到 tip（az, el, 半徑）。R：髮根與頭頂的半徑；up：髮尾往上挑；flick：髮尾往側邊甩"""
    U = lambda a, e: V(math.sin(math.radians(a))*math.cos(math.radians(e)), math.sin(math.radians(e)), math.cos(math.radians(a))*math.cos(math.radians(e)))
    def path(tip, dr=0.0):
        A, B = U(*root), U(*tip[:2]); ang = math.acos(np.clip(A@B, -1, 1)); side = norm(np.cross(A, B)); P = []
        for t in np.linspace(0, 1, 7):
            d = norm((math.sin((1-t)*ang)*A+math.sin(t*ang)*B)/math.sin(ang)+side*(bend*math.sin(t*math.pi)+flick*max(0, t-.6)**2*4)); r = lerp(R[0], R[1], float(smooth(0, .34, t)))+(tip[2]-R[1])*max(0, (t-.35)/.65)**1.6+dr
            r = 1.03+(r-1.03)*VOL; y = d[1]; k = r if y > 0 else r*(1+.16*min(1, -y*2)); P.append(C0+V(d[0]*.118*k, y*(.146 if y > 0 else .158)*(r if y > 0 else lerp(1, r, .35)), d[2]*.122*k)+V(0, up*max(0, t-.3)**2*2, 0))
        return P
    wisp(m, path(tip), w, n=n, **k)
    for da, de, dr, s in twigs: wisp(m, path((tip[0]+da, tip[1]+de, tip[2]+dr+.02), -.055), w*s, **{**k, 'n': n-3, 'sect': FLAT, 'dark': k.get('dark', 0)+.12})
def hair():
    """後翻短髮：右側分線，前額兩側往外撥開，頭頂往後翻，後腦三層髮尾上挑。每一層的髮根都藏在上一層下面"""
    out = []; kw = dict(coll='頭髮', sharp=0, ball=(HUB+V(0, .02, 0), .45), tint=True); done = lambda m, name: out.append(m.build(name, ['頭髮'], core=(lambda p: HUB) if name == '頭皮' else None, **kw))
    # 頭皮底層：下緣與髮際都做成鋸齒，並藏在髮束後方
    m = Mesh(); N = 24; az = np.linspace(0, 360, N, endpoint=False); el = [90, 74, 58, 38, 14, -12, -48]
    def low(i): d = abs((az[i]+180) % 360-180); return lerp(66, -26, float(smooth(50, 118, d)))-10*max(0, -math.cos(math.radians(d)))**.5+(9 if i % 2 and d > 95 else 0)
    m.grid([[H(a, max(e, low(i)), 1.035) for i, a in enumerate(az)] for e in el], wrap=True); m.tint(shade([.08])[0]); done(m, '頭皮')
    # 後頸：貼著頸部，長短交錯
    m = Mesh()
    for a, lo, r, w in ((118, -38, 1.10, .028), (138, -47, 1.02, .031), (160, -54, 1.07, .032), (181, -60, .99, .033), (203, -53, 1.08, .032), (224, -48, 1.02, .031), (243, -38, 1.11, .028)): wisp(m, [H(a, 8, 1.05), H(a, -16, 1.11), H(a+2, lo*.66, 1.07), H(a+(5 if a < 180 else -5), lo, r)], w, n=7, thick=.42, sharp=1.2, dark=.62)
    done(m, '髮_後頸')
    # 後腦：三層，髮尾往外上挑
    m = Mesh()
    for ro, tip, w, fl, tw in (((112, 34), (112, -26, 1.40), .040, .10, ((-10, 8, .06, .5),)), ((138, 36), (134, -33, 1.52), .044, .10, ((9, 9, .10, .5),)), ((166, 38), (163, -37, 1.56), .046, .06, ((-9, 8, .10, .5),)), ((194, 38), (196, -36, 1.58), .046, -.06, ((9, 9, .08, .5),)), ((222, 36), (226, -32, 1.52), .044, -.10, ((-9, 8, .10, .5),)), ((248, 34), (248, -25, 1.40), .040, -.10, ((10, 8, .06, .5),))): sweep(m, ro, tip, w, R=(1.05, 1.17), flick=fl, twigs=tw, n=9, dark=.34)
    done(m, '髮_下層'); m = Mesh()
    for ro, tip, w, fl, tw in (((180, 86), (166, 14, 1.80), .046, .10, ((12, 9, .04, .45),)), ((190, 84), (198, 11, 1.82), .045, -.10, ((-11, 8, .06, .45),)), ((124, 80), (122, -5, 1.66), .043, .12, ((11, 8, .10, .45),)), ((152, 80), (150, -9, 1.78), .047, .10, ((-11, 9, .06, .45),)), ((180, 80), (180, -4, 1.84), .049, .05, ((10, 10, .04, .45),)), ((208, 80), (211, -10, 1.78), .047, -.10, ((-10, 9, .08, .45),)), ((236, 80), (239, -5, 1.66), .043, -.12, ((-11, 8, .08, .45),))): sweep(m, ro, tip, w, R=(1.06, 1.23), flick=fl, up=.006, twigs=tw, n=10, dark=.16)
    done(m, '髮_中層')
    # 頭頂：由髮際線往後翻，越過頭頂，髮尾在腦後上方散開
    m = Mesh()
    for ro, tip, w, bd, fl, up, tw in (
        ((66, 40), (112, 14, 1.60), .038, .04, .10, .012, ((8, -9, .02, .5),)), ((-72, 38), (-114, 13, 1.60), .037, -.04, -.10, .012, ((-8, -9, .02, .5),)),
        ((48, 52), (124, 26, 1.72), .044, .05, .12, .018, ((9, -10, -.12, .5),)), ((-56, 50), (-128, 17, 1.84), .043, -.05, -.12, .018, ((-9, -10, -.12, .5),)),
        ((26, 60), (144, 20, 1.98), .048, .06, .10, .022, ((13, -9, -.14, .5),)), ((-38, 59), (-148, 29, 1.86), .047, -.06, -.10, .022, ((-12, -9, -.14, .5),)),
        ((4, 63), (166, 37, 1.90), .050, .05, .06, .026, ((11, -9, -.12, .48),)), ((-19, 64), (-170, 24, 2.02), .048, -.03, -.06, .024, ((-11, -9, -.12, .48),))): sweep(m, ro, tip, w, R=(1.05, 1.31), bend=bd, flick=fl, up=up, twigs=tw, n=11, thick=.42, base=.6, belly=.40, sharp=1.9)
    done(m, '髮_頂部')
    # 瀏海：由分線先往上拱起，再向兩側撥開，髮尾外彎
    m = Mesh()
    fork(m, [(-15, 70, 1.06), (14, 66, 1.32), (39, 46, 1.38), (56, 20, 1.30), (66, -4, 1.22), (78, -20, 1.27)], .043, ((-9, 6, -.02, .5), (7, 9, .06, .42)), n=13)
    fork(m, [(-14, 68, 1.06), (6, 60, 1.31), (24, 42, 1.33), (36, 21, 1.22), (44, 7, 1.17), (55, -3, 1.19)], .036, ((-7, 6, .0, .5),), n=12)
    fork(m, [(-15, 67, 1.06), (-6, 56, 1.28), (7, 38, 1.28), (15, 20, 1.18), (21, 9, 1.14), (30, 3, 1.15)], .027, ((-8, 7, .01, .55),), n=11)
    fork(m, [(-17, 68, 1.06), (-16, 56, 1.29), (-10, 40, 1.30), (-3, 24, 1.22), (2, 13, 1.18), (9, 6, 1.19)], .024, ((-9, 5, .0, .5),), n=10, sharp=1.25)
    fork(m, [(-21, 70, 1.06), (-42, 63, 1.31), (-57, 43, 1.36), (-64, 16, 1.29), (-70, -8, 1.21), (-81, -23, 1.27)], .042, ((8, 7, -.02, .5), (-7, 9, .06, .42)), n=13)
    fork(m, [(-20, 68, 1.06), (-33, 56, 1.30), (-41, 38, 1.31), (-43, 19, 1.20), (-46, 6, 1.16), (-55, -4, 1.18)], .032, ((9, 7, .0, .52),), n=12)
    wisp(m, [H(*q) for q in ((-19, 68, 1.05), (-23, 57, 1.24), (-25, 42, 1.25), (-23, 28, 1.18), (-19, 18, 1.15))], .017, n=8, sharp=1.2, sect=FLAT, dark=.1)  # 右側短束：打破額頭的空白
    done(m, '髮_瀏海')
    # 鬢角：貼著臉側，蓋住耳朵上緣，露出耳垂與下顎線
    m = Mesh()
    for s in (1, -1):
        wisp(m, [H(72*s, 40, 1.06), H(78*s, 14, 1.19), H(77*s, -8, 1.15), H(71*s, -24, 1.09), H(68*s, -36, 1.09)], .023, n=9, sharp=1.2, dark=.12)
        wisp(m, [H(90*s, 42, 1.06), H(97*s, 14, 1.24), H(98*s, -8, 1.24), H(96*s, -22, 1.21), H(102*s, -33, 1.30)], .035, n=9, sharp=1.25, dark=.12)
        wisp(m, [H(104*s, 40, 1.05), H(110*s, 10, 1.20), H(111*s, -12, 1.22), H(110*s, -29, 1.20), H(117*s, -41, 1.28)], .034, n=8, sharp=1.25, dark=.32)
        wisp(m, [H(100*s, 34, 1.04), H(103*s, 6, 1.15), H(104*s, -18, 1.17), H(103*s, -38, 1.15), H(100*s, -54, 1.12)], .031, n=8, sharp=1.15, dark=.45, sect=FLAT)  # 蓋住耳後臉皮的邊緣
    done(m, '髮_鬢角')
    # 細髮：打破平滑的外輪廓
    m = Mesh()
    for ro, tip, w, bd, up in (((-6, 72), (128, 50, 1.62), .011, .14, .020), ((-30, 72), (-136, 46, 1.66), .011, -.12, .018)): sweep(m, ro, tip, w, R=(1.12, 1.36), bend=bd, up=up, n=8, thick=.6, sect=FLAT)
    wisp(m, [H(-12, 68, 1.12), H(2, 58, 1.45), H(20, 40, 1.47), H(28, 22, 1.37), H(30, 11, 1.33)], .009, n=8, thick=.6, sect=FLAT); done(m, '髮_細髮'); return out

# ── 皺褶 ──
def sag(y, a, lo, hi, count, amp, tilt=0.0, face=math.pi/2, spread=1.1):
    """lo～hi 之間的堆疊皺褶：每道都是上緩下陡（下緣內凹才會吃到陰影），左右交錯，不會變成一圈一圈的水管"""
    ph = (hi-y+tilt*np.cos(a-face))/(hi-lo)*count; k = np.floor(ph); u = ph-k; env = smooth(0, .22, ph/count)*smooth(1, .78, ph/count) if False else smooth(0, .22, ph/count)*(1-smooth(.78, 1, ph/count))
    side = .3+.7*(.5+.5*np.cos(a-face-np.where(k % 2 == 0, spread, -spread))); return amp*env*side*(smooth(0, .66, u)-smooth(.66, 1, u)-.25)
bump = lambda x, c, w: np.exp(-((np.asarray(x)-c)/w)**2)
def crumple(rows, fn):
    """把截面沿徑向推拉。fn(高度, 角度) → 半徑倍率的增量；角度 0 為 +X，90 度為正前方"""
    P = np.asarray(rows, float); c = P.mean(1, keepdims=True); d = P-c; a = np.arctan2(d[..., 2], d[..., 0]); return c+d*(1+fn(P[..., 1], a))[..., None]
def refine(K, ys):
    """由關鍵截面內插出更密的截面。第一欄為高度"""
    K = np.array(K, float); return [(y, *[pc(K[:, 0], K[:, i], y) for i in range(1, K.shape[1])]) for y in ys]

# ── 頸 ──
def neck():
    return Mesh().grid(loft([(1.33, .056, .05, .052, 0, -.004), (1.365, .046, .044, .048, 0, -.006), (1.385, .0445, .0432, .0472, 0, -.007), (1.41, .044, .043, .047, 0, -.008), (1.448, .049, .046, .056, 0, -.008), (1.482, .072, .045, .086, 0, -.010), (1.525, .092, .045, .108, 0, -.012)], 16), wrap=True).build('頸', ['皮膚'], '身體', core=lambda p: V(0, p[1], 0), half=True, sharp=0)

# ── 軍服上身 ──
COAT = [(.975, .128, .100, .099), (1.01, .121, .096, .094), (1.06, .119, .097, .091), (1.12, .131, .108, .096), (1.18, .151, .122, .107), (1.235, .168, .1265, .115), (1.285, .176, .117, .115), (1.32, .168, .099, .107), (1.345, .148, .083, .094), (1.365, .117, .071, .081), (1.38, .076, .063, .071)]
_K = np.array(COAT); POW = 2.35
girth = lambda y: [pc(_K[:, 0], _K[:, i], y) for i in (1, 2, 3)]
def on_coat(x, y, off=0.0, back=False):
    rx, f, b = girth(y); rx, d = rx+off, (b if back else f)+off; z = d*np.maximum(1e-4, 1-np.minimum(.9999, np.abs(np.asarray(x)/rx))**POW)**(1/POW)
    return np.stack(np.broadcast_arrays(x, y, -z if back else z), -1)
axis = lambda p: V(0, p[1], 0)
def patch(m, ys, left, right, off, cols=5, back=False, border=1):
    """貼在衣身上的布片：外圈貼回衣身成為厚度；border 圈為飾邊材質 1"""
    R, S = len(ys)+2, cols+2; yy = [ys[0], *ys, ys[-1]]; ss = [0, *np.linspace(0, 1, cols), 1]
    P = np.array([[on_coat(lerp(left(y), right(y), s), y, off if 0 < r < R-1 and 0 < c < S-1 else -.004, back) for c, s in enumerate(ss)] for r, y in enumerate(yy)])
    return m.grid(P, mat=lambda r, c: 1 if min(r, c, R-2-r, S-2-c) <= border else 0)
def coat():
    ys = [.975, 1.0, 1.02, 1.032, 1.042, 1.052, 1.062, 1.072, 1.082, 1.092, 1.104, 1.118, 1.14, 1.17, 1.205, 1.245, 1.285, 1.315, 1.345, 1.365, 1.38]
    def fold(y, a):
        back = np.sin(a) < 0; free = np.where(back, 1, smooth(.40, .62, np.abs(np.cos(a)))); m = np.where(np.cos(a) >= 0, a, math.pi-a)  # 左右同形；正面紅布下方不起皺
        f = sag(y, m, 1.022, 1.128, 3, .075, .020, 0, 1.0)*free
        spine = -.016*bump(np.cos(a), 0, .10)*back*smooth(1.0, 1.08, y)*(1-smooth(1.26, 1.33, y))  # 背脊的凹線
        return f+spine-.07*(y < 1.012)  # 腰帶底下收小，才不會頂出來
    out = [Mesh().grid(crumple(loft(refine(COAT, ys), 28, POW), fold), wrap=True).build('軍服_衣身', ['軍服'], '軍服', core=axis, half=True, sharp=24)]
    # 胸前紅布：上寬下窄，外圍金邊
    e = lambda y: .046+.034*smooth(1.0, 1.32, y); inner = lambda q: np.sign(q)*(abs(q))
    m = Mesh(); ys = [1.006, 1.016, 1.06, 1.12, 1.18, 1.24, 1.29, 1.318, 1.328]; g = .009; R = len(ys)+2
    cols = [lambda y: -e(y), lambda y: -e(y), lambda y: -e(y)+g, lambda y: -e(y)*.45, lambda y: 0, lambda y: e(y)*.45, lambda y: e(y)-g, lambda y: e(y), lambda y: e(y)]; S = len(cols); yy = [ys[0], *ys, ys[-1]]
    P = np.array([[on_coat(cols[c](y), y, .0075 if 0 < r < R-1 and 0 < c < S-1 else -.004) for c in range(S)] for r, y in enumerate(yy)])
    m.grid(P, mat=lambda r, c: 1 if min(r, c, R-2-r, S-2-c) <= 1 else 0); out.append(m.build('軍服_胸前紅布', ['緋紅', '金屬'], '軍服', core=axis, half=True, sharp=35))
    # 金扣
    m = Mesh()
    for y in (1.29, 1.235, 1.18, 1.125, 1.07):
        c = on_coat(e(y)-.0205, y, .0075); n = norm(on_coat(e(y)-.0205, y, .02)-c); u = norm(np.cross((0, 1, 0), n)); v = np.cross(n, u); m.grid([ring(c+n*h, u, v, r, r, n=6) for h, r in ((0, .0088), (.0055, .0062))], wrap=True, ends=(False, True))
    out.append(m.build('軍服_金扣', ['金屬'], '軍服', mirror=True, sharp=50))
    # 立領：前方敞開，領尖往外翻
    m = Mesh(); az = np.radians(np.linspace(24, 180, 11)); rows = []
    for t in (0, .35, .7, .92, 1):
        row = []
        for a in az:
            fr = smooth(.9, -.2, math.cos(a)*-1+.0) if False else max(0, math.cos(a)); h = .066+.016*fr**2; y = 1.352+h*t+.008*(1-fr)*(1-t); r = .083+.014*t**1.5+.012*fr*t**2
            row.append((math.sin(a)*r*1.02, y, math.cos(a)*r*(.82-.05*t)-.008-.004*t))
        rows.append(row)
    m.grid(rows, mat=lambda r, c: 2 if r == 3 or c == 0 else 0); out.append(m.build('軍服_立領', ['軍服', '內襯', '金屬'], '軍服', core=axis, half=True, sharp=45, solid=(.0065, 0, 1, 1)))
    return out

# ── 袖、手 ──
ARM = [(.112, 1.306, -.006), (.150, 1.311, -.005), (.182, 1.292, -.003), (.1945, 1.25, -.002), (.199, 1.19, -.001), (.2025, 1.125, 0), (.2045, 1.08, 0), (.2065, 1.03, .001), (.2085, .97, .002), (.210, .925, .003)]
RAD = [(.050, .060), (.057, .065), (.056, .0625), (.054, .060), (.052, .056), (.048, .052), (.0445, .0485), (.0455, .0485), (.043, .046), (.040, .043)]
def arm_frame():
    P = np.array(ARM); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; c = CubicSpline(d, P); return d, P, norm(c(d, 1))
def sleeve():
    d, P, T = arm_frame(); T[0] = norm(V(1, .12, 0)); m = Mesh(); rows = []
    ds = np.array([0, .035, .068, .09, .115, .145, .172, .190, .202, .213, .224, .235, .246, .257, .268, .280, .296, .318, .334, .346, .357, .368, .380, .404]); ds = ds/ds[-1]*d[-1]; c = CubicSpline(d, P); R = np.array(RAD)
    for q in ds: t = norm(c(q, 1)) if q else T[0]; rows.append(ring(c(q), norm(np.cross(t, (0, 0, 1))), (0, 0, 1), pc(d, R[:, 0], q), pc(d, R[:, 1], q), n=14, power=2.1))
    def fold(y, a): return np.where(y < 1.22, sag(y, a, 1.030, 1.150, 3, .19, .012, 1.9)+sag(y, a, .950, 1.005, 2, .13, .008, .6), 0)
    m.grid(crumple(rows, fold), wrap=True); out = [m.build('袖', ['軍服'], '袖與手', mirror=True, sharp=30)]
    # 反摺袖口：外側往上尖起成火焰狀
    m = Mesh(); a = np.linspace(0, TAU, 14, endpoint=False); X = .2095
    top = .962+.044*np.maximum(0, np.cos(a))**4
    prof = ((.880, .0405, 0), (.878, .0475, 1), (.912, .0515, 1), (.945, .0545, 1), (0, .0565, 2), (.004, .0545, 2), (-.004, .046, 2)); rows = []
    for y, r, k in prof: yy = np.full(14, y) if k < 2 else top+y; rows.append(np.stack([X+np.cos(a)*r, yy, .003+np.sin(a)*(r+.003)], -1))
    m.grid(rows, wrap=True, mat=lambda r, c: 1 if r in (3, 4, 5) else 0); out.append(m.build('袖口', ['緋紅', '金屬'], '袖與手', core=lambda p: V(X*np.sign(p[0]), p[1], 0), mirror=True, sharp=45)); return out
def hand():
    """握拳：握把軸向為前後方向，中心在手骨下方 4.5 公分"""
    m = Mesh(); X = .206; g = 1.08; hx = X
    m.grid([ring((x, y, z), (1, 0, 0), (0, 0, 1), rx*g, rz*g, n=10, power=2.5) for y, x, z, rx, rz in ((.900, .2095, .002, .030, .033), (.872, .2085, .002, .024, .028), (.852, .214, .002, .0205, .036), (.832, .2205, .003, .0175, .0405), (.814, .2245, .003, .014, .0395), (.803, .2255, .003, .008, .034))], wrap=True, ends=(False, True))
    for k, z in enumerate((.0325, .0125, -.0075, -.0265)):
        f = (1, 1.06, 1.02, .9)[k]; P = [(hx+.0195, .838, z), (hx+.030, .815, z), (hx+.0195, .7905, z), (hx-.006, .785, z), (hx-.0245, .8005, z), (hx-.021, .822, z)]
        m.grid(tube(P, lambda t: (.0116*f*(1-.2*t)*(1+.10*math.exp(-((t-.12)/.07)**2)+.08*math.exp(-((t-.52)/.07)**2)), .0108*f*(1-.18*t)*(1+.10*math.exp(-((t-.12)/.07)**2)+.08*math.exp(-((t-.52)/.07)**2))), (0, .0, 1), CIRCLE(6), 8), wrap=True, ends=(True, True))
    m.grid(tube([(hx+.006, .866, .028), (hx-.010, .852, .047), (hx-.029, .832, .041), (hx-.030, .812, .022)], lambda t: (.0122*(1-.2*t), .0118*(1-.2*t)), (0, 0, 1), CIRCLE(6), 7), wrap=True, ends=(True, True))
    m.grid([ring((hx-.002, .8125, z), (1, 0, 0), (0, 1, 0), .0150, .0150, n=6) for z in (-.030, .034)], wrap=True, ends=(True, True))  # 掌心：空手時拳頭不會透空，持劍時藏在握把裡
    m.grid([ring((.2092, y, .002), (1, 0, 0), (0, 0, 1), r, r+.0035, n=12, power=2.3) for y, r in ((.884, .0285), (.8835, .0335), (.876, .0335), (.8755, .0270))], wrap=True)
    out = [m.build('手', ['手套'], '袖與手', mirror=True, sharp=50)]
    # 手背金片：底部貼住手背
    m = Mesh(); rows = []
    for t, w in ((0, .012), (.12, .021), (.5, .025), (.85, .020), (1, .004)):
        y = lerp(.873, .833, t); base = pc([.80, .814, .832, .852, .872], [.2345, .2395, .2395, .2362, .2345], y); rows.append([(base+h, y, .003+w*c) for c, h in ((-1.05, -.004), (-.9, .003), (0, .0085), (.9, .003), (1.05, -.004))])
    m.grid(rows); out.append(m.build('手背金片', ['金屬'], '袖與手', core=lambda p: V(.206*np.sign(p[0]), p[1], 0), mirror=True, sharp=30)); return out

# ── 肩 ──
def blade(m, P, w, out, n=8, thick=.42, mat=0, curl=0, belly=.3):
    """火焰片：菱形截面，由寬收尖"""
    def r(t): k = (.62+.38*math.sin(min(1, t/belly)*math.pi/2))*(1-max(0, (t-belly*.5)/(1-belly*.5))**1.5); return (w*max(k, .015), w*thick*max(k, .015))
    m.grid(tube(P, r, out, [(-1, 0), (0, 1), (1, 0), (0, -1)], n, twist=curl), wrap=True, mat=mat, ends=(True, True))
def pauldron():
    m = Mesh(); c = V(.196, 1.292, -.003); tilt = math.radians(-20); R = np.array([[math.cos(tilt), -math.sin(tilt), 0], [math.sin(tilt), math.cos(tilt), 0], [0, 0, 1]])
    N = 20; a = np.linspace(0, TAU, N, endpoint=False); lean = np.maximum(0, np.cos(a)); wx = lerp(.74, 1, smooth(-.75, .45, np.cos(a)))  # 靠身體那側平順收窄
    def shell(lo, hi, grow, point, mat, n=3):
        """一層肩甲；下緣在外側往下尖出"""
        rows = []
        for t in np.linspace(0, 1, n+1):
            e = math.radians(lerp(hi, lo, t)); r = 1+grow*t; y = math.sin(e)*.078*(1+grow*.3)*np.ones(N)-point*lean**3*t**2; k = math.cos(e)*r; rows.append(np.stack([np.cos(a)*k*.070*wx, y, np.sin(a)*k*.082], -1))
        l = rows[-1]*V(1, 1, 1); rows.append(l*V(.93, 1, .93)+V(0, .004, 0)); rows.append(rows[-2]*V(.8, 1, .8)+V(0, .014, 0)); m.grid([q@R.T+c for q in rows], wrap=True, mat=mat, ends=(hi > 80, False))
    shell(-36, 0, .20, .034, 1, 2); shell(-14, 26, .19, .030, 0, 2); shell(14, 88, .17, .026, 0, 4)
    out = [m.build('左肩甲', ['金屬', '緋紅'], '肩', core=lambda p: c, sharp=35)]
    # 主焰裡包著餘燼，外側兩道金焰依序變小；往上、往後捲
    m = Mesh(); f = (.28, .15, 1); main = [(.190, 1.312, -.026), (.238, 1.385, -.040), (.226, 1.462, -.066), (.262, 1.532, -.098), (.250, 1.604, -.146)]
    blade(m, main, .056, f, 10, thick=.30)
    blade(m, [(.228, 1.300, -.004), (.292, 1.336, -.018), (.306, 1.396, -.050), (.350, 1.432, -.082), (.352, 1.490, -.128)], .042, f, 9)
    blade(m, [(.252, 1.284, .012), (.312, 1.294, .002), (.342, 1.326, -.022), (.384, 1.336, -.048), (.402, 1.370, -.084)], .026, f, 8)
    blade(m, [V(*main[0])+V(.004, .012, 0), V(*main[1])+V(-.002, -.004, 0), V(*main[2])+V(.004, -.012, .003), V(.249, 1.512, -.086)], .034, f, 7, thick=.92, mat=1)
    out.append(m.build('左肩火焰', ['金屬', '餘燼'], '肩', sharp=30)); return out
def epaulet():
    """右肩章：沿肩線貼合；兩道金繩掛到胸前"""
    m = Mesh(); d, P, T = arm_frame(); top = [(-.092, 1.3745, -.006), (-.120, 1.3665, -.006), (-.150, 1.3695, -.006), (-.182, 1.3560, -.005), (-.212, 1.3280, -.004)]; rows = []
    for i, p in enumerate(top):
        w = (.020, .024, .027, .031, .033)[i]; n = norm(V(-.12-.17*i, 1, 0)); p = V(*p); rows.append([p+V(0, 0, z*w)+n*h for z, h in ((-1.02, -.010), (-1, .004), (-.74, .0075), (.74, .0075), (1, .004), (1.02, -.010))])
    rows = [rows[0]-norm(V(-.12, 1, 0))*.012]+rows+[np.array(rows[-1])-norm(V(-.8, 1, 0))*.012]; m.grid(rows, mat=lambda r, c: 1 if c in (0, 1, 3, 4) or r in (0, len(rows)-2) else 0)
    for i in range(6): z = lerp(-.026, .026, i/5); m.grid(tube([(-.214, 1.327, -.004+z), (-.232, 1.306, -.004+z*1.1), (-.238, 1.276, -.004+z*1.15)], lambda t: (.0058, .0058), (1, 0, 0), CIRCLE(4), 3), wrap=True, mat=1, ends=(False, True))
    out = [m.build('右肩章', ['緋紅', '金屬'], '肩', core=lambda p: V(p[0]*.9, 1.25, 0), sharp=35)]
    m = Mesh()
    for A, B, sag in ((V(-.150, 1.368, .024), on_coat(-.070, 1.292, .012), .05), (V(-.162, 1.363, .026), on_coat(-.068, 1.262, .012), .085)):
        Q = [A]+[V(*(on_coat(lerp(A[0], B[0], t), lerp(A[1], B[1], t)-sag*math.sin(t*math.pi), .014))) for t in (.3, .55, .8)]+[B]; m.grid(tube(Q, lambda t: (.0062, .0062), (0, 0, 1), CIRCLE(5), 9), wrap=True)
    out.append(m.build('右肩金繩', ['金屬'], '肩', sharp=0)); return out

# ── 腰 ──
def waist():
    m = Mesh(); W = lambda a, y, g: (math.sin(a)*(.1255+g), y, math.cos(a)*((.099 if math.cos(a) > 0 else .0975)+g)); az = np.linspace(0, TAU, 20, endpoint=False)
    m.grid([[W(a, y, g) for a in az] for y, g in ((.958, .000), (.957, .0095), (.963, .012), (.999, .009), (1.004, .006), (1.004, -.002))], wrap=True); out = [m.build('腰帶', ['皮革'], '腰', core=axis, half=True, sharp=40)]
    m = Mesh(); y0 = lambda a: .952-.034*math.sin(a)-.006  # 斜掛：左腰較低
    m.grid([[W(a, y0(a)+dy, g+.012+.012*max(0, -math.cos(a))*0+.0035) for a in az] for dy, g in ((-.0115, .000), (-.011, .0085), (.011, .0065), (.0115, .000))], wrap=True); out.append(m.build('斜腰帶', ['皮革'], '腰', core=axis, sharp=40))
    # 火焰陣釦
    m = Mesh(); z = .112; shape = [(0, .036), (.011, .021), (.026, .025), (.0225, .003), (.017, -.016), (0, -.030)]; shape = shape+[(-x, y) for x, y in shape[-2:0:-1]]; k = np.array(shape)
    m.grid([[(x*f, .981+y*f, z+h) for x, y in k] for f, h in ((1, -.008), (1, .003), (.8, .0075), (.52, .0075))], wrap=True, mat=0); m.grid([[(x*f, .981+y*f-.001, z+h) for x, y in k] for f, h in ((.52, .006), (.34, .0125), (.06, .015))], wrap=True, mat=1, ends=(False, True)); out.append(m.build('火焰陣釦', ['金屬', '餘燼'], '腰', core=axis, half=True, sharp=30)); return out

# ── 火舌下襬 ──
def skirt():
    """一整片布：上緣收在腰帶內，下緣分成五個往後傾的火舌，外黑內紅"""
    m = Mesh(); N = 5; U = [0, .20, .40, .58, .80, .90]; us = [k+u for k in range(N) for u in U]+[N]; A0, A1 = 17, 178.5; T = [0, .12, .28, .46, .64, .81, .94, 1]
    tongue = lambda u: max(0, 1-abs(u-.58)/(.58 if u < .58 else .42))
    def point(q, t):
        k = min(N-1, int(q)); u = q-k; f = q/N; az = A0+(A1-A0)*(f if abs(u-.90) > .01 or k == N-1 else (k+.90-.17*float(smooth(.05, .4, t)))/N); back = float(smooth(.25, 1, f)); L = .29+.16*float(smooth(0, .55, f))+.075*float(smooth(.5, 1, f)); tip = (.115+.03*back)*tongue(u)**.8; L = L+tip-.05
        az = az+(3+6*(1-f))*t**2*(0 if q in (0, N) else 1)*math.sin(f*math.pi)
        # 褶子：由前往後疊，前緩後陡；陡的那側會吃到陰影，也會露出下一片的邊
        g = float(smooth(-.2, .80, u)) if u < .81 else 0; depth = (.002+.062*max(0, t-.09)**.8)*(.62+.38*back)*(1 if 1 < q < 4 else .8); fold = depth*(g-.26)
        if q in (0, N): fold = -.004*t
        a = math.radians(min(az, 179.2)); flare = (.052+.042*float(smooth(.1, .5, f))+.085*back)*(t**1.15)+.016*float(smooth(.12, .38, t))*math.sin(f*math.pi); r = flare+fold; y = .992-L*t
        return (math.sin(a)*(.1235+r*(.95-.22*back)), y, math.cos(a)*((.0975 if math.cos(a) > 0 else .096)+r*(1.0+.35*back)))
    m.grid([[point(q, t) for q in us] for t in T], mat=lambda r, c: 2 if r == len(T)-2 else 0)
    return [m.build('火舌下襬', ['軍服', '內襯', '緋紅'], '下襬', core=axis, mirror=True, sharp=28, solid=(.006, -1, 1, 1), even=False)]

# ── 腿 ──
def leg_x(y): return .0815+max(0, .86-y)*.008
def legs():
    m = Mesh(); L = lambda y, r, f, b, z=0, dx=0: (y, r, f, b, leg_x(y)+dx, z)
    K = [L(.40, .050, .052, .056, -.006), L(.47, .054, .059, .053, .002), L(.53, .058, .062, .058), L(.62, .067, .072, .067, .001), L(.72, .076, .080, .078, 0, .002), L(.81, .081, .084, .088, -.002, .002), L(.88, .082, .084, .092, -.003, 0), L(.93, .070, .080, .088, -.002, -.008)]
    ys = [.40, .43, .444, .455, .466, .477, .488, .50, .512, .524, .537, .555, .59, .64, .70, .745, .765, .782, .80, .818, .838, .86, .89, .93]
    def fold(y, a): return sag(y, a, .432, .556, 3, .16, .012, math.pi*1.45)+bump(y, .478, .026)*.03*np.clip(np.sin(a), 0, 1)**2+sag(y, a, .745, .855, 3, .075, .030, 1.2)
    m.grid(crumple(loft(refine(K, ys), 14, 2.1), fold), wrap=True); m.build('長褲', ['長褲'], '腿', mirror=True, sharp=30)
    m = Mesh(); m.grid(loft([(.80, .012, .03, .035), (.825, .075, .066, .078), (.87, .124, .088, .10), (.93, .125, .092, .098), (.985, .120, .092, .092)], 16), wrap=True, ends=(True, False)); m.build('褲腰', ['長褲'], '腿', core=axis, half=True, sharp=0)
BOOT = [(.085, .040, .046, .043, -.002), (.12, .0375, .042, .042, -.003), (.165, .0395, .0425, .047, -.004), (.22, .046, .0465, .058, -.007), (.285, .0525, .051, .067, -.010), (.345, .055, .0545, .067, -.009), (.40, .056, .058, .062, -.005), (.44, .058, .061, .061, -.002)]
_B = np.array(BOOT)
def on_boot(a, y, off):
    """小腿表面的點；a：0 為正前方，正值往外側"""
    r, f, b, z = [pc(_B[:, 0], _B[:, i], y) for i in (1, 2, 3, 4)]; c = math.cos(a); d = f if c > 0 else b; return V(leg_x(y)+math.sin(a)*(r+off), y, z+c*(d+off))
def boots():
    m = Mesh(); L = [(y, r, f, b, leg_x(y), z) for y, r, f, b, z in BOOT]; m.grid(crumple(loft(refine([(y, r, f, b, x, z) for y, r, f, b, x, z in L], [.085, .097, .107, .117, .127, .137, .147, .158, .172, .19, .207, .222, .237, .255, .285, .33, .385, .44]), 14, 2.1), lambda y, a: sag(y, a, .092, .172, 3, .085, .006, 1.2)+sag(y, a, .200, .262, 2, .05, .012, -1.4)), wrap=True); out = [m.build('靴筒', ['靴子'], '腿', mirror=True, sharp=32)]
    # 靴口：前後尖起
    m = Mesh(); az = np.linspace(0, TAU, 12, endpoint=False); up = lambda a: .432+.030*max(0, math.cos(a))**3+.012*max(0, -math.cos(a))**3
    m.grid([[on_boot(a, .44, g)*V(1, 0, 1)+V(0, y if k == 0 else up(a)+y, 0) for a in az] for y, g, k in ((.405, .001, 0), (.404, .008, 0), (0, .0115, 1), (.006, .0095, 1), (.004, .000, 1))], wrap=True, mat=lambda r, c: 1 if r >= 2 else 0); out.append(m.build('靴口', ['緋紅', '金屬'], '腿', core=lambda p: V(leg_x(.4)*np.sign(p[0]), p[1], 0), mirror=True, sharp=45))
    # 皮帶
    m = Mesh()
    for y in (.175, .118): m.grid([[on_boot(a, y+dy, g)+V(0, .006*math.sin(a), 0) for a in az] for dy, g in ((-.0105, -.001), (-.010, .0055), (.010, .0055), (.0105, -.001))], wrap=True, mat=lambda r, c: 1 if c == 2 and r == 1 else 0)
    out.append(m.build('靴帶', ['皮革', '金屬'], '腿', mirror=True, sharp=40, core=lambda p: V(leg_x(.15)*np.sign(p[0]), p[1], 0)))
    # 鞋：沿前後方向的截面，鞋尖為金屬
    m = Mesh(); X = leg_x(.05); zz = np.array([-.066, -.058, -.036, -.008, .022, .055, .088, .118, .142, .158, .165]); w = pc([-.066, -.055, -.03, .02, .07, .105, .14, .158, .165], [.010, .027, .034, .0345, .041, .043, .034, .021, .004], zz); top = pc([-.066, -.05, -.02, .02, .05, .09, .13, .165], [.075, .108, .125, .112, .079, .060, .050, .024], zz); base = pc([-.066, -.03, .02, .06, .165], [.030, .030, .020, .012, .014], zz); rows = []
    a = np.linspace(0, TAU, 12, endpoint=False)-math.pi/2; cx, sy = np.cos(a), np.sin(a)
    for i, z in enumerate(zz):
        h = top[i]-base[i]; x = np.sign(cx)*np.abs(cx)**.8*w[i]*(1-.22*np.clip(sy, 0, 1)**2*(h > .06)); y = base[i]+h*np.where(sy < 0, .2*(1-np.abs(sy)**.35), .2+.8*np.abs(sy)**.9); rows.append(np.stack([X+x*(1+.07*np.sign(cx)*(z > .03)), y, np.full(12, z)], -1))
    m.grid(rows, wrap=True, mat=lambda r, c: 1 if r >= 6 else 0, ends=(True, True)); out.append(m.build('鞋身', ['靴子', '金屬'], '腿', mirror=True, sharp=45))
    m = Mesh(); o = np.linspace(0, TAU, 14, endpoint=False); z = .0495-np.cos(o)*.1185; ww = pc([-.069, -.055, -.03, .02, .07, .105, .14, .168], [0, .029, .0365, .0355, .043, .0455, .036, 0], z); bz = pc([-.07, -.03, .02, .06, .17], [.034, .033, .023, .015, .017], z); lo = np.maximum(0, bz-.014); S = lambda g, y: np.stack([X+np.sign(np.sin(o))*np.maximum(ww+g, .001)*(1+.07*np.sign(np.sin(o))*(z > .03)), y, z*(1+g*2)], -1)
    m.grid([S(-.004, bz+.002), S(.0015, bz), S(.0015, lo), S(-.003, lo-0)], wrap=True, ends=(False, True)); m.grid(loft([(0, .026, .021, .024, X, -.043), (.032, .031, .027, .025, X, -.041)], 8, 2.6), wrap=True, ends=(True, False)); out.append(m.build('鞋底', ['鞋底'], '腿', mirror=True, sharp=40))
    # 火焰脛甲：貼合小腿，只有尖端離開
    m = Mesh()
    def flame(center, half, y0, y1, sway, lift, n=8):
        rows = []
        for t in np.linspace(0, 1, n):
            y = lerp(y0, y1, t); w = half*(.70+.30*math.sin(min(1, t/.35)*math.pi/2))*(1-max(0, (t-.3)/.7)**1.6)+.004; c = center+sway*math.sin(t*math.pi*1.15)*t; yy = min(y, .455); up = lift*max(0, t-.70)**1.6*6+.0125*float(smooth(.36, .41, y))-.021*float(smooth(.462, .515, y))
            rows.append([on_boot(c+w*s, yy, o+up)+V(0, y-yy, 0) for s, o in ((-1.0, -.003), (-.94, .005), (0, .0125), (.94, .005), (1.0, -.003))])
        m.grid([np.array(rows[0])-V(0, .001, .008)]+rows)
    flame(0, .50, .215, .522, 0, .006, 11); flame(.92, .36, .265, .436, -.12, .0, 7); flame(-.92, .36, .265, .436, .12, .0, 7)
    out.append(m.build('火焰脛甲', ['暗金'], '腿', mirror=True, sharp=30, core=lambda p: V(leg_x(.3)*np.sign(p[0]), p[1], -.02)))
    m = Mesh(); g = on_boot(0, .425, .027); m.grid([[g+V(x*k, y*k, h) for x, y in ((0, .024), (.0095, .011), (.0115, 0), (.0085, -.012), (0, -.021), (-.0085, -.012), (-.0115, 0), (-.0095, .011))] for k, h in ((1, -.004), (1, .003), (.55, .0085), (.05, .010))], wrap=True, ends=(False, True)); out.append(m.build('脛甲寶石', ['餘燼'], '腿', mirror=True, sharp=30)); return out

# ── 臉 ──
def forehead(P, N, T, c):
    """把額頭的皮膚往上補進頭髮裡：臉只做到半個額頭，瀏海縫隙才不會露出頭皮的紅底。由臉皮的上緣接著長，位置、法線、膚色都相同"""
    front = [i for i in range(len(P)) if P[i][2] > .05 and P[i][1] > .07]; seen = {}
    for i in front: k = round(P[i][0], 5); seen[k] = i if k not in seen or P[i][1] > P[seen[k]][1] else seen[k]
    E = [i for k, i in sorted(seen.items())]; top = []
    for i in E:  # 只留最上緣：同一方向上沒有更高的點
        a = math.atan2(P[i][0], P[i][2]); near = [j for j in E if abs(math.atan2(P[j][0], P[j][2])-a) < .035]
        if P[i][1] >= max(P[j][1] for j in near)-.0035: top.append(i)
    Hh = .152; rows = []; nr = []
    for t in (0, .2, .42, .7, 1):
        b = P[top]; y = b[:, 1]+(.133-b[:, 1])*t; k = np.sqrt(1-(y/Hh)**2)/np.sqrt(1-(b[:, 1]/Hh)**2)*(1-.09*t**1.6); q = np.stack([b[:, 0]*k, y, b[:, 2]*k], -1); rows.append(q); nr.append(norm(lerp(N[top], norm(q*V(1, .75, 1)), min(1, t*2.5))))
    G = np.array(rows).reshape(-1, 3); n = len(top); F = [(r*n+i, r*n+i+1, (r+1)*n+i+1, (r+1)*n+i) for r in range(4) for i in range(n-1)]
    me = bpy.data.meshes.new('額頭'); me.from_pydata(to_bl(G+c).tolist(), [], F); me.polygons.foreach_set('use_smooth', [True]*len(F)); me.normals_split_custom_set_from_vertices(to_bl(np.array(nr).reshape(-1, 3)).tolist())
    k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', np.tile(T[top], (5, 1)).ravel()); me.materials.append(material('臉', 0xffffff)); o = bpy.data.objects.new('額頭', me); collection('臉').objects.link(o); return o
def face(data):
    """遊戲產生器的 18 個部位，各自是一個物件"""
    out = []; c = V(*data['center'])
    for i, p in enumerate(data['face']):
        P = np.array(p['position']); F = []; T = np.array(p['color']); q = data['params']
        if p['name'] in ('irisRim', 'iris', 'irisGlow', 'pupil', 'shine'):  # 虹膜拉成正圓，上下緣由眼皮遮住；眼神才沉穩，不會驚訝
            cy = q['eyeHeight']+.1*q['eyeWidth']*q['eyeScale']/2*math.sin(q['eyeTilt']); k = q['eyeWidth']*.74*1.02/(q['eyeOpen']*.97); P[:, 1] = cy+(P[:, 1]-cy)*k
            if p['name'] == 'shine': P[:, 1] -= .0042*np.sign(P[:, 1]-cy)
        lin = lambda h: np.array([((v/255+.055)/1.055)**2.4 for v in (h >> 16 & 255, h >> 8 & 255, h & 255)])
        if p['name'] == 'iris': y = np.array(p['position'])[:, 1]; t = ((y-y.min())/np.ptp(y))[:, None]; T = np.where(t < .42, lerp(lin(0xffc060), lin(0xd9661a), t/.42), lerp(lin(0xd9661a), lin(0x330d08), np.clip((t-.42)/.3, 0, 1)))  # 上深下亮
        if p['name'] == 'irisRim': T = np.tile(lin(0x4a160c), (len(P), 1))
        if p['name'] == 'pupil': T = np.tile(lin(0x2c0a0a), (len(P), 1))
        if p['name'] == 'irisGlow': T = np.tile(lin(0xffd27a), (len(P), 1))
        P[:, 0] *= 1+.15*smooth(.66, .92, -P[:, 1]/q['chinLength'])  # 下巴尖端加寬成自然的圓弧，不收成 V 字
        ex, ey = q['eyeSpacing']/2, q['eyeHeight']; squint = .19*np.exp(-((np.abs(P[:, 0])-ex)/.036)**2-np.maximum(0, np.abs(P[:, 1]-ey)-.012)**2/.017**2)
        P[:, 1] = ey-.002+(P[:, 1]-ey+.002)*(1-squint)  # 眼皮壓低：連同周圍的臉皮一起收，不會有縫
        if p['name'] in ('lash', 'crease', 'brow'): P[:, 2] -= .00025
        if p['name'] in ('skin', 'ear'): base = np.array([1, .753, .597]); T = base+(T-T[0])*.35  # 膚色較白、腮紅減弱
        if p['name'] == 'skin': out.append(forehead(P, np.array(p['normal']), T, c))
        for a, b, d, e in p['quads']: F += [(a, b, e), (b, d, e)] if sum(P[k][0] for k in (a, b, d, e)) < 0 else [(a, b, d), (a, d, e)]
        F = [f for f in F if np.linalg.norm(np.cross(P[f[1]]-P[f[0]], P[f[2]]-P[f[0]])) > 1e-12]; me = bpy.data.meshes.new(f"face.{p['name']}"); me.from_pydata(to_bl(P+c).tolist(), [], F); me.polygons.foreach_set('use_smooth', [True]*len(F)); me.normals_split_custom_set_from_vertices(to_bl(np.array(p['normal'])).tolist())
        k = me.attributes.new('_PART', 'FLOAT', 'POINT'); k.data.foreach_set('value', [float(i+1)]*len(P)); k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', T.ravel()); me.materials.append(material('臉', 0xffffff))
        o = bpy.data.objects.new(f"face.{p['name']}.{i:02d}", me); collection('臉').objects.link(o); out.append(o)
    return out

# ── 焰心劍 ──
def sword():
    """原點在握把中心，刀刃朝 +Z，刀尖 1.10；寬度沿 Y、厚度沿 X。另存一檔，不算在本體面數裡"""
    m = Mesh(); Z = [.118, .150, .190, .235, .285, .34, .40, .47, .55, .64, .74, .84, .91, .97, 1.03, 1.07, 1.10]; rows = []
    for z in Z:
        t = (z-.118)/.982; w = float(pc([0, .05, .12, .22, .33, .45, .75, .87, .95, 1], [.030, .034, .044, .034, .040, .0345, .031, .0335, .017, .0006], t)); b = .0082*(1-.45*t)*min(1, (1-t)*7+.05); g = b*.45; k = .30*(1-.55*t); half = [(0, w), (b, w*.60), (b, w*k), (g, 0), (b, -w*k), (b, -w*.60), (0, -w)]
        lean = .010*max(0, t-.55)**2*4; rows.append([(x, y+lean, z) for x, y in half]+[(-x, y+lean, z) for x, y in half[-2:0:-1]])
    col = (0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0); m.grid(rows, wrap=True, mat=lambda r, c: 1 if col[c] == 2 and r > 11 else col[c], ends=(True, True)); out = [m.build('劍_刀身', ['刃光', '暗金', '餘燼'], '劍', sharp=20)]
    # 護手：四道火舌往刀刃方向捲
    m = Mesh()
    for q in (1, -1):
        blade(m, [(0, .008*q, .098), (0, .052*q, .088), (0, .094*q, .104), (0, .112*q, .150), (0, .142*q, .186)], .0165, (1, 0, 0), 9, thick=.62); blade(m, [(0, .010*q, .108), (0, .040*q, .118), (0, .060*q, .152), (0, .056*q, .192), (0, .072*q, .226)], .0115, (1, 0, 0), 8, thick=.72)
    m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), ry, rx, n=10) for z, ry, rx in ((.080, .015, .015), (.086, .024, .0185), (.100, .030, .0205), (.114, .034, .0165), (.128, .031, .011))], wrap=True, ends=(True, True)); out.append(m.build('劍_護手', ['金屬'], '劍', sharp=32))
    m = Mesh()
    for q in (1, -1): m.grid([[(h*q, y*k, .103+z*k) for y, z in ((0, .026), (.011, .008), (.0125, -.004), (.007, -.014), (0, -.018), (-.007, -.014), (-.0125, -.004), (-.011, .008))] for k, h in ((1, .014), (.95, .0225), (.55, .0275), (.05, .029))], wrap=True, ends=(False, True))
    out.append(m.build('劍_焰心', ['餘燼'], '劍', sharp=30))
    # 握把纏繩與火苗形柄頭
    m = Mesh(); zz = np.linspace(-.098, .084, 13); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), .0168+(.0012 if i % 2 else -.0008), .0150+(.0012 if i % 2 else -.0008), n=8) for i, z in enumerate(zz)], wrap=True, ends=(True, True)); out.append(m.build('劍_握把', ['手套'], '劍', sharp=25))
    m = Mesh(); m.grid([ring((0, 0, z), (0, 1, 0), (1, 0, 0), r, r*.86, n=8) for z, r in ((-.092, .017), (-.097, .0215), (-.106, .0215), (-.111, .015), (-.120, .0195), (-.134, .021), (-.150, .013), (-.170, .001))], wrap=True, ends=(True, True)); out.append(m.build('劍_柄頭', ['金屬'], '劍', sharp=35)); return out

def build(data):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system = 'METRIC'
    armature(data['bones']); face(data); hair(); neck(); coat(); sleeve(); hand(); pauldron(); epaulet(); waist(); skirt(); legs(); boots(); sword()

HEAD, LIFT = .83, .006  # 頭部縮放與下巴抬高（露出頸部）；約 6 頭身 → 7 頭身
def scale_head(k, pivot=(0, 1.412, -.012)):
    """比例試做：頭髮與臉一起等比縮放，骨架不動"""
    p = to_bl(V(*pivot))
    for c in ('臉', '頭髮'):
        for o in bpy.data.collections[c].objects:
            for v in o.data.vertices: v.co = [p[i]+(v.co[i]-p[i])*k+(LIFT if i == 2 else 0) for i in range(3)]

if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); out = sys.argv[2]; build(data); scale_head(HEAD); dg = bpy.context.evaluated_depsgraph_get(); count = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); g = o.users_collection[0].name; count.setdefault(g, {})[o.name] = len(me.loop_triangles); e.to_mesh_clear()
    for g, v in count.items(): print(f'{g} {sum(v.values())}', '' if g == '臉' else v)
    if '--no-paint' not in sys.argv: import paint; paint.run(out, HEAD, LIFT)
    print('合計', sum(sum(v.values()) for g, v in count.items() if g != '劍'))
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/alder.blend', compress=True)
    for name, pick in (('blockout', lambda g: g != '劍'), ('sword', lambda g: g == '劍')):
        for o in bpy.data.objects: o.select_set(pick(o.users_collection[0].name))
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
