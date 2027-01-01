"""整體展示圖：python3 poster.py <截圖資料夾> <輸出.jpg>"""
import glob, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]; W, H = 2400, 1600; y, x = np.mgrid[0:H, 0:W]; r = np.clip(np.hypot((x-780)/1500, (y-700)/1200), 0, 1)[..., None]; bg = np.array([255, 247, 240])*(1-r)+np.array([222, 192, 182])*r
o = Image.fromarray(bg.astype('uint8')).convert('RGBA'); f = [p for p in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in p and 'Bold' in p]; F = lambda s: ImageFont.truetype(f[0], s)
def put(k, cx, top, h): i = Image.open(f'{src}/{k}.png').convert('RGBA'); i = i.resize((int(i.width*h/i.height), h), Image.LANCZOS); o.alpha_composite(i, (max(0, cx-i.width//2), top), (max(0, i.width//2-cx), 0))
put('hero', 620, 60, 1520)
for i, k in enumerate(('o_front', 'o_side', 'o_back')): put(k, 1330+i*415, 40, 860)
d = ImageDraw.Draw(o)
for i, t in enumerate(('正面', '側面', '背面')): d.text((1330+i*415, 925), t, font=F(30), fill=(70, 50, 46), anchor='mm')
for i, k in enumerate(('h_q', 'h_ql')): p = Image.open(f'{src}/{k}.png').convert('RGBA').resize((600, 600), Image.LANCZOS); o.alpha_composite(p, (1130+i*620, 1000))
d.text((60, 50), '幻風・莉絲', font=F(68), fill=(6, 48, 45)); o.convert('RGB').save(out, quality=92)
