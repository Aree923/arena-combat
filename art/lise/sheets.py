"""把截圖排成給使用者看的圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); font = [f for f in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in f and 'Bold' in f]; F = lambda s: ImageFont.truetype(font[0], s) if font else ImageFont.load_default(s)
def sheet(name, rows, w, h, title, note='', crop=None):
    n = max(map(len, rows)); o = Image.new('RGBA', (w*n, (h+56)*len(rows)+84), (236, 232, 234, 255)); d = ImageDraw.Draw(o); d.text((30, 42), title, font=F(34), fill=(30, 40, 38), anchor='lm'); d.text((w*n-30, 42), note, font=F(22), fill=(110, 120, 116), anchor='rm')
    for r, row in enumerate(rows):
        for i, (k, t) in enumerate(row):
            im = Image.open(f'{src}/{k}.png').convert('RGBA'); im = im.crop(crop) if crop else im; y = 84+r*(h+56); o.alpha_composite(im.resize((w, h), Image.LANCZOS), (w*i, y)); d.text((w*i+w//2, y+h+24), t, font=F(26), fill=(30, 40, 38), anchor='mm')
    o.convert('RGB').save(f'{out}/{name}', quality=90)
sheet('莉絲 01 全身四面.jpg', [[('front', '正面'), ('q', '斜前'), ('side', '左側'), ('back', '背面')]], 720, 1120, '幻風・莉絲　步驟二：貼圖', '遊戲的卡通材質，還沒做動作')
sheet('莉絲 02 臉與頭髮.jpg', [[('h_front', '正面'), ('h_q', '斜前（左）'), ('h_side', '左側')], [('h_ql', '斜前（右）'), ('h_bq', '斜後'), ('h_back', '背面')]], 640, 640, '臉與頭髮')
sheet('莉絲 03 與遊戲現有模型對照.jpg', [[('go_f', '遊戲現有'), ('g_f', '新模型'), ('go_b', '遊戲現有・背面'), ('g_b', '新模型・背面')]], 600, 600, '與遊戲現有模型對照', '同一鏡頭', (100, 50, 600, 650))
sheet('莉絲 04 細節.jpg', [[('d_chest', '領口與斜襟'), ('d_sleeve', '手臂'), ('d_skirt', '花瓣裙')], [('d_hand', '手套與匕首'), ('d_leg', '靴與踝翅'), ('d_top', '頭頂')]], 640, 640, '細節')
sheet('莉絲 05 風刃匕首.jpg', [[('w_side', '側面')]], 1200, 480, '風刃匕首（左右手各一把）')
if len(sys.argv) > 3:
    import shutil
    for k in ('front', 'q', 'back', 'h_front', 'h_q', 'h_back'): shutil.copy(f'{sys.argv[3]}/{k}.png', f'{src}/prev_{k}.png')
    sheet('莉絲 00 上一版與這一版.jpg', [[('prev_front', '上一版'), ('front', '這一版'), ('prev_q', '上一版'), ('q', '這一版'), ('prev_back', '上一版'), ('back', '這一版')]], 540, 840, '上一版與這一版', '同一鏡頭、同一比例尺')
    sheet('莉絲 06 瀏海修正對照.jpg', [[('prev_h_front', '上一版'), ('prev_h_q', '上一版'), ('prev_h_back', '上一版')], [('h_front', '這一版'), ('h_q', '這一版'), ('h_back', '這一版')]], 620, 620, '瀏海修正', '同一鏡頭')
T = Image.new('RGB', (2560, 1024), (40, 44, 44))
for i, k in enumerate(('body', 'head', 'mask')):
    f = os.path.join(os.path.dirname(os.path.abspath(out)), f'lise_{k}.png')
    if os.path.exists(f): T.paste(Image.open(f).convert('RGB'), (1024*i, 0))
T.save(f'{out}/莉絲 07 貼圖.jpg', quality=88)
