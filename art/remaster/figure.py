"""所有角色共用的身體、臉、手、靴與布料畫法。尺寸對齊遊戲既有骨架（見 src/models/skeleton.js）。"""
from forge import *

HEAD = V(0, 1.555, 0.006)
SKIN = .5  # 發光圖層的 0.5 代表皮膚：暗部較淺、較暖
SIDES = (('L', 1), ('R', -1))

# ── 布料與金屬的手繪 ──
def wedge(c, p0, p1, w, bend=0.0, sharp=0.15):
    """一道摺痕：由 p0（寬）收到 p1（尖）的弧形楔。p 為零件比例座標，w 為公尺"""
    k = np.array(c.size); a, b = np.array(p0)*k, np.array(p1)*k; d = b-a; L = np.hypot(*d); n = np.array([-d[1], d[0]])/max(L, 1e-6)
    at = lambda t: a + d*t + n*bend*L*4*t*(1-t)
    up = [at(t) + n*w*(1-t)**0.8*(sharp + (1-sharp)*min(1, t/0.18)) for t in np.linspace(0, 1, 9)]
    dn = [at(t) - n*w*0.55*(1-t)**0.9*(sharp + (1-sharp)*min(1, t/0.18)) for t in np.linspace(1, 0, 9)]
    q = skia.Path(); P = [x/k for x in up+dn]; q.moveTo(*P[0]); [q.lineTo(*x) for x in P[1:]]; q.close(); return q

def folds(c, list_, dark=0.55, light=0.3, tint=(0.62, 0.52, 0.66), blur=1.6):
    """摺痕：一側為清楚的暗面，另一側帶細亮邊"""
    def many(offset, grow):
        def f(cv, p):
            for (p0, p1, w, b) in list_:
                o = offset*np.array([1, -0.6])*w/np.array(c.size); cv.drawPath(wedge(c, np.array(p0)+o, np.array(p1)+o*0.4, w*grow, b), p)
        return f
    hi = c.draw(many(-1.15, 0.55), blur*1.4); lo = c.draw(many(0, 1), blur)
    c.shade(light, hi*(1-lo)); c.rgb = c.rgb*(1 - dark*lo[..., None]*(1-np.array(tint))*1.6); c.rgb = np.clip(c.rgb, 0, 1); c.ao *= 1 - 0.22*lo
    return c

def cloth(c, base, seed=1, top=0.10, low=-0.12, grain=0.05):
    """布料底色：上亮下暗的大漸層，加上筆觸感的冷暖變化"""
    c.fill(base); n = noise(c.w, c.h, (c.size[0]/0.05, c.size[1]/0.09), seed); m = noise(c.w, c.h, (c.size[0]/0.012, c.size[1]/0.06), seed+9)
    k = lerp(top, low, c.T) + (n-0.5)*2*grain + (m-0.5)*grain
    c.rgb = np.clip(c.rgb*(1+k[..., None]) + (n-0.5)[..., None]*np.array([0.012, 0, -0.014]), 0, 1); return c

GOLD = ((0.0, 0x6e3a16), (0.3, 0xb9701f), (0.55, 0xe5a637), (0.8, 0xffd878), (1.0, 0xfff3c4))
def gold(c, x=None, mask=None, seed=3):
    """金屬：大色階加上細刮痕"""
    keep = c.rgb.copy(); x = 1-c.T if x is None else x
    n = noise(c.w, c.h, (c.size[0]/0.02, c.size[1]/0.02), seed)
    c.ramp(GOLD, np.clip(0.42 + 0.34*(np.asarray(x)-0.5) + 0.08*(n-0.5), 0, 1))
    m = np.ones((c.h, c.w)) if mask is None else mask
    c.rgb = keep*(1-m[..., None]) + c.rgb*m[..., None]; c.metal = np.maximum(c.metal, m); return c

