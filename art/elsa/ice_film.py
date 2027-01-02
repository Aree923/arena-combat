"""艾莎冰封大招的前後對照影片：上面改動前、下面改動後，角落是雙方累計受到的傷害。
python3 art/elsa/ice_film.py <素材資料夾> <輸出.mp4>。素材由 compare_film.mjs 的 ice_arrow、ice_blast 拍成（gold、game＝遊戲鏡頭前、後；old、new＝側面前、後）"""
import glob, json, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]; W, H, TOP = 1280, 720, 64
font = ([p for p in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in p and 'Bold' in p] + ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'])[0]; F = lambda s: ImageFont.truetype(font, s)
enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H*2+TOP}', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
INK = (24, 34, 36)
for clip, sides, title, slow in (('ice_arrow', ('gold', 'game'), '對手的箭已經射出才開大招（慢動作 1/2）', 2), ('ice_blast', ('gold', 'game'), '對手一直砍，最後破冰爆炸', 1), ('ice_blast', ('old', 'new'), '對手一直砍，最後破冰爆炸（側面）', 1)):
    hurt = [json.load(open(f'{src}/{s}/{clip}_hurt.json')) for s in sides]
    for i in range(min(map(len, hurt))):
        o = Image.new('RGB', (W, H*2+TOP), INK); d = ImageDraw.Draw(o)
        for k, side in enumerate(sides):
            im = Image.open(f'{src}/{side}/{clip}_{i:03d}.jpg'); y = TOP+H*k; o.paste(im, ((W-im.width)//2, y)); me, foe = hurt[k][i]
            d.rounded_rectangle((16, y+16, 156, y+66), 10, fill=INK); d.text((86, y+41), ('改動前', '改動後')[k], font=F(32), fill=((200, 208, 208), (140, 240, 210))[k], anchor='mm')
            d.rounded_rectangle((16, y+H-116, 316, y+H-20), 10, fill=INK)
            d.text((32, y+H-92), f'艾莎受到傷害 {me:.0f}', font=F(26), fill=(255, 130, 120) if me else 'white', anchor='lm'); d.text((32, y+H-46), f'對手受到傷害 {foe:.0f}', font=F(26), fill='white', anchor='lm')
        d.rectangle((0, TOP+H-2, W, TOP+H+1), fill=INK); d.text((W//2, TOP//2), title, font=F(34), fill='white', anchor='mm')
        b = o.tobytes()
        for _ in range(slow): enc.stdin.write(b)
enc.stdin.close(); enc.wait()
