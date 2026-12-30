"""阿爾的貼圖：排版 → 烘焙（位置、法線、遮蔽）→ 上色 → 寫回 UV 與材質。由 alder.py 呼叫。
身體 1024、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。內部用兩倍解析度作畫再縮小。"""
import bpy, math, numpy as np
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from bl import ISLANDS, COLORS, linear, V, norm, smooth, lerp, pc, to_bl
SIZE, SS, PAD = 1024, 2, 3
HEAD_SET = {'臉', '頭髮', '身體'}; SKIN = lambda o: o.startswith('face.skin') or o in ('額頭', '頸')
DENSITY = dict(軍服_衣身=1.35, 軍服_胸前紅布=1.5, 軍服_立領=1.15, 火舌下襬=1.05, 袖=.92, 袖口=1.0, 長褲=.72, 褲腰=.25, 靴筒=.85, 靴口=.9, 鞋身=.9, 鞋底=.4, 左肩甲=1.1, 左肩火焰=1.15, 手=.95, 右肩章=1.0, 右肩金繩=.5, 腰帶=.9, 斜腰帶=.7, 軍服_金扣=.8, 火焰脛甲=1.0, 劍_刀身=.8, 劍_護手=.8, 劍_握把=.8, 劍_焰心=1.2, 劍_柄頭=.7, 頭皮=.22, 髮_後頸=.6, 髮_下層=.75, 頸=1.1, 額頭=1.0, 髮_瀏海=1.5, 髮_頂部=1.1)
FACE_D = dict(skin=2.0, ear=1.2, white=4.2, irisRim=2.5, iris=6.0, irisGlow=2.5, pupil=3.0, shine=2.0, lash=3.2, crease=1.5, brow=3.0, noseShade=1.5, mouth=1.2, tongue=.8, lip=2.5, lipShade=1.5)
srgb = lambda c: np.where(c > .0031308, 1.055*np.maximum(c, 1e-9)**(1/2.4)-.055, c*12.92)
hexc = lambda h: np.array([h >> 16 & 255, h >> 8 & 255, h & 255])/255
game = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)

def bake_objects():
    """套用修改器；回傳每個物件的三角形資料"""
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    todo = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)) for o in bpy.data.objects if o.type == 'MESH']
    for o, me in todo:
        o.modifiers.clear(); old = o.data; o.data = me; me.name = old.name; bpy.data.meshes.remove(old)
        n = len(me.loops); lv = np.zeros(n, int); me.loops.foreach_get('vertex_index', lv); co = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = game(co.reshape(-1, 3)); nl = np.zeros(n*3); me.corner_normals.foreach_get('vector', nl); nl = game(nl.reshape(-1, 3))
        me.calc_loop_triangles(); tl = np.zeros(len(me.loop_triangles)*3, int); me.loop_triangles.foreach_get('loops', tl); tp = np.zeros(len(me.loop_triangles), int); me.loop_triangles.foreach_get('polygon_index', tp); mi = np.zeros(len(me.polygons), int); me.polygons.foreach_get('material_index', mi)
        mats = [m.name for m in me.materials]; tint = me.attributes.get('_TINT'); t = None
        if tint: t = np.zeros(len(co)*3); tint.data.foreach_get('vector', t); t = srgb(t.reshape(-1, 3))
        out.append(dict(o=o, me=me, name=o.name, coll=o.users_collection[0].name, lv=lv, P=co[lv], N=nl, tri=tl.reshape(-1, 3), poly=tp, mat=mi, mats=mats, tint=None if t is None else t[lv]))
    return out

