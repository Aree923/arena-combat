"""模型檢查：由存好的 .blend 重新讀取，不用建模時的記憶。python3 check_blockout.py <alder.blend> <遊戲資料.json> <face.glb>"""
import sys, json, bpy, numpy as np
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); D = json.load(open(sys.argv[2])); dg = bpy.context.evaluated_depsgraph_get(); ok = lambda b: 'PASS' if b else 'FAIL'
B = bpy.data.objects['阿爾骨架'].data.bones; g = lambda v: np.array([v[0], v[2], -v[1]])
err = max(np.linalg.norm(g(B[b['name']].head_local)-b['at']) for b in D['bones'])*1000; par = all((B[b['name']].parent.name if B[b['name']].parent else None) == b['parent'] for b in D['bones'])
print(ok(len(B) == 25 and par and err < .01), f'骨架：{len(B)} 根，父骨骼全部相符 {par}，位置最大誤差 {err:.5f} mm')
SYM = {'頭髮', '肩'}; total = 0; worst = 0; bad = []; P_all = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    if o.users_collection[0].name == '劍': continue
    e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); total += len(m.loop_triangles); P = np.array([v.co[:] for v in m.vertices]); P_all.append(P); c = o.users_collection[0].name
    area = np.array([t.area for t in m.loop_triangles]); 
    if (area < 1e-12).any(): bad.append(f'{o.name} 零面積 {(area < 1e-12).sum()}')
    if c not in SYM and o.name != '斜腰帶': d = cKDTree(P).query(P*[-1, 1, 1])[0].max()*1000; worst = max(worst, d); (d > .05) and bad.append(f'{o.name} 不對稱 {d:.3f} mm')
    e.to_mesh_clear()
P = np.concatenate(P_all); print(ok(total <= 24000), f'本體三角面 {total}（目標 23,000，硬上限 24,000）'); print(ok(worst <= .05), f'對稱部位左右最大誤差 {worst:.4f} mm'); print(ok(not bad), '零面積或不對稱：', bad or '無')
print(ok(abs(P[:, 2].min()) < .002), f'最低點 {P[:, 2].min()*1000:.2f} mm；最高點 {P[:, 2].max():.3f} m；寬 {P[:, 0].max()-P[:, 0].min():.3f} m')
W = [o.evaluated_get(dg).to_mesh() for o in bpy.data.objects if o.type == 'MESH' and o.users_collection[0].name == '劍']; n = 0
for m in W: m.calc_loop_triangles(); n += len(m.loop_triangles)
tipz = max(-v.co.y for m in W for v in m.vertices); print(ok(n <= 1200 and abs(tipz-1.10) < .001), f'焰心劍 {n} 面（上限 1,200），刀尖 {tipz:.3f} m')
f = [o for o in bpy.data.objects if o.name.startswith('face.')]; bpy.ops.object.select_all(action='DESELECT')
for o in f: o.select_set(True)
bpy.context.view_layer.objects.active = f[0]; bpy.ops.object.join(); bpy.ops.export_scene.gltf(filepath=sys.argv[3], export_format='GLB', use_selection=True, export_attributes=True, export_animations=False, export_materials='NONE')
