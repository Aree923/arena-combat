"""綁定與匯出。權重一律由位置計算（遊戲座標、公尺），左右自動對稱；每個頂點最多 4 根骨骼，總和為 1。由 alder.py 在上色後呼叫。"""
import bpy, numpy as np
from bl import V, norm, smooth, lerp, to_bl, collection
# 過渡區寬度（公尺、度）。太窄時少數幾條邊會被拉到 3 倍；這組讓全部動作不超過 2 倍，六項穿模也合格
HIP, WRIST, MID = (.83, .095), .036, .05  # 骨盆→大腿（中心、半寬）；前臂→手；褲襠左右交界
SHOULDER, EPAULET, SLEEVE = (.045, .195, 1.15, 1.35), (.045, .190), (.060, .170, 1.13, 1.31)  # 胸→上臂：x 起迄、y 起迄
HEM = (12, 180, .84, 1.07)  # 下襬：大腿→燕尾的角度起迄、腰→下垂的高度起迄
SHADE = {'skin': 1.0, 'hair': .5}
NO_INK = lambda n: n in ('頭皮', '額頭', '掌心') or (n.startswith('face.') and not n.startswith(('face.skin', 'face.ear')))
game = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
up = lambda y, c, h: smooth(c-h, c+h, y)  # 低於過渡區為 0，高於為 1

class W:
    """一批頂點的權重：骨骼名稱 → 陣列"""
    def __init__(s, n, side): s.n = n; s.w = {}; s.side = side
    def add(s, bone, v): s.w[bone] = s.w.get(bone, 0)+np.broadcast_to(np.asarray(v, float), (s.n,)); return s
    def lr(s, bone, v, x):
        """左右成對的骨骼；依 x 的正負分到 L 或 R"""
        a, b = (bone, '') if bone[-1] not in '23' else (bone[:-1], bone[-1]); s.add(a+'L'+b, np.where(s.side >= 0, v, 0)); return s.add(a+'R'+b, np.where(s.side < 0, v, 0))
    def pack(s, k=4):
        N = [n for n in s.w]; A = np.stack([np.clip(s.w[n], 0, None) for n in N], 1); drop = np.argsort(-A, 1)[:, k:]; np.put_along_axis(A, drop, 0, 1); A[A < .004] = 0; return N, A/A.sum(1, keepdims=True)

def torso(w, y, k=1):
    """骨盆 → 腰 → 胸。腰線比舊模型高 4 公分，過渡區跟著上移"""
    a, b = up(y, 1.075, .050), up(y, 1.165, .065); return w.add('hips', k*(1-a)).add('spine', k*a*(1-b)).add('chest', k*a*b)
