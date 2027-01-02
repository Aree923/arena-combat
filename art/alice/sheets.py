"""給使用者看的粗模圖（新舊同一鏡頭）：python3 sheets.py <舊截圖> <新截圖> <輸出資料夾>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
A, S, O = sys.argv[1:4]; os.makedirs(O, exist_ok=True); I = lambda d, k: Image.open(f'{d}/{k}.png').convert('RGBA')
W, H = 500, 778; V = (('front', '正面'), ('q', '斜前'), ('side', '左側'), ('back', '背面'))
o, d = new(W*4, 84+(H+50)*2+10, '白銀・艾莉絲　上排遊戲現有，下排新模型（同一鏡頭）')
for i, (D, t) in enumerate(((A, '現有'), (S, '新'))): row(d, o, 84+i*(H+50), [(I(D, k), f'{t}・{n}') for k, n in V], W, H)
o.save(f'{O}/艾莉絲 04 細節完成・新舊對照.jpg', quality=90)
V = (('h_front', '臉與軍帽'), ('h_q', '斜前'), ('b_f', '上身'), ('b_b', '背後')); W = 500
o, d = new(W*4, 84+(W+50)*2+10, '細節：上排遊戲現有，下排新模型（同一鏡頭）')
for i, (D, t) in enumerate(((A, '現有'), (S, '新'))): row(d, o, 84+i*(W+50), [(I(D, k), f'{t}・{n}') for k, n in V], W, W)
o.save(f'{O}/艾莉絲 05 細節完成・近看.jpg', quality=90)
