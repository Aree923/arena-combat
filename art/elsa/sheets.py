"""給使用者看的粗模圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
S, O, B = sys.argv[1:4]; os.makedirs(O, exist_ok=True); I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
W, H = 622, 871
o, d = new(W*4, 84+H+50+W+50, '水鏡・艾莎　粗模：比例與外觀方向（六塊水晶石版）'); row(d, o, 84, [(I('front'), '正面'), (I('q'), '斜前'), (I('side'), '左側'), (I('back'), '背面')], W, H); row(d, o, 134+H, [(I('h_front'), '臉與髮型'), (I('h_q'), '水晶頭冠'), (I('h_ql'), '左側'), (I('h_back'), '平切長直髮')], W, W); o.save(f'{O}/艾莎 01 粗模.jpg', quality=90)
o, d = new(560*4+430, 84+840+50, '遊戲現有與新模型（同一鏡頭）'); row(d, o, 84, [(I('go_f'), '遊戲現有'), (I('g_f'), '新模型'), (I('go_b'), '遊戲現有・背面'), (I('g_b'), '新模型・背面')], 560, 840, (140, 35, 560, 665))
for y, k, t in ((84, 'o_h', '現有'), (84+430, 'h_front', '新')): im = I(k).resize((400, 400), Image.LANCZOS); o.paste(im, (560*4+10, y), im); d.text((560*4+210, y+415), t, font=F(26), fill=INK, anchor='mm')
o.save(f'{O}/艾莎 02 新舊對照.jpg', quality=90)

J = lambda k: Image.open(f'{B}/{k}.png').convert('RGBA')
o, d = new(620*4, 84+620+50, '兩種髮型'); row(d, o, 84, [(I('h_front'), 'A 平齊瀏海'), (I('h_q'), 'A 斜前'), (J('h_front'), 'B 無瀏海'), (J('h_q'), 'B 斜前')], 620, 620); o.save(f'{O}/艾莎 03 有瀏海與無瀏海.jpg', quality=90)

R = lambda v, k: Image.open(f'{B}/../prev/{v}/{k}.png').convert('RGBA')
w, h = 480, 672; o, d = new(w*6, 84+h+50, '六面水鏡 → 六塊水晶石（同一鏡頭）')
for im in (): pass
row(d, o, 84, [(R('sA', 'front'), '修改前・正面'), (I('front'), '修改後・A 平齊瀏海'), (J('front'), '修改後・B 無瀏海'), (R('sA', 'back'), '修改前・背面'), (I('back'), '修改後・背面'), (I('q'), '修改後・斜前')], w, h); o.save(f'{O}/艾莎 04 水晶石 前後對照.jpg', quality=90)