def arm_share(x, y): return smooth(SHOULDER[0], SHOULDER[1], np.abs(x))*smooth(SHOULDER[2], SHOULDER[3], y)  # 肩頭由胸口漸變到上臂
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('髮') or name in ('頭皮', '額頭') or name.startswith('face.'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in ('軍服_衣身',):
        s = arm_share(x, y)*.62; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('軍服_胸前紅布', '軍服_金扣'): return torso(w, y)
    if name == '軍服_立領': return w.add('chest', 1)
    if name in ('右肩章', '右肩金繩'): s = smooth(EPAULET[0], EPAULET[1], ax) if name == '右肩章' else arm_share(x, y); return w.add('chest', 1-s).lr('arm', s, x)
    if name in ('左肩甲', '左肩火焰'): return w.add('armL', 1)
    if name == '袖':
        f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name == '袖口': return w.lr('fore', 1, x)
    if name in ('手', '手背金片'):
        h = 1-up(y, .874, WRIST) if name == '手' else np.ones(n); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in ('腰帶', '斜腰帶', '火焰陣釦'): return w.add('hips', 1)
    if name == '火舌下襬':
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(HEM[0], HEM[1], a); hang = 1-smooth(HEM[2], HEM[3], y)  # 0 在腰、1 往下
        t2, t3 = 1-up(y, .82, .07), 1-up(y, .68, .07); T = front*.93; tail = hang*(1-front)
        w.add('hips', 1-hang*T-tail).lr('thigh', hang*T, x); return w.lr('tail', tail*(1-t2), x).lr('tail2', tail*t2*(1-t3), x).lr('tail3', tail*t2*t3, x)
    if name in ('長褲', '褲腰'):
        h, k = up(y, *HIP), up(y, .48, .055); mid = smooth(-MID, MID, x) if name == '褲腰' else (side >= 0)*1.; T = (1-h)*k; S = (1-h)*(1-k)
        return w.add('hips', h).add('thighL', T*mid).add('thighR', T*(1-mid)).add('shinL', S*mid).add('shinR', S*(1-mid))
    if name in ('靴筒', '靴帶', '鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    if name in ('靴口', '火焰脛甲', '脛甲寶石'): return w.lr('shin', 1, x)
    raise KeyError(f'沒有權重規則：{name}')

def sides(me, P):
    """每個頂點屬於左或右：看它所在的那一塊整體偏哪邊。中線附近的頂點才不會分到另一條腿"""
    root = np.arange(len(P)); E = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    while True:
        m = np.minimum(root[E[:, 0]], root[E[:, 1]]); new = root.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == root).all(): break
        root = new
    out = P[:, 0].copy()
    for r in np.unique(root):
        q = root == r; m = P[q, 0].mean()
        if abs(m) > .015: out[q] = m
    return out

def rig(o, arm):
    me = o.data; P = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', P); P = game(P.reshape(-1, 3)); N, A = weights(o.name, P, sides(me, P)).pack()
    for j, b in enumerate(N):
        g = o.vertex_groups.new(name=b); a = np.round(A[:, j], 4)
        for v in np.unique(a[a > 0]): g.add(np.nonzero(a == v)[0].tolist(), float(v), 'REPLACE')
    skin = o.name.startswith('face.') or o.name in ('額頭', '頸'); hair = o.name.startswith('髮') or o.name == '頭皮'
    k = me.attributes.new('_SHADE', 'FLOAT', 'POINT'); k.data.foreach_set('value', [SHADE['skin'] if skin else SHADE['hair'] if hair else 0.]*len(P))
    n = np.zeros(len(P)*3); me.vertex_normals.foreach_get('vector', n); k = me.attributes.new('_INK', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', n*0 if NO_INK(o.name) else game(n.reshape(-1, 3)).ravel())  # 描邊方向；0 表示不描邊
    if o.users_collection[0].name in ('臉', '頭髮', '身體'):
        if not me.attributes.get('_PART'): me.attributes.new('_PART', 'FLOAT', 'POINT')
    else: me.attributes.remove(me.attributes['_SHADE'])  # 身體用遮罩貼圖分區，不需要標記
    return A

def join(objs, name, arm):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    if arm: o.parent = arm; m = o.modifiers.new('骨架', 'ARMATURE'); m.object = arm
    return o

def run(out, shadow=6000):
    if bpy.data.filepath != f'{out}/painted.blend': bpy.ops.wm.save_as_mainfile(filepath=f'{out}/painted.blend', copy=True)
    arm = bpy.data.objects['阿爾骨架']; sets = {'body': [], 'face': [], 'sword': []}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; k = 'sword' if c == '劍' else 'face' if c in ('臉', '頭髮', '身體') else 'body'; sets[k].append(o)
        if k != 'sword': rig(o, arm)
        else: n = np.zeros(len(o.data.vertices)*3); o.data.vertex_normals.foreach_get('vector', n); a = o.data.attributes.new('_INK', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', game(n.reshape(-1, 3)).ravel())
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/alder.blend', compress=True)  # 原始檔保留各個零件，已綁好骨架
    J = {k: join(v, k, arm if k != 'sword' else None) for k, v in sets.items()}
    # 陰影用的簡化網格：只留位置與權重
    for k in ('body', 'face'): J[k].select_set(False)
    cp = []
    for k in ('body', 'face'):
        o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    s = join(cp, 'shadow', None); s.data.materials.clear()
    for u in list(s.data.uv_layers): s.data.uv_layers.remove(u)
    for a in ('_SHADE', '_INK', '_PART'):
        if s.data.attributes.get(a): s.data.attributes.remove(s.data.attributes[a])
    import bmesh
    bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(s.data); bm.free(); s.data.attributes.get('custom_normal') and s.data.attributes.remove(s.data.attributes['custom_normal'])
    m = s.modifiers.new('簡化', 'DECIMATE'); m.ratio = shadow/len(s.data.polygons); bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_move_to_index(modifier='簡化', index=0); bpy.ops.object.modifier_apply(modifier='簡化')
    # 減面後重新限制每點 4 根骨骼
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); s.parent = arm; s.modifiers[0].object = arm
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/alder.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__':  # 只重做綁定：python3 rig.py <輸出資料夾>
    import sys; bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/painted.blend'); run(sys.argv[1])
