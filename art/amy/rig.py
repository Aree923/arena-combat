"""艾米的綁定與匯出。通用的部分沿用 art/alder/rig.py，這裡只寫她的權重規則。
用法：先跑 amy.py，再 python3 art/amy/rig.py out/amy（讀 amy.blend，輸出 rigged.blend 與 amy.glb）
網格：body（含手槍，直接綁在右手骨）、face、veil（透明雨披）、shadow（陰影用的簡化網格）"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
import bpy, numpy as np
import rig as R
from rig import up, torso, arm_share, HIP, WRIST, MID, SLEEVE, W
from bl import V, smooth, to_bl

CHEST = ('兜帽領', '領口水滴', '領口帶')
LEG = ('大腿', '短褲_褲管', '短褲_骨盆', '過膝襪', '襪口')
RAIN, WHOLE = ('雨披', '雨披滾邊', '傘骨', '雨披水滴'), ('雨披水滴', '裙_水滴')
def chain(w, names, y, cuts, half):
    left = np.ones_like(y)
    for name, c, h in zip(names, cuts, half): k = 1-up(y, c, h); w.add(name, left*(1-k)); left = left*k
    return w.add(names[-1], left)
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('槍_'): return w.add('handR', 1)
    if name == '髮_馬尾':
        left = np.ones(n); w.add('head', up(y, 1.425, .025)); left = 1-up(y, 1.425, .025)
        for i, (c, h) in enumerate(((1.26, .06), (1.09, .07), (None, 0)), 1): k = 1-up(y, c, h) if c else np.zeros(n); w.add('twinL%d' % i, left*(1-k)*(side >= 0)).add('twinR%d' % i, left*(1-k)*(side < 0)); left = left*k
        return w
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭', '水滴髮夾', '星星髮夾'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name == '外衣': s = arm_share(x, y)*.62; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('前片', '水滴扣'): return torso(w, y)
    if name in CHEST: return w.add('chest', 1)
    if name in RAIN: s = CAPE*smooth(.07, .24, ax)*(1-smooth(1.27, 1.345, y)); return w.add('chest', 1-s).add('armL', s*(x >= 0)).add('armR', s*(x < 0))
    if name == '袖': f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name in ('喇叭袖口', '袖帶', '袖口水滴'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in ('腰帶', '腰帶星扣', '水罐', '水罐蓋'): return w.add('hips', 1)
    if name.startswith('裙_'):  # 前面跟著大腿、後面跟著後襬骨；腰部不動
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(35, 140, a); hang = 1-smooth(.83, .972, y); T = hang*front*SKIRT; tail = hang*(1-front); L = smooth(-.10, .10, x)
        return w.add('hips', 1-T-tail).add('thighL', T*L).add('thighR', T*(1-L)).add('tailL', tail*L).add('tailR', tail*(1-L))
    if name in LEG:
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name in ('靴筒', '靴帶', '鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    if name in ('靴口', '靴水滴'): return w.lr('shin', 1, x)
    if name == '髮圈': return w.add('head', 1)
    raise KeyError(f'沒有權重規則：{name}')
CAPE, SKIRT = .70, .72  # 雨披外側跟著上臂、裙子前面跟著大腿的程度
def pieces(me):
    n = len(me.vertices); root = np.arange(n); E = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    while True:
        m = np.minimum(root[E[:, 0]], root[E[:, 1]]); new = root.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == root).all(): return root
        root = new
ROOT = {}
_sides = R.sides
def sides(me, P):
    if me.name in WHOLE: ROOT[me.name] = pieces(me)
    return _sides(me, P)
def whole(name, P, side):
    """每顆水滴整顆用同一組權重，才不會被拉長"""
    if name in WHOLE: r = ROOT[name]; c = np.maximum(np.bincount(r), 1); P = np.stack([np.bincount(r, P[:, i], len(c))/c for i in range(3)], 1)[r]+V(0, .026 if name == '雨披水滴' else .020, 0)
    return weights(name, P, side)
R.sides, R.weights = sides, whole

def cast(parts, arm, count):
    import bmesh
    s = R.join(parts, 'shadow', None); s.data.materials.clear()
    for u in list(s.data.uv_layers): s.data.uv_layers.remove(u)
    for a in ('_SHADE', '_INK', '_PART', 'custom_normal'):
        if s.data.attributes.get(a): s.data.attributes.remove(s.data.attributes[a])
    bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(s.data); bm.free()
    m = s.modifiers.new('簡化', 'DECIMATE'); m.ratio = count/len(s.data.polygons); bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_move_to_index(modifier='簡化', index=0); bpy.ops.object.modifier_apply(modifier='簡化')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); s.parent = arm; s.modifiers[0].object = arm

def export(out, shadow=6000):
    arm = bpy.data.objects['艾米骨架']; sets = {'body': [], 'face': [], 'veil': []}; d = to_bl(V(-.18, .815, 0))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; o.data.name = o.name
        if c == '手槍':
            for v in o.data.vertices: v.co = [v.co[i]+d[i] for i in range(3)]
        sets['veil' if c == '披帶' else 'face' if c in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/amy.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/amy.blend'); export(sys.argv[1])
