"""幻風・莉絲：以 Blender Python 建立角色模型。
執行：blender --background --python build_lise.py   （或安裝 bpy 後直接 python build_lise.py）
座標採遊戲慣例：Y 向上、角色面向 +Z、左側為 +X，寫入 Blender 時才轉換。
"""
import json, math, os, sys
import bpy, numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)

# ---------- 色盤（每格為直向漸層：上＝根部，下＝末端） ----------
PAL = {
    'skin': ('#ffe3d2', '#ffd9c6'), 'hair': ('#4fae9f', '#b9f3e4'), 'hairD': ('#2f7f75', '#6cc4b3'),
    'coat': ('#22332f', '#182522'), 'suit': ('#121b19', '#0e1614'), 'tights': ('#2c423d', '#213430'),
    'green': ('#35b38a', '#238a69'), 'mint': ('#dffaf0', '#a9ead6'), 'boot': ('#2f7a64', '#1f5546'),
    'sole': ('#0c1412', '#0c1412'), 'metal': ('#e4f4ee', '#9fc4b8'), 'glow': ('#7dffd0', '#3fcf9a'),
    'jade': ('#2b6f5b', '#1d5042'), 'veil': ('#e6fff6', '#63e6b8'),
}
TEX = 1024; FACE = 512; CELL = 48
CELLS = {k: (FACE + 18 + (i % 7) * 70, 16 + (i // 7) * 520) for i, k in enumerate(PAL)}
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def veil(t, i):
    '''披帶透明度：上緣較實、尾端漸透；兩道風紋較亮'''
    a = 0.6 - 0.24 * t + 0.4 * max(0, 1 - abs(i - 7) / 2.2) + 0.4 * max(0, 1 - abs(i - 41) / 2.2) + 0.16 * max(0, 1 - abs(i - 24) / 1.6)
    return int(255 * min(0.95, a))


def paint_texture():
    im = Image.new('RGBA', (TEX, TEX), hexc(PAL['skin'][0]) + (255,)); px = im.load()
    for k, (x0, y0) in CELLS.items():
        a, b = (np.array(hexc(c), float) for c in PAL[k])
        for j in range(480):
            t = j / 479; c = a + (b - a) * t
            if k in ('hair', 'hairD'):  # 天使光環：髮束中段的高光帶
                c = c + (np.array([236, 255, 249]) - c) * (0.75 if k == 'hair' else 0.35) * max(0, 1 - abs(t - 0.36) / 0.035) ** 0.5
            for i in range(-8, CELL + 8): px[x0 + i, y0 + j] = tuple(int(v) for v in c) + (veil(t, i) if k == 'veil' else 255,)
    im.paste(paint_face(False), (0, 0)); im.paste(paint_face(True), (0, FACE))  # 上：平時；下：瞇眼笑
    path = os.path.join(OUT, 'lise_albedo.png'); im.save(path, optimize=True); return path


def paint_face(smile):
    S = 4; skin = hexc(PAL['skin'][0]); f = Image.new('RGB', (FACE * S, FACE * S), skin); d = ImageDraw.Draw(f, 'RGBA')
    P = lambda pts: [(x * S, y * S) for x, y in pts]
    def bez(p, n=24):
        p = [np.array(q, float) for q in p]; out = []
        for k in range(0, len(p) - 1, 2):
            for i in range(n + 1): t = i / n; out.append(tuple(p[k] * (1 - t) ** 2 + p[k + 1] * 2 * t * (1 - t) + p[k + 2] * t * t))
        return out
    line = (24, 44, 44, 255)
    for s in (-1, 1):
        X = lambda x: 256 + s * x
        M = lambda pts: [(X(x), y) for x, y in pts]
        for q in range(30, 0, -2): d.ellipse(P([(X(130) - q * 1.25, 340 - q * .55), (X(130) + q * 1.25, 340 + q * .55)]), fill=(255, 132, 124, 9 if smile else 6))
        up = 10 if smile else 0
        d.polygon(P(bez(M([(46, 178 - up), (96, 152 - up), (156, 166 - up)])) + bez(M([(156, 166 - up), (98, 161 - up), (48, 187 - up)]))), fill=(56, 140, 128, 255))
        if smile:  # 弧形瞇眼：上緣粗、兩端尖，眼尾帶兩根睫毛
            d.polygon(P(bez(M([(50, 282), (98, 214), (158, 268)])) + bez(M([(158, 268), (100, 234), (50, 282)]))), fill=line)
            d.polygon(P(M([(146, 252), (180, 244), (157, 268)])), fill=line); d.polygon(P(M([(152, 262), (180, 264), (158, 272)])), fill=line)
            d.line(P(bez(M([(66, 218), (100, 198), (144, 212)]))), fill=(196, 146, 134, 150), width=2 * S); continue
        white = bez(M([(48, 276), (54, 220), (102, 216), (148, 216), (156, 256), (148, 314), (100, 316), (58, 316), (48, 276)]))
        eye = Image.new('L', f.size, 0); ImageDraw.Draw(eye).polygon(P(white), fill=255)
        layer = Image.new('RGB', f.size, (248, 254, 252)); e = ImageDraw.Draw(layer); cx, cy = X(101), 267
        for i in range(120):  # 虹膜：上深下亮
            t = i / 119; c = np.array([10, 58, 58]) * (1 - t) + np.array([124, 250, 212]) * t; y = cy - 52 + i * 104 / 120; h = math.sqrt(max(0, 1 - ((y - cy) / 52) ** 2)) * 38
            e.rectangle(P([(cx - h, y), (cx + h, y + 1.2)]), fill=tuple(int(v) for v in c))
        for k in range(9):  # 虹膜下緣的放射亮紋
            a = math.radians(35 + k * 13.75); e.line(P([(cx + math.cos(a) * 20, cy + math.sin(a) * 26), (cx + math.cos(a) * 33, cy + math.sin(a) * 45)]), fill=(196, 255, 234), width=2 * S)
        e.ellipse(P([(cx - 13, cy - 23), (cx + 13, cy + 19)]), fill=(6, 30, 32)); e.polygon(P(bez([(cx - 60, 208), (cx, 250), (cx + 60, 208)])), fill=(8, 40, 42))
        e.ellipse(P([(cx - 26, cy - 38), (cx - 5, cy - 11)]), fill=(255, 255, 255)); e.ellipse(P([(cx + 10, cy + 13), (cx + 21, cy + 27)]), fill=(226, 255, 246))
        f.paste(layer, (0, 0), eye)
        d.polygon(P(bez(M([(43, 274), (54, 218), (100, 211), (148, 209), (173, 236)])) + bez(M([(173, 236), (148, 230), (100, 226), (62, 231), (48, 280)]))), fill=line)
        d.polygon(P(M([(146, 215), (184, 210), (164, 240)])), fill=line); d.polygon(P(M([(158, 232), (182, 232), (162, 248)])), fill=line)
        d.line(P(bez(M([(78, 316), (106, 321), (136, 308)]))), fill=(70, 86, 86, 255), width=3 * S)
        d.line(P(bez(M([(62, 198), (102, 184), (152, 193)]))), fill=(196, 146, 134, 150), width=2 * S)
    d.polygon(P([(253, 337), (261, 340), (255, 343)]), fill=(222, 140, 122, 255))
    if smile:
        mouth = bez([(224, 376), (258, 386), (292, 370)]) + bez([(292, 370), (274, 418), (250, 414), (232, 408), (224, 376)])
        d.polygon(P(mouth), fill=(150, 48, 56, 255)); d.polygon(P(bez([(240, 404), (256, 392), (274, 402)]) + bez([(274, 402), (256, 416), (240, 404)])), fill=(240, 128, 122, 255))
        d.polygon(P([(272, 377), (284, 374), (277, 388)]), fill=(255, 255, 255, 255)); d.line(P(bez([(222, 375), (258, 386), (295, 368)])), fill=(110, 44, 50, 255), width=3 * S)
    else:
        d.line(P(bez([(228, 384), (254, 399), (288, 374)])), fill=(150, 62, 62, 255), width=int(3.6 * S)); d.line(P(bez([(246, 405), (257, 408), (267, 404)])), fill=(236, 172, 156, 200), width=2 * S)
    return f.resize((FACE, FACE), Image.LANCZOS)


# ---------- 幾何收集 ----------
V, F, UV, W, MAT, SHARP = [], [], [], [], [], []


PART = {}
SPAN = []
def count(name, fn, *a):
    n, v0 = len(F), len(V); fn(*a); SPAN.append((name, v0, len(V))); PART[name] = PART.get(name, 0) + sum(len(f) - 2 for f in F[n:])


def smooth_keys(keys, per):
    k = np.array(keys, float); n = len(k)
    if per <= 1: return k
    m = np.zeros_like(k); m[1:-1] = (k[2:] - k[:-2]) / 2; m[0] = k[1] - k[0]; m[-1] = k[-1] - k[-2]
    for c in range(k.shape[1]):  # 單調限制，避免曲線在末端鼓出
        for i in range(n):
            a = k[i, c] - k[i - 1, c] if i else None; b = k[i + 1, c] - k[i, c] if i < n - 1 else None
            if a is not None and b is not None and a * b <= 0: m[i, c] = 0
    out = []
    for i in range(n - 1):
        for j in range(per):
            t = j / per; t2, t3 = t * t, t ** 3
            out.append((2 * t3 - 3 * t2 + 1) * k[i] + (t3 - 2 * t2 + t) * m[i] + (-2 * t3 + 3 * t2) * k[i + 1] + (t3 - t2) * m[i + 1])
    out.append(k[-1]); return np.array(out)


def cell_uv(color, t, s=0.5):
    x, y = CELLS[color]; return ((x + 4 + s * (CELL - 8)) / TEX, 1 - (y + 6 + min(1, max(0, t)) * 468) / TEX)


def grid(rings, color, bind, vt=None, caps=True, mat=0, across=False):
    """rings：每圈等數的點；color 可為函式 (t)->色名"""
    base = len(V); m, n = len(rings), len(rings[0]); vt = vt or (lambda t: t)
    for i, r in enumerate(rings):
        for p in r: V.append(tuple(p)); W.append(bind if isinstance(bind, dict) else ({bind: 1} if isinstance(bind, str) else bind(p)))
    def face(ids, i):
        t = (i + 0.5) / max(1, m - 1); c = color(t) if callable(color) else color
        F.append(ids); MAT.append(mat); UV.append([cell_uv(c, vt(((q - base) // n) / max(1, m - 1)), .5 + .5 * math.cos(2 * math.pi * ((q - base) % n) / n) if across else .5) for q in ids])
    for i in range(m - 1):
        for j in range(n):
            a = base + i * n + j; b = base + i * n + (j + 1) % n; face([a, b, b + n, a + n], i)
    if caps:
        face(list(range(base, base + n))[::-1], 0); face(list(range(base + (m - 1) * n, base + m * n)), m - 2)


def loft(keys, color, bind, seg=16, per=2, power=2.0, **k):
    """水平截面：(y, rx, 前深, 後深, 中心x, 中心z)"""
    rings = []
    for y, rx, zf, zb, cx, cz in smooth_keys([tuple(q) + (0,) * (6 - len(q)) for q in keys], per):
        r = []
        for j in range(seg):
            a = 2 * math.pi * j / seg; c, s = math.cos(a), math.sin(a); e = 2 / power
            r.append((cx + math.copysign(abs(c) ** e, c) * rx, y, cz + math.copysign(abs(s) ** e, s) * (zf if s > 0 else zb)))
        rings.append(r[::-1])
    grid(rings, color, bind, **k)


def strand(points, width, thick, out, color, bind, prof=None, steps=8, seg=6, twist=0, **k):
    """沿曲線的扁平束；out 為朝外方向（向量，或中心點函式）"""
    P = smooth_keys(points, max(1, math.ceil(steps / (len(points) - 1)))); m = len(P); rings = []
    prof = prof or (lambda t: (0.45 + 1.5 * t * (1 - t) * 1.5) * (1 - t ** 3) + 0.02)
    for i, c in enumerate(P):
        tan = P[min(m - 1, i + 1)] - P[max(0, i - 1)]; tan = tan / (np.linalg.norm(tan) + 1e-9)
        o = np.array(out(c) if callable(out) else out, float); side = np.cross(tan, o); side /= np.linalg.norm(side) + 1e-9; nor = np.cross(side, tan)
        t = i / (m - 1); s = prof(t)
        r = []
        for j in range(seg):
            a = 2 * math.pi * j / seg + twist
            r.append(c + side * math.cos(a) * width * s + nor * math.sin(a) * thick * s)
        rings.append(r)
    grid(rings, color, bind, **k)


def blob(c, r, color, bind, seg=10):
    rings = []
    for i in range(1, 7):
        a = math.pi * i / 7; rings.append([(c[0] + math.sin(a) * math.cos(b) * r[0], c[1] + math.cos(a) * r[1], c[2] + math.sin(a) * math.sin(b) * r[2]) for b in [2 * math.pi * j / seg for j in range(seg)]])
    grid(rings, color, bind)


def blend(lo, hi, y, half):
    def f(p):
        t = min(1, max(0, (p[1] - y + half) / (2 * half))); w = t * t * (3 - 2 * t); return {hi: w, lo: 1 - w}
    return f


def chain(bones):
    '''沿骨鏈依高度分配權重；bones 由上到下 (名稱, 起點高度)'''
    def f(p):
        ys = [y for _, y in bones]; mids = [(a + b) / 2 for a, b in zip(ys, ys[1:])] + [2 * ys[-1] - (ys[-2] + ys[-1]) / 2]
        if p[1] >= mids[0]: return {bones[0][0]: 1}
        for k in range(1, len(bones)):
            if p[1] >= mids[k]: t = (mids[k - 1] - p[1]) / (mids[k - 1] - mids[k]); return {bones[k][0]: t, bones[k - 1][0]: 1 - t}
        return {bones[-1][0]: 1}
    return f


torso = lambda p: blend('hips', 'spine', 0.98, 0.05)(p) if p[1] < 1.03 else blend('spine', 'chest', 1.12, 0.07)(p)
HC = np.array([0, 1.555, 0.012])


# ---------- 頭 ----------
def head_point(x, y, z):
    chin = max(0, -y); w = 0.117 * (1 - 0.56 * chin ** 2.1) * (1 + 0.035 * math.exp(-((y + 0.3) / 0.22) ** 2)); dep = 0.12 * (1 - 0.3 * chin ** 2.2)
    X = x * w; Y = y * (0.128 if y > 0 else 0.146)
    Z = (abs(z) ** 0.86 if z > 0 else -abs(z)) * dep + chin ** 2 * 0.016
    if z > 0:
        g = lambda cx, cy, sx, sy: math.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
        Z += 0.0135 * g(0, -0.3, 0.075, 0.075) + 0.005 * g(0, -0.16, 0.06, 0.16) + 0.0025 * g(0, -0.52, 0.16, 0.05)
        Z -= 0.0065 * (g(0.42, -0.08, 0.24, 0.2) + g(-0.42, -0.08, 0.24, 0.2)); Z += 0.004 * (g(0.5, -0.4, 0.2, 0.16) + g(-0.5, -0.4, 0.2, 0.16))
    return HC + [X, Y, Z]


def build_head():
    base = len(V); N = 11; idx = {}
    def vid(p):
        q = tuple(round(c, 5) for c in p)
        if q not in idx: idx[q] = len(V); u = np.array(p) / np.linalg.norm(p); V.append(tuple(head_point(*u))); W.append({'head': 1})
        return idx[q]
    T = lambda i: math.tan((i / N * 2 - 1) * math.pi / 4)
    for ax in range(3):
        for sg in (-1, 1):
            for i in range(N):
                for j in range(N):
                    q = []
                    for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                        p = [0, 0, 0]; p[ax] = sg; p[(ax + 1) % 3] = T(a); p[(ax + 2) % 3] = T(b); q.append(vid(p))
                    q = q if sg > 0 else q[::-1]; F.append(q); MAT.append(0)
                    front = all(V[k][2] > HC[2] + 0.02 for k in q)
                    UV.append([((0.5 + (V[k][0]) / 0.262) * FACE / TEX, 1 - (0.5 - (V[k][1] - 1.548) / 0.29) * FACE / TEX) if front else cell_uv('skin', 0.2) for k in q])
    for s in (1, -1):
        strand([(0.108 * s, 1.575, 0.0), (0.124 * s, 1.572, -0.012), (0.126 * s, 1.545, -0.012), (0.111 * s, 1.518, 0.0)], 0.013, 0.007, (0.3 * s, 0, 1), 'skin', 'head', lambda t: 0.7 + math.sin(t * math.pi) * 0.5, 6)
    loft([(1.33, .041, .036, .04), (1.375, .034, .032, .036), (1.42, .034, .034, .036, 0, -.002), (1.47, .04, .04, .04)], 'skin', blend('chest', 'head', 1.39, .04), 12)


def on_head(az, el, r):
    """az 0＝正前、90＝左側；el 90＝頭頂；r 為相對頭型的倍率"""
    a, e = math.radians(az), math.radians(el); u = (math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))
    return HC + np.array([u[0] * 0.122, u[1] * (0.133 if u[1] > 0 else 0.146), u[2] * 0.124]) * r


outw = lambda c: (c[0], (c[1] - 1.56) * 0.5, c[2] - 0.0)


bang = lambda t: (.55 + .8 * math.sin(min(1, t * 1.5) * math.pi * .62)) * (1 - t ** 2.6) + .012


def build_hair():
    # 頭皮層：避免髮束間露出頭部
    rings = []
    for i in range(9):
        e = 88 - i * 14.5; row = []
        for j in range(20):
            az = j * 18; fr = max(0, math.cos(math.radians(az))); row.append(on_head(az, max(e, -28 + fr * 74), 1.05))
        rings.append(row[::-1])
    grid(rings[::-1], 'hairD', 'head', lambda t: 0.1)
    L = lambda pts, w, col='hair', th=0.36, bind='head', **k: strand([on_head(*p) if len(p) == 3 else np.array(p[1:]) for p in pts], w, w * th, outw, col, bind, **k)
    # 瀏海：由左側分線往右斜掃，愈往右愈長；尖端帶弧度，避免鋸齒
    for k, (tip, el, w) in enumerate([(12, 17, .021), (0, 6, .025), (-14, 2, .024), (-27, -5, .027), (-41, -11, .025), (-55, -25, .028)]):
        h = [.0, .034, .012, .044, .016, .05][k]  # 高低交錯，描邊才會勾出每一束
        L([(24, 80, 1.07 + h * .3), (tip * .4 + 13, 56, 1.13 + h), (tip * .72 + 5, 31, 1.14 + h), (tip + 2, el + 13, 1.125 + h), (tip - 11, el, 1.08 + h * .6)], w, steps=8, seg=7, prof=bang)
    for k, (tip, el, w) in enumerate([(35, 8, .024), (49, -7, .026)]):
        L([(27, 80, 1.07), (tip * .5 + 14, 54, 1.13 + k * .03), (tip * .85 + 4, 28, 1.14 + k * .03), (tip, el + 12, 1.125 + k * .03), (tip + 9, el, 1.08)], w, steps=8, seg=7, prof=bang)
    L([(22, 78, 1.09), (8, 54, 1.175), (-6, 32, 1.185), (-17, 14, 1.15)], .012, 'hairD', steps=8)
    # 鬢髮：左側長至胸口（剪影特徵），右側齊下巴
    L([(50, 74, 1.07), (62, 40, 1.15), (66, -5, 1.17), ('p', .114, 1.42, .084), ('p', .1, 1.29, .112), ('p', .116, 1.17, .108)], .034, steps=12, bind=chain([('head', 1.60), ('lock1', 1.44), ('lock2', 1.31)]), prof=lambda t: (.5 + .75 * math.sin(t * math.pi * .8)) * (1 - t ** 5) + .015)
    L([(60, 70, 1.07), (76, 34, 1.15), (78, -10, 1.16), ('p', .118, 1.41, .05), ('p', .11, 1.33, .06)], .027, 'hairD', steps=10)
    L([(-52, 74, 1.07), (-64, 40, 1.15), (-66, -8, 1.17), ('p', -.112, 1.43, .072), ('p', -.094, 1.385, .088)], .031, steps=10)
    L([(-66, 70, 1.07), (-80, 32, 1.15), (-80, -14, 1.16), ('p', -.116, 1.41, .036), ('p', -.1, 1.375, .045)], .027, 'hairD', steps=10)
    # 後腦：內層深色、外層亮色，髮尾一致順風飄向右後（身分特徵）
    for i in range(8):
        az = 96 + i * 24; L([(az, 66, 1.06), (az, 20, 1.14), (az, -22, 1.17), (az, -50, 1.08)], .042, 'hairD', .3, steps=6)
    for i in range(9):
        az = 84 + i * 24; flick = [0, .012, .02, .014, .024, .016, .026, .014, .0][i]; a = math.radians(az)
        L([(az, 72, 1.1), (az, 34, 1.2), (az, -8, 1.24), (az - 4, -34, 1.2), ('p', math.sin(a) * .152 - .03 - flick, 1.422 - flick * .9, math.cos(a) * .142 - .006)], .043, 'hair', .32, steps=10)
    for az, el, tip in [(165, 78, (-.052, 1.722, -.07)), (28, 84, (.045, 1.742, .012))]:
        L([(az, el, 1.05), (az, el - 8, 1.2), ('p', *tip)], .0135, 'hair', .5, steps=8, seg=7, prof=lambda t: (.7 + .5 * math.sin(t * math.pi)) * (1 - t ** 3) + .02)
    # 髮飾：右側的風渦與兩片薄羽
    c = on_head(-72, 28, 1.27)
    spiral = [c + np.array([-.006, math.sin(t) * (.008 + t * .0036), math.cos(t) * (.008 + t * .0036)]) for t in np.linspace(0, 8.4, 9)]
    strand(spiral, .0055, .005, (-1, 0, 0), 'metal', 'head', lambda t: 1.1 - t * .6, 16, 5)
    blob(c + [-.005, 0, 0], (.007, .009, .009), 'glow', 'head', 8)
    for k in (0, 1): strand([c + [0, -.01, -.01], c + [-.018, -.05 - k * .02, -.045 + k * .02], c + [-.022, -.12 - k * .025, -.06 + k * .03]], .013, .0035, (-1, 0, .2), 'mint', 'head', steps=6)


# ---------- 身體與服裝 ----------
def build_body():
    # 緊身內搭
    loft([(.795, .02, .02, .02), (.82, .118, .092, .1), (.88, .142, .094, .124), (.93, .134, .09, .112), (.99, .096, .074, .074), (1.05, .079, .064, .064), (1.11, .088, .074, .07), (1.18, .104, .098, .08), (1.225, .11, .11, .083), (1.28, .114, .088, .08), (1.325, .094, .062, .067), (1.355, .05, .045, .048)], 'suit', torso, 16, 1)
    # 短外套：下襬外展、前襟交疊
    loft([(1.085, .102, .088, .086), (1.115, .097, .087, .08), (1.15, .103, .1, .083), (1.19, .115, .119, .09), (1.225, .122, .124, .092), (1.265, .127, .108, .092), (1.3, .124, .089, .087), (1.33, .104, .07, .076), (1.355, .068, .058, .06)], 'coat', torso, 20, 1)
    loft([(1.074, .098, .084, .082), (1.076, .108, .094, .092), (1.09, .1075, .0935, .0915), (1.092, .097, .083, .081)], 'green', torso, 20, 1)
    front = lambda x: [(x[0], 1.352, .058), (x[1], 1.27, .106), (x[2], 1.215, .125), (x[3], 1.15, .1), (x[4], 1.087, .088)]
    strand(front((.0, .004, .02, .043, .06)), .019, .004, (0, 0, 1), 'jade', torso, lambda t: 1, 10, 6)
    strand(front((-.03, -.012, .012, .035, .05)), .008, .006, (0, 0, 1), 'green', torso, lambda t: 1, 10, 6)
    strand(front((.034, .02, .03, .053, .068)), .005, .005, (0, 0, 1), 'mint', torso, lambda t: 1, 10, 6)
    # 高領與風晶石
    loft([(1.338, .06, .056, .058), (1.342, .07, .064, .066), (1.385, .062, .058, .06, 0, -.002), (1.41, .066, .063, .064, 0, -.002), (1.412, .056, .052, .054, 0, -.002)], 'coat', 'chest', 18, 1)
    loft([(1.402, .064, .061, .062, 0, -.002), (1.404, .0695, .0665, .0675, 0, -.002), (1.416, .07, .067, .068, 0, -.002), (1.417, .06, .057, .058, 0, -.002)], 'green', 'chest', 18, 1)
    blob((0, 1.343, .072), (.013, .017, .009), 'glow', 'chest'); strand([(0, 1.375, .062), (0, 1.343, .075), (0, 1.312, .088)], .019, .004, (0, 0, 1), 'metal', 'chest', lambda t: math.sin(t * math.pi) + .15, 4, 6)
    # 腰封與側結
    loft([(.975, .098, .074, .078), (.977, .108, .084, .088), (1.02, .089, .073, .073), (1.05, .087, .072, .071), (1.052, .078, .062, .062)], 'green', torso, 18, 1)
    loft([(1.006, .092, .074, .076), (1.008, .1, .081, .082), (1.022, .0955, .0785, .0785), (1.024, .086, .07, .07)], 'mint', 'spine', 18, 1)
    blob((-.095, 1.012, .03), (.02, .022, .024), 'mint', 'hips')
    for k, (dx, dz, l) in enumerate([(-.05, .03, .2), (-.06, -.01, .28)]):
        strand([(-.1, 1.01, .03), (-.13, .95, .04 + dz * .5), (-.115 + dx, .99 - l, .04 + dz)], .02, .004, (-1, 0, .4), 'mint', 'hips', lambda t: .6 + t * .8 - max(0, t - .85) * 5, 6, 6)
    # 短褲
    loft([(.76, .02, .02, .02), (.8, .122, .1, .108), (.87, .147, .1, .13), (.93, .137, .094, .115), (.972, .098, .072, .076)], 'coat', 'hips', 16, 1)
    # 花瓣裙片：左後長、右前短的不對稱
    N = 9
    for i in range(N):
        az = 40 + i * 32.5; a = math.radians(az); sx, cz = math.sin(a), math.cos(a); length = .17 + .17 * max(0, math.cos(math.radians(az - 145))) ** 1.2
        b = 'tailL' if 60 < az < 180 else 'tailR' if az >= 180 and az < 300 else 'hips'
        pts = [(sx * .098, 1.0, cz * .08), (sx * .155, .925, cz * .135), (sx * .19, .925 - length * .55, cz * .172), (sx * .2, .925 - length, cz * .185)]
        leg = 'thighL' if az < 110 else 'thighR' if az > 250 else None  # 側前方裙片分一半給大腿，抬腿時會讓開
        def w(p, b=b, leg=leg):
            k = min(1, max(0, (.96 - p[1]) / .12)); m = {'hips': 1 - k}
            for n, v in ((b, k * (.4 if leg else 1)), (leg, k * .6 if leg else 0)):
                if n: m[n] = m.get(n, 0) + v
            return m
        pr = lambda t: .62 + .62 * t - max(0, t - .55) ** 2 * 5.2
        strand(pts, .066, .0045, (sx, .15, cz), 'coat' if i % 2 else 'jade', w, pr, 8, 6)
        strand([np.array(p) + np.array([sx, 0, cz]) * .004 + [0, -.004, 0] for p in pts[1:]], .008, .005, (sx, .15, cz), 'mint' if i % 2 else 'glow', w, lambda t: 1 - t * .7, 6, 5)


def build_arm(s, side):
    A, FO, H = 'arm' + side, 'fore' + side, 'hand' + side
    x = lambda y: (.148 + (1.31 - y) / .45 * .032) * s
    R = lambda y, r, z=None, dz=0: (y, r, z or r, z or r, x(y), dz)
    sh = lambda p: blend(A, 'chest', 1.335, .045)(p) if p[1] > 1.27 else blend(FO, A, 1.08, .045)(p)
    loft([R(.9, .021), R(.98, .027, .028), R(1.03, .029, .03), R(1.055, .0275, .0295), R(1.08, .0275, .03), R(1.105, .0285, .03), R(1.14, .03, .031), R(1.22, .033, .035), R(1.275, .034, .037), R(1.3, .022, .025), R(1.31, .01)], 'skin', sh, 12, 1)
    # 外套肩襬（小披肩袖）
    loft([(1.252, .038, .042, .042, x(1.25) + .006 * s), (1.254, .045, .05, .05, x(1.25) + .006 * s), (1.285, .046, .051, .05, x(1.285) + .001 * s), (1.315, .044, .049, .048, x(1.315) - .006 * s), (1.337, .036, .042, .041, x(1.337) - .02 * s), (1.352, .018, .024, .024, x(1.35) - .034 * s)], 'coat', sh, 14, 1)
    loft([(1.246, .037, .041, .041, x(1.25) + .007 * s), (1.247, .0475, .0525, .0525, x(1.25) + .007 * s), (1.257, .0475, .0525, .0525, x(1.255) + .006 * s), (1.258, .037, .041, .041, x(1.255) + .006 * s)], 'green', sh, 14, 1)
    # 分離袖：手肘束緊、腕部外展
    loft([R(.885, .03), R(.887, .05, .054, -.006), R(.93, .043, .046, -.004), R(.98, .037, .038), R(1.034, .0345, .0355), R(1.036, .028)], 'jade', FO, 14, 1)
    loft([R(.88, .036), R(.882, .0535, .0575, -.006), R(.897, .052, .056, -.006), R(.899, .042, .045, -.006)], 'green', FO, 14, 1); loft([R(1.02, .031), R(1.021, .0375, .0385), R(1.036, .0375, .0385), R(1.038, .0285)], 'mint', FO, 14, 1)
    # 露指手套與手指
    wr = blend(H, FO, .87, .02); loft([(.812, .007, .026, .024, x(.86) + .022 * s, .003), (.826, .011, .036, .031, x(.86) + .021 * s, .003), (.85, .0165, .034, .03, x(.86) + .011 * s, .002), (.875, .02, .023, .023, x(.87)), (.9, .024, .026, .026, x(.89))], 'suit', wr, 12, 1)
    # 手指繞過刀柄（刀柄沿 Z 軸，中心在 x=.18、y=.815），拇指扣在內側
    hx = .18 * s
    for k, z in enumerate((.031, .0125, -.006, -.0235)):
        g = (1, 1.04, 1, .9)[k]
        strand([(hx + .020 * s, .845, z), (hx + .0265 * s, .818, z), (hx + .015 * s, .7925, z), (hx - .008 * s, .7885, z), (hx - .0235 * s, .804, z), (hx - .0225 * s, .824, z)], .0092 * g, .0088 * g, (s, 0, 0.001) if False else (0, 0, 1),
               lambda t: 'suit' if t < .5 else 'skin', H, lambda t: 1.04 - t * .22 - max(0, t - .9) * 4, 5, 6)
    strand([(hx + .006 * s, .866, .026), (hx - .012 * s, .85, .04), (hx - .026 * s, .832, .036), (hx - .027 * s, .815, .02)], .0098, .0095, (0, 0, 1), lambda t: 'suit' if t < .5 else 'skin', H, lambda t: 1.08 - t * .28 - max(0, t - .9) * 4, 3, 6)
    blob((hx + .031 * s, .846, .003), (.0045, .012, .012), 'glow', H, 8)


def build_leg(s, side):
    T, S, FT = 'thigh' + side, 'shin' + side, 'foot' + side; X = lambda y: (.078 + max(0, .86 - y) * .016) * s
    R = lambda y, r, zf, zb, dz=0: (y, r, zf, zb, X(y), dz); knee = blend(S, T, .48, .05); hip = lambda p: blend(T, 'hips', .85, .05)(p) if p[1] > .78 else knee(p)
    loft([R(.3, .04, .038, .05, -.006), R(.4, .044, .042, .05, -.005), R(.44, .0415, .046, .041), R(.48, .042, .049, .04), R(.53, .046, .05, .046), R(.6, .055, .058, .056), R(.68, .064, .067, .065), R(.75, .07, .073, .072), R(.81, .073, .076, .08), R(.86, .055, .06, .06)], 'tights', hip, 14, 1)
    loft([R(.745, .064, .068, .068), R(.747, .08, .084, .086), R(.8, .081, .087, .094), R(.87, .062, .07, .08)], 'coat', blend(T, 'hips', .85, .05), 16, 1)
    loft([R(.738, .066, .07, .07), R(.74, .0835, .0875, .0895), R(.754, .083, .087, .089), R(.756, .07, .074, .076)], 'green', T, 16, 1)
    # 長靴：小腿肚後側飽滿，足踝收細
    ank = blend(FT, S, .1, .04)
    loft([R(.055, .031, .035, .038), R(.095, .027, .031, .034), R(.14, .028, .031, .036, -.002), R(.19, .034, .034, .046, -.004), R(.25, .042, .038, .058, -.008), R(.3, .0455, .041, .062, -.009), R(.35, .0455, .044, .057, -.007), R(.4, .046, .05, .05, -.003), R(.432, .052, .064, .05, 0), R(.434, .04, .05, .04, 0)], 'boot', ank, 14, 1)
    loft([R(.402, .042, .048, .045, -.002), R(.404, .0535, .059, .0555, -.002), R(.417, .0545, .0625, .0555, -.001), R(.419, .043, .05, .045, -.001)], 'mint', S, 14, 1)
    strand([(X(.4), .398, .049), (X(.3), .3, .033), (X(.2), .2, .031), (X(.12), .12, .031)], .0075, .006, (0, 0, 1), 'green', ank, lambda t: 1 - t * .4, 6, 5)
    # 踝側小風羽
    for k in (0, 1): strand([(X(.1) + .032 * s, .115 + k * .02, -.01), (X(.1) + .05 * s, .14 + k * .03, -.05), (X(.1) + .052 * s, .19 + k * .035, -.085)], .014, .004, (s, 0, 0), 'mint', S, steps=5)
    x = X(.06)
    strand([(x, .062, -.05), (x, .058, -.01), (x, .043, .05), (x, .031, .1), (x, .027, .15)], .033, .029, (0, 1, 0), 'boot', FT, lambda t: .86 + .32 * math.sin(t * math.pi) - t ** 6 * .5, 8, 10)
    strand([(x, .034, -.045), (x, .03, -.01), (x, .012, .045), (x, .007, .1), (x, .009, .152)], .036, .007, (0, 1, 0), 'sole', FT, lambda t: .8 + .32 * math.sin(t * math.pi) - t ** 6 * .42, 8, 8)
    loft([(.0, .013, .012, .014, x, -.044), (.04, .023, .026, .024, x, -.038)], 'sole', FT, 8, 1); loft([R(.088, .024, .028, .03), R(.09, .0335, .038, .041), R(.102, .033, .037, .0405), R(.104, .024, .028, .03)], 'mint', FT, 12, 1)


def build_shawl():
    # 肩上的環與兩條長披帶（半透明材質），隨 tail 骨骼擺動
    k = dict(mat=1)
    loft([(1.306, .128, .1, .096), (1.308, .134, .105, .101), (1.322, .125, .094, .094), (1.35, .088, .077, .077), (1.352, .08, .07, .07)], 'veil', 'chest', 18, 1, caps=False, vt=lambda t: .55 + .4 * t, **k)
    for s, side in ((1, 'L'), (-1, 'R')):
        pts = VEIL[side]; b = chain([('chest', 1.45)] + [(f'veil{side}{i + 1}', p[1]) for i, p in enumerate(pts[1:-1:1][:4])])
        strand(pts, .082, .0025, (.25 * s, .1, -1), 'veil', b, lambda t: (.3 + .85 * math.sin(min(1, t * 1.1) * math.pi * .7)) * (1 - max(0, (t - .62) / .38) ** 1.7) + .01, 24, 8, across=True, **k)


VEIL = {'L': [(.05, 1.337, -.076), (.12, 1.24, -.13), (.215, 1.08, -.185), (.30, .89, -.225), (.33, .69, -.25), (.31, .52, -.275), (.40, .37, -.31)],
        'R': [(-.05, 1.337, -.076), (-.125, 1.25, -.125), (-.22, 1.12, -.17), (-.285, .97, -.2), (-.29, .83, -.22), (-.385, .69, -.25)]}


BONES = [('hips', None, 0, .9, 0), ('spine', 'hips', 0, 1.0, 0), ('chest', 'spine', 0, 1.14, 0), ('neck', 'chest', 0, 1.36, -.005), ('head', 'neck', 0, 1.43, 0), ('pony1', 'head', 0, 1.62, -.11), ('pony2', 'pony1', 0, 1.42, -.2), ('tailL', 'hips', .08, .98, -.05), ('tailR', 'hips', -.08, .98, -.05)]
for sd, s in (('L', 1), ('R', -1)):
    BONES += [('arm' + sd, 'chest', .15 * s, 1.31, 0), ('fore' + sd, 'arm' + sd, .17 * s, 1.08, 0), ('hand' + sd, 'fore' + sd, .18 * s, .86, 0), ('thigh' + sd, 'hips', .08 * s, .86, 0), ('shin' + sd, 'thigh' + sd, .085 * s, .48, 0), ('foot' + sd, 'shin' + sd, .085 * s, .09, 0)]


for sd in 'LR':  # 飄動骨：披帶左右各四節、左鬢髮兩節。遊戲共用的 21 根不變，額外骨骼由彈簧帶動
    pts = VEIL[sd][1:-1][:4]
    BONES += [(f'veil{sd}{i + 1}', f'veil{sd}{i}' if i else 'chest', *p) for i, p in enumerate(pts)]
BONES += [('lock1', 'head', .114, 1.44, .083), ('lock2', 'lock1', .102, 1.31, .11)]


def bake(rig):
    clips = json.load(open(os.path.join(HERE, 'clips.json'))); FPS = 30; sc = bpy.context.scene; sc.render.fps = FPS
    rig.animation_data_create()
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    for name, c in clips.items():
        act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act
        for i, t in enumerate(c['times']):
            fr = t * FPS
            for b, q in c['q'].items():
                pb = rig.pose.bones[b]; x, y, z, w = q[i]; pb.rotation_quaternion = (w, x, y, z); pb.keyframe_insert('rotation_quaternion', frame=fr)
            pb = rig.pose.bones['hips']; pb.location = c['hips'][i]; pb.keyframe_insert('location', frame=fr)
        tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act); tr.mute = True
    rig.animation_data.action = None
    for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)


def dagger():
    '''風牙匕首：向上彎的薄刃、刃背缺口、漩渦護手。刀柄沿 +Z，原點在握把中心'''
    for a in (V, F, UV, W, MAT): a.clear()
    ax = lambda t: (0, .0 + .075 * t ** 2.1, .062 + .40 * t)
    rings = []
    for i in range(17):  # 刃：菱形截面，刃口在下、刀背在上
        t = i / 16; c = ax(t); up = .021 * (1 - t ** 2.6) + (.008 if 3 <= i <= 5 else 0) - (.007 if i == 6 else 0); lo = .034 * (1 - t ** 1.8) + .0008; th = .0062 * (1 - t ** 2) + .0006
        rings.append([(0, c[1] + up, c[2]), (th, c[1] + up * .1, c[2]), (0, c[1] - lo, c[2]), (-th, c[1] + up * .1, c[2])])
    grid(rings, 'metal', 'x')
    for sx in (1, -1): strand([(sx * .0058, ax(t)[1] - .002, ax(t)[2]) for t in (.04, .3, .55, .78)], .0065, .0022, (sx, 0, 0), 'glow', 'x', lambda t: 1 - t * .85, 8, 6)
    strand([(0, 0, -.062), (0, .001, 0), (0, 0, .055)], .0115, .0125, (1, 0, 0), 'coat', 'x', lambda t: .92 + .16 * math.sin(t * math.pi), 6, 8)
    for z in (-.036, -.012, .012, .036): loft_ring = strand([(0, 0, z - .0035), (0, 0, z), (0, 0, z + .0035)], .0135, .0145, (1, 0, 0), 'jade', 'x', lambda t: 1, 2, 8)
    strand([(0, .012, .06), (0, .042, .066), (0, .052, .092), (0, .034, .1)], .008, .0085, (1, 0, 0), 'green', 'x', lambda t: 1.1 - t * .8, 8, 6)
    strand([(0, -.01, .06), (0, -.045, .056), (0, -.066, .03), (0, -.052, .012)], .0085, .0085, (1, 0, 0), 'green', 'x', lambda t: 1.1 - t * .8, 8, 6)
    blob((0, 0, .061), (.012, .02, .014), 'glow', 'x', 8); blob((0, 0, -.068), (.012, .014, .012), 'glow', 'x', 8)
    me = bpy.data.meshes.new('LiseDagger'); me.from_pydata([(p[0], -p[2], p[1]) for p in V], [], F); uv = me.uv_layers.new(name='UVMap')
    for poly, u in zip(me.polygons, UV):
        poly.use_smooth = True
        for li, c in zip(poly.loop_indices, u): uv.data[li].uv = c
    for poly in me.polygons[:64]: poly.use_smooth = False  # 刃面維持平面，稜線才銳利
    ob = bpy.data.objects.new('LiseDagger', me); bpy.context.collection.objects.link(ob); me.materials.append(bpy.data.materials['Lise_Toon'])
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'lise_dagger.glb'), export_format='GLB', use_selection=True, export_materials='NONE', export_animations=False)
    me.calc_loop_triangles(); print('RESULT dagger tris', len(me.loop_triangles)); return ob


def topology(me):
    '''如實回報拓樸：四邊面比例、分件數、非流形邊'''
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); seen = set(); parts = 0
    for v in bm.verts:
        if v.index in seen: continue
        parts += 1; stack = [v]; seen.add(v.index)
        while stack:
            for e in stack.pop().link_edges:
                for o in e.verts:
                    if o.index not in seen: seen.add(o.index); stack.append(o)
    info = dict(vertices=len(bm.verts), faces=len(bm.faces), quads=sum(len(f.verts) == 4 for f in bm.faces), shells=parts, nonManifoldEdges=sum(not e.is_manifold for e in bm.edges), looseVerts=sum(not v.link_edges for v in bm.verts)); bm.free(); return info


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = paint_texture()
    count('頭頸', build_head); count('頭髮', build_hair); count('軀幹服裝', build_body); count('披帶', build_shawl)
    for s, sd in ((1, 'L'), (-1, 'R')): count('雙臂與手', build_arm, s, sd); count('雙腿與靴', build_leg, s, sd)
    B = lambda p: (p[0], -p[2], p[1])
    me = bpy.data.meshes.new('Lise'); me.from_pydata([B(p) for p in V], [], F); uv = me.uv_layers.new(name='UVMap')
    for poly, u in zip(me.polygons, UV):
        for li, c in zip(poly.loop_indices, u): uv.data[li].uv = c
    img = bpy.data.images.load(tex); img.pack()
    for name, alpha in (('Lise_Toon', 1), ('Lise_Shawl', .99)):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
        nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1; _ = nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']) if alpha < 1 else None; m.use_backface_culling = alpha == 1; me.materials.append(m)
        if alpha < 1: m.surface_render_method = 'BLENDED'
    for poly, k in zip(me.polygons, MAT): poly.material_index = k; poly.use_smooth = True
    ob = bpy.data.objects.new('Lise', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.validate(); me.update()
    nor = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('normal', nor); nor = nor.reshape(-1, 3); vs = np.array(V)
    for name, a, b in SPAN:
        if name not in ('頭頸', '頭髮'): continue
        d = vs[a:b] - (HC + [0, -.01, -.02]); d = np.stack([d[:, 0], -d[:, 2], d[:, 1] * .8], 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
        k = np.where(vs[a:b, 1] > 1.42, .78 if name == '頭頸' else .55, 0)[:, None]; m = nor[a:b] * (1 - k) + d * k; nor[a:b] = m / np.linalg.norm(m, axis=1, keepdims=True)
    me.normals_split_custom_set_from_vertices(nor.tolist())
    arm = bpy.data.armatures.new('LiseRig'); rig = bpy.data.objects.new('LiseRig', arm); bpy.context.collection.objects.link(rig); ob.select_set(False); rig.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for n, par, x, y, z in BONES:  # 所有骨骼朝上、roll 0：匯出後靜止旋轉為零，可直接套用遊戲既有動作
        e = arm.edit_bones.new(n); e.head = B((x, y, z)); e.tail = B((x, y + .08, z)); e.roll = 0
        if par: e.parent = arm.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    groups = {n: ob.vertex_groups.new(name=n) for n, *_ in BONES}
    for i, w in enumerate(W):
        tot = sum(w.values())
        for n, v in w.items():
            if v > 1e-4: groups[n].add([i], v / tot, 'REPLACE')
    ob.parent = rig; ob.modifiers.new('Armature', 'ARMATURE').object = rig
    info = topology(me); bake(rig)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); rig.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'lise.glb'), export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_yup=True, export_def_bones=False)
    me.calc_loop_triangles(); info.update(parts=PART, tris=len(me.loop_triangles), bones=len(BONES), clips=len(json.load(open(os.path.join(HERE, 'clips.json'))))); json.dump(info, open(os.path.join(OUT, 'info.json'), 'w'), ensure_ascii=False); print('RESULT', info)
    d = dagger(); d.location = (.5, 0, .9)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'lise.blend'))
    print('RESULT KB', os.path.getsize(os.path.join(OUT, 'lise.glb')) // 1024)


main()
