"""Blender 建模工具。座標一律用遊戲的方向書寫（X 左、Y 上、Z 前），建立物件時才轉成 Blender 的方向。"""
import bpy, math, numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
V = lambda *a: np.array(a, float)
TAU = math.tau
norm = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
to_bl = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
to_game = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
lerp = lambda a, b, t: a+(b-a)*t
smooth = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
pc = lambda x, k, y: PchipInterpolator(x, k)(np.clip(y, x[0], x[-1]))

WARP = {}    # 集合 → 比例函式（遊戲座標的點 → 點）；建立物件時套用，造型程式不用逐一改數字
linear = lambda h: np.array([((v/255+.055)/1.055)**2.4 if v > 10 else v/255/12.92 for v in (h >> 16 & 255, h >> 8 & 255, h & 255)])
COLORS = {}  # 名稱 → sRGB
def material(name, rgb=None):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); h = COLORS[name] if rgb is None else rgb
    lin = [((v/255+.055)/1.055)**2.4 if v > 10 else v/255/12.92 for v in (h >> 16 & 255, h >> 8 & 255, h & 255)]
    m.diffuse_color = (*lin, 1); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = .8
    return m
def collection(name):
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    return c

def orient(P, F, core=None):
    """每一塊相連的面都朝外：封閉塊用體積判斷，開放布片以 core（點 → 內側參考點）判斷"""
    root = list(range(len(P)))
    def find(i):
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for f in F:
        for j in f[1:]: root[find(j)] = find(f[0])
    group = {}
    for i, f in enumerate(F): group.setdefault(find(f[0]), []).append(i)
    F = list(F)
    for ids in group.values():
        total = 0; c = P[[j for i in ids for j in F[i]]].mean(0)
        for i in ids:
            q = P[list(F[i])]; n = sum(np.cross(q[k]-q[0], q[k+1]-q[0]) for k in range(1, len(q)-1)); m = q.mean(0); total += n @ (m-(core(m) if core else c))
        if total < 0:
            for i in ids: F[i] = F[i][::-1]
    return F

ISLANDS = []  # 每次 grid 是一塊貼圖：W 展開寬度、U 各欄位置、V 各列位置（公尺）、wrap 是否頭尾相接
class Mesh:
    """累積頂點與面；最後建立成一個 Blender 物件"""
    def __init__(s): s.v, s.f, s.m, s.n, s.t, s.uv = [], [], [], 0, [], []
    def add(s, P): P = np.asarray(P, float).reshape(-1, 3); i = s.n; s.v.append(P); s.n += len(P); s.t.append(np.zeros((len(P), 3))); return i
    def tint(s, rgb): s.t[-1] = np.broadcast_to(np.asarray(rgb, float), s.t[-1].shape)  # 最後加入的那一塊的頂點色（線性）
    def face(s, f, mat=0, uv=None, isl=-1): f = tuple(int(i) for i in f); s.f.append(f); s.m.append(mat); s.uv.append((isl, dict(zip(f, uv or [(0, 0)]*len(f)))))
    def grid(s, P, wrap=False, mat=0, flip=False, ends=(False, False), usc=None):
        """P：列 × 行 × 3。mat 可為函式 (列, 行) → 材質編號。usc：各欄在貼圖上的寬度倍率"""
        P = np.asarray(P, float); R, C = P.shape[:2]; b = s.add(P); mt = mat if callable(mat) else (lambda r, c: mat)
        d = np.linalg.norm(np.roll(P, -1, 1)-P, axis=2); d = (d.max(0)+d.mean(0))/2*(1 if usc is None else np.asarray(usc)); d = d if wrap else d[:-1]; U = np.r_[0, np.cumsum(np.maximum(d, 1e-5))]; W = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1), 1e-5))]; k = len(ISLANDS); ISLANDS.append(dict(W=float(U[-1]), U=U, V=W, wrap=wrap, C=C))
        for r in range(R-1):
            for c in range(C if wrap else C-1):
                q = [b+r*C+c, b+r*C+(c+1) % C, b+(r+1)*C+(c+1) % C, b+(r+1)*C+c]; t = [(U[c], W[r]), (U[c+1], W[r]), (U[c+1], W[r+1]), (U[c], W[r+1])]; s.face(q[::-1] if flip else q, mt(r, c), t[::-1] if flip else t, k)
        for e, r in ((0, 0), (1, R-1)):
            if ends[e]:
                q = [b+r*C+c for c in range(C)]; t = [(U[c], W[r]) for c in range(C)]; g = (e == 1) != flip; s.face(q if g else q[::-1], mt(min(r, R-2), 0), t if g else t[::-1], k)
        return s
    def build(s, name, mats, coll, core=None, mirror=False, half=False, sharp=40, solid=None, ball=None, tint=False, even=True, **props):
        P = np.concatenate(s.v); F, M, T = s.f, s.m, s.uv
        if half:  # 只保留左半邊，右半邊交給鏡射修改器
            keep = P[:, 0] > -1e-6; idx = [i for i, f in enumerate(F) if all(keep[list(f)])]; F, M, T = [F[i] for i in idx], [M[i] for i in idx], [T[i] for i in idx]
            P = P.copy(); P[np.abs(P[:, 0]) < 1e-6, 0] = 0
        F = orient(P, F, core)
        if coll in WARP: P = WARP[coll](P.copy())
        me = bpy.data.meshes.new(name); me.from_pydata(to_bl(P).tolist(), [], F)
        for x in mats: me.materials.append(material(x))
        me.polygons.foreach_set('material_index', M)
        L = me.uv_layers.new(name='UVMap'); L.data.foreach_set('uv', np.array([T[i][1][j] for i, f in enumerate(F) for j in f], float).ravel()); k = me.attributes.new('isl', 'INT', 'FACE'); k.data.foreach_set('value', [t[0] for t in T])
        if tint: k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', np.concatenate(s.t).ravel())
        me.polygons.foreach_set('use_smooth', [True]*len(F))
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
        loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context='VERTS'); bm.to_mesh(me); bm.free()
        if ball:  # 法線偏向球面：明暗成大塊面，不會一束一束碎掉。ball = (球心, 比例)
            c, k = ball; n = np.array([v.vector[:] for v in me.vertex_normals]); q = norm(np.array([v.co[:] for v in me.vertices])-to_bl(np.asarray(c, float))); me.normals_split_custom_set_from_vertices(norm(n*(1-k)+q*k).tolist())
        elif sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
        o = bpy.data.objects.new(name, me); collection(coll).objects.link(o)
        if mirror or half: k = o.modifiers.new('鏡射', 'MIRROR'); k.use_axis = (True, False, False); k.use_clip = half; k.use_mirror_merge = half; k.merge_threshold = 1e-5
        if solid: k = o.modifiers.new('厚度', 'SOLIDIFY'); k.thickness = solid[0]; k.offset = solid[1]; k.use_even_offset = even; k.material_offset = solid[2] if len(solid) > 2 else 0; k.material_offset_rim = solid[3] if len(solid) > 3 else 0
        for k, v in props.items(): o[k] = v
        return o

