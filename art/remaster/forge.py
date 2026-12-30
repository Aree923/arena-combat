"""
角色鍛造工具：以 numpy 建立平滑曲面，用 Blender（Cycles）烘焙環境遮蔽，用 skia 繪製手繪感貼圖，
最後輸出遊戲可直接讀取的 GLB。座標與遊戲相同：Y 向上、角色面向 +Z、左側為 +X，單位公尺。
"""
import json, math, struct, io
import numpy as np
import skia

TAU = math.pi * 2
V = lambda *a: np.array(a, float)
norm = lambda a: a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
lerp = lambda a, b, t: a + (b - a) * t
def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def curve(keys, n, at=None):
    """通過關鍵點的平滑曲線（單調三次，不會過衝）。keys: (k, c)；回傳 n 個取樣，依弦長參數化"""
    K = np.asarray(keys, float)
    if len(K) == 2:
        u = np.linspace(0, 1, n)[:, None]
        return K[0] * (1 - u) + K[1] * u
    d = np.linalg.norm(np.diff(K[:, :3], axis=0), axis=1)
    x = np.concatenate([[0], np.cumsum(np.maximum(d, 1e-6))]); x /= x[-1]
    h = np.diff(x)[:, None]; m = np.diff(K, axis=0) / h
    s = np.zeros_like(K); s[0], s[-1] = m[0], m[-1]
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        inner = (w1 + w2) / (w1 / m[:-1] + w2 / m[1:])
    s[1:-1] = np.where(m[:-1] * m[1:] > 0, np.nan_to_num(inner), 0)
    u = np.linspace(0, 1, n) if at is None else np.asarray(at, float)
    i = np.clip(np.searchsorted(x, u, 'right') - 1, 0, len(K) - 2)
    t = ((u - x[i]) / h[i, 0])[:, None]; H = h[i]
    return (2*t**3-3*t*t+1)*K[i] + (t**3-2*t*t+t)*H*s[i] + (-2*t**3+3*t*t)*K[i+1] + (t**3-t*t)*H*s[i+1]

def spline(keys, n):
    """Catmull-Rom：頭髮與飄帶要的是圓順的弧線"""
    K = np.asarray(keys, float)
    if len(K) < 3: return curve(K, n)
    P = np.vstack([2*K[0]-K[1], K, 2*K[-1]-K[-2]])
    u = np.linspace(0, len(K) - 1, n); i = np.minimum(u.astype(int), len(K) - 2); t = (u - i)[:, None]
    a, b, c, d = P[i], P[i+1], P[i+2], P[i+3]
    return 0.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3)

# ── 骨骼權重 ──
def blend(lower, upper, y, half):
    def f(P):
        w = smooth(y - half, y + half, P[..., 1])
        return {upper: w, lower: 1 - w}
    return f
rigid = lambda bone: (lambda P: {bone: np.ones(P.shape[:-1])})
def torso(P):
    a, b = blend('hips', 'spine', 0.98, 0.05)(P), blend('spine', 'chest', 1.12, 0.07)(P)
    low = P[..., 1] < 1.03
    return {'hips': np.where(low, a['hips'], 0), 'spine': np.where(low, a['spine'], b['spine']), 'chest': np.where(low, 0, b['chest'])}
def tail(side):
    def f(P):
        y = P[..., 1]; k = np.clip((0.97 - y) / 0.1, 0, 1)
        a, b = smooth(0.75, 0.89, y), smooth(0.61, 0.75, y)
        return {f'tail{side}': a*k, f'tail{side}2': (1-a)*b*k, f'tail{side}3': (1-a)*(1-b)*k, 'hips': 1-k}
    return f

