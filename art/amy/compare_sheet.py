"""上一版與這一版（同一鏡頭）：python3 compare_sheet.py <舊截圖> <新截圖> <輸出檔> <標題>"""
import sys
from sheets_util import *
a, b, O, title = sys.argv[1:5]; I = lambda d, k: Image.open(f'{d}/{k}.png').convert('RGBA'); W = 620; N = (('h_front', '正面'), ('h_q', '斜前'), ('h_side', '左側')); H = 1240
o, d = new(W*5, 84+2*(W+50), title)
for r, (s, t) in enumerate(((a, '改之前'), (b, '改之後'))): row(d, o, 84+r*(W+50), [(I(s, k), f'{t}　{n}') for k, n in N], W, W)
for i, (s, t) in enumerate(((a, '改之前　全身'), (b, '改之後　全身'))): im = I(s, 'front').crop((100, 0, 800, 1400)).resize((W, H), Image.LANCZOS); x = W*(3+i); o.paste(im, (x, 109), im); d.text((x+W//2, 109+H+24), t, font=F(26), fill=INK, anchor='mm')
o.save(O, quality=90)
