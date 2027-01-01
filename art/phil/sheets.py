"""給使用者看的粗模圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
S, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
W, H = 560, 871
o, d = new(W*4, 84+H+50+W+50, '鳳羽・菲爾　粗模：比例與外觀方向'); row(d, o, 84, [(I('front'), '正面'), (I('q'), '斜前'), (I('side'), '左側'), (I('back'), '背面')], W, H); row(d, o, 134+H, [(I('h_front'), '臉與瀏海'), (I('h_q'), '鳳冠與垂珠'), (I('h_ql'), '左側'), (I('h_back'), '及腰大波浪')], W, W); o.save(f'{O}/菲爾 01 粗模.jpg', quality=90)
o, d = new(620*5, 84+620+50, '遊戲現有與新模型（同一鏡頭）'); row(d, o, 84, [(I('go_f'), '遊戲現有'), (I('g_f'), '新模型'), (I('go_b'), '遊戲現有・背面'), (I('g_b'), '新模型・背面')], 620, 620)
for y, k, t in ((84, 'o_h', '現有'), (84+310, 'h_front', '新')): im = I(k).resize((310, 310), Image.LANCZOS); o.paste(im, (620*4+20, y), im); d.text((620*4+360, y+155), t, font=F(26), fill=INK, anchor='lm')
o.crop((0, 0, 620*4+430, o.height)).save(f'{O}/菲爾 02 新舊對照.jpg', quality=90)
