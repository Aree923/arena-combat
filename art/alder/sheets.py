"""把截圖排成給使用者看的對照圖：python3 sheets.py <截圖資料夾> <輸出資料夾> [上一版截圖資料夾]"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]; prev = sys.argv[3] if len(sys.argv) > 3 else None; os.makedirs(out, exist_ok=True)
fonts = [f for f in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in f and 'Bold' in f]
F = lambda s: ImageFont.truetype(fonts[0], s) if fonts else ImageFont.load_default(s)  # 沒有中文字型時標題會是方框：apt install fonts-noto-cjk
def sheet(name, rows, w, h, title, note=''):
    n = max(map(len, rows)); o = Image.new('RGBA', (w*n, (h+60)*len(rows)+90), (236, 232, 234, 255)); d = ImageDraw.Draw(o)
    d.text((30, 44), title, font=F(34), fill=(38, 28, 34), anchor='lm'); d.text((w*n-30, 44), note, font=F(22), fill=(120, 108, 114), anchor='rm')
    for r, row in enumerate(rows):
        for i, (k, t) in enumerate(row): y = 90+r*(h+60); o.alpha_composite(Image.open(k if '/' in k else f'{src}/{k}.png').convert('RGBA').resize((w, h), Image.LANCZOS), (w*i, y)); d.text((w*i+w//2, y+h+26), t, font=F(26), fill=(38, 28, 34), anchor='mm')
    o.convert('RGB').save(f'{out}/{name}', quality=90)
sheet('01 全身四面.jpg', [[('front', '正面'), ('q', '斜前'), ('side', '左側'), ('back', '背面')]], 600, 1200, '焰心・阿爾')
sheet('02 臉與頭髮.jpg', [[('h_front', '正面'), ('h_q', '斜前（左）'), ('h_side', '左側')], [('h_ql', '斜前（右）'), ('h_bq', '斜後'), ('h_back', '背面')]], 640, 640, '臉與頭髮')
sheet('03 與遊戲現有模型對照.jpg', [[('go_f', '遊戲現有'), ('g_f', '新模型'), ('go_b', '遊戲現有・背面'), ('g_b', '新模型・背面')]], 600, 600, '與遊戲現有模型對照', '同一鏡頭')
sheet('04 細節.jpg', [[('d_chest', '胸前與肩'), ('d_top', '頭頂'), ('d_skirt', '下襬')], [('d_hand', '手與劍'), ('d_leg', '膝、脛甲與靴'), ('h_side', '側髮')]], 640, 640, '細節')
T = Image.new('RGB', (2560, 1024), (40, 36, 40))
for i, k in enumerate(('body', 'head', 'mask')):
    if os.path.exists(f'{src}/alder_{k}.png'): T.paste(Image.open(f'{src}/alder_{k}.png').convert('RGB'), (1024*i, 0))
T.save(f'{out}/06 貼圖.jpg', quality=88)
sheet('07 材質.jpg', [[('z0a', '只有貼圖'), ('z1a', '加上新材質'), ('z0b', '只有貼圖'), ('z1b', '加上新材質'), ('zf', '受擊閃白')]], 480, 600, '材質：金屬反光與餘燼發光', '同一鏡頭')
sheet('05 焰心劍.jpg', [[('w_side', '側面')]], 1200, 420, '焰心劍')
if prev:
    P = lambda k: f'{prev}/{k}.png'
    sheet('00a 全身對照.jpg', [[(P('front'), '上一版'), ('front', '這一版'), (P('side'), '上一版'), ('side', '這一版'), (P('back'), '上一版'), ('back', '這一版')]], 400, 800, '全身對照', '同一鏡頭、同一比例尺')
    sheet('00b 頭髮對照.jpg', [[(P('h_front'), '上一版'), ('h_front', '這一版'), (P('h_q'), '上一版'), ('h_q', '這一版')], [(P('h_side'), '上一版'), ('h_side', '這一版'), (P('h_back'), '上一版'), ('h_back', '這一版')]], 520, 520, '頭髮對照', '同一鏡頭、同一比例尺')
