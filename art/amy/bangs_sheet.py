"""瀏海前後對照：python3 bangs_sheet.py <第一版截圖> <新版粗模截圖> <新版上色截圖> <輸出資料夾>"""
import sys
from sheets_util import *
a, b, c, O = sys.argv[1:5]; I = lambda d, k: Image.open(f'{d}/{k}.png').convert('RGBA'); W = 620; N = (('h_front', '正面'), ('h_q', '斜前'), ('h_side', '左側'))
o, d = new(W*3, 84+3*(W+50), '瀏海前後對照（同一鏡頭）')
for r, (s, t) in enumerate(((a, '改之前'), (b, '改之後・粗模'), (c, '改之後・上色試畫'))): row(d, o, 84+r*(W+50), [(I(s, k), f'{t}　{n}') for k, n in N], W, W)
o.save(f'{O}/艾米 04 瀏海前後對照.jpg', quality=90)
C = (100, 0, 800, 1400); W, H = 520, 1040; o, d = new(W*4, 84+H+50, '雨星・艾米　上色試畫'); row(d, o, 84, [(I(c, k), n) for k, n in (('front', '正面'), ('q', '斜前'), ('side', '左側'), ('back', '背面'))], W, H, C); o.save(f'{O}/艾米 05 全身上色試畫.jpg', quality=90)