def trim(c, d, width, kind='gold', line=0.0011, line_color=0x1a0d10):
    """沿邊的飾條。d 為到邊緣的距離（公尺）"""
    px = c.size[1]/c.h
    m = np.clip((width - d)/px/1.5 + .5, 0, 1)*np.clip(d/px/1.5 + 1, 0, 1)
    if kind == 'gold': gold(c, 0.35 + 0.65*np.clip(1-np.abs(d/width-0.4)*1.7, 0, 1), m)
    else: c.fill(kind, m); c.shade(0.25, m*np.clip(1-np.abs(d/width-0.3)*2.4, 0, 1))
    e = np.exp(-((d-width)/line)**2); c.fill(mixc(line_color, line_color, 0), e*0.85); c.ao *= 1-0.3*np.exp(-np.maximum(0, d-width)/0.006)*(d > width); return c

def stitches(c, d, at, gap=0.007, color=0x8a5560):
    along = c.Y if np.ptp(d, 0).max() < np.ptp(d, 1).max() else c.X
    m = np.exp(-((d-at)/0.0006)**2)*(((along/gap) % 1) < 0.6); c.fill(color, m*0.55); return c

def flame_motif(c, at, size, turn=0, color='gold', lean=1):
    """火焰刺繡：由同一個底部竄起、各自往外捲的火舌，中間留出火心"""
    k = np.array(c.size); R = np.array([[math.cos(turn), -math.sin(turn)], [math.sin(turn), math.cos(turn)]])
    def tongue(x0, h, w, curl):
        t = np.linspace(0, 1, 22); cx = x0+curl*(.55*np.sin(t*math.pi*1.25)*t-.0*t); cy = -h*t; hw = w*(1-t)**.95*(1+.55*np.sin(t*math.pi)*(1-t))*(.72+.28*np.clip(t*6, 0, 1))
        g = np.gradient(np.stack([cx, cy], 1), axis=0); g /= np.linalg.norm(g, axis=1, keepdims=True); n = np.stack([-g[:, 1], g[:, 0]], 1); C = np.stack([cx, cy], 1)
        q = skia.Path(); P = np.concatenate([C+n*hw[:, None], (C-n*hw[:, None])[::-1]]) @ R.T*size/k+np.array(at); q.moveTo(*P[0]); [q.lineTo(*v) for v in P[1:]]; q.close(); return q
    T = [(0, 1.0, .15, .2*lean), (-.17, .74, .12, -.26), (.18, .66, .115, .3), (-.34, .44, .09, -.3), (.34, .4, .085, .34)]
    m = c.draw(lambda cv, p: [cv.drawPath(tongue(*q), p) for q in T], .8); e = c.draw(lambda cv, p: [cv.drawPath(tongue(*q), p) for q in T], 3.5)
    core = c.draw(lambda cv, p: [cv.drawPath(tongue(x, h*.56, w*.42, u*.5), p) for x, h, w, u in T[:3]], .8)
    c.shade(-.45, np.clip(e*1.4-m, 0, 1))
    if color == 'gold': gold(c, .45+.35*(1-core), m*(1-core*.9)); 
    else: c.fill(color, m*(1-core*.9))
    return m

