"""給使用者看的粗模圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
S, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__)); F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); BG, INK = (236, 236, 242), (34, 51, 92)
I = lambda k: Image.open(f'{S}/{k}.png').convert('RGBA')
def row(d, o, y, items, w, h, crop=None):
    for i, (im, t) in enumerate(items): im = (im.crop(crop) if crop else im).resize((w, h), Image.LANCZOS); o.paste(im, (w*i, y), im); d.text((w*i+w//2, y+h+24), t, font=F(26), fill=INK, anchor='mm')
def new(w, h, t): o = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(o); d.text((30, 42), t, font=F(34), fill=INK, anchor='lm'); return o, d
C = (100, 0, 800, 1400); W, H = 520, 1040
o, d = new(W*4, 84+H+50+W+50, '雨星・艾米　粗模：比例與外觀方向'); row(d, o, 84, [(I('front'), '正面'), (I('q'), '斜前'), (I('side'), '左側'), (I('back'), '背面')], W, H, C); row(d, o, 134+H, [(I('h_front'), '臉'), (I('h_q'), '斜前'), (I('h_back'), '後腦'), (I('gun').rotate(-90), '雨星手槍')], W, W); o.save(f'{O}/艾米 01 粗模.jpg', quality=90)
o, d = new(2240, 84+560+50, '遊戲現有與新模型（同一鏡頭）'); row(d, o, 84, [(I('go_f').crop((100, 50, 600, 650)), '遊戲現有'), (I('g_f').crop((100, 50, 600, 650)), '新模型'), (I('go_b').crop((100, 50, 600, 650)), '遊戲現有・背面'), (I('g_b').crop((100, 50, 600, 650)), '新模型・背面')], 467, 560); o = o.crop((0, 0, 467*4, o.height)); o.save(f'{O}/艾米 02 新舊對照.jpg', quality=90)
L = Image.open(f'{HERE}/../lise/preview/莉絲 01 全身四面.jpg').convert('RGBA').crop((80, 84, 640, 1204)); E = Image.open(f'{HERE}/../ethan/preview/伊森 04 全身四面.jpg').convert('RGBA').crop((0, 84, 560, 1204))
o, d = new(1680, 84+1120+50, '三人並排（同一比例尺）'); row(d, o, 84, [(E, '雷羽・伊森'), (I('front').resize((720, 1120)).crop((80, 0, 640, 1120)), '雨星・艾米'), (L, '幻風・莉絲')], 560, 1120); o.save(f'{O}/艾米 03 三人並排.jpg', quality=90)
