"""艾莉絲的水墨分身（草案）：python3 clone.py <alice.blend> <輸出資料夾> [面數]
拿掉小零件、整隻合併成一個網格再減面；顏色只剩墨色濃淡，腳下散成筆觸。並排輸出本體與分身給人看大小與辨識度。
加上 --rig：不擺姿勢、不做地上的墨跡，帶著軍刀存成 clone.npz，由 rig.py 綁上同一副骨架放進 alice.glb。輸入要用 alice.py --no-paint 產生的 .blend"""
import sys, os
_d = os.path.dirname(os.path.abspath(__file__)); sys.path[1:1] = [os.path.join(_d, '..', k) for k in ('alder', 'lise', 'amy')]
from bl import *
import alice as Q
RIG = '--rig' in sys.argv; sys.argv = [a for a in sys.argv if a != '--rig']; src, out = sys.argv[1:3]; GOAL = int(sys.argv[3]) if len(sys.argv) > 3 else 3000
bpy.ops.wm.open_mainfile(filepath=src)
if not RIG: Q.show()
DROP = ('銀釦', '背縫', '斜襟銀線', '束腰銀帶', '腰間十字', '靴前銀線', '銀帶扣', '肩結', '帽繩', '帽冠銀邊', '頭皮', '髮_瀏海底', '髮_長髮內', '靴口', '鞋底', '短褲_骨盆', '領緣', '銀腰帶')
# 墨色：數字越大越濃。白衣是淡墨、黑布是濃墨，臉留白
INK = lambda n: .10 if n.startswith('face') or n in ('額頭', '頸') else .26 if '髮' in n else .22 if n in ('制服', '袖', '銀帶', '帽圈') else .0 if n.startswith('劍') else .92
WASH = [(0, 0xf1f3f7), (.25, 0xc3c9d6), (.5, 0x858d9f), (.75, 0x474d5c), (1, 0x171a22)]
dg = bpy.context.evaluated_depsgraph_get(); parts = []; rng = np.random.default_rng(3)
for o in list(bpy.data.objects):
    if o.type != 'MESH' or (not RIG and o.users_collection[0].name == '劍') or o.name in DROP or (o.name.startswith('face') and not any(k in o.name for k in ('skin', 'white'))): continue
    e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); P = to_game(np.array([v.co[:] for v in me.vertices])); d = INK(o.name.split('.')[0])
    mi = np.zeros(len(P))
    if '褶裙' in o.name:
        for f in me.polygons: mi[list(f.vertices)] = (.20, .92, .5, .92)[f.material_index]
    else: mi[:] = d
    parts.append((o.name, me, P, mi))
total = sum(len(m.polygons) for _, m, _, _ in parts); objs = []
for name, me, P, mi in parts:
    wash = mi+.42*smooth(.95, .28, P[:, 1])*(mi < .8)+.05*np.sin(P[:, 0]*31+P[:, 1]*17)*(mi < .8)
    if name.startswith('face'): wash = mi
    k = me.attributes.get('_TINT')
    if k: me.attributes.remove(k)
    k = me.attributes.new('_TINT', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', Q.grade(WASH, np.clip(wash, 0, 1)).astype('f').ravel()); me.materials.clear(); me.materials.append(material('白鋼')); o = bpy.data.objects.new('分身_'+name, me); collection('分身').objects.link(o); objs.append(o)
# 減面：臉多留一點，其餘依原本面數分配
tri = {}
for o in objs: o.data.calc_loop_triangles(); tri[o] = len(o.data.loop_triangles)
keep = {o: .35 if o.name.startswith('分身_劍') else 3. if 'face' in o.name or '額頭' in o.name else .55 if '手' == o.name[3:] else 1. for o in objs}; s = GOAL/sum(tri[o]*keep[o] for o in objs)
for o in objs: k = o.modifiers.new('減面', 'DECIMATE'); k.ratio = min(1, max(s*keep[o], 14/tri[o]))
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); n = 0; new = []
for o in objs:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); P = to_game(np.array([v.co[:] for v in me.vertices])); import bmesh; bm = bmesh.new(); bm.from_mesh(me); edge = lambda c: .17+.07*math.sin(c.x*61+c.y*43)+.05*math.sin(c.x*133)
    if any(q in o.name for q in ('靴', '鞋')): bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < edge(f.calc_center_median())], context='FACES')
    bm.to_mesh(me); bm.free(); me.calc_loop_triangles(); n += len(me.loop_triangles); k = bpy.data.objects.new(o.name, me); new.append(k); bpy.data.objects.remove(o)