# ── 臉 ──
class Face:
    """男性臉型；數字皆為公尺，左右鏡射"""
    keys = [(1.418, .006, .066, .05), (1.4215, .0195, .0835, .06), (1.429, .0325, .0945, .07), (1.441, .0435, .1005, .08), (1.456, .0575, .1025, .09), (1.472, .0692, .1045, .097), (1.49, .0785, .106, .101), (1.512, .0852, .1065, .105),
            (1.54, .0912, .106, .11), (1.575, .0955, .1085, .112), (1.61, .0945, .109, .108), (1.64, .083, .1, .09), (1.665, .062, .076, .068), (1.68, .036, .045, .04), (1.6855, .003, .003, .003)]
    eye, eye_w, eye_h, tilt = V(.0405, 1.5395), .0525, .0385, .12
    nose, mouth = V(0, 1.494), V(0, 1.4655)
    brow_y, brow_tilt = 1.5765, .19
    box = (-.108, .108, 1.402, 1.712)  # 正面投影範圍

    def surface(s, a, y):
        K = np.array(s.keys); w, f, b = (np.interp(y, K[:, 0], _pc(K[:, 0], K[:, i], y)) if False else _pc(K[:, 0], K[:, i], y) for i in (1, 2, 3))
        c, n = np.cos(a), np.sin(a); e = 2/2.18
        x = np.sign(c)*np.abs(c)**e*w; z = np.sign(n)*np.abs(n)**e; z = np.where(z > 0, z*f, z*b)
        g = lambda cx, cy, sx, sy: np.exp(-((x-cx)/sx)**2-((y-cy)/sy)**2)*(n > 0)
        z = z + .0125*g(0, s.nose[1], .0068, .0085) + .0062*g(0, s.nose[1]+.017, .0062, .02) + .0022*g(0, s.nose[1]-.003, .013, .006)
        z = z - .0055*(g(s.eye[0], s.eye[1], .023, .019)+g(-s.eye[0], s.eye[1], .023, .019)) + .0026*(g(.046, 1.499, .02, .016)+g(-.046, 1.499, .02, .016))
        z = z + .0034*g(0, s.mouth[1]+.004, .015, .006) + .0032*g(0, s.mouth[1]-.007, .012, .005) - .0024*g(0, s.mouth[1]-.0145, .014, .005) + .0026*g(0, 1.433, .016, .009)
        z = z + .0018*(g(s.eye[0], s.brow_y, .026, .008)+g(-s.eye[0], s.brow_y, .026, .008))
        return np.stack([x, y + 0*x, z + HEAD[2]], -1)

    def parts(s, look):
        y = np.unique(np.concatenate([np.linspace(1.418, 1.442, 6), np.linspace(1.442, 1.60, 24), np.linspace(1.60, 1.6855, 6)]))
        front = np.linspace(-1, 1, 33); front = np.sign(front)*np.abs(front)**1.12*math.pi*.5 + math.pi/2; back = np.linspace(math.pi, TAU, 9)[1:-1]
        a = np.concatenate([front, back]); A, Y = np.meshgrid(a, y); P = s.surface(A, Y)
        p = Part('face', P, rigid('head'), lambda c: s.paint(c, look), wrap=True, island='face', bake=False, ink=.62)
        x0, x1, y0, y1 = s.box; X = np.where(p.P[..., 2] < -.01, np.sign(p.P[..., 0])*.106, p.P[..., 0])
        p.S = np.clip((X-x0)/(x1-x0), 0.002, .998); p.T = (y1-p.P[..., 1])/(y1-y0)
        # 法線靠向圓順的橢球，臉上只留一條乾淨的明暗交界
        E = norm((p.P-V(0, 1.55, -.012))*V(1, .62, 1.0)); p.inkN = p.outward().N.copy(); p.N = norm(p.inkN*.22 + E*.78)
        out = [p]
        for sd, sg in SIDES:
            r, k = 9, 12; t = np.linspace(0, 1, r)[:, None]; b = np.linspace(0, TAU, k, endpoint=False)[None]
            u = np.sin(t*math.pi)**.8; yy = 1.565 - .052*t; zz = -.006 + .01*(1-t) - .006*np.sin(t*3)
            Q = np.stack([sg*(.0945 + .0105*(1-t) + .0035*np.cos(b)*u), yy + 0*b, zz + np.sin(b)*u*(.0165-.004*t)], -1)
            e = Part('ear'+sd, Q, rigid('head'), lambda c: _ear(c, look), wrap=True, island='ear', bake=False, ink=.6).outward(); out.append(e)
        return out

    def paint(s, c, L):
        x0, x1, y0, y1 = s.box; X, Y = lerp(x0, x1, c.S), lerp(y1, y0, c.T); mm = lambda x, y: ((x-x0)/(x1-x0), (y1-y)/(y1-y0))
        skin, warm, deep = col(L['skin']), col(L['skin_warm']), col(L['skin_deep'])
        c.fill(skin); g = lambda cx, cy, sx, sy: np.exp(-((np.abs(X)-cx)/sx)**2-((Y-cy)/sy)**2)
        c.fill(warm, .26*g(.05, 1.496, .02, .0095)); c.fill(warm, .2*np.exp(-(X/.011)**2-((Y-s.nose[1]-.002)/.008)**2)); c.fill(warm, .32*smooth(.082, .1, np.abs(X))*(Y < 1.56))
        c.fill(warm, .22*np.exp(-(X/.02)**2-((Y-1.418)/.008)**2)); c.fill(warm, .22*g(s.eye[0], s.eye[1]+.013, .026, .008))
        def draw(fn, blur=0, both=True):
            def f(cv, p):
                cv.save(); fn(cv, p); cv.restore()
                if both: cv.save(); cv.translate(1, 0); cv.scale(-1, 1); fn(cv, p); cv.restore()
            return c.draw(f, blur)
        pts = lambda P: [(*mm(q[0], q[1]), *q[2:]) for q in P]
        # 髮影：瀏海落在額頭上的暖色陰影
        hair = draw(lambda cv, p: cv.drawPath(path(pts(L['bang_shadow'])), p), 1.5, both=False); c.multiply(L['skin_shadow'], hair*.45)
        # 鼻：受光側的小亮面與下方短陰影
        nx, ny = s.nose; c.multiply(L['skin_shadow'], draw(lambda cv, p: cv.drawPath(path(pts([(-.0006, ny-.0042, 1), (.0042, ny-.0036), (.0058, ny-.0008, 1), (.0036, ny-.0056), (-.0034, ny-.0066, 1)])), p), .8, False)*.95)
        c.fill(0xffffff, draw(lambda cv, p: cv.drawPath(path(pts([(-.0012, ny+.0062), (.0008, ny+.0055), (.0012, ny+.0015), (-.0012, ny+.0018)])), p), 1.4, False)*.5)
        # 嘴
        mx, my = s.mouth; line = [(-.0165, my+.0014, 1), (-.0085, my-.0006), (0, my+.0002), (.0085, my-.0006), (.0175, my+.0026, 1), (.0088, my-.0017), (0, my-.0012), (-.0088, my-.0017)]
        c.fill(L['lip'], draw(lambda cv, p: cv.drawPath(path(pts(line)), p), .5, False)); c.multiply(L['skin_shadow'], draw(lambda cv, p: cv.drawPath(path(pts([(-.0068, my-.0082, 1), (0, my-.0092), (.0068, my-.0082, 1), (0, my-.0106)])), p), 1.1, False)*.75)
        c.fill(warm, .3*np.exp(-(X/.009)**2-((Y-my+.004)/.003)**2))
        # 眼
        ex, ey = s.eye; w, h = s.eye_w/2, s.eye_h/2; C, S_ = math.cos(s.tilt), math.sin(s.tilt)
        at = lambda u, v, *r: (ex+u*w*C-v*h*S_, ey+u*w*S_+v*h*C, *r)
        upper = [(-1, -.32), (-.86, .28), (-.5, .74), (0, .93), (.5, .86), (.84, .52), (1.02, .08)]; lower = [(1.02, .08), (.86, -.5), (.45, -.88), (-.05, -.96), (-.55, -.84), (-.86, -.6), (-1, -.32)]
        lid = pts([at(*upper[0], 1), *[at(*q) for q in upper[1:-1]], at(*upper[-1], 1), *[at(*q) for q in lower[1:-1]]]); white = draw(lambda cv, p: cv.drawPath(path(lid), p), .5)
        c.fill(mixc(0xfbf7f5, 0xf3e4e2, .3), white); vv = (Y-ey)/h  # 上眼瞼落在眼白上的陰影
        c.fill(0xb79aa6, white*np.clip(smooth(.1, .85, vv), 0, 1)*.85)
        ax = np.abs(X); iu, iv = (ax-(ex-.0012))/(w*.60), (Y-(ey+.0006))/(h*.98); r = np.hypot(iu, iv); iris = np.clip((1-r)*w*.6*1000*c.w/216/1.2+.5, 0, 1)*white
        body = np.stack([np.interp(-iv, [-1, -.45, .15, .75, 1], [col(q)[k] for q in L['iris']]) for k in range(3)], -1); c.rgb = c.rgb*(1-iris[..., None])+body*iris[..., None]
        c.fill(L['iris_rim'], iris*smooth(.78, .97, r)*.95)
        ang = np.arctan2(iv, iu); ray = .5+.5*np.sin(ang*26+np.sin(ang*7)*2); c.fill(L['iris_light'], iris*ray*smooth(.38, .6, r)*(1-smooth(.68, .86, r))*(iv < .15)*.55)
        c.fill(L['iris_light'], iris*np.exp(-((r-.66)/.13)**2)*smooth(-.05, -.7, iv)*.85)
        pr = np.hypot(iu/.36, (iv-.03)/.5); c.fill(L['pupil'], iris*smooth(1.12, .9, pr)); c.fill(L['iris_rim'], iris*smooth(.2, .85, iv)*.55)
        def glint(cv, p):
            for q, a, b in ((( -.33, .44), .17, .27), ((.3, -.42), .085, .13)): X0 = pts([at(q[0], q[1])])[0]; k = (w/(x1-x0), h/(y1-y0)); cv.drawOval(skia.Rect.MakeLTRB(X0[0]-a*k[0], X0[1]-b*k[1], X0[0]+a*k[0], X0[1]+b*k[1]), p)
        # 反光固定在同一側（同一光源）
        def both_glint(cv, p):
            glint(cv, p); cv.save(); cv.translate(-2*mm(ex, 0)[0]+1, 0); glint(cv, p); cv.restore()
        c.fill(0xffffff, c.draw(both_glint, .5))
        lash = [at(-1.06, -.42, 1), at(-.9, .38), at(-.5, .9), at(0, 1.1), at(.5, 1.06), at(.88, .76), at(1.2, .4, 1), at(1.3, .5, 1), at(1.14, -.02, 1), at(.98, .16), at(.8, .5), at(.48, .74), at(0, .8), at(-.48, .6), at(-.82, .2), at(-.98, -.24)]
        c.fill(L['lash'], draw(lambda cv, p: cv.drawPath(path(pts(lash)), p), .5))
        low = [at(.1, -.93, 1), at(.5, -.86), at(.88, -.46), at(1.04, -.02, 1), at(.93, -.52), at(.54, -.99), at(.1, -1.02, 1)]; c.fill(L['lash'], draw(lambda cv, p: cv.drawPath(path(pts(low)), p), .6)*.8)
        crease = [at(-.7, 1.02, 1), at(-.1, 1.38), at(.5, 1.33), at(1.0, .95, 1), at(.5, 1.26), at(-.1, 1.3)]; c.fill(deep, draw(lambda cv, p: cv.drawPath(path(pts(crease)), p), .7)*.8)
        # 眉
        bw = lambda u, v, *q: (ex-.001+u*.0285, s.brow_y+u*.0285*math.sin(s.brow_tilt)+v*.0033+.0036*(1-(u-.25)**2), *q)
        brow = [bw(-1.02, -.9, 1), bw(-.92, .95), bw(-.3, 1.15), bw(.4, .95), bw(1.16, -.15, 1), bw(.4, -.35), bw(-.3, -.75)]; m = draw(lambda cv, p: cv.drawPath(path(pts(brow)), p), .7); c.fill(L['brow'], m); c.shade(.3, m*(noise(c.w, c.h, (90, 60), 4) > .62)*.5)
        c.ao[:] = 1; c.glow[:] = SKIN

