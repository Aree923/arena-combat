"""貼圖檢查：重新讀取輸出的 GLB 與 PNG。python3 check_paint.py <輸出資料夾> [角色檔名，預設 alder]"""
import sys, os, bpy, numpy as np
from collections import Counter
from PIL import Image
out = sys.argv[1]; who = sys.argv[2] if len(sys.argv) > 2 else 'alder'; ok = lambda b: 'PASS' if b else 'FAIL'; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/blockout.glb'); bpy.ops.import_scene.gltf(filepath=f'{out}/sword.glb')
T = {}; tri = 0; lo, hi = 9, -9
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data; me.calc_loop_triangles(); uv = np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); L = np.array([t.loops[:] for t in me.loop_triangles]); k = me.materials[0].name.split('.')[0]; T.setdefault(k, []).append((o.name, uv[L])); lo, hi = min(lo, uv.min()), max(hi, uv.max()); tri += len(L)
print(ok(len(T) == 2), 'GLB 重新匯入 Blender：', f'{tri} 面（含劍），材質 {sorted(T)}'); print(ok(lo >= 0 and hi <= 1), f'貼圖座標範圍 {lo:.4f}～{hi:.4f}')
for k, parts in T.items():
    # 重疊：像素中心要在三角形內側至少 0.3 像素才算；左右共用（座標相同的三角形）先去除
    n = 1024; own = np.full((n, n), -1, int); bad = Counter(); seen = []; 
    for i, (name, A) in enumerate(parts):
        for t in A:
            p = t*n; e, f = p[1]-p[0], p[2]-p[0]; det = e[0]*f[1]-e[1]*f[0]
            if abs(det) < 1: continue
            x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int); Y, X = np.mgrid[y0:y1, x0:x1]+.5; w1 = ((X-p[0, 0])*f[1]-(Y-p[0, 1])*f[0])/det; w2 = (e[0]*(Y-p[0, 1])-e[1]*(X-p[0, 0]))/det; lens = [np.linalg.norm(p[2]-p[1]), np.linalg.norm(f), np.linalg.norm(e)]; m = np.minimum.reduce([w*abs(det)/l for w, l in zip((1-w1-w2, w1, w2), lens)]) > .3
            if not m.any(): continue
            c = np.sort(p, axis=0).ravel(); j = len(seen); seen.append((name, p.mean(0), c)); W = own[y0:y1, x0:x1]
            for q, num in zip(*np.unique(W[m & (W >= 0)], return_counts=True)):
                if np.abs(seen[q][2]-c).max() > .6: bad[(seen[q][0], name)] += num
            W[m] = j
    r = sum(bad.values())/max((own >= 0).sum(), 1)*100; print(ok(r < 1), f'{k} 非刻意的重疊 {r:.2f}%（上限 1%，左右共用不算）', [(a if a == b else a+'／'+b, int(v)) for (a, b), v in bad.most_common(4)])
S = {f: Image.open(f'{out}/{f}.png').size for f in (f'{who}_body', f'{who}_head', f'{who}_mask')}; mb = sum(w*h*4*4/3 for w, h in S.values())/1e6; print(ok(S == {f'{who}_body': (1024, 1024), f'{who}_head': (1024, 1024), f'{who}_mask': (512, 512)}), '貼圖尺寸', S); print(ok(mb <= 16), f'貼圖記憶體（含縮小版）{mb:.1f} MB（不合格線 16）')
png = sum(os.path.getsize(f'{out}/{f}.png') for f in S)/1e6; print(ok(png < 2), f'三張 PNG 共 {png:.2f} MB')
if os.path.exists(f'{out}/{who}.glb'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/{who}.glb'); A = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; M = {o.name: o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] in ('body', 'face', 'sword', 'veil', 'shadow')}; mx = 0; er = 0; none = 0
    for n in ('body', 'face', 'shadow'):
        for v in M[n].data.vertices: w = [g.weight for g in v.groups if g.weight > 0]; mx = max(mx, len(w)); none += not w; er = max(er, abs(sum(w)-1))
    size = os.path.getsize(f'{out}/{who}.glb')/1e6; print(ok(len(A.data.bones) == {'ethan': 35, 'amy': 31, 'leia': 31, 'phil': 37}.get(who, 25) and len(M) == {'ethan': 3, 'leia': 3, 'phil': 3}.get(who, 4)), f'正式 GLB 重新匯入 Blender：骨骼 {len(A.data.bones)} 根，網格', {k: len(o.data.polygons) for k, o in M.items()}); print(ok(mx <= 4 and none == 0 and er < .005), f'權重：每點最多 {mx} 根，總和誤差 {er:.4f}，沒有權重的點 {none} 個'); print(ok(size <= 3), f'{who}.glb {size:.2f} MB（目標 2，不合格線 3）')
