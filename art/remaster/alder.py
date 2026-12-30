"""19 焰心・阿爾：黑紅軍服、左肩金焰、火舌下襬、向後翻的赤髮。沉著，火燒得越旺他越冷靜。"""
from figure import *
import sys, os

SH = .03
BLACK, WINE, RED, DEEP = 0x3a2a34, 0x2a1d26, 0xb3202c, 0x7a1420
LEATHER, BOOT, GLOVE, PANTS = 0x4a2a22, 0x33222a, 0x2b2127, 0x322630
L = dict(skin=0xffe0cb, skin_warm=0xf79a84, skin_deep=0xb8665a, skin_shadow=0xe9a797, lip=0x9b4238, lash=0x2a0f16, brow=0x8f1720,
         iris=(0x4a1206, 0xa83a0c, 0xf0801c, 0xffc650, 0xffe79a), iris_rim=0x3b0d0a, iris_light=0xffdf8a, pupil=0x2a0708,
         hair=(0x5e0c1a, 0x8c1420, 0xc4202a, 0xe23a30, 0xf6694a), hair_shine=0xff9f7c,
         bang_shadow=[(-.1, 1.70, 1), (-.098, 1.565, 1), (-.082, 1.60), (-.066, 1.59, 1), (-.05, 1.612), (-.036, 1.588, 1), (-.02, 1.612), (-.006, 1.562, 1), (.012, 1.61), (.034, 1.585, 1), (.05, 1.61), (.07, 1.578, 1), (.085, 1.60), (.099, 1.56, 1), (.1, 1.70, 1)])

# ── 頭髮 ──
def hair():
    """所有髮束都由後上方的髮旋長出，順著頭型散開；愈外層愈蓬，尾端離開頭皮往外翹"""
    out = []; rng = np.random.default_rng(19); W = ray(172, 60); k = [0]
    def prof(sharp=1.6, root=.4, belly=.62, at=.62): return lambda t: (root+belly*np.sin(np.clip(t/at, 0, 1)*math.pi/2)-(t > at)*0)*(1-np.clip((t-at*.55)/(1-at*.55), 0, 1)**sharp)+.01
    def lock(az, el, start=.04, vol=.16, flare=.1, bend=0.0, w=.034, up=0.0, thick=.34, steps=10, seg=6, p=None, ink=.9, tip=(0, 0, 0), far=1.0):
        k[0] += 1; D = ray(az, el); ang = math.acos(np.clip(W@D, -1, 1)); side = norm(np.cross(W, D)); t = np.linspace(0, 1, 7); q = start+(far-start)*t
        d = (np.sin((1-q)*ang)[:, None]*W+np.sin(q*ang)[:, None]*D)/math.sin(ang)+side*(bend*np.sin(q*math.pi)**1.0)[:, None]
        r = 1.035+vol*np.sin(np.clip(t*1.35, 0, 1)*math.pi*.5)*(1-.35*t**2)+flare*t**2.6; P = fall(d, r); P[:, 1] += up*t**2.2; P += np.array(tip)*t[:, None]**2.4
        i = k[0] % 4; s = strand(f'hair{k[0]}', P, w, w*thick, lambda c: c-(HEAD+V(0, -.03, -.01)), rigid('head'), hair_paint(L, i), profile=p or prof(), steps=steps, seg=seg, section='lock', island=f'hair{i}')
        u = np.linspace(0, 1, steps); s.ink = (ink*(1-.7*u**2))[:, None]*np.ones(s.P.shape[1]); out.append(s); return s
    J = lambda v: rng.normal(0, v)
    # 頸後（最內層）
    for i, az in enumerate(np.linspace(108, 252, 9)): lock(az+J(3), -62-5*(i % 2), start=.55, vol=.05, flare=-.02+.03*(i % 2), w=.022, bend=J(.05), tip=(0, -.012*(i % 2), 0))
    # 中層：側邊到後腦，尾端微翹
    for i, az in enumerate(np.linspace(78, 282, 13)): b = max(0, -math.cos(math.radians(az))); lock(az+J(3), -30-9*(i % 2)-8*b, start=.36, vol=.12, flare=.08+.09*(i % 2), w=.029, bend=J(.09), tip=(0, .004, -.012*b), p=prof(1.4))
    # 外層：蓬鬆的大髮束
    for i, az in enumerate(np.linspace(84, 276, 11)): b = max(0, -math.cos(math.radians(az))); lock(az+J(4), -2-11*(i % 2)+4*b, start=.05, vol=.2, flare=.2+.12*(i % 2), w=.037, bend=J(.12), up=.008, tip=(.012*math.sin(math.radians(az)), 0, -.02*b), p=prof(1.35, .34, .7), steps=12)
    # 頂上往後翹的大束：剪影的特徵，由大到小、方向一致
    for az, el, fl, up, w, bd in ((172, 14, .40, .02, .042, .0), (146, 20, .37, .02, .041, .08), (198, 20, .39, .028, .041, -.08), (122, 24, .32, .014, .039, .1), (224, 24, .34, .018, .039, -.1), (184, 34, .42, .05, .036, .05), (158, 38, .36, .046, .034, .1), (212, 38, .38, .042, .034, -.1), (98, 30, .27, .012, .036, .1), (250, 30, .29, .014, .036, -.1)): lock(az, el, start=-.22, vol=.2, flare=fl, up=up, w=w, bend=bd, p=prof(1.35, .3, .74, .6), steps=11, thick=.42)
    # 頭頂的底層：蓋住頭皮，讓瀏海有厚度
    for az, el in ((-78, 22), (-58, 32), (-38, 40), (-19, 43), (0, 44), (19, 43), (38, 40), (58, 32), (78, 22)): lock(az, el, start=.06, vol=.13, flare=-.02, w=.042, p=prof(2.2, .45, .6, .55), steps=9, ink=.5)
    for az, el, up, w, fl, bd in ((40, 50, .016, .038, .2, -.3), (-34, 50, .02, .038, .22, .3), (66, 44, .014, .036, .22, -.2), (-64, 44, .016, .036, .22, .2), (18, 56, .012, .034, .14, -.34), (88, 36, .012, .036, .22, -.1), (-88, 36, .014, .036, .22, .1)): lock(az, el, start=.02, vol=.23, flare=fl, up=up, w=w, bend=bd, p=prof(1.3, .34, .7, .55), steps=11, thick=.42)
    # 瀏海：右側分線，左側大弧斜掃，中間一束落在眉心，外側漸長
    for az, el, bd, w, v, fl, tp in ((40, 4, -.22, .043, .24, .0, (.012, 0, 0)), (23, 17, -.34, .044, .28, .0, (.018, 0, 0)), (-3, 3, -.30, .037, .3, -.05, (-.008, 0, .003)), (60, -4, -.14, .04, .21, .03, (.012, 0, 0)), (-24, 18, .10, .04, .27, -.01, (-.014, 0, 0)), (-40, 5, .2, .042, .24, .0, (-.012, 0, 0)), (-60, -5, .14, .04, .21, .03, (-.012, 0, 0)), (30, 20, -.32, .019, .3, .03, (.02, 0, .004)), (8, 22, -.3, .017, .32, .02, (.01, 0, .006)), (-31, 20, .24, .018, .29, .03, (-.018, 0, .004))): lock(az, el, start=.08, vol=v, flare=fl, bend=bd, w=w, tip=tp, p=prof(1.45, .36, .66, .6), steps=11)
    # 鬢髮：貼著臉側，長短不一
    for s in (1, -1):
        lock(70*s, -22, start=.2, vol=.16, flare=.02, w=.036, bend=-.08*s, p=prof(1.4)); lock(62*s, -44, start=.32, vol=.1, flare=-.0, w=.023, bend=-.06*s, p=prof(1.2), tip=(0, -.006, .004)); lock(80*s, -50, start=.34, vol=.1, flare=.03, w=.027, bend=.04*s)
        lock(90*s, -26, start=.22, vol=.17, flare=.1, w=.036, bend=.05*s, p=prof(1.4))
    soften_hair(out, .55)
    el = np.linspace(89, -40, 10); az = np.linspace(0, 360, 24, endpoint=False); A, E = np.meshgrid(np.radians(az), np.radians(el))
    front = np.clip(np.cos(A), 0, 1); E = np.maximum(E, np.radians(-40+front**.5*88)); D = np.stack([np.sin(A)*np.cos(E), np.sin(E), np.cos(A)*np.cos(E)], -1)
    out.append(Part('scalp', fall(D, 1.07), rigid('head'), lambda c: (c.fill(L['hair'][1]), c.shade(.25, noise(c.w, c.h, (40, 3), 3)-.5)), wrap=True, bake=False, density=.25, ink=0).outward())
    return out