def _pc(x, k, y):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(x, k)(np.clip(y, x[0], x[-1]))
def _ear(c, L):
    c.glow[:] = SKIN
    c.fill(L['skin']); c.fill(L['skin_warm'], .35); c.multiply(L['skin_shadow'], np.exp(-((c.S-.5)/.13)**2-((c.T-.45)/.26)**2)*.9)

def neck(look, r=.042, ink=.7):
    def paint(c): c.glow[:] = SKIN; c.fill(look['skin']); c.multiply(look['skin_shadow'], smooth(.72, .5, c.T)*.75)  # 下巴的陰影
    return loft('neck', [(1.32, r*1.25, r*1.05, r*1.15), (1.36, r*1.04, r*.98, r*1.05), (1.4, r, r*.98, r*1.04, 0, -.002), (1.45, r*1.04, r*1.04, r*1.06, 0, -.004)], blend('chest', 'head', 1.39, .04), paint, seg=20, rows=8, bake=False, ink=ink)

# ── 四肢座標 ──
class Arm:
    def __init__(s, side, sg, shoulder=0, bulk=1): s.side, s.s, s.sh, s.k = side, sg, shoulder, bulk; s.A, s.F, s.H = f'arm{side}', f'fore{side}', f'hand{side}'
    def x(s, y): return (.148+s.sh+((1.31-y)/.45)*.032)*s.s
    def r(s, y, r, z=None, dz=0): z = r if z is None else z; return (y, r*s.k, z*s.k, z*s.k, s.x(y), dz)
    def upper(s, P): a, b = blend(s.A, 'chest', 1.335, .045)(P), blend(s.F, s.A, 1.08, .045)(P); hi = P[..., 1] > 1.27; return {'chest': np.where(hi, a['chest'], 0), s.A: np.where(hi, a[s.A], b[s.A]), s.F: np.where(hi, 0, b[s.F])}
    def wrist(s, P): return blend(s.H, s.F, .87, .02)(P)
