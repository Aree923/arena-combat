"""有瀏海／無瀏海並排：python3 bangs_sheet.py <有瀏海截圖> <無瀏海截圖> <輸出.jpg>"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../amy'))
from sheets_util import *
W = 620; o, d = new(W*4, 84+(W+50)*2, '菲爾　有瀏海與無瀏海（同一鏡頭）')
for r, (p, t) in enumerate(((sys.argv[1], 'A　有瀏海'), (sys.argv[2], 'B　無瀏海'))):
    I = lambda k: Image.open(f'{p}/{k}.png').convert('RGBA'); g = I('g_f'); w, h = g.size
    row(d, o, 84+r*(W+50), [(I('h_front'), f'{t}　正面'), (I('h_q'), '斜前'), (I('h_ql'), '另一側'), (g.crop((int(w*.14), int(h*.14), int(w*.86), int(h*.86))), '遊戲距離')], W, W)
o.save(sys.argv[3], quality=90)