# ── 軍服 ──
JK = [(.984, .1175, .0965, .0945), (1.03, .1105, .092, .0865), (1.09, .1165, .0985, .088), (1.16, .1365, .114, .0985), (1.22, .1535, .1205, .1045), (1.27, .1615, .1135, .1045), (1.305, .16, .0985, .098), (1.335, .1385, .083, .087), (1.355, .106, .07, .0755), (1.372, .07, .058, .062)]
JP = 2.2
def girth(y): K = np.array(JK); return [_pc(K[:, 0], K[:, i], y) for i in (1, 2, 3)]
from figure import _pc
def on_coat(x, y, off=0.0, back=False):
    """貼在軍服表面的點；off 為離面距離"""
    rx, f, b = girth(y); rx, d = rx+off, (b if back else f)+off
    z = d*np.maximum(1e-4, 1-np.minimum(.9999, np.abs(x/rx))**JP)**(1/JP); return np.stack(np.broadcast_arrays(x, y, -z if back else z), -1)
def coat_patch(name, y0, y1, left, right, off, paint, rows=16, cols=9, back=False, bind=torso, lip=.006, **o):
    """衣身上另一層布片；邊緣貼回衣身，形成有厚度的邊"""
    t = np.linspace(0, 1, rows)[:, None]; s = np.linspace(0, 1, cols)[None]; s_ = np.concatenate([[0], np.linspace(.0, 1, cols-2), [1]])[None]; t_ = np.concatenate([[0], np.linspace(0, 1, rows-2), [1]])[:, None]
    y = lerp(y0, y1, t_); x = lerp(left(t_), right(t_), s_); edge = np.ones((rows, cols)); edge[0] = edge[-1] = edge[:, 0] = edge[:, -1] = -.35
    p = Part(name, on_coat(x, y+0*x, off*edge, back), bind, paint, s_map=None, **o)
    p.S = np.broadcast_to(s_, p.S.shape).copy(); p.T = np.broadcast_to(t_, p.T.shape).copy(); return p.outward(V(0, 1.15, 0))