class Leg:
    def __init__(s, side, sg, bulk=1): s.side, s.s, s.k = side, sg, bulk; s.T, s.S, s.F = f'thigh{side}', f'shin{side}', f'foot{side}'
    def x(s, y): return (.078+max(0, .86-y)*.016)*s.s
    def r(s, y, r, f=None, b=None, dz=0): f = r if f is None else f; b = f if b is None else b; return (y, r*s.k, f*s.k, b*s.k, s.x(y), dz)
    def hip(s, P): a, b = blend(s.T, 'hips', .85, .05)(P), blend(s.S, s.T, .48, .05)(P); hi = P[..., 1] > .78; return {'hips': np.where(hi, a['hips'], 0), s.T: np.where(hi, a[s.T], b[s.T]), s.S: np.where(hi, 0, b[s.S])}
    def knee(s, P): return blend(s.S, s.T, .48, .05)(P)
    def ankle(s, P): return blend(s.F, s.S, .1, .04)(P)

def fist(a, paint, size=1.0, knuckle=None):
    """握拳：手指繞過沿 Z 軸的握把（中心在手骨下方 4.5 公分）"""
    s, x, g = a.s, a.x, size; hx = x(.86); out = []
    out.append(loft('palm'+a.side, [(.806, .006*g, .024*g, .022*g, hx+.021*s, .003), (.816, .0125*g, .0345*g, .03*g, hx+.0215*s, .003), (.83, .0155*g, .037*g, .0325*g, hx+.018*s, .003), (.85, .0185*g, .035*g, .031*g, hx+.0105*s, .002), (.872, .0215*g, .0255*g, .025*g, x(.87)), (.9, .026*g, .028*g, .028*g, x(.89))], a.wrist, paint, seg=12, rows=8, island='palm', bake=False, ink=.6))
    for k, z0 in enumerate((.0295, .0112, -.0072, -.0245)):
        z = z0*g; f = (1, 1.05, 1, .88)[k]*g
        out.append(strand(f'finger{k}{a.side}', [(hx+.0185*s, .845, z), (hx+.0275*s, .82, z), (hx+.018*s, .7935, z), (hx-.006*s, .787, z), (hx-.0235*s, .801, z), (hx-.0215*s, .823, z)], .0098*f, .0094*f, (0, 0, 1), rigid(a.H), paint, profile=lambda t: 1.06-t*.2-np.maximum(0, t-.88)*4.5, steps=8, seg=7, island='finger', ink=.5))
    out.append(strand('thumb'+a.side, [(hx+.004*s, .868, .026), (hx-.0105*s, .851, .042), (hx-.027*s, .832, .037), (hx-.0275*s, .813, .02)], .0108*g, .0103*g, (0, 0, 1), rigid(a.H), paint, profile=lambda t: 1.08-t*.25-np.maximum(0, t-.86)*4.5, steps=7, seg=7, island='finger', ink=.5))
    return out

