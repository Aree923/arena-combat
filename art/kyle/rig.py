"""凱爾的綁定與匯出。通用的部分沿用 art/alder/rig.py 與 art/amy/rig.py，這裡只寫他的權重規則。
用法：先跑 kyle.py，再 python3 art/kyle/rig.py out/kyle（讀 kyle.blend，輸出 rigged.blend 與 kyle.glb）
網格：body（含單手劍，反手握，直接綁在右手骨）、face、shadow（陰影用的簡化網格）"""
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

COAT, TORSO, CHEST = ('外套', '斜背帶'), ('內搭', '斜襟白邊', '下襬白邊', '背帶扣'), ('圍巾', '圍巾結')
HIPS, WHOLE = ('腰帶', '風紋扣', '扣底'), ('下襬',)
HEM = .74  # 側面的後襬跟著大腿的程度
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('劍_'): return w.add('handR', 1)
    if name == '圍巾尾_米': return chain(w, ('chest', 'scarfA1', 'scarfA2', 'scarfA3', 'scarfA4'), y, (1.33, 1.16, .95, .76), (.03, .07, .07, .07))
    if name == '圍巾尾_白': return chain(w, ('chest', 'scarfB1', 'scarfB2', 'scarfB3', 'scarfB4'), y, (1.33, 1.12, .85, .60), (.03, .08, .08, .07))
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in COAT: s = arm_share(x, y)*.60; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in TORSO: return torso(w, y)
    if name in CHEST: return w.add('chest', 1)
    if name in HIPS: return w.add('hips', 1)
    if name == '袖': s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s, x)
    if name == '袖口白邊': return w.lr('arm', 1, x)
    if name == '手臂': f = up(y, 1.08, .045); return w.lr('arm', f, x).lr('fore', 1-f, x)
    if name in ('手腕繃帶', '繃帶尾'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name == '下襬':  # 四片分開：側面那片多跟著大腿，背面兩片跟著後襬骨
        a = np.degrees(np.arctan2(np.abs(_c[:, 0]), _c[:, 2])); front = 1-smooth(108, 152, a); hang = 1-smooth(.84, .955, y); t2, t3 = 1-up(y, .82, .07), 1-up(y, .68, .06); T = hang*front*HEM; tail = hang-T; L = (_c[:, 0] >= 0)*1.; w.add('hips', 1-hang)
        for q, m in (('L', L), ('R', 1-L)): w.add('thigh'+q, T*m).add('tail'+q, tail*(1-t2)*m).add('tail'+q+'2', tail*t2*(1-t3)*m).add('tail'+q+'3', tail*t2*t3*m)
        return w
    if name in ('長褲', '褲腰'):
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '褲腰' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name in ('靴筒', '靴帶', '鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    if name == '靴口': return w.lr('shin', 1, x)
    raise KeyError(f'沒有權重規則：{name}')
ROOT = {}; _sides = AR._sides
def sides(me, P):
    if me.name in WHOLE: ROOT[me.name] = pieces(me)
    return _sides(me, P)
def whole(name, P, side):
    """每一片後襬看它的中心決定跟著哪一邊，才不會被左右兩組骨頭拉開"""
    global _c
    if name in WHOLE: r = ROOT[name]; c = np.maximum(np.bincount(r), 1); _c = np.stack([np.bincount(r, P[:, i], len(c))/c for i in range(3)], 1)[r]
    return weights(name, P, side)
R.sides, R.weights = sides, whole

def export(out, shadow=6000):
    arm = bpy.data.objects['凱爾骨架']; sets = {'body': [], 'face': []}; d = to_bl(V(-.18, .815, 0))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; o.data.name = o.name
        if o.name.endswith('.001'): bpy.data.objects.remove(o); continue
        if c == '劍':
            for v in o.data.vertices: v.co = [-v.co[0]+d[0], -v.co[1]+d[1], v.co[2]+d[2]]  # 反手握：繞垂直軸轉半圈，刀身從小指那側出去（Blender 的 -Y 是前方）
        sets['face' if c in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/kyle.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/kyle.blend'); export(sys.argv[1])
