"""給使用者看的圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import sys
from PIL import Image, ImageDraw, ImageFont
S, O = sys.argv[1:3]; F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); BG, INK = (236, 236, 242), (38, 36, 66)
I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
def row(o, d, y, items, w, h, crop=None):
    for i, (im, t) in enumerate(items): im = (im.crop(crop) if crop else im).resize((w, h), Image.LANCZOS); o.paste(im, (w*i, y), im); d.text((w*i+w//2, y+h+22), t, font=F(26), fill=INK, anchor='mm')
def new(w, h, t): o = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(o); d.text((30, 40), t, font=F(34), fill=INK, anchor='lm'); return o, d
C = (150, 0, 850, 1400); W, H = 560, 1120
o, d = new(W*4, 84+H+50, '雷羽・伊森　細節與貼圖'); row(o, d, 84, [(I('front'), '正面'), (I('q'), '斜前'), (I('side'), '左側'), (I('back'), '背面')], W, H, C); o.save(f'{O}/伊森 04 全身四面.jpg', quality=90)
o, d = new(2100, 84+700+50, '臉與頭髮'); row(o, d, 84, [(I('h_front'), '正面'), (I('h_q'), '斜前（左）'), (I('h_ql'), '斜前（右）')], 700, 700); o.save(f'{O}/伊森 05 臉與頭髮.jpg', quality=90)
o, d = new(2100, 84+2*750, '服裝與弓'); row(o, d, 84, [(I('d1'), '羽毛短披'), (I('d2'), '閃電衣襟'), (I('d3'), '箭袋與長擺')], 700, 700); row(o, d, 834, [(I('d4'), '左手護臂'), (I('d5'), '長靴')], 700, 700)
b = I('bow').rotate(90, expand=True).resize((350, 700), Image.LANCZOS); o.paste(b, (1575, 834), b); d.text((1750, 1556), '雷羽弓', font=F(26), fill=INK, anchor='mm'); o.save(f'{O}/伊森 06 服裝與弓.jpg', quality=90)