def paint_jacket(c):
    """衣身：接縫在背後；s=0.25 為右側、0.5 正前方、0.75 左側"""
    cloth(c, BLACK, 5, .12, -.1); s, t = c.S, c.T
    sg = lambda q: 1 if q > .5 else -1
    F = []
    for m in (0, 1):
        f = lambda s: 1-s if m else s
        F += [((f(.27), .16), (f(.37), .33), .008, .1*(1-2*m)), ((f(.255), .26), (f(.36), .40), .007, .08*(1-2*m)), ((f(.262), .62), (f(.40), .74), .0075, -.1*(1-2*m)), ((f(.25), .74), (f(.385), .83), .007, -.08*(1-2*m)), ((f(.24), .86), (f(.37), .92), .006, -.06*(1-2*m)),
              ((f(.19), .84), (f(.06), .74), .008, .1*(1-2*m)), ((f(.2), .72), (f(.08), .63), .007, .1*(1-2*m)), ((f(.225), .2), (f(.12), .36), .008, -.1*(1-2*m)), ((f(.2), .3), (f(.11), .5), .006, -.08*(1-2*m))]
    folds(c, F)
    # 公主線與背中縫
    for q in (.33, .67): d = np.abs(s-q-.018*np.sin(t*3.2)*(1 if q < .5 else -1))*c.size[0]; c.shade(-.42, np.exp(-(d/.0011)**2)); c.shade(.22, np.exp(-((d-.0022)/.0011)**2))
    d = np.minimum(s, 1-s)*c.size[0]; c.shade(-.42, np.exp(-(d/.0011)**2)); stitches(c, d, .005)
    for q in (0, 1): flame_motif(c, (q, .37), .2, math.pi)  # 背後的火焰金繡：玩家最常看到的一面
    # 後肩的弧形滾邊
    d = np.abs(t-(.80-.10*np.cos(np.clip(np.minimum(s, 1-s)/.25, 0, 1)*math.pi*.5)**2))*c.size[1]; m = np.clip((.0042-d)/.0008+.5, 0, 1)*(np.minimum(s, 1-s) < .235); c.fill(RED, m); gold(c, None, np.exp(-((d-.0052)/.0011)**2)*(np.minimum(s, 1-s) < .235))
    trim(c, (1-t)*c.size[1], .011, RED)
def paint_plastron(c):
    cloth(c, 0x8e1a26, 8, .16, -.16); X, Y = np.abs(c.S-.5)*2, c.T; w = np.interp(Y, [0, .4, 1], [.078, .072, .05])
    n = noise(c.w, c.h, (18, 18), 2); c.shade(.1, (np.sin((c.X+c.Y)*900)+np.sin((c.X-c.Y)*900))*.25*n)
    folds(c, [((.02, .5), (.42, .62), .005, .1), ((.98, .52), (.6, .63), .005, -.1), ((.04, .78), (.4, .86), .005, .08), ((.96, .8), (.62, .87), .005, -.08)], .5)
    flame_motif(c, (.5, .93), .15, 0); d = np.minimum.reduce([(1-X)*w, Y*c.size[1]+.001, (1-Y)*c.size[1]]); trim(c, d, .0062); stitches(c, d, .0092, color=0xd06a5a)
def paint_sleeve(c):
    cloth(c, BLACK, 11, .16, -.12); F = []
    for a, b, w, q in (((.05, .40), (.42, .47), .0075, .12), ((.98, .44), (.62, .52), .0075, -.12), ((.12, .56), (.5, .52), .007, -.1), ((.9, .6), (.55, .57), .0075, .1), ((.02, .70), (.36, .64), .006, -.1), ((.97, .78), (.6, .72), .006, .1), ((.2, .84), (.52, .8), .006, .08), ((.1, .12), (.2, .34), .008, .1), ((.55, .1), (.46, .34), .008, -.1), ((.85, .12), (.78, .36), .007, .1), ((.32, .1), (.36, .26), .006, 0)): F.append((a, b, w, q))
    folds(c, F); d = np.minimum(c.S, 1-c.S)*c.size[0]; c.shade(-.4, np.exp(-(d/.001)**2)); stitches(c, np.abs(c.T-.13)*c.size[1], .004)
def paint_cuff(c):
    cloth(c, RED, 4, .1, -.18); t = c.T; Y = t*c.size[1]
    inner = smooth(.78, .82, t); c.fill(DEEP, inner*.8); d = np.abs(t-.16)*c.size[1]
    trim(c, np.clip((t-.03), 0, 1)*c.size[1], .0052); trim(c, np.clip(.70-t, 0, 1)*c.size[1]*(t < .72)+9*(t >= .72), .0062)
    folds(c, [((.15, .24), (.2, .6), .004, .05), ((.7, .25), (.66, .6), .004, -.05)], .4)
def paint_leather(base):
    def f(c):
        cloth(c, base, 6, .14, -.14, .12); d = np.minimum(c.T, 1-c.T)*c.size[1]; c.shade(.35, np.exp(-(d/.0012)**2)); c.shade(-.3, np.exp(-((d-.0028)/.0012)**2)); stitches(c, d, .005, .006, 0xc98a5a); c.metal = c.metal*0+.18
    return f
def paint_gold(c): gold(c)
def paint_gold_plate(c):
    gold(c, 1-c.T*.9); d = np.minimum.reduce([c.S*c.size[0], (1-c.S)*c.size[0], c.T*c.size[1], (1-c.T)*c.size[1]]); c.shade(.3, np.exp(-(d/.0016)**2)); c.shade(-.45, np.exp(-((d-.0045)/.0013)**2)); c.shade(.22, np.exp(-((d-.0068)/.0013)**2))