class Part:
    """一塊以 (列, 行) 格點表示的曲面。wrap：行方向首尾相接"""
    def __init__(s, name, P, bind, paint, *, wrap=False, island=None, density=1.0, ink=1.0, flip=False, bake=True, ends=(False, False), occlude=True, s_map=None, t_map=None, normals=None, sheer=False):
        s.name, s.P, s.bind, s.paint, s.wrap = name, np.asarray(P, float), bind, paint, wrap
        s.island, s.density, s.ink, s.flip, s.bake, s.ends, s.occlude, s.sheer = island or name, density, ink, flip, bake, ends, occlude, sheer
        m, n = s.P.shape[:2]
        if wrap: s.P = np.concatenate([s.P, s.P[:, :1]], 1); n += 1
        s.S = np.broadcast_to(np.linspace(0, 1, n) if s_map is None else np.asarray(s_map), (m, n)).copy()
        s.T = np.broadcast_to((np.linspace(0, 1, m) if t_map is None else np.asarray(t_map))[:, None], (m, n)).copy()
        s.N = s._normals() if normals is None else normals
        s.inkN = s.N.copy()
    def _normals(s):
        P = s.P; m, n = P.shape[:2]
        if s.wrap: E = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1); du = E[:, 2:] - E[:, :-2]
        else: du = np.gradient(P, axis=1)
        dv = np.gradient(P, axis=0)
        # 收成一點的列沒有橫向，改用鄰列
        for a, b in ((0, 1), (-1, -2)):
            if np.linalg.norm(du[a], axis=-1).max() < 1e-6: du[a] = du[b]
        N = norm(np.cross(du, dv))
        return -N if s.flip else N
    def outward(s, center=None):
        """讓法線朝外；依體積中心判斷"""
        c = s.P.reshape(-1, 3).mean(0) if center is None else center
        if (np.einsum('ijk,ijk->ij', s.N, s.P - c)).mean() < 0: s.N, s.inkN, s.flip = -s.N, -s.inkN, not s.flip
        return s
    def triangles(s):
        m, n = s.P.shape[:2]; i, j = np.meshgrid(np.arange(m-1), np.arange(n-1), indexing='ij'); a = (i*n+j).ravel()
        b, c, d = a+1, a+n+1, a+n
        t = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        for e, row in ((s.ends[0], 0), (s.ends[1], m-1)):
            if e:
                k = np.arange(1, n-2); r = row*n
                f = np.stack([np.full_like(k, r), r+k+1, r+k], 1); t = np.concatenate([t, f if row == 0 else f[:, ::-1]])
        p = s.P.reshape(-1, 3); area = np.linalg.norm(np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]]), axis=1); t = t[area > 1e-11]
        # 以頂點法線決定正反面
        g = np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]]); q = s.N.reshape(-1, 3)[t].sum(1)
        bad = np.einsum('ij,ij->i', g, q) < 0; t[bad] = t[bad][:, ::-1]
        return t
    def size(s):
        """實際尺寸（公尺）：寬、高的平均，用來分配貼圖面積"""
        P = s.P; w = np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1); h = np.linalg.norm(np.diff(P, axis=0), axis=-1).sum(0)
        return np.percentile(w, 80), np.percentile(h, 80)

def loft(name, keys, bind, paint, *, seg=32, rows=20, power=2.0, start=-90, shape=None, **o):
    """水平截面放樣。keys: [y, 半寬, 前深, 後深, cx, cz]；start 為接縫方位（度，-90＝背後）；shape(P, a, t) 可再變形"""
    K = np.array([[k[0], k[1], k[2] if len(k) > 2 else k[1], k[3] if len(k) > 3 else (k[2] if len(k) > 2 else k[1]), k[4] if len(k) > 4 else 0, k[5] if len(k) > 5 else 0] for k in keys], float)
    d = np.concatenate([[0], np.cumsum(np.maximum(1e-4, np.linalg.norm(np.diff(K[:, :3], axis=0), axis=1)))]); d /= d[-1]
    u = np.unique(np.concatenate([np.linspace(0, 1, rows), d])) if rows > len(K) else d
    # 去掉太擠的列
    keep = [0]
    for i in range(1, len(u)):
        if u[i] in d or (u[i] - u[keep[-1]] > 0.35 / rows and not any(0 < x - u[i] < 0.35 / rows for x in d)): keep.append(i)
    u = u[keep]
    R = _pchip(d, K, u)
    a = np.radians(start) + np.linspace(0, TAU, seg, endpoint=False)
    c, s = np.cos(a), np.sin(a); e = 2 / power
    X = np.sign(c) * np.abs(c)**e; Z = np.sign(s) * np.abs(s)**e
    y, rx, f, b, cx, cz = (R[:, i:i+1] for i in range(6))
    P = np.stack([cx + X*rx, np.broadcast_to(y, (len(R), seg)), cz + np.where(Z > 0, Z*f, Z*b)], -1)
    if shape: P = shape(P, a, u)
    return Part(name, P, bind, paint, wrap=True, t_map=u, **o).outward()