def foot(l, paint, sole, size=1.0, heel=.03):
    """靴頭：沿前後方向的截面，底部平、鞋尖收圓"""
    x0 = l.x(.06); n = 18; z = np.concatenate([[-.062, -.056, -.045], np.linspace(-.03, .13, 9), [.145, .155, .1605]])
    w = _pc(np.array([-.064, -.055, -.03, .02, .07, .105, .135, .152, .161]), np.array([.006, .021, .029, .0305, .0365, .038, .031, .019, .003]), z)*size
    top = _pc(np.array([-.064, -.05, -.02, .02, .05, .08, .12, .15, .161]), np.array([.05, .1, .118, .1, .072, .056, .047, .036, .02]), z)
    base = _pc(np.array([-.064, -.03, .01, .06, .161]), np.array([heel+.002, heel, heel*.72, .0125, .014]), z)
    a = np.linspace(0, TAU, n, endpoint=False) - math.pi/2; c, s = np.cos(a), np.sin(a)
    P = []
    for i in range(len(z)):
        h = top[i]-base[i]; X = np.sign(c)*np.abs(c)**.82*w[i]*(1-.16*np.clip(s, 0, 1)**2*(h > .05)); Y = base[i] + h*np.where(s < 0, .18*(1+np.sign(s)*np.abs(s)**.35), .18+.82*np.abs(s)**.9)
        P.append(np.stack([x0+X*(1.0+.05*l.s*np.sign(c)*(z[i] > .05)), Y, np.full(n, z[i])], -1))
    body = Part('foot'+l.side, np.array(P), rigid(l.F), paint, wrap=True, island='foot', ink=.8).outward()
    o = np.linspace(0, TAU, 22, endpoint=False); zz = .049-np.cos(o)*.1155; ww = _pc(np.array([-.0665, -.055, -.03, .02, .07, .105, .14, .1645]), np.array([.0, .0235, .0315, .0305, .038, .0405, .031, .0]), zz)*size
    ring = lambda g, yy: np.stack([x0+np.sign(np.sin(o))*np.maximum(ww+g, .001), yy, zz*(1+g*3)], -1)
    bz = _pc(np.array([-.07, -.03, .01, .06, .17]), np.array([heel+.004, heel+.002, heel*.72+.002, .016, .0175]), zz); lo = np.maximum(0, bz-.0125)
    so = Part('sole'+l.side, np.array([ring(-.004, bz+.001), ring(.0012, bz), ring(.0014, lo+.001), ring(-.003, lo)]), rigid(l.F), sole, wrap=True, island='sole', bake=False, ends=(False, True), ink=.7).outward()
    he = loft('heel'+l.side, [(0, .0225*size, .019, .022, x0, -.041), (.012, .0235*size, .02, .023, x0, -.041), (heel, .027*size, .025, .024, x0, -.038)], rigid(l.F), sole, seg=14, rows=4, island='sole', bake=False, ends=(True, False), ink=.7, power=2.6)
    return [body, so, he]