def paint_ember(c): c.ramp([(0, 0xff9a2a), (.45, 0xff5a1a), (1, 0xd8240f)], c.T); c.fill(0xffe9a0, np.exp(-((c.S-.5)/.16)**2)*(1-c.T)*.9); c.glow[:] = 1
def paint_glove(c): cloth(c, GLOVE, 3, .2, -.12, .1); c.metal[:] = .12; c.shade(-.35, np.exp(-((c.T-.62)/.02)**2)); c.shade(.2, np.exp(-((c.T-.57)/.02)**2))
def paint_sole(c): c.fill(0x1d1418); c.shade(.5, smooth(.3, 0, c.T))

def collar():
    n, m = 30, 9; a = np.radians(np.linspace(118, 422, n)); t = np.linspace(0, 1, m)[:, None]
    lean = .5+.5*np.cos(np.linspace(-1, 1, n)*math.pi)  # 0 在前緣、1 在後中
    h = .062+.034*lean**.7; y = 1.349+t*h; r = .0685+.014*t+.004*t**2; dz = -.008*t; pt = (1-lean)**6
    x = np.cos(a)*(r+.012*t*pt); z = np.sin(a)*(r*.96+.004*t*pt)+dz-.004; y = y-.004*np.sin(a)*(1-t)+.012*t*pt
    out = np.stack([x, y+0*x, z], -1); c0 = V(0, 1.38, 0)
    def outer(c):
        cloth(c, BLACK, 21, -.05, .12); d = np.minimum.reduce([(1-c.T)*c.size[1], c.S*c.size[0], (1-c.S)*c.size[0]]); trim(c, d, .0055)
        for sx, k in ((.075, 1), (.925, -1)): flame_motif(c, (sx, .2), .05, math.pi)
        c.shade(-.35, smooth(.18, 0, c.T))
    def inner(c): cloth(c, RED, 22, -.25, .1); trim(c, (1-c.T)*c.size[1], .004)
    A = Part('collar', out, rigid('chest'), outer, ends=(False, False)).outward(c0); fade = np.minimum(1, np.minimum.reduce([(1-t)*8*np.ones((m, n)), np.minimum(np.arange(n), np.arange(n)[::-1])[None]/1.5*np.ones((m, 1))]))
    B = Part('collar_in', out-A.N*(.0065*fade)[..., None], rigid('chest'), inner); B.outward(c0); B.N, B.inkN = -np.abs(1)*B.N, -B.inkN; B.ink = 0
    return [A, B]

def tails():
    """火舌下襬：左右各一片，前短後長，褶子往下漸深"""
    out = []
    for side, s in SIDES:
        n, m = 36, 12; az = np.linspace(24, 177, n); u = (az-24)/153; t = np.linspace(0, 1, m)[:, None]
        k = 5; ph = (u*k+.12) % 1; cusp = np.where(ph < .62, ph/.62, (1-ph)/.38)  # 不對稱火舌，尖端偏後
        length = np.interp(az, [24, 60, 100, 140, 177], [.30, .40, .50, .57, .53])*(1-.17*(1-cusp**1.15)); a = np.radians(az)
        fold = np.sin(u*k*TAU-.9)*.6+np.sin(u*k*2.02*TAU+.8)*.22; amp = .0165*t**1.15+.002
        flare = .05+.1*np.maximum(0, -np.cos(a)); rad = np.where(t < .3, .033*smooth(0, .3, t), .033+.017*(t-.3)/.7+flare*np.maximum(0, (t-.3)/.7)**1.15*.86)
        r = rad+fold*amp; y = 1.003-length*t; P = np.stack([np.sin(a)*(.1185+r)*s, y, np.cos(a)*(.095+r)], -1)
        front, back = f'thigh{side}', tail(side)
        def bind(Q, side=side, back=back, front=front):
            A = np.degrees(np.arctan2(np.abs(Q[..., 0]), Q[..., 2])); f = 1-smooth(58, 84, A); w = back(Q); k = np.clip((.97-Q[..., 1])/.13, 0, 1)*.8
            r = {b: v*(1-f) for b, v in w.items()}; r['hips'] = r['hips']+f*(1-k); r[front] = f*k; return r
        # 布料實際長度不同，貼圖以離下緣的距離畫飾邊
        def outer(c):
            cloth(c, BLACK, 31, .16, -.14); q = (c.S*k+.12) % 1; F = []
            for i in range(k+1):
                z = (i-.12)/k
                for o, t0, w in ((.0, .98, .0105), (.42/k, .97, .008), (.2/k, .9, .006)): F.append(((np.clip(z+o, .01, .99), t0), (np.clip(z+o*.8+.004, .01, .99), .12+.2*(o > 0)), w, .02))
            folds(c, F, .62); L_ = np.interp(24+c.S*153, az, length); d = (1-c.T)*L_; slope = np.interp(24+c.S*153, az, np.abs(np.gradient(length, az)))*153/c.size[0]; d = d/np.sqrt(1+(slope*c.T)**2)
            e = np.minimum(d, np.minimum(c.S, 1-c.S)*c.size[0]); trim(c, e, .0085, RED); m_ = np.exp(-((e-.0128)/.0011)**2); gold(c, None, np.clip(m_*1.3, 0, 1))
            for i in range(k): flame_motif(c, ((i+.5)/k, .9), .1+.03*(i % 2), 0)
        def inner(c): cloth(c, DEEP, 33, -.2, .14); folds(c, [(((i+.3)/k, .98), ((i+.32)/k, .2), .01, .02) for i in range(k)], .5)
        O = Part('tail'+side, P, bind, outer, island='tail', density=.92).outward(V(0, .8, 0)); fade = np.ones((m, n)); fade[-1] = 0; fade[:, 0] = fade[:, -1] = 0
        I = Part('tailin'+side, P-O.N*(.006*fade)[..., None], bind, inner, island='tailin', density=.55).outward(V(0, .8, 0)); I.N, I.inkN, I.ink = -I.N, -I.inkN, 0
        out += [O, I]
    return out

