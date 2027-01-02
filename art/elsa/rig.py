"""艾莎的綁定與匯出。通用的部分沿用 art/alder/rig.py 與 art/amy/rig.py，這裡只寫她的權重規則。
用法：先跑 elsa.py，再 python3 art/elsa/rig.py out/elsa（讀 elsa.blend，輸出 rigged.blend 與 elsa.glb）
網格：veil（半透明披肩）、body（含弓與箭：弓綁在左手骨，弓臂、弦、箭各有骨骼）、face、shadow（陰影用的簡化網格）"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../alder'))
import importlib.util, math
import bpy, numpy as np
import rig as R  # 腳本本身叫 __main__，這裡拿到的是阿爾的 rig
assert hasattr(R, 'arm_share'), R.__file__
_s = importlib.util.spec_from_file_location('amy_rig', os.path.join(_d, '../amy/rig.py')); AR = importlib.util.module_from_spec(_s); _s.loader.exec_module(AR)
from rig import up, torso, arm_share, game, HIP, WRIST, MID, SLEEVE, W
from bl import V, smooth
chain, pieces, cast = AR.chain, AR.pieces, AR.cast

BOW, TILT, GRIP = {}, math.radians(20), V(.18, .815, 0)  # 和 src/animation/bowBones.js 相同
LEG = ('大腿', '短褲_褲管', '短褲_骨盆', '長靴')
WHOLE = ('脛甲', '脛甲框', '披肩扣')  # 每一塊整塊用同一組權重
CAPE, SKIRT = .62, 1.0  # 披肩外側跟著上臂、晶裙前面跟著大腿的程度
TAILS = ((.80, .07), (.65, .07))  # 後襬相鄰兩節的交界（高度、半寬）
def tail(w, k, L, y):
    """後襬：k 為交給飄動骨的比例，L 為左側的比例"""
    (c2, h2), (c3, h3) = TAILS; t2, t3 = 1-up(y, c2, h2), 1-up(y, c3, h3)
    for s, m in (('L', L), ('R', 1-L)): w.add(f'tail{s}', k*(1-t2)*m).add(f'tail{s}2', k*t2*(1-t3)*m).add(f'tail{s}3', k*t2*t3*m)
    return w
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('箭_'): return w.add('shaft', 1)
    if name.startswith('弓_'):
        Q = BOW[name]; k = smooth(.10, .20, np.abs(Q[:, 2])); s = (np.abs(Q[:, 0]) < .004) & (Q[:, 1] > .168) & (np.abs(Q[:, 2]) < .1)  # 弦的中點
        return w.add('nock', s*1.).add('handL', (1-k)*~s).add('limbU', k*(Q[:, 2] > 0)*~s).add('limbD', k*(Q[:, 2] <= 0)*~s)
    if name == '水晶石':
        for s, m in (('L', x > 0), ('R', x <= 0)): w.add(f'stone{s}1', m*(y > 1.42)).add(f'stone{s}2', m*(y <= 1.42)*(y > 1.02)).add(f'stone{s}3', m*(y <= 1.02))
        return w
    if name.startswith('髮_長髮'): return chain(w, ('head', 'mane1', 'mane2', 'mane3'), y, (1.40, 1.215, 1.03), (.055, .07, .07))
    if name.startswith(('髮', 'face.', '頭冠')) or name in ('頭皮', '額頭', '耳墜'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name.startswith('頸環'): return w.add('neck', .75).add('head', .25)
    if name in ('長衣', '領緣', '肩頸肌膚', '馬甲', '馬甲鉛條', '胸前水晶'): return torso(w, y)
    if name in ('雨披', '披肩銀邊', '披肩鉛條', '披肩扣'): s = CAPE*smooth(.085, .20, ax)*(1-.55*smooth(.04, .14, -z)); return w.add('chest', 1-s).lr('arm', s, x)
    if name == '後腰水晶': return w.add('hips', 1)
    if name.startswith('晶裙'):  # 前面跟著大腿、後面跟著後襬骨；腰部不動
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(35, 140, a); hang = 1-smooth(.83, .972, y); T = hang*front*SKIRT; L = smooth(-.03, .03, LEAF[name])  # 左右比例每片固定，甩開時是一片片分開，不會被拉成一張布
        w.add('hips', 1-T-hang*(1-front)).add('thighL', T*L).add('thighR', T*(1-L)); return tail(w, hang*(1-front), L, y)
    if name == '手臂': f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name in ('長手套', '手套銀邊'): f = up(y, 1.08, .045); return w.lr('arm', f, x).lr('fore', 1-f, x)
    if name in ('護片', '護片框', '腕環'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in LEG:
        if name == '長靴': f = 1-up(y, .100, .038); k = up(y, .48, .072); return w.lr('foot', f, x).lr('shin', (1-f)*(1-k), x).lr('thigh', (1-f)*k, x)
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name == '靴口': return w.lr('thigh', 1, x)
    if name in ('脛甲', '脛甲框'): k = (y > .45)*.5; return w.lr('shin', 1-k, x).lr('thigh', k, x)
    if name == '踝環': return w.lr('shin', 1, x)
    if name in ('鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    raise KeyError(f'沒有權重規則：{name}')
ROOT, LEAF = {}, {}; _sides = AR._sides
def sides(me, P):
    if me.name in WHOLE: ROOT[me.name] = pieces(me)
    if me.name.startswith('晶裙'): r = pieces(me); LEAF[me.name] = (np.bincount(r, P[:, 0])/np.maximum(np.bincount(r), 1))[r]
    return _sides(me, P)
def whole(name, P, side):
    if name in WHOLE: r = ROOT[name]; c = np.maximum(np.bincount(r), 1); P = np.stack([np.bincount(r, P[:, i], len(c))/c for i in range(3)], 1)[r]
    return weights(name, P, side)
R.sides, R.weights = sides, whole

def export(out, shadow=6000):
    arm = bpy.data.objects['艾莎骨架']; sets = {'body': [], 'face': [], 'veil': []}; c, s = math.cos(TILT), math.sin(TILT)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        k = o.users_collection[0].name; o.data.name = o.name
        if k == '弓':  # 弓放進左手，往內轉 20 度
            Q = np.zeros(len(o.data.vertices)*3); o.data.vertices.foreach_get('co', Q); Q = game(Q.reshape(-1, 3)); BOW[o.name] = Q; P = np.stack([Q[:, 0]*c-Q[:, 1]*s, Q[:, 0]*s+Q[:, 1]*c, Q[:, 2]], 1)+GRIP
            o.data.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).ravel()); o.data.update()
        sets['veil' if k == '披帶' else 'face' if k in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/elsa.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/elsa.blend'); export(sys.argv[1])