# ── 頭髮 ──
def on_head(az, el, r):
    a, e = np.radians(az), np.radians(el); y = np.sin(e)
    return np.stack(np.broadcast_arrays(HEAD[0]+np.sin(a)*np.cos(e)*.1045*r, HEAD[1]+np.where(y > 0, y*.142, y*.14)*r, HEAD[2]-.004+np.cos(a)*np.cos(e)*.112*r), -1)
def hair_paint(L, seed=0, light=1.0):
    """髮束貼圖：根部深、髮尾亮，順著髮流的細筆觸，加上一道斷續的光澤"""
    def f(c):
        h = L['hair']; c.ramp([(0, h[0]), (.2, h[1]), (.5, h[2]), (.82, h[3]), (1, h[4])], c.T); X = c.S
        fine = noise(c.w, c.h, (22, .7), seed+1); wide = noise(c.w, c.h, (6, .6), seed+2); c.shade(1, (fine-.5)*.13+(wide-.5)*.17); e = np.minimum(X, 1-X); c.shade(-.42, smooth(.14, .0, e)*(.35+.65*c.T))
        for i, (u, w) in enumerate(((.30, .016), (.55, .022), (.74, .014))): u = u+.05*math.sin(seed*2.1+i); c.shade(-.36, np.exp(-((X-u-.02*np.sin(c.T*2.4+seed+i))/w)**2)*smooth(.3-.05*i, .75, c.T))
        for i, u in enumerate((.42, .66)): c.shade(.3, np.exp(-((X-u-.04*np.sin(c.T*3+seed))/.03)**2)*smooth(.2, .5, c.T)*smooth(1, .7, c.T))
        tooth = np.abs(((X*4+seed*.37) % 1)-.5)*2; y0 = .37+.04*np.sin(X*5+seed); up = .012+.03*tooth*noise(c.w, c.h, (9, 1), seed+5)*1.6; gap = noise(c.w, c.h, (7, 1), seed+8)
        band = smooth(y0-up-.008, y0-up, c.T)*smooth(y0+up*.8+.008, y0+up*.8, c.T)*smooth(.08, .2, e)*smooth(.3, .42, gap); c.fill(L['hair_shine'], band*.75*light)
        c.ao = np.clip(.35+c.T*2.0, 0, 1)
    return f
def fall(d, r):
    """頭型外的點；頭部最寬處以下改為垂直落下，頭髮才不會往脖子內縮"""
    d = norm(np.asarray(d, float)); y = np.minimum(1, d[..., 1]); flat = np.hypot(d[..., 0], d[..., 2]); keep = np.where(y < 0, 1-.16*np.clip(-y, 0, 1)**1.6, flat); k = keep/np.maximum(flat, 1e-6); k = np.where(y < 0, np.minimum(k, 1/np.maximum(flat, .25)), 1)
    return np.stack([HEAD[0]+d[..., 0]*k*.1045*r, HEAD[1]+np.where(y > 0, y*.142, y*.15)*r, HEAD[2]-.004+d[..., 2]*k*.112*r], -1)
def ray(az, el): a, e = math.radians(az), math.radians(el); return np.array([math.sin(a)*math.cos(e), math.sin(e), math.cos(a)*math.cos(e)])
def soften_hair(parts, amount=.62, center=None):
    c = HEAD+V(0, -.01, -.01) if center is None else center
    for p in parts:
        D = norm((p.P-c)*V(1, .85, 1)); k = amount*(1-.45*p.T[..., None]); p.N = norm(p.inkN*(1-k)+D*k)
    return parts
