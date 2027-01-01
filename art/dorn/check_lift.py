"""五官離開臉皮多遠：多恩的臉生成後又把下半臉往下推，臉皮和五官一起移動，不能拿原始曲面比，要量真正的臉皮。
用法：python3 art/dorn/check_lift.py out/dorn"""
import bpy, sys
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=f'{sys.argv[1]}/dorn.blend'); dg = bpy.context.evaluated_depsgraph_get()
skin = BVHTree.FromObject(bpy.data.objects['face.skin.00'], dg); worst = {}
for o in bpy.data.collections['臉'].objects:
    n = o.name.split('.')[1] if '.' in o.name else o.name
    if n not in ('lash', 'brow', 'lip', 'mouth', 'crease', 'irisRim', 'iris', 'white'): continue
    for v in o.data.vertices:
        h = skin.find_nearest(o.matrix_world @ v.co)
        d = (o.matrix_world @ v.co - h[0]).dot(h[1])*1000
        worst[n] = max(worst.get(n, -99), d)
m = max(worst.values()); print('PASS' if m <= 2 else 'FAIL', f'五官離開臉皮最多 {m:.2f} 公釐（標準 2）', {k: round(v, 2) for k, v in worst.items()})