def pauldron():
    a = Arm('L', 1, SH, 1.12); x = a.x(1.31); B = rigid('armL'); out = []
    def dome(name, y0, y1, r, cx, paint, dz=0, rows=10, **o):
        e = np.linspace(0, 1, rows); K = [(y0+.0, r*.985, r*1.09, r*1.09, cx+.004, dz), (y0+.002, r*1.03, r*1.13, r*1.13, cx+.004, dz)]
        for q in np.linspace(.05, 1, 8): K.append((lerp(y0+.004, y1, math.sin(q*math.pi/2)), r*math.cos(q*math.pi/2)**.72+.0008, r*1.1*math.cos(q*math.pi/2)**.72+.0008, r*1.1*math.cos(q*math.pi/2)**.72+.0008, cx-.012*q, dz))
        return loft(name, K, B, paint, seg=20, rows=2, ends=(False, True), **o)
    out.append(dome('pauld_low', 1.225, 1.315, .064, x+.017, paint_red_plate)); out.append(dome('pauld_mid', 1.252, 1.345, .0675, x+.014, paint_gold_plate)); out.append(dome('pauld_top', 1.283, 1.379, .067, x+.007, paint_pauldron, density=1.3))
    pr = lambda t: (1-t)**.72*(1+.75*t)+.01
    horn = lambda n, pts, w, pt, o=(.3, .2, 1): out.append(strand(n, pts, w, w*.5, o, B, pt, profile=pr, steps=12, seg=7, section='lock', island='horn_g' if pt is paint_horn else 'horn_e', ink=.8))
    horn('horn1', [(x+.02, 1.352, .036), (x+.058, 1.40, .032), (x+.078, 1.455, .008), (x+.062, 1.515, -.012), (x+.074, 1.555, -.02)], .03, paint_horn)
    horn('horn2', [(x+.036, 1.34, -.012), (x+.09, 1.372, -.028), (x+.128, 1.425, -.056), (x+.12, 1.482, -.08), (x+.138, 1.52, -.092)], .029, paint_horn)
    horn('horn3', [(x+.05, 1.318, .016), (x+.1, 1.322, .008), (x+.146, 1.35, -.01), (x+.155, 1.395, -.028), (x+.176, 1.425, -.036)], .023, paint_horn)
    horn('horn4', [(x+.026, 1.348, .012), (x+.074, 1.39, .0), (x+.1, 1.44, -.024), (x+.092, 1.485, -.044)], .021, paint_ember)
    out.append(ball('pauld_gem', (x+.047, 1.333, .049), (.0145, .019, .0125), B, paint_ember, island='gem')); out.append(tube_ring('pauld_ring', (x+.046, 1.333, .049), .0165, .0042, B, paint_gold, seg=16, sq=1.25, ring=6, island='goldbit'))
    return out
def paint_red_plate(c): cloth(c, RED, 7, .1, -.12); c.metal[:] = .35; d = c.T*c.size[1]; trim(c, d, .006)
def paint_pauldron(c):
    gold(c, 1-c.T*.7+.1)
    for i in range(5): None
    d = c.T*c.size[1]; c.shade(-.45, np.exp(-((d-.009)/.0014)**2)); c.shade(.3, np.exp(-((d-.0055)/.003)**2))
def paint_horn(c): gold(c, .35+.75*c.T); d = np.abs(c.S-.5); c.shade(.28, np.exp(-(d/.06)**2)); c.shade(-.35, np.exp(-((d-.17)/.05)**2)); c.fill(0xff7a2a, smooth(.72, 1, c.T)*.55); c.glow = smooth(.8, 1, c.T)*.5

def belts():
    out = [loft('belt', [(.968, .112, .09, .094), (.97, .1265, .1035, .1045), (1.006, .1215, .1005, .0995), (1.008, .106, .086, .086)], rigid('hips'), paint_leather(LEATHER), seg=24, rows=4, power=JP)]
    def slant(P, a, t): P = P.copy(); P[..., 1] += -.034*(P[..., 0]/.13) - .012; return P
    out.append(loft('belt2', [(.95, .12, .098, .104), (.952, .1335, .1105, .1125), (.974, .131, .109, .110), (.976, .118, .096, .1)], rigid('hips'), paint_leather(0x3a2320), seg=24, rows=4, shape=slant, power=JP))
    out.append(Part('buckle', *_plate([(-.026, .022, 1), (0, .03, 1), (.026, .022, 1), (.03, 0, 1), (.018, -.02, 1), (0, -.034, 1), (-.018, -.02, 1), (-.03, 0, 1)], (0, .988, .1045), .0085), rigid('hips'), paint_buckle, bake=False, wrap=True, ends=(False, True), ink=.7).outward(V(0, .988, .09)))
    out.append(ball('buckle_gem', (0, .988, .1145), (.0085, .0115, .006), rigid('hips'), paint_ember, island='gem'))
    for x, y in ((.09, .953), (-.092, 1.0)): out.append(ball(f'stud{x}', on_coat(V(x), V(y-.004), .019)[0], (.0065, .0065, .005), rigid('hips'), paint_gold, seg=8, rows=6, island='goldbit'))
    return out