class Atlas:
    def __init__(s, objs, head):
        s.objs = objs; s.rect = {}; s.S = 0; size = {}; s.n = SIZE*SS
        for d in objs:
            me = d['me']; name = d['name']; lp = np.zeros(len(d['lv']), int)
            for p in me.polygons: lp[p.loop_start:p.loop_start+p.loop_total] = p.index
            d['lp'] = lp; part = name.split('.')[1] if name.startswith('face.') else None
            if part or name == '額頭':  # 臉：皮膚用圓柱展開，五官正面投影、左右共用
                Q = head(d['P']); ang = np.arctan2(Q[:, 0], Q[:, 2]+.105)
                uv = np.stack([ang*.19, Q[:, 1]], -1) if name == '額頭' or part == 'skin' else np.stack([np.abs(Q[:, 0])*1.15 if part != 'ear' else -Q[:, 2], Q[:, 1]], -1); key = np.full(len(me.polygons), 90000+(objs.index(d) if name != '額頭' else next(i for i, x in enumerate(objs) if x['name'].startswith('face.skin')))); dens = FACE_D.get(part or 'skin', 1)
                if part == 'skin':  # 下顎底面往後折，會和臉頰疊在一起：另外展開
                    n_ = np.array([p.normal[:] for p in me.polygons]); under = np.array([(n_[i][2] < -.5 and Q[lp == i][:, 1].max() < -.080) or Q[lp == i][:, 2].mean() < -.058 for i in range(len(me.polygons))]); key[under] = 95000; w_ = under[lp]; uv[w_] = np.stack([Q[w_][:, 0], -Q[w_][:, 2]], -1)
            else:
                L = me.uv_layers['UVMap']; uv = np.zeros(len(d['lv'])*2); L.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); a = np.zeros(len(me.polygons), int); me.attributes['isl'].data.foreach_get('value', a); key = a.copy(); dens = DENSITY.get(name, .9)
                for i in np.unique(a):
                    I = ISLANDS[i]
                    if not I['wrap']: continue
                    sel = a[lp] == i; pu = {}
                    for p in np.nonzero(a == i)[0]:
                        q = me.polygons[p]; u = uv[q.loop_start:q.loop_start+q.loop_total, 0]
                        if q.loop_total <= 4: pu[p] = (u.min(), u.max())
                    iv = sorted(set((round(x, 6), round(y, 6)) for x, y in pu.values() if y > x)); gap = [(iv[(k+1) % len(iv)][0]-iv[k][1]) % I['W'] for k in range(len(iv))] if iv else [0]; k = int(np.argmax(gap))
                    if gap[k] < 1e-4 or gap[k] > I['W']-1e-4: continue
                    st = iv[(k+1) % len(iv)][0]
                    for p in np.nonzero(a == i)[0]:
                        q = me.polygons[p]; r = slice(q.loop_start, q.loop_start+q.loop_total); m = uv[r, 0].min(); uv[r, 0] += (m-st+1e-7) % I['W']-m if q.loop_total <= 4 else 0
                        if q.loop_total > 4: uv[r, 0] = 0
                line = np.array([d['mats'][m] == '內襯' for m in d['mat']]); key[line] += 100000
            d['luv'] = uv; d['key'] = key
            for k in np.unique(key):
                sel = key[lp] == k; lo, hi = uv[sel].min(0), uv[sel].max(0)
                if k in size: lo = np.minimum(lo, size[k][0]); hi = np.maximum(hi, size[k][1])
                size[k] = (lo, hi, dens*(.30 if 100000 <= k or k == 95000 else 1))
        s.size = size; lo, hi = 50, 4000
        for _ in range(18):
            mid = (lo+hi)/2
            if s.pack(mid): lo = mid
            else: hi = mid
        s.pack(lo); s.S = lo
        for d in objs:
            k = d['key'][d['lp']]; R = np.array([s.rect[i] for i in np.unique(k)]); idx = np.searchsorted(np.unique(k), k); r = R[idx]; d['px'] = (r[:, :2]+(d['luv']-r[:, 2:4])*r[:, 4:5])*SS  # 像素座標（y 往下）
            uv = np.stack([d['px'][:, 0]/s.n, 1-d['px'][:, 1]/s.n], -1); me = d['me']; L = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); L.data.foreach_set('uv', uv.ravel())
    def pack(s, S):
        """天際線排版"""
        items = sorted(((math.ceil((b[1]-a[1])*S*w)+2*PAD+1, math.ceil((b[0]-a[0])*S*w)+2*PAD+1, k, a, S*w) for k, (a, b, w) in s.size.items()), key=lambda t: (-t[0], -t[1])); sky = np.zeros(SIZE, int); rect = {}
        for h, w, k, a, q in items:
            if w > SIZE: return False
            top = ndi.maximum_filter1d(sky, w, origin=-(w//2))[:SIZE-w+1]; x = int(np.argmin(top)); y = int(top[x])
            if y+h > SIZE: return False
            sky[x:x+w] = y+h; rect[k] = (x+PAD, y+PAD, a[0], a[1], q)
        s.rect = rect; return True
    def raster(s):
        n = s.n; f = {k: np.zeros((n, n, c), np.float32) for k, c in (('P', 3), ('N', 3), ('rgb', 3), ('L', 2))}; s.obj = np.full((n, n), -1, np.int16); s.mat = np.full((n, n), -1, np.int16); s.key = np.full((n, n), -1, np.int32); s.names = [m for m in COLORS]+['臉']
        for oi, d in enumerate(s.objs):
            # 左右共用時以左側為準；袖子以右側為準，才不會把左肩甲的陰影印到右袖
            T = d['tri']; C = d['P'][T].mean(1)[:, 0]; C = -C if d['name'] == '袖' else C; order = np.argsort(C >= -1e-4, kind='stable'); rgb = [hexc(COLORS.get(m, 0xffffff)) for m in d['mats']]
            for t in order:
                q = T[t]; p = d['px'][q]; x0, y0 = np.floor(p.min(0)-1).astype(int); x1, y1 = np.ceil(p.max(0)+1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); a, b, c = p; det = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
                if abs(det) < 1e-4: continue
                Y, X = np.mgrid[y0:min(y1, n), x0:min(x1, n)]+.5; w1 = ((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/det; w2 = ((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/det; w0 = 1-w1-w2; ed = .75*max(np.linalg.norm(b-a), np.linalg.norm(c-a), np.linalg.norm(c-b))/abs(det); inn = np.minimum(np.minimum(w0, w1), w2) >= -min(ed, .5)
                if not inn.any(): continue
                yy, xx = np.nonzero(inn); W = np.stack([w0, w1, w2], -1)[inn]; core = W.min(1) >= -1e-3; keep = core | (s.obj[yy+y0, xx+x0] < 0); yy, xx, W = yy[keep]+y0, xx[keep]+x0, W[keep]
                f['P'][yy, xx] = W@d['P'][q]; f['N'][yy, xx] = W@d['N'][q]; f['L'][yy, xx] = W@d['luv'][q]; m = d['mat'][d['poly'][t]]; f['rgb'][yy, xx] = W@d['tint'][q] if d['tint'] is not None else rgb[m]; s.obj[yy, xx] = oi; s.mat[yy, xx] = s.names.index(d['mats'][m]); s.key[yy, xx] = d['key'][d['poly'][t]]
        s.f = f; f['N'] = norm(f['N']); s.ok = s.obj >= 0
    def is_(s, *names): return np.isin(s.obj, [i for i, d in enumerate(s.objs) if any(d['name'] == n or d['name'].startswith(n+'.') for n in names)])
    def m_(s, *names): return np.isin(s.mat, [s.names.index(n) for n in names])
    def creases(s):
        """由模型的轉折找出線稿位置：凹折畫暗線、凸稜畫亮線。回傳兩張 0～1 的圖"""
        im = [Image.new('L', (s.n, s.n)) for _ in (0, 1)]; dr = [ImageDraw.Draw(i) for i in im]
        for d in s.objs:
            if d['coll'] in ('臉', '身體'): continue
            me = d['me']; E = {}; pn = np.zeros(len(me.polygons)*3); me.polygons.foreach_get('normal', pn); pn = game(pn.reshape(-1, 3)); pc_ = np.zeros(len(me.polygons)*3); me.polygons.foreach_get('center', pc_); pc_ = game(pc_.reshape(-1, 3)); vk = {}
            key = [vk.setdefault(tuple(np.round(p, 5)), len(vk)) for p in d['P']]
            for p in me.polygons:
                L = range(p.loop_start, p.loop_start+p.loop_total)
                if p.loop_total > 4: continue
                for i, l in enumerate(L):
                    m = p.loop_start+(i+1) % p.loop_total; a, b = key[l], key[m]
                    if a != b: E.setdefault((min(a, b), max(a, b)), []).append((p.index, l, m))
            for v in E.values():
                if len(v) != 2: continue
                (p, l, m), (q, l2, m2) = v; c = pn[p]@pn[q]; 
                A, B = d['px'][l], d['px'][m]; along = abs(A[1]-B[1]) > abs(A[0]-B[0])
                if c > .93 or (d['coll'] == '頭髮' and not along) or (d['name'] in ('袖', '長褲', '靴筒', '手', '褲腰', '軍服_衣身') and along): continue
                cave = (pc_[q]-pc_[p])@pn[p] > 0
                if d['name'] in ('袖', '長褲', '靴筒', '手', '軍服_衣身') and not cave: continue
                st = min(1, (1-c)/.45)
                for x, y in ((l, m), (l2, m2)):
                    A, B = d['px'][x], d['px'][y]
                    if np.linalg.norm(A-B) > .8: dr[0 if cave else 1].line([tuple(A), tuple(B)], fill=int(255*(.35+.65*st)), width=3 if cave else 2)
        return [np.asarray(i, np.float32)/255 for i in im]
    def light(s, tree, sun, rays=26, step=5, far=.11):
        """遮蔽（環境）與單一方向的投影。每隔幾個像素取樣，再平滑補滿"""
        from mathutils import Vector
        n = s.n; ys, xs = np.nonzero(s.ok[::step, ::step]); P = s.f['P'][ys*step, xs*step]; N = s.f['N'][ys*step, xs*step]; k = np.arange(rays)+.5; ph = k*2.399963; z = np.sqrt(1-k/rays*.96); r = np.sqrt(1-z*z); H = np.stack([r*np.cos(ph), r*np.sin(ph), z], -1); a = np.zeros(len(P), np.float32); sh = np.zeros(len(P), np.float32)
        ref = np.where(np.abs(N[:, 1:2]) < .9, V(0, 1, 0), V(1, 0, 0)); T = norm(np.cross(ref, N)); B = np.cross(N, T); O = P+N*.0022; cast = tree.ray_cast; sd = Vector(sun)
        for i in range(len(P)):
            D = H@np.stack([T[i], B[i], N[i]]); o = Vector(O[i]); h = 0.
            for q in D:
                t = cast(o, Vector(q), far)[3]
                if t is not None: h += 1-(t/far)**.6*.75
            a[i] = h/rays; sh[i] = cast(o, sd, .16)[3] is not None
        out = []
        for val in (a, sh):
            g = np.zeros((len(range(0, n, step)),)*2, np.float32); w = g.copy(); g[ys, xs] = val; w[ys, xs] = 1; I = ndi.distance_transform_edt(w == 0, return_distances=False, return_indices=True); g = g[tuple(I)]; K = s.key[::step, ::step]; b = ndi.gaussian_filter(g*w, .7)/np.maximum(ndi.gaussian_filter(w, .7), 1e-4); g = np.where(w > 0, b, g); out.append(ndi.zoom(g, step, order=1)[:n, :n])
        return out

# ── 圖樣：以公尺為單位畫在自己的小畫布上，再依位置取樣 ──
def stencil(polys, box, res=900):
    """polys：[(點列, 值)…]，依序覆蓋；box：(x0, y0, x1, y1)。回傳取樣函式"""
    x0, y0, x1, y1 = box; k = res/max(x1-x0, y1-y0); im = Image.new('L', (int((x1-x0)*k)+1, int((y1-y0)*k)+1)); d = ImageDraw.Draw(im)
    for P, v in polys: d.polygon([((x-x0)*k, (y1-y)*k) for x, y in P], fill=v)
    A = np.asarray(ndi.gaussian_filter(np.asarray(im, np.float32), .8))
    def at(x, y):
        u, w = (x-x0)*k, (y1-y)*k; o = np.zeros(np.shape(x), np.float32); q = (u >= 0) & (w >= 0) & (u < A.shape[1]-1) & (w < A.shape[0]-1); o[q] = ndi.map_coordinates(A, [w[q], u[q]], order=1); return o
    return at
def curve(P, n=14):
    """通過控制點的平滑曲線"""
    from scipy.interpolate import CubicSpline
    P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1)**.5)]; return CubicSpline(d, P)(np.linspace(0, d[-1], n*(len(P)-1)))
def tongue(x, y, h, w, bend=0.0, hook=.25):
    """單一火舌：圓底、往一側彎的尖"""
    R = [(0, 0), (.50, .16), (.42, .46), (.16+hook*.2, .72), (hook, 1)]; L = [(hook, 1), (-.08+hook*.2, .74), (-.36, .52), (-.50, .22), (0, 0)]; P = np.r_[curve(R), curve(L)]; P[:, 0] = P[:, 0]*w+bend*P[:, 1]**2; P[:, 1] *= h; return P+[x, y]
def lines(d, w): return 1-smooth(w*.5, w*.5+.0007, np.abs(d))

def over(c, m, col): m = np.clip(m, 0, 1)[..., None]; return c*(1-m)+np.asarray(col)*m
def tone(c, m, mul): m = np.clip(m, 0, 1)[..., None]; return c*(1-m*(1-np.asarray(mul)))

def strokes(c, mask, s, y, L, tint=(.50, .43, .57), k=.8):
    """布料摺痕的筆觸：兩端尖、中段粗，下緣帶一道淡亮邊。s、y 為公尺；L：[(點…), 粗細]"""
    from scipy.spatial import cKDTree
    yy, xx = np.nonzero(mask); X = np.stack([s[yy, xx], y[yy, xx]], -1); dk = np.zeros(len(X)); lt = np.zeros(len(X))
    for P, w in L:
        C = curve(P, 24); d, i = cKDTree(C).query(X, distance_upper_bound=.012); ok = np.isfinite(d); t = i[ok]/(len(C)-1); T = np.gradient(C, axis=0)[i[ok]]; q = X[ok]-C[i[ok]]; side = np.sign(T[:, 0]*q[:, 1]-T[:, 1]*q[:, 0])*np.sign(T[:, 0]+1e-9); r = w*np.sin(np.clip(t, .02, .98)*math.pi)**.8; dk[ok] = np.maximum(dk[ok], 1-smooth(r*.55, r*.55+.0009, d[ok])); lt[ok] = np.maximum(lt[ok], (side < 0)*(1-smooth(.0012, .0024, np.abs(d[ok]-r*.55-.0012)))*(r > w*.35))
    a, b = np.zeros(mask.shape), np.zeros(mask.shape); a[yy, xx] = dk; b[yy, xx] = lt*(1-dk); return over(tone(c, a*k, V(*tint)), b*.13, V(1, .90, .95))

def paint_body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64); gold, dgold, edge, ember = A.m_('金屬'), A.m_('暗金'), A.m_('刃光'), A.m_('餘燼'); metal = gold | dgold | edge; leather = A.m_('皮革', '手套', '靴子', '鞋底'); cloth = A.m_('軍服', '緋紅', '內襯', '長褲'); G = hexc(0xe0a640); Gd = hexc(0x7a4520); Gl = hexc(0xffe08c)
    lo = {k: v[0] for k, v in A.size.items()}; hi = {k: v[1] for k, v in A.size.items()}; nu = np.zeros_like(x); nv = np.zeros_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = lo[k], hi[k]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45
    # 布料：遮蔽偏冷紫、上方受光略亮，軟邊與硬邊各一半
    cool = V(.56, .48, .62); c = tone(c, cloth*(.55*occ+.45*hard), cool); c = tone(c, leather*(.6*occ+.4*hard), V(.55, .48, .55)); c = np.where(cloth[..., None] | leather[..., None], c*(1+.10*np.clip(N[..., 1:2], -1, 1)), c)
    # 軍服：背中線、公主線、後育克與側縫；背後火焰徽記
    q = A.is_('軍服_衣身'); back = q & (z < 0); front = q & (z >= 0); seam = np.zeros_like(x); pipe = np.zeros_like(x)
    yoke = y-(1.298-.10*np.maximum(0, x-.02)-.9*x**2); aa = np.arctan2(np.abs(z), x); princess = (aa-(.60+.16*smooth(1.30, 1.05, y)))*.11; seam += back*(lines(princess, .0016)*(yoke < 0)+lines(x, .0014)*(y < 1.10))+front*lines((aa-(.62+.10*smooth(1.30, 1.05, y)))*.11, .0016)+q*lines(z, .0016)*(y < 1.25); pipe += back*(lines(yoke, .0030)+.75*lines(yoke+.0075, .0014))
    c = tone(c, seam, V(.45, .40, .5)); lit = np.roll(seam, 3, 1)*(1-seam); c = over(c, lit*.16*q, V(1, .9, .95)); c = over(c, pipe, G); c = tone(c, back*lines(yoke-.0028, .0014)*.8, V(.4, .35, .4))
    A_ = lambda R, L: np.r_[curve(R), curve(L)]
    main = A_([(0, 1.142), (.023, 1.150), (.031, 1.176), (.022, 1.203), (.012, 1.226), (.0, 1.284)], [(0, 1.284), (-.02, 1.25), (-.02, 1.16), (0, 1.142)]); core = A_([(0, 1.156), (.0125, 1.163), (.0145, 1.180), (.006, 1.200), (0, 1.226)], [(0, 1.226), (-.01, 1.19), (0, 1.156)]); heart = A_([(0, 1.160), (.0075, 1.166), (.0080, 1.178), (.0, 1.200)], [(0, 1.200), (-.006, 1.18), (0, 1.160)])
    t1 = A_([(.026, 1.137), (.050, 1.143), (.058, 1.168), (.049, 1.192), (.056, 1.232)], [(.056, 1.232), (.036, 1.205), (.036, 1.178), (.038, 1.158), (.026, 1.137)]); t2 = A_([(.050, 1.131), (.072, 1.137), (.080, 1.156), (.076, 1.172), (.086, 1.197)], [(.086, 1.197), (.066, 1.182), (.063, 1.160), (.060, 1.146), (.050, 1.131)])
    s1 = A_([(.040, 1.226), (.0435, 1.234), (.040, 1.250)], [(.040, 1.250), (.0355, 1.236), (.040, 1.226)]); s2 = A_([(.071, 1.200), (.074, 1.206), (.0715, 1.218)], [(.0715, 1.218), (.0675, 1.207), (.071, 1.200)]); low = A_([(0, 1.121), (.012, 1.127), (0, 1.136)], [(0, 1.136), (-.01, 1.127), (0, 1.121)])
    F = [(main, 255), (core, 0), (heart, 140)]; side = [(t1, 255), (t2, 255), (s1, 255), (s2, 255)]; hole = []; base = [(low, 255)]
    em = stencil(side+F+hole+base, (-.02, 1.11, .11, 1.30)); e = em(x, y)*back/255; full = smooth(.75, .95, e); mid = smooth(.3, .5, e)*(1-smooth(.62, .8, e)); ring = np.clip(ndi.gaussian_filter(np.where(back, smooth(.4, .6, e), 0), 2.2)*2.2, 0, 1); c = tone(c, ring*(1-full)*(1-mid)*.9, V(.45, .35, .4)); t = smooth(1.12, 1.28, y)[..., None]; c = np.where(full[..., None] > 0, over(c, full, (Gd*.25+G*.75)*(1-t)+Gl*t), c); c = over(c, mid, hexc(0xe2571f))
    # 胸前紅布：下緣火焰、內側細金線
    q = A.is_('軍服_胸前紅布') & A.m_('緋紅'); c = tone(c, q*smooth(1.17, 1.04, y)*.35, V(.62, .42, .55)); e = stencil([(tongue(.0155, 1.056, .040, .012, .004, .35), 255), (tongue(0, 1.054, .078, .026, 0, 0), 255), (tongue(0, 1.061, .040, .012, 0, 0), 0)], (-.01, 1.04, .06, 1.16))(x, y)/255*q; c = tone(c, np.clip(ndi.gaussian_filter(e, 2)*2, 0, 1)*(1-e)*.7, V(.5, .35, .4)); c = over(c, smooth(.4, .6, e), G)
    # 立領：領尖一道火舌
    q = A.is_('軍服_立領') & A.m_('軍服'); e = stencil([(tongue(.0, 0, .036, .017, .004, .3), 255)], (-.02, -.01, .03, .05))(np.where(q, .056-x, 9), np.where(q, y-1.386, 9))/255*(z > 0); c = over(c, smooth(.4, .6, e)*q, G)
    # 下襬：平行於下緣的金線、每片一道火舌、褶線
    q = A.is_('火舌下襬') & A.m_('軍服')
    if q.any():
        k = np.bincount(A.key[q]).argmax(); I = ISLANDS[k % 100000]; Lx, Ly = L[..., 0], L[..., 1]; H = I['V'][-1]; hem = I['V'][-2]; w = q & (A.key == k); c = over(c, w*lines(Ly-(hem-.0085), .0022), G); c = tone(c, w*smooth(hem-.10, hem, Ly)*.28, V(.72, .42, .55)); c = tone(c, w*smooth(.05, 0, Ly)*.6, cool)
        for j in range(5):
            u0 = I['U'][j*6+2]; wd = I['U'][j*6+4]-I['U'][j*6+1]; e = stencil([(tongue(0, 0, .062, .026, .006, .22), 255)], (-.035, -.005, .04, .08), 600)(np.where(w, Lx-u0, 9), np.where(w, (hem-.022)-Ly, 9))/255; c = over(c, smooth(.4, .6, e)*w, G)
            s0 = I['U'][min(j*6+4, len(I['U'])-1)]; c = tone(c, w*(Lx > s0-.030)*(Lx < s0)*smooth(s0-.030, s0, Lx)*smooth(.03, .12, Ly)*.0, cool)
            nx = I['U'][(j+1)*6] if j < 4 else 9; c = tone(c, w*smooth(nx+.034, nx+.004, Lx)*(Lx >= nx-.001)*smooth(.03, .10, Ly)*.75, V(.50, .42, .58))  # 前一片壓住的陰影
    # 袖：外側縫線與肘部摺痕；袖口：金線與兩顆釦
    q = A.is_('袖'); arm = np.interp(-y, [-1.31, -1.08, -.86], [.150, .170, .180]); c = tone(c, q*lines(z+.012, .0016)*(x > arm)*(y < 1.22), V(.45, .40, .5))
    q = A.is_('袖口') & A.m_('緋紅'); c = over(c, q*lines(y-.8925, .0022), G); c = tone(c, q*smooth(.915, .945, y)*.35, V(.6, .4, .5))
    for yy in (.905, .926): r = np.hypot(y-yy, z-.030); on = q & (x > .18); c = tone(c, on*(1-smooth(.0072, .0080, r)), V(.35, .2, .25)); c = over(c, on*(1-smooth(.0058, .0066, r)), G); c = over(c, on*(1-smooth(.0016, .0024, np.hypot(y-yy-.002, z-.032))), Gl)
    q = A.is_('袖'); s_ = np.arctan2(z, x-arm)*.046  # 0 為外側，正值往前
    c = strokes(c, q, s_, y, [([(-.02, 1.128), (.02, 1.112), (.060, 1.118)], .0060), ([(.072, 1.098), (.035, 1.086), (-.012, 1.092)], .0070), ([(-.03, 1.070), (.012, 1.058), (.055, 1.068)], .0055), ([(.085, 1.128), (.110, 1.112), (.135, 1.118)], .005), ([(-.05, 1.100), (-.085, 1.086), (-.12, 1.094)], .006), ([(.018, 1.232), (.034, 1.205), (.042, 1.170)], .0050), ([(.075, 1.245), (.082, 1.210), (.070, 1.176)], .0055), ([(-.04, 1.225), (-.052, 1.195), (-.046, 1.165)], .005), ([(.0, .992), (.03, .982), (.066, .990)], .0045), ([(-.02, .975), (-.055, .968), (-.09, .976)], .0045)])
    q = A.is_('軍服_衣身'); s_ = np.sign(z)*0+aa*.115; c = strokes(c, q & (z > 0), s_, y, [([(.02, 1.118), (.045, 1.104), (.075, 1.108)], .0055), ([(.012, 1.088), (.05, 1.076), (.082, 1.084)], .006), ([(.03, 1.060), (.06, 1.054), (.085, 1.058)], .0045), ([(.028, 1.262), (.050, 1.225), (.088, 1.200)], .0055), ([(.022, 1.236), (.040, 1.205), (.066, 1.180)], .004)]); c = strokes(c, q & (z < 0), s_, y, [([(.012, 1.104), (.045, 1.090), (.088, 1.098)], .006), ([(.010, 1.076), (.04, 1.066), (.074, 1.072)], .0055), ([(.010, 1.265), (.028, 1.225), (.036, 1.180)], .005)])
    # 長褲：側邊紅金制服線；皺褶的筆觸
    q = A.is_('長褲'); lx = .0815+np.maximum(0, .86-y)*.008; a = np.arctan2(z, x-lx); s = np.abs(a)*.055; s_ = a*.058; c = strokes(c, q, s_, y, [([(.03, .548), (.075, .536), (.115, .546)], .006), ([(.125, .520), (.085, .512), (.04, .520)], .0055), ([(-.03, .532), (-.075, .518), (-.125, .528)], .0075), ([(-.12, .500), (-.08, .490), (-.03, .500)], .007), ([(.03, .800), (.075, .772), (.130, .760)], .007), ([(.05, .770), (.095, .745), (.140, .735)], .006), ([(.04, .720), (.07, .665), (.075, .610)], .0055), ([(-.05, .740), (-.085, .690), (-.082, .620)], .006)], k=.75); on = q & (x > lx); c = over(c, on*(1-smooth(.0098, .0108, s)), G*.92); c = over(c, on*(1-smooth(.0072, .0082, s)), hexc(0x9c1d28)); c = tone(c, q*smooth(.74, .86, y)*.35, cool)
    q = A.is_('靴筒'); c = strokes(c, q, np.arctan2(z, x-lx)*.045, y, [([(.02, .158), (.06, .150), (.10, .157)], .0045), ([(-.01, .142), (-.05, .134), (-.10, .142)], .005), ([(.03, .235), (.06, .226), (.09, .232)], .004), ([(-.03, .252), (-.07, .240), (-.11, .250)], .005)], k=.7)
    # 靴：前中縫、脛骨的長條反光、靴帶壓痕
    q = A.is_('靴筒'); a = np.arctan2(z, x-lx); c = over(c, q*smooth(.14, .10, np.abs(a-1.05))*smooth(.17, .22, y)*(1-smooth(.36, .41, y))*.30, hexc(0x8a6468)); c = tone(c, q*lines(np.abs(a-1.5708)*.045, .0018), V(.5, .42, .45))
    q = A.is_('鞋身') & A.m_('靴子'); c = over(c, q*smooth(.55, .85, N[..., 1])*.22, hexc(0x8a6468)); c = tone(c, q*smooth(.045, .02, y)*.7, V(.5, .42, .45))
    # 皮帶：兩側車線、上緣受光
    q = A.is_('腰帶', '斜腰帶') & A.m_('皮革')
    if q.any():
        for k in np.unique(A.key[q]):
            I = ISLANDS[k % 100000]; vv = I['V']; w = A.key == k; r0, r1 = (vv[2], vv[3]) if len(vv) > 4 else (vv[1], vv[2]); dash = (np.mod(L[..., 0], .0085) < .0052); c = over(c, w*dash*(lines(L[..., 1]-r0-.0045, .0013)+lines(L[..., 1]-r1+.0045, .0013)), hexc(0xb98a5a)); c = over(c, w*smooth(r1-.004, r1-.002, L[..., 1])*.25, hexc(0xb07a5a))
    q = A.is_('靴帶') & A.m_('皮革'); c = over(c, q*(np.mod(np.arctan2(z, x-lx)*.045, .008) < .0045)*(vex < .1)*lines(np.mod(nv*3, 1)-.5, .10)*.0, hexc(0xb98a5a))
    # 手套：手背縫線
    q = A.is_('手'); c = over(c, q*smooth(.25, .75, N[..., 1])*.20, hexc(0x6a565e))
    # 金屬：底部深、尖端亮，稜線打亮、凹處加深；反光帶為硬邊
    lit = N@norm(V(.35, .75, .55)); m3 = metal[..., None]; c = np.where(m3, c*(1+.10*smooth(.45, .5, lit)-.14*smooth(.05, 0, lit))[..., None], c); c = tone(c, metal*(.5*occ+.5*hard), V(.66, .46, .44))
    q = A.is_('左肩火焰') & gold; t = smooth(0, .85, nv); c = np.where(q[..., None], c*(1-.22*(1-t))[..., None]*np.stack([np.ones_like(t), .88+.12*t, .75+.25*t], -1), c); c = over(c, q*smooth(.55, 1, nv)*.60, Gl); c = over(c, q*smooth(.30, 0, nv)*.5, hexc(0xc4581c))
    q = A.is_('火焰脛甲'); c = over(c, q*smooth(.35, 0, nv)*.35, hexc(0x7a4318)); c = over(c, q*smooth(.7, 1, nv)*.35, G)
    q = A.is_('左肩甲') & gold; rim = np.zeros_like(x)
    c = over(c, metal*vex*.65, Gl); c = tone(c, metal*cave*.7, V(.50, .32, .30)); c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*.55, V(.55, .46, .60)); c = over(c, cloth*vex*.10, V(1, .92, .95)); c = over(c, leather*vex*.22, hexc(0xa87f78))
    # 餘燼與寶石：中心亮黃、外圈深橘
    q = ember & ~A.is_('劍_刀身'); d = ndi.distance_transform_edt(q)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[q]): w = (A.key == k) & q; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(q[..., None], (hexc(0xe0461a)*(1-smooth(.05, .45, r))[..., None]+hexc(0xff7a22)*smooth(.05, .45, r)[..., None]), c); c = over(c, q*smooth(.5, .9, r)*.85, hexc(0xffc84a))
    q = ember & A.is_('劍_刀身'); r = z; c = np.where(q[..., None], lerp(hexc(0xff6a1e), hexc(0xffb03a), smooth(.9, .12, r)[..., None]), c); c = over(c, q*smooth(.0065, .001, np.abs(P[..., 1]))*.8, hexc(0xffe58a)); q = edge; c = over(c, q*smooth(.55, .8, np.abs(P[..., 1])/np.interp(z, [.118, .19, .235, .34, .84, 1.03, 1.10], [.030, .044, .034, .0345, .031, .017, .001]))*.5, hexc(0xfff4cf))
    # 材質交界的墨線：讓飾邊和布料分開
    ink = np.zeros_like(x)
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (np.abs(k-A.key) % 100000 == 0) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.85*(~ember), V(.34, .22, .26))
    # 遮罩
    M = np.zeros(c.shape); M[..., 0] = .5-.32*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; gl = ember.astype(float); M[..., 1] = gl; gold_ink = np.clip(1-np.abs(c-G).sum(-1)*2.2, 0, 1)*cloth; M[..., 2] = np.where(metal, 1, np.where(leather, .15, gold_ink*.8)); M[..., 1] = np.maximum(M[..., 1], mid*.6)
    return np.clip(c, 0, 1), np.clip(M, 0, 1)

