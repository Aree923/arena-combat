"""多恩的綁定與匯出。通用的部分沿用 art/alder/rig.py，這裡只寫他的權重規則。
用法：先跑 dorn.py，再 python3 art/dorn/rig.py out/dorn（讀 dorn.blend，輸出 rigged.blend 與 dorn.glb）
網格：body、face、sword（大劍，掛在右手）、shadow（陰影用的簡化網格）。岩石是硬的：每一塊整塊用同一組權重，不會被拉彎。"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
import bpy, math, numpy as np
import rig as R
from rig import W, up, torso, HIP, WRIST, MID
from bl import V, smooth

C = None  # 每個頂點所屬那一塊的中心
def parts(me, P):
    root = np.arange(len(P)); E = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    while True:
        m = np.minimum(root[E[:, 0]], root[E[:, 1]]); new = root.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == root).all(): break
        root = new
    n = np.maximum(np.bincount(root), 1); return np.stack([np.bincount(root, P[:, i], minlength=len(n))/n for i in range(3)], 1)[root]
_sides = R.sides
def sides(me, P):
    global C; C = parts(me, P); return _sides(me, P)
def hem(w, x, y, z, side, front_k=.93):
    """腰布：前面跟大腿，後面交給飄動骨"""
    a = np.degrees(np.arctan2(np.abs(x), z)); front = 1-smooth(15, 165, a); hang = 1-smooth(.84, .955, y); t2, t3 = 1-up(y, .82, .07), 1-up(y, .67, .08); T = front*front_k; tail = hang*(1-front); L = smooth(-.19, .19, x)
    w.add('hips', 1-hang*T-tail)
    for s, k in (('L', L), ('R', 1-L)): w.add('thigh'+s, hang*T*k).add('tail'+s, tail*(1-t2)*k).add(f'tail{s}2', tail*t2*(1-t3)*k).add(f'tail{s}3', tail*t2*t3*k)
    return w
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); cx, cy, cz = C.T; ax = np.abs(x)
    if name == '束帶結': a, b = up(y, 1.575, .030), up(y, 1.46, .05); return w.add('head', a).add('pony1', (1-a)*b).add('pony2', (1-a)*(1-b))
    if name.startswith(('髮', 'face.', '束帶')) or name in ('頭皮', '額頭', '短鬍'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name == '皮背心': s = smooth(.11, .235, ax)*smooth(1.15, 1.34, y)*.5; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('厚領', '胸前礦脈'): return w.add('chest', 1)
    if name == '胸背岩甲': return torso(w, np.where(cy > 1.12, 1.4, cy))
    if name == '手臂': s = 1-(1-smooth(.145, .205, ax))*smooth(1.16, 1.33, y); f = up(y, 1.085, .04); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name == '上臂束帶': return w.lr('arm', 1, x)
    if name in ('岩石護臂', '護臂礦脈'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name == '岩拳': return w.lr('hand', 1, x)
    if name in ('岩肩', '肩上礦晶'): s = ROCK[0]+(ROCK[1]-ROCK[0])*smooth(1.40, 1.25, cy); return w.add('chest', 1-s).lr('arm', s, x)
    if name in ('寬腰帶', '岩石帶釦', '帶釦礦晶'): return w.add('hips', 1)
    if name == '後腰布': return hem(w, x, y, z, side)
    if name in ('前垂布', '垂布山紋'): k = (1-smooth(.82, .95, y))*.95; L = smooth(-.07, .07, x); return w.add('hips', 1-k).add('thighL', k*L).add('thighR', k*(1-L))
    if name == '岩石裙甲': k = np.where(cy < .83, .85, .6); return w.add('hips', 1-k).lr('thigh', k, x)
    if name in ('長褲', '褲腰'):
        h, k = up(y, *HIP), up(y, .49, .06); mid = smooth(-MID, MID, x) if name == '褲腰' else (side >= 0)*1.; T = (1-h)*k; S = (1-h)*(1-k)
        return w.add('hips', h).add('thighL', T*mid).add('thighR', T*(1-mid)).add('shinL', S*mid).add('shinR', S*(1-mid))
    if name in ('靴筒', '鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    if name == '岩石鞋頭': return w.lr('foot', 1, x)
    if name == '岩石脛甲': k = np.where(cy > .42, .5, 0.); return w.lr('thigh', k, x).lr('shin', 1-k, x)
    if name in ('靴口', '脛甲礦晶'): return w.lr('shin', 1, x)
    raise KeyError(f'沒有權重規則：{name}')
ROCK = (.30, .55)  # 肩上岩石跟著上臂的程度：上層、下層。全跟著手臂的話，舉劍過頭時岩峰會插進頭裡
R.sides, R.weights = sides, weights

def cast(parts, arm, count):
    """陰影用的簡化網格：只留位置與權重"""
    import bmesh
    s = R.join(parts, 'shadow', None); s.data.materials.clear()
    for u in list(s.data.uv_layers): s.data.uv_layers.remove(u)
    for a in ('_SHADE', '_INK', '_PART', 'custom_normal'):
        if s.data.attributes.get(a): s.data.attributes.remove(s.data.attributes[a])
    bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(s.data); bm.free()
    m = s.modifiers.new('簡化', 'DECIMATE'); m.ratio = count/len(s.data.polygons); bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_move_to_index(modifier='簡化', index=0); bpy.ops.object.modifier_apply(modifier='簡化')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); s.parent = arm; s.modifiers[0].object = arm


def export(out, shadow=6000):
    arm = bpy.data.objects['多恩骨架']; sets = {'body': [], 'face': [], 'sword': []}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; sets['sword' if c == '劍' else 'face' if c in ('臉', '頭髮', '身體') else 'body'].append(o)
        if c != '劍': R.rig(o, arm); continue
        n = np.zeros(len(o.data.vertices)*3); o.data.vertex_normals.foreach_get('vector', n); a = o.data.attributes.new('_INK', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', R.game(n.reshape(-1, 3)).ravel())
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm if k != 'sword' else None) for k, v in sets.items()}; cp = []
    for k in J: J[k].select_set(False)
    for k in ('body', 'face'): o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/dorn.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/dorn.blend'); export(sys.argv[1])