def _plate(outline, c, h):
    """有斜邊的飾牌：由外輪廓往中心收"""
    Q = np.array([q[:2] for q in outline]); Q = np.concatenate([[lerp(Q[i], Q[(i+1) % len(Q)], u) for u in (0, .5)] for i in range(len(Q))]); rows = [(1, -.004), (1, h*.5), (.8, h), (.45, h*1.12), (.02, h*1.2)]
    return (np.array([[(c[0]+q[0]*k, c[1]+q[1]*k, c[2]+z) for q in Q] for k, z in rows]),)
def paint_buckle(c): gold(c, .25+.8*c.T); c.shade(-.4, np.exp(-((c.T-.55)/.03)**2))

def limbs():
    out = []
    for side, s in SIDES:
        a = Arm(side, s, SH, 1.12); r = a.r
        def crease(P, q, t, a=a, s=s):
            y = P[..., 1]; e = np.exp(-((y-1.075)/.05)**2); g = np.exp(-((y-.965)/.03)**2)
            d = (np.sin(y*330+np.cos(q-.6)*2.6)*e*.0019 + np.sin(y*300-np.sin(q)*2)*g*.0014)[..., None]; c = np.stack([np.broadcast_to(np.array([[a.x(v)] for v in y[:, 0]]), y.shape), y, 0*y], -1); return P+norm(P-c)*d
        out.append(loft('sleeve'+side, [r(.93, .032), r(.95, .036), r(1.0, .0385), r(1.05, .0365, .038), r(1.09, .0375, .0385), r(1.15, .0415, .043), r(1.22, .0465, .049), r(1.275, .0505, .0545), r(1.31, .0485, .053), r(1.337, .036, .043), r(1.35, .012, .016)], a.upper, paint_sleeve, seg=18, rows=24, island='sleeve', shape=crease, start=90 if s > 0 else 90))
        flip = lambda f: f
        out.append(loft('cuff'+side, [r(.897, .034), r(.8975, .0475), r(.901, .0525, .054), r(.94, .049, .05), r(.982, .0455, .0465), r(.9855, .043), r(.984, .036)][::1], rigid(a.F), paint_cuff, seg=18, rows=9, island='cuff', start=-90))
        for k, y in enumerate((.921, .945)): out.append(ball(f'cuffb{k}{side}', (a.x(y)+(.0572-.002*k)*s, y, .0), (.004, .0062, .0062), rigid(a.F), paint_gold, seg=8, rows=6, island='goldbit'))
        out += fist(a, paint_glove, 1.1)
        out.append(strand('handplate'+side, [(a.x(.86)+.03*s, .876, .0), (a.x(.86)+.0425*s, .852, .0), (a.x(.86)+.0435*s, .822, .0)], .024, .0055, (s, 0, 0), rigid(a.H), paint_gold_plate, profile=lambda t: .55+.6*np.sin(np.clip(t*1.1+.12, 0, 1)*math.pi)*.8, steps=7, seg=8, section='lock', island='handplate', ink=.6))
        l = Leg(side, s, 1.03); r = l.r
        def knee(P, q, t, l=l):
            y = P[..., 1]; e = np.exp(-((y-.5)/.045)**2); g = np.exp(-((y-.83)/.04)**2)*.8; d = (np.sin(y*300+np.sin(q)*2.4)*e+np.sin(y*260-np.sin(q+.7)*3)*g)[..., None]*.0021; c = np.stack([np.broadcast_to(np.array([[l.x(v)] for v in y[:, 0]]), y.shape), y, 0*y], -1); return P+norm(P-c)*d
        out.append(loft('pants'+side, [r(.40, .042), r(.42, .0485, .05, .0515), r(.48, .0495, .0555, .0495), r(.54, .0535, .0585, .0545), r(.62, .061, .0655, .0635), r(.72, .0705, .0745, .076), r(.81, .0765, .0805, .0905), r(.88, .064, .072, .084), r(.92, .04, .05, .06)], l.hip, paint_pants, seg=18, rows=20, island='pants', shape=knee, density=.9))
        def peak(P, q, t):
            P = P.copy(); f = np.clip(np.sin(q), 0, 1)**3; P[..., 1] += f*np.clip((t[:, None]-.72)/.28, 0, 1)**1.5*.05; return P
        out.append(loft('boot'+side, [r(.075, .0275, .034, .036), r(.1, .0265, .032, .034), r(.14, .0285, .0325, .037, -.002), r(.19, .035, .036, .0475, -.004), r(.25, .0425, .041, .059, -.008), r(.3, .046, .044, .063, -.009), r(.35, .0465, .0465, .0585, -.007), r(.4, .0485, .053, .0535, -.003), r(.445, .0535, .0585, .0565, -.001), r(.449, .0545, .0595, .0575, -.001), r(.447, .046, .051, .049, -.001)], l.ankle, paint_boot, seg=18, rows=20, island='boot', shape=peak))
        out += foot(l, paint_toe, paint_sole, 1.06)
        for k, (y, w) in enumerate(((.118, .0055), (.215, .005))):
            R = {.118: (.031, .036, .039, -.001), .215: (.0395, .04, .0535, -.006)}[y]
            out.append(loft(f'strap{k}{side}', [r(y-.011, R[0]-.004, R[1]-.004, R[2]-.004, R[3]), r(y-.01, R[0]+w, R[1]+w, R[2]+w, R[3]), r(y+.01, R[0]+w+.001, R[1]+w, R[2]+w+.001, R[3]), r(y+.011, R[0]-.004, R[1]-.004, R[2]-.004, R[3])], rigid(l.S), paint_leather(LEATHER), seg=20, rows=4, island=f'strap{k}', bake=False, ink=.7))
            out.append(ball(f'strapb{k}{side}', (l.x(y)+(R[0]*1.03+w+.001)*s, y, .004), (.0045, .009, .009), rigid(l.S), paint_gold, seg=8, rows=6, island='goldbit'))
        # 脛甲：三片火舌往上竄過膝蓋
        pr = lambda t: (.5+.62*np.sin(np.clip(t*1.35+.1, 0, 1)*math.pi*.8))*(1-t**2.6)+.012
        X = l.x
        for k, (pts, w) in enumerate((([(X(.17), .175, .040), (X(.23), .23, .047), (X(.3), .3, .0505), (X(.4), .41, .0595), (X(.47)+.002*s, .485, .066), (X(.53)-.002*s, .56, .0655)], .029), ([(X(.24)+.022*s, .235, .042), (X(.32)+.035*s, .315, .042), (X(.4)+.046*s, .4, .042), (X(.44)+.053*s, .475, .032)], .0145), ([(X(.24)-.022*s, .235, .042), (X(.32)-.034*s, .315, .042), (X(.4)-.043*s, .385, .044), (X(.44)-.048*s, .44, .036)], .013))):
            out.append(strand(f'greave{k}{side}', pts, w, .0085 if k == 0 else .006, [(0, 0, 1), (s*.7, 0, 1), (-s*.7, 0, 1)][k], rigid(l.S) if k else l.knee_soft if hasattr(l, 'knee_soft') else rigid(l.S), paint_greave, profile=pr, steps=16 if k == 0 else 10, seg=8, section='lock', island=f'greave{min(k,1)}', ink=.8))
        out.append(ball('greavegem'+side, (X(.44), .44, .0725), (.009, .015, .006), rigid(l.S), paint_ember, seg=10, rows=7, island='gem'))
    return out