def _pchip(x, K, u):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(x, K, axis=0)(u)

def strand(name, points, width, thick, out, bind, paint, *, profile=lambda t: 1 - 0*t, steps=12, seg=8, section='round', twist=0, **o):
    """沿曲線的束。section: round 橢圓 | lock 髮束（外凸內平、中央起稜）| flat 薄片 | box"""
    C = spline(points, steps); t = np.linspace(0, 1, steps)
    T = norm(np.gradient(C, axis=0)); O = np.array([out(c) for c in C]) if callable(out) else np.broadcast_to(np.asarray(out, float), C.shape)
    side = norm(np.cross(T, O)); nrm = norm(np.cross(side, T))
    if twist:
        w = twist * t[:, None]; side, nrm = side*np.cos(w) + nrm*np.sin(w), nrm*np.cos(w) - side*np.sin(w)
    a = np.linspace(0, TAU, seg, endpoint=False) + math.pi  # 由側緣開始，接縫在邊上
    u, v = np.cos(a), np.sin(a)
    if section == 'lock': v = np.where(v > 0, v * (1 - 0.0*u), v * 0.35); 
    if section == 'flat': v = np.sign(v) * np.abs(v)**0.5
    if section == 'box': k = np.maximum(np.abs(u), np.abs(v)); u, v = u/k, v/k
    w = profile(t)[:, None] * width; h = (np.minimum(1, profile(t) + 0.0)[:, None]) * thick
    P = C[:, None] + side[:, None]*(u*w)[..., None] + nrm[:, None]*(v*h)[..., None]
    s_map = 0.5 + 0.5*np.concatenate([u, u[:1]]) / max(1e-6, np.abs(u).max())
    part = Part(name, P, bind, paint, wrap=True, s_map=s_map, **{'bake': False, 'ends': (True, True), **o})
    ref = C[:, None]
    if np.einsum('ijk,ijk->', part.N, part.P - ref) < 0: part.N, part.inkN, part.flip = -part.N, -part.inkN, not part.flip
    part.center, part.side, part.up = C, side, nrm
    return part

def tube_ring(name, c, r, tube, bind, paint, plane='z', seg=28, sq=1.0, ring=8, **o):
    a = np.linspace(0, TAU, seg + 1); b = np.linspace(0, TAU, ring, endpoint=False)
    q = r + np.cos(b)[None]*tube; U, W = np.cos(a)[:, None]*q, np.sin(a)[:, None]*q*sq; H = np.broadcast_to(np.sin(b)*tube, U.shape)
    P = {'z': np.stack([U, W, H], -1), 'x': np.stack([H, W, U], -1), 'y': np.stack([U, H, W], -1)}[plane] + np.asarray(c)
    p = Part(name, P, bind, paint, wrap=True, bake=False, **o)
    C = {'z': np.stack([np.cos(a)*r, np.sin(a)*r*sq, 0*a], -1), 'x': np.stack([0*a, np.sin(a)*r*sq, np.cos(a)*r], -1), 'y': np.stack([np.cos(a)*r, 0*a, np.sin(a)*r*sq], -1)}[plane] + np.asarray(c)
    if np.einsum('ijk,ijk->', p.N, p.P - C[:, None]) < 0: p.N, p.inkN, p.flip = -p.N, -p.inkN, not p.flip
    return p

def ball(name, c, r, bind, paint, seg=14, rows=9, **o):
    r = np.broadcast_to(np.asarray(r, float), 3); e = np.linspace(math.pi/2, -math.pi/2, rows); a = np.linspace(0, TAU, seg, endpoint=False)
    P = np.stack([np.cos(e)[:, None]*np.cos(a)*r[0], np.broadcast_to(np.sin(e)[:, None]*r[1], (rows, seg)), np.cos(e)[:, None]*np.sin(a)*r[2]], -1) + np.asarray(c)
    p = Part(name, P, bind, paint, wrap=True, **{'bake': False, **o}); d = norm((p.P - np.asarray(c)) / (r*r)); p.N, p.inkN = d, d.copy(); return p

