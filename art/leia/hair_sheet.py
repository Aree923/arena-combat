"""髮型修改前後對照：python3 hair_sheet.py <舊截圖> <新截圖> <輸出.jpg>"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../amy'))
from sheets_util import *
A, B, O = sys.argv[1:4]; W = 620; N = [('f', '正面'), ('q', '斜前'), ('s', '側面'), ('b', '後方')]
o, d = new(W*4, 84+(W+50)*2, '戰歌・蕾雅　髮型修改（上排：修改前　下排：修改後）')
for r, S in enumerate((A, B)): row(d, o, 84+(W+50)*r, [(Image.open(f'{S}/{k}.png').convert('RGBA'), ('修改前・' if r == 0 else '修改後・')+t) for k, t in N], W, W)
o.save(O, quality=90)
