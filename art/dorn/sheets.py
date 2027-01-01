"""給使用者看的圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import sys
from PIL import Image, ImageDraw, ImageFont
S, O = sys.argv[1:3]; F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); BG, INK = (238, 236, 232), (58, 44, 34)
I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA'); BIG = 1.12  # 進遊戲後的顯示倍率，身高與原本相同
def new(w, h, t): o = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(o); d.text((30, 40), t, font=F(34), fill=INK, anchor='lm'); return o, d
def stand(o, d, k, x, floor, px, t, scale=1.0):
    """腳底對齊地面；px：每公尺的像素"""
    im = I(k); b = im.getbbox(); m = im.crop(b); q = px*scale/PX; m = m.resize((round(m.width*q), round(m.height*q)), Image.LANCZOS); c = (b[0]+b[2])/2-450; o.paste(m, (round(x-m.width/2+c*q), round(floor-m.height)), m); d.text((x, floor+34), t, font=F(26), fill=INK, anchor='mm')
PX = 1073/1.731
o, d = new(2640, 1120, '山嶽・多恩　原本與新的（同一比例）')
for i, (a, b, t) in enumerate((('c_old', 'c_new', '正面'), ('c_old_q', 'c_new_q', '斜前'), ('c_old_b', 'c_new_b', '背面'))): stand(o, d, a, (190, 1180, 1960)[i], 1030, 470, f'原本　{t}'); stand(o, d, b, (550, 1550, 2340)[i], 1030, 470, f'新的　{t}', BIG)
o.save(f'{O}/多恩 01 新舊對照.jpg', quality=90)
o, d = new(2100, 1520, '臉、頭髮與大劍')
for i, (k, t) in enumerate((('h_front', '正面'), ('h_ql', '斜前'), ('h_back', '背面'))): im = I(k).resize((700, 700), Image.LANCZOS); o.paste(im, (700*i, 84), im); d.text((700*i+350, 812), t, font=F(26), fill=INK, anchor='mm')
im = I('w_side'); im = im.crop(im.getbbox()); q = 620/im.height; im = im.resize((round(im.width*q), 620), Image.LANCZOS); o.paste(im, (1050-im.width//2, 850), im); d.text((1050, 1495), '拿著山稜巨劍（動作還沒做，先看大小）', font=F(26), fill=INK, anchor='mm'); o.save(f'{O}/多恩 02 臉與大劍.jpg', quality=90)
o, d = new(1400, 1120, '和伊森比身形'); stand(o, d, 'eth', 400, 1030, 470, '伊森', 1.05); stand(o, d, 'c_new', 940, 1030, 470, '多恩', BIG); o.save(f'{O}/多恩 03 身形比較.jpg', quality=90)