# ── 貼圖 ──
class Canvas:
    """單一零件的繪圖區。w、h 為像素；rgb 為線性工作前的 sRGB 0–1；ilm: 0 遮蔽 1 金屬 2 發光"""
    def __init__(s, w, h, size, part):
        s.w, s.h, s.size, s.part = w, h, size, part
        s.S, s.T = np.meshgrid((np.arange(w)+.5)/w, (np.arange(h)+.5)/h)
        s.rgb = np.ones((h, w, 3)); s.ao = np.ones((h, w)); s.metal = np.zeros((h, w)); s.glow = np.zeros((h, w))
        s.X, s.Y = s.S*size[0], s.T*size[1]  # 公尺
        P = part.P
        from scipy.interpolate import RegularGridInterpolator
        ts, ss = part.T[:, 0], part.S[0]
        if np.all(np.diff(ts) > 0) and np.all(np.diff(ss) > 0): s.pos = RegularGridInterpolator((ts, ss), P, bounds_error=False, fill_value=None)(np.stack([s.T, s.S], -1))
        else: s.pos = None
    def fill(s, c, mask=1.0): s.rgb = s.rgb*(1-_m(mask)) + col(c)*_m(mask); return s
    def multiply(s, c, mask): s.rgb = s.rgb*(1 - _m(mask)*(1-col(c))); return s
    def shade(s, k, mask): s.rgb = np.clip(s.rgb*(1 + k*_m(mask)), 0, 1); return s
    def ramp(s, stops, x):
        xs = [a for a, _ in stops]; cs = np.array([col(c) for _, c in stops]); s.rgb = np.stack([np.interp(x, xs, cs[:, k]) for k in range(3)], -1); return s
    def draw(s, fn, blur=0):
        """fn(canvas, paint)：以零件比例座標（s, t ∈ 0–1）繪圖，回傳遮罩"""
        surf = skia.Surface(s.w, s.h); c = surf.getCanvas(); c.clear(0xff000000); c.scale(s.w, s.h)
        p = skia.Paint(AntiAlias=True, Color=0xffffffff); fn(c, p)
        m = surf.makeImageSnapshot().toarray()[..., 0] / 255.
        if blur:
            from scipy.ndimage import gaussian_filter
            m = gaussian_filter(m, blur)
        return m
_m = lambda m: np.asarray(m, float)[..., None] if np.ndim(m) == 2 else m
def col(c):
    if isinstance(c, (tuple, list, np.ndarray)): return np.asarray(c, float)
    if isinstance(c, str): c = int(c.lstrip('#'), 16)
    return np.array([(c >> 16) & 255, (c >> 8) & 255, c & 255]) / 255.
mixc = lambda a, b, t: col(a)*(1-t) + col(b)*t

def path(points, close=True):
    """通過各點的平滑路徑；點後加 'c' 表示尖角"""
    p = skia.Path(); P = [np.array(q[:2], float) for q in points]; sharp = [len(q) > 2 for q in points]; n = len(P)
    p.moveTo(*P[0])
    for i in range(n if close else n-1):
        a, b = P[i], P[(i+1) % n]; pr, nx = P[(i-1) % n], P[(i+2) % n]
        if not close and i == 0: pr = a
        if not close and i == n-2: nx = b
        c1 = a if sharp[i] else a + (b-pr)/6; c2 = b if sharp[(i+1) % n] else b - (nx-a)/6
        p.cubicTo(*c1, *c2, *b)
    if close: p.close()
    return p

_rng = np.random.default_rng(7)
def noise(w, h, cells, seed=0):
    """平滑雜訊 0–1，cells 為 (橫, 直) 格數"""
    from scipy.ndimage import zoom
    r = np.random.default_rng(seed); g = r.random((max(2, int(cells[1]))+3, max(2, int(cells[0]))+3))
    z = zoom(g, (h/(g.shape[0]-3)+0.01, w/(g.shape[1]-3)+0.01), order=3)[:h, :w]
    if z.shape != (h, w): z = np.pad(z, ((0, h-z.shape[0]), (0, w-z.shape[1])), 'edge')
    return np.clip(z, 0, 1)

