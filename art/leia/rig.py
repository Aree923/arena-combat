"""蕾雅的綁定與匯出。通用的部分沿用 art/alder/rig.py 與 art/amy/rig.py，這裡只寫她的權重規則。
用法：先跑 leia.py，再 python3 art/leia/rig.py out/leia（讀 leia.blend，輸出 rigged.blend 與 leia.glb）
網格：body（含戰斧，綁在專用的 axe 骨，丟出去時可以收起來）、face、shadow（陰影用的簡化網格）"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../alder'))
import importlib.util
import bpy, numpy as np
import rig as R  # 腳本本身叫 __main__，這裡拿到的是阿爾的 rig
assert hasattr(R, 'arm_share'), R.__file__
_s = importlib.util.spec_from_file_location('amy_rig', os.path.join(_d, '../amy/rig.py')); AR = importlib.util.module_from_spec(_s); _s.loader.exec_module(AR)
from rig import up, torso, arm_share, HIP, WRIST, MID, SLEEVE, W
from bl import V, smooth, to_bl
chain, pieces, cast = AR.chain, AR.pieces, AR.cast

CHEST = ('戰徽座', '戰徽', '高領', '護頸', '護頸紅邊'); HIPS = ('腰帶', '腰扣', '腰扣寶石'); WHOLE = ('腰甲', '腰甲紅邊')
PAULDRON, SHARE = .62, .46  # 肩甲跟著上臂的程度；戰衣與胸甲在肩口跟著上臂的程度
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('斧_'): return w.add('axe', 1)
    if name.startswith('髮_長髮'): return chain(w, ('head', 'mane1', 'mane2', 'mane3'), y, (1.40, 1.215, 1.03), (.05, .07, .07))
    if name in ('髮_單辮', '辮環'): return chain(w, ('head', 'braid1', 'braid2'), y, (1.435, 1.30), (.03, .05))
    if name == '髮_側面': k = up(y, 1.375, .07); return w.add('head', k).add('chest', 1-k)  # 垂到胸前的鬢髮：末端跟著胸口，轉頭時不會刺進肩甲
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭', '額冠', '額冠寶石'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in ('戰衣', '胸甲', '胸甲紅邊'): s = arm_share(x, y)*SHARE; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('束腰板甲', '束腰紅線'): return torso(w, y)
    if name in CHEST: return w.add('chest', 1)
    if name in HIPS: return w.add('hips', 1)
    if name.startswith(('左肩', '右肩')): return w.add('chest', 1-PAULDRON).lr('arm', PAULDRON, x)
    if name == '手臂': f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name == '臂環': return w.lr('arm', 1, x)
    if name == '長手套': f = up(y, 1.08, .045); return w.lr('arm', f, x).lr('fore', 1-f, x)
    if name in ('護臂', '護臂紅邊'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in WHOLE: k = TASSET*(1-smooth(60, 135, np.degrees(np.arctan2(ax, z)))*.45); return w.add('hips', 1-k).lr('thigh', k, x)  # 整片甲不變形
    if name.startswith('長旗'): h = 1-up(y, .925, .045); t2, t3 = 1-up(y, .80, .07), 1-up(y, .65, .07); return w.add('hips', 1-h).lr('tail', h*(1-t2), x).lr('tail2', h*t2*(1-t3), x).lr('tail3', h*t2*t3, x)
    if name == '前布': T = (1-smooth(.80, .955, y))*FRONT; L = smooth(-.10, .10, x); return w.add('hips', 1-T).add('thighL', T*L).add('thighR', T*(1-L))
    if name in ('褲襪', '短褲_骨盆'):
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name == '腿環': return w.lr('thigh', 1, x)
    if name == '膝甲': return w.lr('thigh', .5, x).lr('shin', .5, x)
    if name in ('脛甲', '脛甲紅紋', '膝甲紅邊'): return w.lr('shin', 1, x)
    if name in ('靴筒', '鐵靴', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    raise KeyError(f'沒有權重規則：{name}')
TASSET, FRONT = .66, .94
ROOT = {}; _sides = AR._sides
def sides(me, P):
    if me.name in WHOLE: ROOT[me.name] = pieces(me)
    return _sides(me, P)
def whole(name, P, side):
    """每片腰甲整片用同一組權重"""
    if name in WHOLE: r = ROOT[name]; c = np.maximum(np.bincount(r), 1); P = np.stack([np.bincount(r, P[:, i], len(c))/c for i in range(3)], 1)[r]
    return weights(name, P, side)
R.sides, R.weights = sides, whole

def export(out, shadow=6000):
    arm = bpy.data.objects['蕾雅骨架']; sets = {'body': [], 'face': []}; d = to_bl(V(-.18, .815, 0))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; o.data.name = o.name
        if o.name.endswith('.001'): bpy.data.objects.remove(o); continue
        if c == '戰斧':
            for v in o.data.vertices: v.co = [v.co[i]+d[i] for i in range(3)]
        sets['face' if c in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/leia.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/leia.blend'); export(sys.argv[1])
