"""粗模給使用者看的圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import glob, sys
from PIL import Image, ImageDraw, ImageFont
S, O = sys.argv[1:3]; f = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'; F = lambda s: ImageFont.truetype(f, s); BG, INK = (236, 236, 242), (38, 36, 66)
I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
def row(o, d, y, items, w, h):
    for i, (im, t) in enumerate(items): im = im.resize((w, h), Image.LANCZOS); o.paste(im, (w*i, y), im); d.text((w*i+w//2, y+h+22), t, font=F(26), fill=INK, anchor='mm')
def new(w, h, t): o = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(o); d.text((30, 40), t, font=F(34), fill=INK, anchor='lm'); return o, d
W, H = 490, 700; o, d = new(W*4, 84+H+50+470+46, '雷羽・伊森　粗模：比例與外觀方向')
row(o, d, 84, [(I('front'), '正面'), (I('q'), '斜前（左）'), (I('side'), '左側'), (I('back'), '背面')], W, H)
row(o, d, 84+H+50, [(I('h_front'), '臉'), (I('h_q'), '斜前（左）'), (I('h_ql'), '斜前（右）')], 470, 470)
b = I('bow').rotate(90, expand=True); b = b.resize((235, 470), Image.LANCZOS); o.paste(b, (1600, 84+H+50), b); d.text((1717, 84+H+50+492), '雷羽弓', font=F(26), fill=INK, anchor='mm'); o.save(f'{O}/伊森 01 粗模.jpg', quality=92)
def same(k, ref):  # 現有模型比較高，縮到和新模型同高、腳底對齊
    a, b = I(k), I(ref); p, q = a.getbbox(), b.getbbox(); z = (q[3]-q[1])/(p[3]-p[1]); a = a.resize((round(a.width*z), round(a.height*z)), Image.LANCZOS); c = Image.new('RGBA', b.size); c.paste(a, ((b.width-a.width)//2, q[3]-round(p[3]*z))); return c
o, d = new(W*4, 84+H+50, '遊戲現有的伊森與新模型（同一角度，身高調成一樣）'); row(o, d, 84, [(same('of', 'front'), '現有'), (I('front'), '新'), (same('ob', 'back'), '現有・背面'), (I('back'), '新・背面')], W, H); o.save(f'{O}/伊森 02 新舊對照.jpg', quality=92)
def sil(k): im = I(k); a = im.split()[3]; z = Image.new('RGBA', im.size, (30, 28, 48, 0)); z.putalpha(a); return z
o, d = new(W*3, 84+H+50+H//2+46, '和阿爾、莉絲站在一起'); N = (('a', '阿爾'), ('e', '伊森（粗模）'), ('l', '莉絲')); row(o, d, 84, [(I(k), t) for k, t in N], W, H)
for i, (k, t) in enumerate(N): z = sil(k).resize((W//2, H//2)); o.paste(z, (W*i+W//4, 84+H+50), z)
d.text((W*3//2, 84+H+50+H//2+20), '黑色剪影', font=F(24), fill=INK, anchor='mm'); o.save(f'{O}/伊森 03 三人並排.jpg', quality=92)
