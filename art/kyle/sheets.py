"""給使用者看的圖：python3 sheets.py <新截圖> <舊截圖> <輸出資料夾>"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_d, '../amy'))
from sheets_util import *
a, b, O = sys.argv[1:4]; I = lambda d, k: Image.open(f'{d}/{k}.png').convert('RGBA'); W, H = 560, 871
o, d = new(W*4, 84+H+50+W+50, '嵐刃・凱爾　新舊對照')
row(d, o, 84, [(I(b, 'front'), '原本　正面'), (I(a, 'front'), '新的　正面'), (I(b, 'back'), '原本　背面'), (I(a, 'back'), '新的　背面')], W, H)
row(d, o, 134+H, [(I(b, 'h_front'), '原本　臉'), (I(a, 'h_front'), '新的　臉'), (I(b, 'h_side'), '原本　側面'), (I(a, 'h_side'), '新的　側面')], W, W); o.save(f'{O}/凱爾 01 新舊對照.jpg', quality=90)
o, d = new(W*4, 84+H+50+W+50, '嵐刃・凱爾　細節')
row(d, o, 84, [(I(a, 'q'), '斜前'), (I(a, 'side'), '左側')], W, H); h = I(a, 'hold').crop((0, 0, 1100, 1400)).resize((684, H), Image.LANCZOS); o.paste(h, (W*2+200, 84), h); d.text((W*3, 84+H+22), '拿刀', font=F(26), fill=INK, anchor='mm')
row(d, o, 134+H, [(I(a, 'h_q'), '臉　斜前'), (I(a, 'c1'), '外套與背帶'), (I(a, 'c3'), '背面')], W, W); s = I(a, 'sword'); s = s.crop(s.getbbox()); s = s.resize((W-30, int((W-30)*s.height/s.width)), Image.LANCZOS); o.paste(s, (W*3+15, 134+H+200), s); d.text((W*3+W//2, 134+H+W+22), '彎刀', font=F(26), fill=INK, anchor='mm'); o.save(f'{O}/凱爾 02 細節.jpg', quality=90)