class Atlas:
    def __init__(s, size=2048, pad=6): s.size, s.pad, s.rects = size, pad, {}
    def pack(s, parts, fixed):
        """fixed: {island: (x, y, w, h)}；其餘依實際面積 × density 排入"""
        s.rects.update(fixed); need = {}
        for p in parts:
            if p.island in s.rects: continue
            w, h = p.size(); k = need.get(p.island)
            if k is None or w*h*p.density**2 > k[0]*k[1]*k[2]**2: need[p.island] = (w, h, p.density)
        lo, hi = 100, 6000
        for _ in range(26):
            mid = (lo+hi)/2
            if s._try(need, fixed, mid) is not None: lo = mid
            else: hi = mid
        s.rects.update(s._try(need, fixed, lo)); s.scale = lo
        return s
    def _try(s, need, fixed, k):
        occ = [(x-s.pad, y-s.pad, x+w+s.pad, y+h+s.pad) for x, y, w, h in fixed.values()]
        items = sorted(((max(12, math.ceil(h*d*k)), max(12, math.ceil(w*d*k)), n) for n, (w, h, d) in need.items()), reverse=True)
        out = {}; x = y = s.pad; row = 0
        for h, w, n in items:
            if w + 2*s.pad > s.size: return None
            while True:
                if x + w + s.pad > s.size: x = s.pad; y += max(row, 8) + s.pad*2; row = 0
                if y + h + s.pad > s.size: return None
                hit = [o for o in occ if x < o[2] and x+w > o[0] and y < o[3] and y+h > o[1]]
                if not hit: break
                x = int(max(o[2] for o in hit)) + s.pad
            out[n] = (x, y, w, h); x += w + s.pad*2; row = max(row, h)
        return out
    def uv(s, part):
        x, y, w, h = s.rects[part.island]
        return np.stack([(x + 0.5 + part.S*(w-1))/s.size, (y + 0.5 + part.T*(h-1))/s.size], -1)