def paint_pants(c):
    cloth(c, PANTS, 14, .1, -.14); folds(c, [((.3, .52), (.62, .57), .0075, .1), ((.72, .6), (.42, .64), .0075, -.1), ((.28, .7), (.6, .68), .007, -.08), ((.95, .5), (.72, .55), .007, -.1), ((.4, .06), (.55, .24), .009, .1), ((.7, .08), (.6, .3), .008, -.1), ((.2, .1), (.3, .3), .008, .1), ((.05, .3), (.2, .42), .007, .1)]); d = np.abs(c.S-.25)*c.size[0]; c.shade(-.35, np.exp(-(d/.001)**2))
    for q in (.25, .75): d = np.abs(c.S-q)*c.size[0]; m = np.clip((.0052-d)/.0008+.5, 0, 1)*(c.T > .02); c.fill(RED, m*.9); gold(c, None, np.exp(-((d-.0062)/.0011)**2))
def paint_boot(c):
    cloth(c, BOOT, 16, .14, -.08, .08); c.metal[:] = .16; folds(c, [((.3, .07), (.6, .11), .005, .1), ((.75, .12), (.45, .16), .005, -.1), ((.95, .1), (.75, .06), .005, .1), ((.2, .2), (.3, .42), .006, .1)], .5)
    q = np.clip(np.sin(math.radians(-90)+c.S*TAU), 0, 1)**3; d = np.clip(.965-c.T, 0, 1)*c.size[1]*(c.T < .97)+9*(c.T >= .97); trim(c, d, .0105, RED); gold(c, None, np.clip(np.exp(-((d-.0135)/.0015)**2)*1.3, 0, 1)); c.shade(-.6, smooth(.965, .985, c.T)); d = np.minimum(c.S, 1-c.S)*c.size[0]; c.shade(-.4, np.exp(-(d/.0012)**2)); stitches(c, d, .004)
def paint_toe(c):
    cloth(c, BOOT, 17, .05, .0, .06); c.metal[:] = .16; t = c.T; m = smooth(.62, .64, t); gold(c, .35+.6*np.sin(c.S*math.pi)**2, m); c.shade(-.6, np.exp(-((t-.625)/.008)**2)); c.shade(-.45, np.exp(-((t-.70)/.007)**2)); c.shade(-.35, smooth(.16, .0, np.minimum(c.S, 1-c.S)))
def paint_greave(c): gold(c, .2+.8*c.T); d = np.abs(c.S-.5); c.shade(.3, np.exp(-(d/.035)**2)); e = np.minimum(c.S, 1-c.S); c.shade(-.5, np.exp(-((e-.13)/.022)**2)); c.shade(.3, smooth(.1, .02, e))

def coat():
    out = [loft('jacket', JK, torso, paint_jacket, seg=34, rows=20, power=JP)]
    out.append(coat_patch('plastron', 1.333, 1.012, lambda t: -np.interp(t, [0, .4, 1], [.078, .073, .05]), lambda t: np.interp(t, [0, .4, 1], [.078, .073, .05]), .006, paint_plastron, rows=12, cols=9, density=1.5))
    for s in (1, -1):
        for y, x in ((1.285, .0655), (1.225, .0645), (1.165, .0605), (1.105, .055), (1.05, .049)):
            out.append(ball(f'button{s}{y}', on_coat(V(x*s), V(y), .0085)[0], (.0085, .0085, .005), torso, paint_gold, seg=8, rows=5, island='goldbit', ink=.6))
    # 右胸的綬繩：兩道弧
    for k, (d, w) in enumerate(((.042, .0042), (.066, .0036))):
        t = np.linspace(0, 1, 9); x = lerp(-.147, -.06, t); y = lerp(1.322, 1.262, t)-d*4*t*(1-t); P = on_coat(x, y, .0085+.002*k); P[0] = V(-.15, 1.33, .06)
        out.append(strand(f'cord{k}', P, w, w, (0, 0, 1), rigid('chest'), paint_cord, steps=18, seg=6, island='cord', ink=.5))
    # 右肩章
    a = Arm('R', -1, SH, 1.12); out.append(strand('epaulet', [(-.082, 1.366, -.0), (-.125, 1.362, 0), (-.168, 1.35, 0), (-.204, 1.322, 0)], .036, .006, (0, 1, 0), blend('armR', 'chest', 1.40, .11), paint_epaulet, profile=lambda t: .8+.32*t-np.maximum(0, t-.86)*3.0, steps=12, seg=8, section='flat', ink=.8, density=1.2))
    return out