def paint_head(A, ao, sh, cave, vex, head):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2)
    # 皮膚：統一底色 → 瀏海與下巴的投影 → 淡血色 → 眼皮
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe1cd), c); s = ndi.gaussian_filter(sh, 1.5); s = smooth(.42, .58, s); c = tone(c, np.where(face, smooth(-.030, .012, y)*s*.75, A.is_('頸')*s*.8), V(.965, .80, .775)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .74, .70))
    c = tone(c, face*g(.060, -.052, .026, .013)*.55, V(1, .86, .83)); c = tone(c, face*g(0, -.057, .009, .007)*.55, V(1, .86, .82)); c = tone(c, face*g(0, -.128, .022, .012)*.35, V(1, .90, .87)); c = tone(c, face*g(0, -.0985, .011, .0035)*.55, V(.97, .82, .79))
    ex, ey = .0545, -.0165; r = np.hypot((x-ex)/.036, (y-ey)/.0205); lid = smooth(1.42, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.60, V(.975, .80, .76)); c = tone(c, face*smooth(1.30, .95, r)*smooth(-.004, -.014, y-ey)*.30, V(1, .84, .80)); c = tone(c, face*g(.024, -.018, .006, .010)*.35, V(.97, .82, .78)); c = tone(c, face*g(.0065, -.044, .0035, .016)*.0, V(.97, .85, .82)); c = over(c, face*g(0, -.049, .0022, .0045)*.7, V(1, .96, .92))
    # 眼白帶藍、上緣是眼皮的影子
    q = A.is_('face.white'); top = ey+.0165-.55*((x-ex)/.036)**2*.012; c = np.where(q[..., None], hexc(0xf1f4fb), c); c = over(c, q*smooth(-.013, -.007, y-top), hexc(0xaab2cf)); c = over(c, q*smooth(.024, .034, np.abs(x-ex))*.45, hexc(0xe9c3c0))
    # 虹膜：上深下亮、放射紋、底部月牙光、外圈深色
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .25, .5, .74, 1], [k[i] for k in map(hexc, (0xffd56a, 0xf7a53a, 0xcf5f1c, 0x6a200f, 0x2c0b0a))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.30*smooth(.75, .3, t), hexc(0xffe59a)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.52, .30, .28)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.8, hexc(0xfff0b0))
    # 睫毛、眉毛：尾端帶紅
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x1d0c10), hexc(0x5a1a1c), smooth(.066, .092, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x8a1a22), hexc(0xb8292c), smooth(.03, .08, x)[..., None]), c)
    # 頭髮：根深尾淺（頂點色）＋遮蔽＋髮絲＋斷續光澤
    lo = {k: v[0] for k, v in A.size.items()}; occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.60*occ+.28*hs), V(.60, .34, .46)); rng = np.random.default_rng(3); fine = np.zeros_like(x); light = np.zeros_like(x); jag = np.zeros_like(x); outer = A.is_('髮_頂部', '髮_瀏海', '髮_中層', '髮_鬢角', '髮_下層')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f = np.zeros(len(u)); l = np.zeros(len(u)); sc = I['W']; m = max(3, int(sc/.014))
        for _ in range(m):
            u0, a, b = rng.uniform(.04, .82), rng.uniform(.0, .45), rng.uniform(.6, 1.05); dr = rng.normal(0, .05); wd = rng.uniform(.0007, .0015)/sc; pos = u0+dr*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); s_ = (1-smooth(wd*.5, wd*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .62: f = np.maximum(f, s_)
            else: l = np.maximum(l, s_)
        fine[w] = f; light[w] = l; n = max(6, int(sc/.0062)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hW = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.005; A.f['rgb'][w, 0] = hW
    c = tone(c, hair*fine*.55, V(.62, .36, .42)); c = over(c, hair*light*.30, hexc(0xff7a62)); c = tone(c, hair*cave*.4, V(.55, .30, .38)); c = over(c, hair*vex*.13, hexc(0xff8a70))
    W_ = A.f['rgb'][..., 0]; vis = outer*(1-smooth(.22, .48, ao)); dy = y-(.074-.022*(z < 0)+jag); up, dn = .003+.012*W_, .003+.024*W_; d = np.where(dy > 0, dy/up, -dy/dn)  # 上短下長的尖條，斷續排成一圈
    c = over(c, (1-smooth(.75, 1, d))*vis*smooth(.10, .16, W_)*.62, hexc(0xf9705a)); c = over(c, (1-smooth(.30, .55, d))*vis*smooth(.38, .48, W_)*.55, hexc(0xffc0a6))
    return np.clip(c, 0, 1)

def finish(img, ok, size):
    """空白處往外補色（縮小時邊緣才不會滲出底色），再縮到輸出尺寸"""
    I = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True); a = img[tuple(I)]; k = a.shape[0]//size; a = a.reshape(size, k, size, k, -1).mean((1, 3)); return Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8))

def tex_material(name, png, rough=.85, mask=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(png); t.image.pack(); nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    if mask:  # 遮罩的 B 是金屬，剛好是 glTF 金屬貼圖的位置；遊戲由這裡取得整張遮罩
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(mask); t.image.colorspace_settings.name = 'Non-Color'; t.image.pack(); q = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], q.inputs['Color']); nt.links.new(q.outputs['Blue'], b.inputs['Metallic']); nt.links.new(q.outputs['Green'], b.inputs['Roughness'])
    return m

def run(out, HEAD, LIFT, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct  # 回到臉部產生器的座標
    VV = []; F = []; n = 0
    for d in objs:
        if d['coll'] == '劍': continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60)); info = {}
    for key, sel in (('body', lambda c: c not in HEAD_SET), ('head', lambda c: c in HEAD_SET)):
        A = Atlas([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun); info[key] = (A.S, float(A.ok.mean()))
        if key == 'body': col, mask = paint_body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/alder_mask.png', optimize=True)
        else: col = paint_head(A, ao, sh, cave, vex, head)
        finish(col, A.ok, SIZE).save(f'{out}/alder_{key}.png', optimize=True); m = tex_material({'body': '阿爾_身體', 'head': '阿爾_頭'}[key], f'{out}/alder_{key}.png', mask=f'{out}/alder_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'貼圖 {key}：每公尺 {A.S:.0f} 像素（密度 1），使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
