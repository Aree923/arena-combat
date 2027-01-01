"""伊森的綁定與匯出。通用的部分沿用 art/alder/rig.py，這裡只寫他的權重規則。
用法：先跑 ethan.py，再 python3 art/ethan/rig.py out/ethan（讀 ethan.blend，輸出 rigged.blend 與 ethan.glb）
網格：body（含弓與箭：弓綁在左手骨，弓臂、弦、箭各有骨骼）、face、shadow（陰影用的簡化網格）"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../alder'))
import bpy, math, numpy as np
import rig as R
from rig import W, up, torso, arm_share, game, HIP, WRIST, MID, SLEEVE
from bl import V, smooth, to_bl

TORSO = ('外衣', '左襟', '斜背帶', '閃電滾邊', '銀扣')
CHEST = ('立領', '內搭領', '羽披扣')
BOW, TILT, GRIP = {}, math.radians(20), V(.18, .815, 0)  # 和 src/animation/bowBones.js 相同
def chain(w, names, y, cuts, half):
    """由上往下依序交給下一節。cuts：相鄰兩節的交界高度"""
    left = np.ones_like(y)
    for name, c, h in zip(names, cuts, half): k = 1-up(y, c, h); w.add(name, left*(1-k)); left = left*k
    return w.add(names[-1], left)
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('箭_'): return w.add('shaft', 1)
    if name.startswith('弓_'):
        Q = BOW[name]; k = smooth(.10, .20, np.abs(Q[:, 2])); s = (np.abs(Q[:, 0]) < .004) & (Q[:, 1] > .168) & (np.abs(Q[:, 2]) < .1)  # 弦的中點
        return w.add('nock', s*1.).add('handL', (1-k)*~s).add('limbU', k*(Q[:, 2] > 0)*~s).add('limbD', k*(Q[:, 2] <= 0)*~s)
    if name == '髮_馬尾': return chain(w, ('head', 'queue1', 'queue2', 'queue3'), y, (1.42, 1.27, 1.09), (.022, .06, .07))
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭', '閃電髮夾'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in TORSO: s = arm_share(x, y)*.62; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in CHEST: return w.add('chest', 1)
    if name.startswith('羽披'): s = smooth(.045, .15, side)*CAPE*smooth(-.06, .15, x); return w.add('chest', 1-s).add('armL', s)
    if name == '長翎': return chain(w, ('chest', 'plume1', 'plume2', 'plume3'), y, (1.285, 1.10, .90), (.05, .08, .08))
    if name in ('袖', '右肩片'): f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name in ('右袖口', '左護臂', '護臂銀環', '護臂雷紋'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in ('腰帶', '腰帶釦'): return w.add('hips', 1)
    if name in ('箭袋', '箭袋銀環', '雷箭'): return w.add('hips', .55).add('spine', .45)
    if name == '長擺':
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(15, 165, a); hang = 1-smooth(.84, .955, y); t2, t3 = 1-up(y, .82, .07), 1-up(y, .67, .08); T = front*.93; tail = hang*(1-front); L = smooth(-.19, .19, x)
        w.add('hips', 1-hang*T-tail)
        for s, k in (('L', L), ('R', 1-L)): w.add('thigh'+s, hang*T*k).add('tail'+s, tail*(1-t2)*k).add(f'tail{s}2', tail*t2*(1-t3)*k).add(f'tail{s}3', tail*t2*t3*k)
        return w
    if name in ('長褲', '褲腰'):
        h, k = up(y, *HIP), up(y, .49, .06); mid = smooth(-MID, MID, x) if name == '褲腰' else (side >= 0)*1.; T = (1-h)*k; S = (1-h)*(1-k)
        return w.add('hips', h).add('thighL', T*mid).add('thighR', T*(1-mid)).add('shinL', S*mid).add('shinR', S*(1-mid))
    if name in ('靴筒', '靴帶', '鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    if name in ('靴口', '靴雷紋'): return w.lr('shin', 1, x)
    raise KeyError(f'沒有權重規則：{name}')
CAPE = .72  # 羽披外側跟著上臂的程度
_sides = R.sides
def sides(me, P):
    """羽披：每枚羽毛整片用同一個比例（看它的中心在哪），舉弓時羽毛才不會被拉長"""
    if not me.name.startswith('羽披'): return _sides(me, P)
    root = np.arange(len(P)); E = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    while True:
        m = np.minimum(root[E[:, 0]], root[E[:, 1]]); new = root.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == root).all(): break
        root = new
    return (np.bincount(root, P[:, 0])/np.maximum(np.bincount(root), 1))[root]
R.sides = sides
R.weights = weights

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
    arm = bpy.data.objects['伊森骨架']; sets = {'body': [], 'face': []}; c, s = math.cos(TILT), math.sin(TILT)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.users_collection[0].name == '劍']:  # 弓放進左手，往內轉 20 度
        Q = np.zeros(len(o.data.vertices)*3); o.data.vertices.foreach_get('co', Q); Q = game(Q.reshape(-1, 3)); BOW[o.name] = Q; P = np.stack([Q[:, 0]*c-Q[:, 1]*s, Q[:, 0]*s+Q[:, 1]*c, Q[:, 2]], 1)+GRIP
        o.data.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).ravel()); o.data.update()
    for o in [o for o in bpy.data.objects if o.type == 'MESH']: sets['face' if o.users_collection[0].name in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/ethan.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/ethan.blend'); export(sys.argv[1])
