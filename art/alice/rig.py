"""艾莉絲的綁定與匯出。通用的部分沿用 art/alder/rig.py 與 art/amy/rig.py，這裡只寫她的權重規則。
用法：先跑 alice.py，再 python3 art/alice/rig.py out/alice（讀 alice.blend，輸出 rigged.blend 與 alice.glb）
網格：body（含軍刀，綁在右手骨）、face、shadow（陰影用的簡化網格）、clone（水墨分身，先跑 clone.py --rig）"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../alder'))
import importlib.util, math
import bpy, numpy as np
import rig as R  # 腳本本身叫 __main__，這裡拿到的是阿爾的 rig
assert hasattr(R, 'arm_share'), R.__file__
_s = importlib.util.spec_from_file_location('amy_rig', os.path.join(_d, '../amy/rig.py')); AR = importlib.util.module_from_spec(_s); _s.loader.exec_module(AR)
from rig import up, torso, arm_share, game, HIP, WRIST, MID, SLEEVE, W
from bl import V, smooth, to_bl
chain, pieces, cast = AR.chain, AR.pieces, AR.cast

LEG, SKIRT = ('褲襪', '短褲_骨盆', '軍靴'), .88  # 裙子前面跟著大腿的程度
TORSO = ('制服', '斜襟', '斜襟銀線', '銀釦', '背縫', '束腰', '束腰銀帶', '束腰綁繩')
def weights(name, P, side):
    x, y, z = P.T; n = len(P); w = W(n, side); ax = np.abs(x)
    if name == '墨腳': return w.lr('shin', 1, x)
    if name.startswith('劍_'): return w.add('handR', 1)
    if name.startswith('髮_長髮'): return chain(w, ('head', 'mane1', 'mane2', 'mane3'), y, (1.40, 1.19, .96), (.055, .07, .07))
    if name == '髮_側面': k = .7*(1-up(y, 1.345, .075)); return w.add('head', 1-k).add('chest', k)  # 長鬢垂到胸前，下半段留在胸口，轉頭才不會掃進身體
    if name.startswith(('髮', 'face.', '帽')) or name in ('頭皮', '額頭', '臉墨'): return w.add('head', 1)
    if name == '頸': a, b = up(y, 1.372, .022), up(y, 1.418, .024); return w.add('chest', 1-a).add('neck', a*(1-b)).add('head', a*b)
    if name in ('高領', '領緣'): k = up(y, 1.372, .022)*.6; return w.add('chest', 1-k).add('neck', k)
    if name == '制服': s = arm_share(x, y)*.50; torso(w, y, 1-s); return w.lr('arm', s, x)
    if name in TORSO: return torso(w, y)
    if name in ('左肩章', '銀帶扣'): s = smooth(.07, .17, ax)*.5; return w.add('chest', 1-s).lr('arm', s, x)
    if name == '肩結': s = smooth(.095, .175, ax)*.72; return w.add('chest', 1-s).add('armR', s)
    if name == '銀帶': return chain(w, ('chest', 'sash1', 'sash2', 'sash3'), y, (1.300, 1.05, .78), (.030, .08, .08))
    if name in ('銀腰帶', '腰扣', '腰間十字'): return w.add('hips', 1)
    if name == '褶裙':  # 前面跟著大腿、後面跟著後襬骨；腰部不動
        a = np.degrees(np.arctan2(ax, z)); front = 1-smooth(40, 140, a); hang = 1-smooth(.80, .965, y); T = hang*front*SKIRT; tail = hang*(1-front); L = smooth(-.085, .085, x); t2, t3 = 1-up(y, .80, .07), 1-up(y, .65, .07); w.add('hips', 1-T-tail).add('thighL', T*L).add('thighR', T*(1-L))
        for s, m in (('L', L), ('R', 1-L)): w.add(f'tail{s}', tail*(1-t2)*m).add(f'tail{s}2', tail*t2*(1-t3)*m).add(f'tail{s}3', tail*t2*t3*m)
        return w
    if name == '袖': f = up(y, 1.08, .045); s = 1-(1-smooth(SLEEVE[0], SLEEVE[1], ax))*smooth(SLEEVE[2], SLEEVE[3], y); return w.add('chest', 1-s).lr('arm', s*f, x).lr('fore', s*(1-f), x)
    if name in ('翻口袖', '袖口銀邊', '袖釦'): return w.lr('fore', 1, x)
    if name in ('手', '手套腕'): h = 1-up(y, .874, WRIST); return w.lr('hand', h, x).lr('fore', 1-h, x)
    if name in LEG:
        if name == '軍靴': f = 1-up(y, .100, .038); return w.lr('foot', f, x).lr('shin', 1-f, x)
        h, k = up(y, *HIP), up(y, .48, .072); mid = smooth(-MID, MID, x) if name == '短褲_骨盆' else (side >= 0)*1.
        for s, m in (('L', mid), ('R', 1-mid)): w.add('thigh'+s, (1-h)*k*m).add('shin'+s, (1-h)*(1-k)*m)
        return w.add('hips', h)
    if name in ('靴口', '靴前銀線', '靴帶', '靴帶扣'): return w.lr('shin', 1, x)
    if name in ('鞋身', '鞋底'): a = up(y, .100, .038); return w.lr('shin', a, x).lr('foot', 1-a, x)
    raise KeyError(f'沒有權重規則：{name}')
R.sides, R.weights = AR._sides, weights

def clone(out, arm):
    """水墨分身（clone.py --rig 的結果）：單一網格，同一副骨架、同一套權重規則，顏色存在 _TINT"""
    q = np.load(f'{out}/clone.npz'); P, N = q['P'].copy(), q['N']; sword = np.char.startswith(N, '劍_'); P[sword] += V(-.18, .815, 0)
    me = bpy.data.meshes.new('clone'); me.from_pydata(to_bl(P).tolist(), [], q['T'].tolist()); k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', q['C'].astype('f').ravel()); me.shade_smooth()
    o = bpy.data.objects.new('clone', me); bpy.context.scene.collection.objects.link(o); o.parent = arm; o.modifiers.new('骨架', 'ARMATURE').object = arm; groups = {}
    for n in dict.fromkeys(N):
        i = np.nonzero(N == n)[0]; n = str(n); B, A = weights(n if n.startswith('face.') else n.split('.')[0], P[i], np.where(P[i, 0] < 0, -1, 1)).pack()
        for b, a in zip(B, A.T): groups.setdefault(b, np.zeros(len(P)))[i] = np.round(a, 4)
    for b, a in groups.items():
        g = o.vertex_groups.new(name=b)
        for v in np.unique(a[a > 0]): g.add(np.nonzero(a == v)[0].tolist(), float(v), 'REPLACE')

def export(out, shadow=6000):
    arm = bpy.data.objects['艾莉絲骨架']; sets = {'body': [], 'face': []}; d = to_bl(V(-.18, .815, 0))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        c = o.users_collection[0].name; o.data.name = o.name
        if c == '劍':
            for v in o.data.vertices: v.co = [v.co[i]+d[i] for i in range(3)]
        sets['face' if c in ('臉', '頭髮', '身體') else 'body'].append(o); R.rig(o, arm)
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/rigged.blend', compress=True)
    J = {k: R.join(v, k, arm) for k, v in sets.items()}; cp = []
    for k in ('body', 'face'): J[k].select_set(False); o = J[k].copy(); o.data = J[k].data.copy(); bpy.context.scene.collection.objects.link(o); cp.append(o)
    cast(cp, arm, shadow); clone(out, arm); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/alice.glb', export_format='GLB', use_selection=True, export_apply=False, export_attributes=True, export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='AUTO', export_normals=True, export_tangents=False)
    print('網格', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})

if __name__ == '__main__': bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/alice.blend'); export(sys.argv[1])
