import sys, json, glob
from PIL import Image, ImageDraw, ImageFont
t, out = sys.argv[1:3]; j = json.load(open(f'{t}/t.json')); n = len(j['cells']); c = j['cols']; r = -(-n//c); w, h = 420, 520; top = 80 if j.get('title') else 0
f = [x for x in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in x and 'Bold' in x]; F = lambda s: ImageFont.truetype(f[0], s) if f else ImageFont.load_default(s)
o = Image.new('RGB', (w*c, (h+46)*r+top), (232, 228, 230)); d = ImageDraw.Draw(o)
if top: d.text((26, 42), j['title'], font=F(34), fill=(38, 28, 34), anchor='lm')
for i, q in enumerate(j['cells']):
    x, y = (i % c)*w, top+(i//c)*(h+46); im = Image.open(f'{t}/{i}.png').convert('RGBA'); o.paste(im, (x, y), im); d.text((x+w//2, y+h+20), q[5] if len(q) > 5 else f'{q[0]} {q[1]} {q[2]}', font=F(23), fill=(38, 28, 34), anchor='mm')
o.save(out, quality=90)