def bake_ao(parts, atlas, size=1024, samples=48, distance=0.22):
    """以 Cycles 將環境遮蔽烘焙到貼圖座標"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    def mesh(name, parts, uv):
        pos, tri, uvs, nrm, base = [], [], [], [], 0
        for p in parts:
            pos.append(p.P.reshape(-1, 3)); tri.append(p.triangles()+base); base += p.P.shape[0]*p.P.shape[1]
            nrm.append(p.N.reshape(-1, 3))
            if uv: uvs.append(atlas.uv(p).reshape(-1, 2))
        pos, tri = np.concatenate(pos), np.concatenate(tri); me = bpy.data.meshes.new(name); me.from_pydata(pos.tolist(), [], tri.tolist())
        me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
        if uv:
            L = me.uv_layers.new(name='uv'); U = np.concatenate(uvs)[tri.ravel()].copy(); U[:, 1] = 1-U[:, 1]; L.data.foreach_set('uv', U.ravel())
        me.normals_split_custom_set_from_vertices(np.concatenate(nrm).tolist())
        o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
    seen, target, rest = set(), [], []
    for p in parts:
        if p.bake and p.island not in seen: seen.add(p.island); target.append(p)
        elif p.occlude: rest.append(p)
    T = mesh('target', target, True); mesh('rest', rest, False)
    img = bpy.data.images.new('ao', size, size, float_buffer=True); img.generated_color = (1, 1, 1, 1)
    m = bpy.data.materials.new('m'); m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; m.node_tree.nodes.active = nd; T.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = distance
    bpy.context.view_layer.objects.active = T; T.select_set(True)
    bpy.ops.object.bake(type='AO', margin=8, use_clear=False)
    a = np.empty(size*size*4, np.float32); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, 0]

def paint_atlas(parts, atlas, ao, ss=2):
    from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt
    n = atlas.size; rgb = np.zeros((n, n, 3)); ilm = np.zeros((n, n, 3)); done = set(); mask = np.zeros((n, n), bool)
    AO = zoom(ao, n/ao.shape[0], order=1) if ao is not None else np.ones((n, n))
    for p in parts:
        if p.island in done: continue
        done.add(p.island); x, y, w, h = atlas.rects[p.island]
        c = Canvas(w*ss, h*ss, p.size(), p); p.paint(c)
        down = lambda a: a.reshape(h, ss, w, ss, *a.shape[2:]).mean((1, 3))
        local = AO[y:y+h, x:x+w] if p.bake else np.ones((h, w))
        rgb[y:y+h, x:x+w] = down(c.rgb); a = np.clip(gaussian_filter(local, 1.2), 0, 1)
        ilm[y:y+h, x:x+w] = np.stack([a*down(c.ao), down(c.metal), down(c.glow)], -1); mask[y:y+h, x:x+w] = True
    i = distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return rgb[tuple(i)], ilm[tuple(i)], mask

# ── 輸出 ──
def weights_of(part, names):
    P = part.P.reshape(-1, 3); w = part.bind(P)
    M = np.zeros((len(P), len(names)))
    for b, v in w.items(): M[:, names.index(b)] += np.asarray(v).reshape(-1)
    idx = np.argsort(-M, 1)[:, :4]; W = np.take_along_axis(M, idx, 1); W[W < 1e-3] = 0; W /= W.sum(1, keepdims=True); idx[W == 0] = 0
    return idx, W

def write_glb(path, groups, images, extras):
    """groups: {名稱: 頂點資料}；直接寫出精簡 GLB（整數化座標、法線與貼圖座標）"""
    blob = bytearray(); views, acc, meshes, nodes = [], [], [], []
    def add(a, ctype, kind, normalized=False, target=None, mm=False):
        while len(blob) % 4: blob.append(0)
        b = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), **({'target': target} if target else {})}); blob.extend(b)
        d = {'bufferView': len(views)-1, 'componentType': ctype, 'count': len(a), 'type': kind}
        if normalized: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc)-1
    for name, g in groups.items():
        at = {'POSITION': add(g['position'].astype(np.float32), 5126, 'VEC3', target=34962, mm=True),
              'NORMAL': add(np.pad(np.round(g['normal']*127).astype(np.int8), ((0, 0), (0, 1))), 5120, 'VEC4', True), '_INK': add(np.concatenate([np.round(g['ink']*127), np.round(np.clip(g['line'], 0, 1)*127)[:, None]], 1).astype(np.int8), 5120, 'VEC4', True),
              'TEXCOORD_0': add(np.round(np.clip(g['uv'], 0, 1)*65535).astype(np.uint16), 5123, 'VEC2', True)}
        if 'joints' in g:
            at['JOINTS_0'] = add(g['joints'].astype(np.uint8), 5121, 'VEC4'); q = np.round(g['weights']*255).astype(int); q[:, 0] += 255-q.sum(1); at['WEIGHTS_0'] = add(q.astype(np.uint8), 5121, 'VEC4', True)
        t = g['index']; meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': add(t.ravel().astype(np.uint16 if t.max() < 65535 else np.uint32), 5123 if t.max() < 65535 else 5125, 'SCALAR', target=34963)}]}); nodes.append({'mesh': len(meshes)-1, 'name': name})
    imgs = []
    for name, data in images.items():
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)}); blob.extend(data); imgs.append({'name': name, 'bufferView': len(views)-1, 'mimeType': 'image/webp'})
    while len(blob) % 4: blob.append(0)
    js = json.dumps({'asset': {'version': '2.0', 'generator': 'arena-combat forge'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes))), 'extras': extras}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}], 'images': imgs}, ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))

def webp(rgb, quality=90):
    from PIL import Image
    f = io.BytesIO(); Image.fromarray((np.clip(rgb, 0, 1)*255+.5).astype(np.uint8)).save(f, 'WEBP', quality=quality, method=6); return f.getvalue()

def assemble(parts, atlas, names=None):
    g = {k: [] for k in ('position', 'normal', 'ink', 'line', 'uv', 'joints', 'weights', 'index')}; base = 0
    for p in parts:
        n = p.P.shape[0]*p.P.shape[1]; line = np.broadcast_to(np.asarray(p.ink, float), p.P.shape[:2]) if np.ndim(p.ink) < 2 else p.ink
        g['position'].append(p.P.reshape(-1, 3)); g['normal'].append(p.N.reshape(-1, 3)); g['ink'].append(p.inkN.reshape(-1, 3)); g['line'].append(line.reshape(-1)); g['uv'].append(atlas.uv(p).reshape(-1, 2)); g['index'].append(p.triangles()+base); base += n
        if names: j, w = weights_of(p, names); g['joints'].append(j); g['weights'].append(w)
    return {k: np.concatenate(v) for k, v in g.items() if v}
