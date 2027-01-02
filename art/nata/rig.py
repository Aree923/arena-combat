"""娜塔的綁定與匯出。通用的部分沿用 art/alder/rig.py 與 art/amy/rig.py，這裡只寫她的權重規則。
用法：先跑 nata.py，再 python3 art/nata/rig.py out/nata（讀 nata.blend，輸出 rigged.blend 與 nata.glb）
網格：body（含大劍，直接綁在右手骨）、face、shadow（陰影用的簡化網格）"""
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

CHEST = ('護頸', '護頸銀邊', '高領', '頸環', '頸環晶', '晶石座', '深海晶石'); HIPS = ('腰帶', '腰帶銀邊', '腰晶座', '腰晶'); WHOLE = ('觸手裙片', '觸手光脈')
PAULDRON, SHARE = .62, .46  # 肩甲跟著上臂的程度；衣甲在肩口跟著上臂的程度
SKIRT, TENT = .72, .80      # 傘裙、觸手裙片的前面跟著大腿的程度
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name.startswith('劍_'): return w.add('handR', 1)
    if name == '髮_馬尾':
        left = 1-up(y, 1.485, .022); w.add('head', 1-left)
        for i, (c, h) in enumerate(((1.29, .07), (1.05, .08), (.80, .08), (None, 0)), 1): k = 1-up(y, c, h) if c else np.zeros(n); w.add('twinL%d' % i, left*(1-k)*(side >= 0)).add('twinR%d' % i, left*(1-k)*(side < 0)); left = left*k
        return w
    if name.startswith(('髮', 'face.')) or name in ('頭皮', '額頭', '扇貝', '珍珠', '燈柄', '燈帽', '小燈'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in ('貼身衣', '胸甲', '胸甲銀邊'): s = arm_share(x, y)*SHARE; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in ('束腰甲', '束腰銀線'): return torso(w, y)
    if name in CHEST: return w.add('chest', 1)
    if name in HIPS: return w.add('hips', 1)
    if name.startswith(('水母肩甲', '肩甲')): return w.add('chest', 1-PAULDRON).lr('arm', PAULDRON, x)
    if name == '手臂': f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name == '長手套': f = up(y, 1.08, .045); return w.lr('arm', f, x).lr('fore', 1-f, x)
    if name in ('護臂', '護臂銀邊', '護臂晶'): return w.lr('fore', 1, x)
    if name == '手': h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name.startswith('傘裙') or name in ('觸手裙片', '觸手光脈'):  # 前面跟著大腿、後面跟著後襬骨；腰部不動
        tent = name.startswith('觸手'); cx, cz = (_c[:, 0], _c[:, 2]) if tent else (x, z); a = np.degrees(np.arctan2(np.abs(cx), cz)); front = 1-smooth(40, 135, a); hang = 1-smooth(.80 if tent else .83, .905 if tent else .960, y); T = hang*front*(TENT if tent else SKIRT); tail = hang*(1-front); L = smooth(-.10, .10, cx); t2, t3 = (1-up(y, .78, .07), 1-up(y, .60, .07)) if tent else (0*y, 0*y); w.add('hips', 1-T-tail).add('thighL', T*L).add('thighR', T*(1-L))
        for q, m in (('L', L), ('R', 1-L)): w.add('tail'+q, tail*(1-t2)*m).add('tail'+q+'2', tail*t2*(1-t3)*m).add('tail'+q+'3', tail*t2*t3*m)
        return w
    if name in ('大腿', '過膝襪', '襪口', '短褲_骨盆'):
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name in ('膝甲', '膝晶'): return w.lr('thigh', .5, x).lr('shin', .5, x)
    if name in ('脛甲', '脛甲藍紋'): return w.lr('shin', 1, x)
    if name in ('靴筒', '靴銀邊', '鐵靴', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    raise KeyError(f'沒有權重規則：{name}')
ROOT = {}; _sides = AR._sides
def sides(me, P):
    if me.name in WHOLE: ROOT[me.name] = pieces(me)
    return _sides(me, P)
def whole(name, P, side):
    """每條觸手整條跟著同一邊，才不會被左右兩組骨頭拉開"""
    global _c
    if name in WHOLE: r = ROOT[name]; c = np.maximum(np.bincount(r), 1); _c = np.stack([np.bincount(r, P[:, i], len(c))/c for i in range(3)], 1)[r]
    return weights(name, P, side)
R.sides, R.weights = sides, whole

def export(out, shadow=6000):
    arm = bpy.data.objects['娜塔骨架']; sets = {'body': [], 'face': []}; d = to_bl(V(-.18, .815, 0))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; o.data.name = o.name
        if o.name.endswith('.001'): bpy.data.objects.remove(o); continue
        if c == '劍':
            for v in o.data.vertices: v.co = [v.co[i]+d[i] for i in range(3)]
        sets['face' if c in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/nata.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/nata.blend'); export(sys.argv[1])
