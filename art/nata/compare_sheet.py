"""上一版與這一版（同一鏡頭）：python3 compare_sheet.py <舊截圖> <新截圖> <輸出檔> <標題>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
a, b, O, title = sys.argv[1:5]; I = lambda d, k: Image.open(f'{d}/{k}.png').convert('RGBA'); W, H = 560, 871
o, d = new(W*4, 84+H+50+W+50, title)
row(d, o, 84, [(I(a, 'front'), '改之前　正面'), (I(b, 'front'), '改之後　正面'), (I(a, 'q'), '改之前　斜前'), (I(b, 'q'), '改之後　斜前')], W, H)
row(d, o, 134+H, [(I(a, 'h_front'), '改之前　臉'), (I(b, 'h_front'), '改之後　臉'), (I(a, 'back').crop((100, 150, 800, 850)), '改之前　背面'), (I(b, 'back').crop((100, 150, 800, 850)), '改之後　背面')], W, W)
o.save(O, quality=90)
