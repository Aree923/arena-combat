"""分身草案的圖：python3 clone_sheet.py <截圖資料夾> <輸出.jpg>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
S, O = sys.argv[1:3]; I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
o, d = new(1800, 1750, '艾莉絲的水墨分身（草案）：中間是本體，兩側是分身'); im = I('group'); o.paste(im, (0, 50), im)
for i, (k, t) in enumerate((('c_h', '分身・臉'), ('c_h2', '分身・斜前'), ('c_f', '分身・全身'), ('c_b', '分身・背面'))): im = I(k).resize((448, 640), Image.LANCZOS); o.paste(im, (450*i, 1050), im); d.text((450*i+224, 1715), t, font=F(26), fill=INK, anchor='mm')
o.save(O, quality=90)
