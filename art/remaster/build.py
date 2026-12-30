"""python3 art/remaster/build.py alder [--fast]：產生 public/models/<名稱>.glb"""
import sys, os, json, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figure import *
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'pony1', 'pony2', 'tailL', 'tailR', 'tailL2', 'tailL3', 'tailR2', 'tailR3', *[b+s for s in 'LR' for b in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]]
name = sys.argv[1]; fast = '--fast' in sys.argv; d = importlib.import_module(name); t0 = time.time()
body = d.head()+d.hair()+d.coat()+d.collar()+d.tails()+d.pauldron()+d.belts()+d.limbs(); blade = d.sword()
body.sort(key=lambda p: np.max(p.ink) <= 0)  # 沒有外框線的零件排在最後
size = 2048; fixed = {'face': (6, 6, 696, 1000)}; fixed.update({f'hair{i}': (712+i*86, 6, 74, 420) for i in range(4)})
fixed.update({'bevel': (1064, 6, 40, 700), 'fuller': (1116, 6, 40, 700)})
A = Atlas(size).pack(body+blade, fixed)
ao = None if fast else bake_ao(body, A, 1024, 64)
rgb, ilm, mask = paint_atlas(body+blade, A, ao)
g = {'body': assemble(body, A, BONES), 'weapon': assemble(blade, A, ['root'])}; g['weapon'].pop('joints'); g['weapon'].pop('weights')
from PIL import Image
half = np.asarray(Image.fromarray((np.clip(ilm, 0, 1)*255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS))/255.
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models', name+'.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
write_glb(out, g, {'color': webp(rgb, 88), 'ilm': webp(half, 86)}, {'bones': BONES, 'inkCount': int(sum(len(p.triangles()) for p in body if np.max(p.ink) > 0)*3), 'shoulder': d.SH, 'scale': 1.05})
Image.fromarray((np.clip(rgb, 0, 1)*255).astype(np.uint8)).save('/tmp/atlas.png'); Image.fromarray((np.clip(ilm, 0, 1)*255).astype(np.uint8)).save('/tmp/ilm.png')
tri = lambda k: len(g[k]['index']); from collections import Counter; c = Counter()
for p in body: c[p.name.rstrip('0123456789LR.-')] += len(p.triangles())
print('三角面', tri('body'), '+武器', tri('weapon'), '頂點', len(g['body']['position']), 'KB', os.path.getsize(out)//1024, '每公尺像素', round(A.scale), '秒', round(time.time()-t0)); print(c.most_common(14))