def paint_cord(c): gold(c, .5+.5*np.sin(c.T*150+c.S*4)); c.shade(-.45, (np.sin(c.T*150+c.S*4) < -.55)*1.)
def paint_epaulet(c): cloth(c, RED, 9); e = np.minimum(np.minimum(c.S, 1-c.S)*c.size[0]*.9, (1-c.T)*c.size[1]); trim(c, e, .007); flame_motif(c, (.5, .85), .05, 0)

def head():
    f = Face(); out = f.parts(L)+[neck(L)]
    out.append(strand('earring', [(.111, 1.516, -.002), (.1125, 1.503, -.002), (.1115, 1.488, -.003), (.114, 1.476, -.004)], .0058, .003, (1, 0, 0), rigid('head'), paint_gold, profile=lambda t: np.sin(np.clip(t*1.1+.05, 0, 1)*math.pi)**.8+.05, steps=8, seg=6, island='goldbit', ink=.4))
    return out

# ── 焰心劍 ──
def sword():
    B = rigid('root'); out = []; t = np.linspace(0, 1, 30); z = .13+.99*t
    w = (.0385+.0042*np.sin(t*13)*(1-t)**.4)*np.where(t < .82, 1-.16*t, (1-.16*.82)*np.sqrt(np.maximum(0, 1-np.maximum(0, (t-.82)/.18)**1.7)))+.0004; h = .0082*(1-.5*t)*np.minimum(1, (1-t)*9+.02); q = w*.36
    for sx in (1, -1):
        for a, b, na, isl in (((0*h, w), (h, q), 1, 'bevel'), ((0*h, -w), (h, -q), -1, 'bevel')):
            P = np.stack([np.stack([a[0]*sx, a[1], z], -1), np.stack([b[0]*sx, b[1], z], -1)], 1); out.append(Part(f'blade{sx}{na}', P, B, paint_bevel, island=isl, bake=False, ink=.75).outward(V(0, 0, .5)))
        P = np.stack([np.stack([h*sx*(1-.35*(k == 1)), q*(1-k), z], -1) for k in (0, 1, 2)], 1); out.append(Part(f'fuller{sx}', P, B, paint_fuller, island='fuller', bake=False, ink=0).outward(V(0, 0, .5)))
    for p in out: e = V(0, 1, 0)*np.sign(p.P[..., 1:2]); p.inkN = norm(p.N*.4+e)
    out.append(strand('grip', [(0, 0, -.125), (0, 0, -.02), (0, 0, .09)], .0135, .0145, (1, 0, 0), B, paint_grip, profile=lambda t: .92+.16*np.sin(t*math.pi), steps=8, seg=10, ink=.6))
    pr = lambda t: 1.2*(1-t)**.75+.02
    for s in (1, -1):
        for k, (pts, wd, pt) in enumerate((([(0, .006*s, .1), (0, .06*s, .088), (0, .108*s, .108), (0, .124*s, .158), (0, .112*s, .205)], .019, paint_horn), ([(0, .016*s, .112), (0, .05*s, .122), (0, .066*s, .158), (0, .058*s, .2)], .013, paint_ember), ([(0, .02*s, .092), (0, .056*s, .064), (0, .09*s, .052), (0, .118*s, .064)], .0115, paint_horn))):
            out.append(strand(f'guard{s}{k}', pts, wd, wd*.72, (1, 0, 0), B, pt, profile=pr, steps=12, seg=8, island='guard_g' if pt is paint_horn else 'guard_e', ink=.7))
    out.append(ball('core', (0, 0, .112), (.0165, .027, .029), B, paint_ember, island='wgem', ink=.6)); out.append(tube_ring('corering', (0, 0, .112), .0275, .0052, B, paint_gold, plane='x', seg=20, ring=6, island='wgold', ink=.6))
    out.append(ball('pommel', (0, 0, -.142), (.0165, .0165, .023), B, paint_gold, island='wgold', ink=.6))
    return out
def paint_bevel(c): c.ramp([(0, 0xfff6dc), (.25, 0xffe2a0), (.6, 0xe0a64a), (1, 0xb87a34)], c.S); c.shade(.12, noise(c.w, c.h, (2, 60), 3)-.5); c.metal[:] = 1; c.fill(0xffd070, smooth(.7, 1, c.T)*.4)
def paint_fuller(c): c.fill(0x3a2026); m = np.exp(-((c.S-.5)/(.2*(1-c.T*.6)))**2); c.fill(0xff5a1c, m); c.fill(0xffd27a, m**4*.95); c.glow = m*(1-smooth(.86, 1, c.T)); c.metal[:] = .3; e = np.minimum(c.S, 1-c.S); gold(c, .6, smooth(.12, .06, e))
def paint_grip(c): cloth(c, 0x4a1a20, 2, .1, -.1); w = np.sin(c.T*70+c.S*TAU*.5); c.shade(-.5, (w < -.5)*1.); c.shade(.35, (w > .7)*1.)