def ring(c, u, v, ru, rp, rn=None, n=16, power=2.0, start=0.0):
    """中心 c、軸 u（寬）與 v（前）的截面；rp 為 v 正向半徑，rn 為負向"""
    a = np.linspace(0, TAU, n, endpoint=False)+start; k, s = np.cos(a), np.sin(a); e = 2/power; rn = rp if rn is None else rn
    x = np.sign(k)*np.abs(k)**e*ru; y = np.sign(s)*np.abs(s)**e; y = np.where(y > 0, y*rp, y*rn); return np.asarray(c)+x[:, None]*np.asarray(u)+y[:, None]*np.asarray(v)
def loft(sections, n=16, power=2.0):
    """水平截面：(y, 半寬, 前深, 後深, 中心 x, 中心 z)"""
    out = []
    for q in sections: y, r, f, b, x, z = (*q, 0, 0)[:6] if len(q) < 6 else q; out.append(ring((x, y, z), (1, 0, 0), (0, 0, 1), r, f, b, n, power))
    return np.array(out)[:, ::-1]  # 由下往上時面朝外
def spline(P, n, ease=None):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1)**.6)]; t = np.linspace(0, 1, n); t = ease(t) if ease else t
    c = CubicSpline(d/d[-1], P, bc_type='natural'); return c(t), norm(c(t, 1))
def tube(P, radius, out, section, n=8, ease=None, twist=0):
    """沿曲線的截面。section：[(側向, 外向)…]；radius(t) → (側向半徑, 外向半徑)；out：外向參考（向量或函式）"""
    C, T = spline(P, n, ease); t = np.linspace(0, 1, n); t = ease(t) if ease else t
    O = np.array([out(c) for c in C]) if callable(out) else np.broadcast_to(np.asarray(out, float), C.shape); O = norm(O-T*(O*T).sum(1, keepdims=True)); S = np.cross(O, T)
    if twist: a = (twist*t)[:, None] if np.isscalar(twist) else twist(t)[:, None]; O, S = O*np.cos(a)+S*np.sin(a), S*np.cos(a)-O*np.sin(a)
    r = np.array([radius(x) for x in t]); k = np.asarray(section, float)
    return C[:, None]+S[:, None]*(k[None, :, 0:1]*r[:, None, 0:1])+O[:, None]*(k[None, :, 1:2]*r[:, None, 1:2])
CIRCLE = lambda n: [(math.cos(a), math.sin(a)) for a in np.linspace(0, TAU, n, endpoint=False)]

def armature(bones, coll='骨架'):
    """依遊戲骨架建立；所有骨骼朝上、扭轉 0，匯出後靜止旋轉才會是 0"""
    d = bpy.data.armatures.new('阿爾骨架'); o = bpy.data.objects.new('阿爾骨架', d); collection(coll).objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for b in bones:
        e = d.edit_bones.new(b['name']); h = to_bl(V(*b['at'])); e.head = h; e.tail = h+V(0, 0, .08); e.roll = 0
        if b['parent']: e.parent = d.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT'); d.display_type = 'STICK'; o.show_in_front = True; return o