def save():  # 每個部位一段：位置、三角面、墨色，名稱用來查權重規則
    P, T, C, N, K = [], [], [], [], 0
    for o in [o for o in new if o.name != '分身_墨跡']:
        me = o.data; me.calc_loop_triangles(); p = to_game(np.array([v.co[:] for v in me.vertices])); c = np.zeros(len(p)*3, 'f'); me.attributes['_TINT'].data.foreach_get('vector', c); t = np.array([q.vertices[:] for q in me.loop_triangles]); P.append(p); T.append(t+K); C.append(c.reshape(-1, 3)); N += [o.name.split('_', 1)[1]]*len(p); K += len(p)
    np.savez(f'{out}/clone.npz', P=np.concatenate(P), T=np.concatenate(T), C=np.concatenate(C), N=np.array(N)); print('部位 分身（綁骨架用）', sum(map(len, T)), '面')
# 腳下的墨跡：幾筆往下收尖的筆觸與一灘墨
m = Mesh()
for x in (-.072, .072):
    for i in range(5): a = i*TAU/5+x*9; c = V(x+.030*math.sin(a), .25, .030*math.cos(a)-.01); w = .016; h = .10+.12*rng.random(); u = V(math.cos(a), 0, -math.sin(a)); m.grid([[c+u*w, c-u*w], [c+V(0, -h*.6, 0)+u*w*.7, c+V(0, -h*.6, 0)-u*w*.7], [c+V(0, -h, 0)+u*.001, c+V(0, -h, 0)-u*.001]])
    m.tint(linear(0x171a22))
if RIG: m.build('分身_墨腳', ['深墨'], '分身', sharp=0, tint=True); e = bpy.data.objects['分身_墨腳']; me = e.data.copy(); bpy.data.objects.remove(e); new.append(bpy.data.objects.new('分身_墨腳', me))
A_ = np.linspace(0, TAU, 36, endpoint=False); R = .17+.030*np.sin(A_*3+1)+.014*np.sin(A_*7); m.grid([[V(math.sin(a)*r*k, .004, math.cos(a)*r*k*.8) for a, r in zip(A_, R)] for k in (.02, 1)], wrap=True); m.build('分身_墨跡', ['深墨'], '分身', sharp=0, tint=True, solid=(.002, 0, 0, 0)); ink = bpy.data.objects['分身_墨跡']; me = bpy.data.meshes.new_from_object(ink.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.attributes['_TINT'].data.foreach_set('vector', np.tile(linear(0x20242e), (len(me.vertices), 1)).astype('f').ravel()); me.calc_loop_triangles(); n += len(me.loop_triangles); bpy.data.objects.remove(ink); new.append(bpy.data.objects.new('分身_墨跡', me))
# 臉：只用三筆，兩道閉著的眼和一道嘴
import json; from mathutils.bvhtree import BVHTree
ct = json.load(open(f'{out}/data.json'))['center']; TS = [BVHTree.FromPolygons([v.co[:] for v in k.data.vertices], [t.vertices[:] for t in k.data.loop_triangles]) for k in new if 'skin' in k.name or 'white' in k.name]; m = Mesh()
def stroke(pts, w):
    rows = []
    for i, (x, y) in enumerate(pts): k = i/(len(pts)-1); h = w*(.25+math.sin(min(1, k*1.25)*math.pi*.5)*.75)*(1-max(0, (k-.75)/.25)*.8); z = max([-q[0].y for q in (t.ray_cast(to_bl(V(x, y, 1)), (0, 1, 0)) for t in TS) if q[0]]+[.05])+.0035; rows.append([(x, y+h, z), (x, y-h, z)])
    m.grid(rows); m.tint(linear(0x171a22))
ey = 1.412+(ct[1]-.030-1.412)*.985
for q in (1, -1): stroke([(q*(.0235+.055*t), ey-.0085*math.sin(t*math.pi*.9)+.004*t) for t in np.linspace(0, 1, 8)], .0030)
stroke([(-.012+.024*t, ey-.061) for t in np.linspace(0, 1, 4)], .0011); m.build('分身_臉墨', ['深墨'], '分身', sharp=0, tint=True); e = bpy.data.objects['分身_臉墨']; me = e.data.copy(); me.calc_loop_triangles(); n += len(me.loop_triangles); bpy.data.objects.remove(e); new.append(bpy.data.objects.new('face_臉墨', me))
if RIG: save(); sys.exit()
print(f'部位 分身 {n} 面（合併前 {total}）')
def export(name, shift, body):
    for o in bpy.data.objects: o.select_set(False)
    tmp = []
    for dx, dz in shift:
        for k in new: c = k.copy(); c.location = (dx, -dz, 0); collection('輸出').objects.link(c); tmp.append(c); c.select_set(True)
    if body:
        for o in bpy.data.objects:
            if o.type == 'MESH' and o.users_collection and o.users_collection[0].name not in ('劍', '分身', '輸出'): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', use_selection=True, export_apply=True, export_attributes=True, export_animations=False, export_skins=False)
    for c in tmp: bpy.data.objects.remove(c)
export('clone', [(0, 0)], False); export('clones', [(.78, -.25), (-.82, -.25), (1.5, -.7), (-1.55, -.7)], True)
