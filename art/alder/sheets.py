"""把截圖排成給使用者看的對照圖：python3 sheets.py <截圖資料夾> <輸出資料夾>"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
fonts = [f for f in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in f and 'Bold' in f]
F = lambda s: ImageFont.truetype(fonts[0], s) if fonts else ImageFont.load_default(s)  # 沒有中文字型時標題會是方框：apt install fonts-noto-cjk
def sheet(name, rows, w, h, title, note=''):
    n = max(map(len, rows)); o = Image.new('RGBA', (w*n, (h+60)*len(rows)+90), (236, 232, 234, 255)); d = ImageDraw.Draw(o)
    d.text((30, 44), title, font=F(34), fill=(38, 28, 34), anchor='lm'); d.text((w*n-30, 44), note, font=F(22), fill=(120, 108, 114), anchor='rm')
    for r, row in enumerate(rows):
        for i, (k, t) in enumerate(row): y = 90+r*(h+60); o.alpha_composite(Image.open(f'{src}/{k}.png').convert('RGBA').resize((w, h), Image.LANCZOS), (w*i, y)); d.text((w*i+w//2, y+h+26), t, font=F(26), fill=(38, 28, 34), anchor='mm')
    o.convert('RGB').save(f'{out}/{name}', quality=90)
sheet('01 全身四面.jpg', [[('front', '正面'), ('q', '斜前'), ('side', '左側'), ('back', '背面')]], 600, 1200, '焰心・阿爾')
sheet('02 臉與頭髮.jpg', [[('h_front', '正面'), ('h_q', '斜前（左）'), ('h_side', '左側')], [('h_ql', '斜前（右）'), ('h_bq', '斜後'), ('h_back', '背面')]], 640, 640, '臉與頭髮')
sheet('03 與遊戲現有模型對照.jpg', [[('go_f', '遊戲現有'), ('g_f', '新模型'), ('go_b', '遊戲現有・背面'), ('g_b', '新模型・背面')]], 600, 600, '與遊戲現有模型對照', '同一鏡頭')
