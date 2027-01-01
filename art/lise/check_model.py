"""模型檢查：由存好的 .blend 重新讀取。python3 check_model.py <lise.blend> <遊戲資料.json> <face.glb 輸出>"""
import sys, json, bpy, numpy as np
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); D = json.load(open(sys.argv[2])); dg = bpy.context.evaluated_depsgraph_get(); ok = lambda b: 'PASS' if b else 'FAIL'
B = bpy.data.objects['莉絲骨架'].data.bones; g = lambda v: np.array([v[0], v[2], -v[1]]); err = max(np.linalg.norm(g(B[b['name']].head_local)-b['at']) for b in D['bones'])*1000; par = all((B[b['name']].parent.name if B[b['name']].parent else None) == b['parent'] for b in D['bones'])
print(ok(len(B) == 35 and par and err < .01), f'骨架：{len(B)} 根（上限 40），父骨骼相符 {par}，位置最大誤差 {err:.5f} mm')
FREE = {'上衣', '上衣_下緣', '斜襟', '斜襟銀線', '紗巾', '腰繩', '腰結', '腰封綁帶', '大腿束帶', '大腿風晶', '披帶L', '披帶R'}; SKIP = {'頭髮', '裙', '匕首'}; total = knife = 0; bad = []; A = []; worst = 0
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    c = o.users_collection[0].name; e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); n = len(m.loop_triangles); P = np.array([v.co[:] for v in m.vertices]); z = sum(t.area < 1e-12 for t in m.loop_triangles)
    if z: bad.append(f'{o.name} {z}')
    if c == '匕首': knife += n; e.to_mesh_clear(); continue
    total += n; A.append(P)
    if c not in SKIP and o.name not in FREE: d = cKDTree(P).query(P*[-1, 1, 1])[0].max()*1000; worst = max(worst, d); d > .05 and bad.append(f'{o.name} 不對稱 {d:.2f} mm')
    e.to_mesh_clear()
P = np.concatenate(A); print(ok(total <= 24000), f'本體三角面 {total}（硬上限 24,000）'); print(ok(knife*2 <= 1400), f'匕首兩把 {knife*2} 面'); print(ok(worst <= .05), f'應對稱的部位左右最大誤差 {worst:.4f} mm'); print(ok(not bad), '零面積或不對稱：', bad or '無'); print(ok(abs(P[:, 2].min()) < .002), f'最低點 {P[:, 2].min()*1000:.2f} mm；高 {P[:, 2].max():.3f} m')
f = [o for o in bpy.data.objects if o.name.startswith('face.')]; bpy.ops.object.select_all(action='DESELECT')
for o in f: o.select_set(True)
bpy.context.view_layer.objects.active = f[0]; bpy.ops.object.join(); bpy.ops.export_scene.gltf(filepath=sys.argv[3], export_format='GLB', use_selection=True, export_attributes=True, export_animations=False, export_materials='NONE')
