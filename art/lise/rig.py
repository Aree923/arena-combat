"""莉絲的綁定與匯出。通用的部分沿用 art/alder/rig.py，這裡只寫她的權重規則。
用法：先跑 lise.py，再 python3 art/lise/rig.py out/lise（讀 lise.blend，輸出 rigged.blend 與 lise.glb）
網格：body（含雙匕首，直接綁在手骨上，少四次繪製）、face、veil（半透明披帶）、shadow（陰影用的簡化網格）"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
import bpy, numpy as np
import rig as R
from rig import W, up, torso, arm_share, game, HIP, WRIST, MID, SLEEVE, HEM
from bl import V, smooth, to_bl, collection

TORSO = ('上衣', '上衣_下緣', '內衣', '背縫', '胸前嵌片', '胸前葉紋', '腰封', '腰封綁帶', '領口銀葉', '領口風晶')
ARM = ('手臂', '手套上緣', '臂環', '護片_上', '護片_下', '長手套', '手')
LEG = ('長靴', '靴_金線', '靴上緣', '膝飾', '踝環', '鞋身', '鞋底', '大腿', '短褲_褲管', '短褲_滾邊', '短褲_骨盆')
VEIL = {'L': (1.25, 1.08, .89, .69), 'R': (1.25, 1.12, .97, .83)}
def chain(w, names, y, cuts, half):
    """由上往下依序交給下一節。cuts：相鄰兩節的交界高度"""
    left = np.ones_like(y)
    for name, c, h in zip(names, cuts, half): k = 1-up(y, c, h); w.add(name, left*(1-k)); left = left*k
    return w.add(names[-1], left)
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('匕首'): return w.add('handL' if x.mean() > 0 else 'handR', 1)
    if name == '髮_鬢髮': return chain(w, ('head', 'lock1', 'lock2'), y, (1.43, 1.29), (.05, .07))
    if name.startswith('披帶') and name[-1] in 'LR': s = name[-1]; return chain(w, ('chest', *(f'veil{s}{i}' for i in (1, 2, 3, 4))), y, VEIL[s], (.045, .07, .08, .08))
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in TORSO: s = arm_share(x, y)*.62*(name == '上衣'); torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('高領', '紗巾', '披帶扣'): return w.add('chest', 1)
    if name in ARM:
        f = up(y, 1.08, .045); h = 1-up(y, .874, WRIST); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f)*(1-h), x).lr('hand', s*(1-f)*h, x)
    if name == '腰結': return w.add('hips', 1)
    if name.startswith('裙片'):
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(HEM[0], 125, a); hang = 1-smooth(HEM[2], HEM[3]-.05, y); t2, t3 = 1-up(y, .82, .06), 1-up(y, .645, .08); T = front*.93; tail = hang*(1-front)
        L = smooth(-.07, .07, side)  # 每片裙葉整片用同一個左右比例；正中央那片左右各半，轉身時才不會被拉開
        w.add('hips', 1-hang*T-tail)
        for s, k in (('L', L), ('R', 1-L)): w.add('thigh'+s, hang*T*k).add('tail'+s, tail*(1-t2)*k).add(f'tail{s}2', tail*t2*(1-t3)*k).add(f'tail{s}3', tail*t2*t3*k)
        return w
    if name == '踝翅': return w.lr('shin', 1, x)
    if name in LEG:
        h, k, a = up(y, *HIP), up(y, .48, .072), up(y, .100, .038); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*a*m).add('foot'+s, (1-h)*(1-k)*(1-a)*m)
        return w.add('hips', h)
    raise KeyError(f'沒有權重規則：{name}')
def leaf_sides(me, P):
    """每片裙葉的中心偏左或偏右多少"""
    root = np.arange(len(P)); E = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    while True:
        m = np.minimum(root[E[:, 0]], root[E[:, 1]]); new = root.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == root).all(): break
        root = new
    n = np.bincount(root); return (np.bincount(root, P[:, 0])/np.maximum(n, 1))[root]
_sides = R.sides
R.sides = lambda me, P: leaf_sides(me, P) if me.name.startswith('裙片') else _sides(me, P)
R.weights = weights

def export(out, shadow=6000):
    arm = bpy.data.objects['莉絲骨架']; sets = {'body': [], 'face': [], 'veil': []}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.users_collection[0].name == '匕首']:  # 匕首複製成左右兩把，放進手裡
        b = o.copy(); b.data = o.data.copy(); o.users_collection[0].objects.link(b)
        for k, q in ((o, 1), (b, -1)):
            d = to_bl(V(.18*q, .815, 0))
            for v in k.data.vertices: v.co = [v.co[i]+d[i] for i in range(3)]
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; k = 'veil' if c == '披帶' else 'face' if c in ('臉', '頭髮', '身體') else 'body'; sets[k].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}
    cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    s = R.join(cp, 'shadow', None); s.data.materials.clear()
    for u in list(s.data.uv_layers): s.data.uv_layers.remove(u)
    for a in ('_SHADE', '_INK', '_PART'):
        if s.data.attributes.get(a): s.data.attributes.remove(s.data.attributes[a])
    import bmesh
    bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(s.data); bm.free(); s.data.attributes.get('custom_normal') and s.data.attributes.remove(s.data.attributes['custom_normal'])
    m = s.modifiers.new('簡化', 'DECIMATE'); m.ratio = shadow/len(s.data.polygons); bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_move_to_index(modifier='簡化', index=0); bpy.ops.object.modifier_apply(modifier='簡化')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); s.parent = arm; s.modifiers[0].object = arm
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/lise.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/lise.blend'); export(sys.argv[1])
