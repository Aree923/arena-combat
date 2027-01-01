"""大招的前後對照影片：上面改動前、下面改動後。先用遊戲實際鏡頭（正常速度、慢動作），再用側面鏡頭。
python3 ultimate_film.py <素材資料夾> <輸出.mp4> <標題>。素材資料夾內要有 gold、game（遊戲鏡頭的前、後）與 old、new（側面的前、後），都由 compare_film.mjs 的 finale 拍成"""
import glob, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
src, out, title = sys.argv[1:4]; W, H, TOP = 1280, 720, 64
font = ([p for p in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in p and 'Bold' in p] + ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'])[0]; F = lambda s: ImageFont.truetype(font, s)
enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H*2+TOP}', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
total = 0
for (before, after), where, slow in ((('gold', 'game'), '遊戲實際鏡頭', 1), (('gold', 'game'), '遊戲實際鏡頭　慢動作 1/2', 2), (('old', 'new'), '側面', 1)):
    n = min(len(glob.glob(f'{src}/{s}/finale_*.jpg')) for s in (before, after))
    for i in range(n):
        o = Image.new('RGB', (W, H*2+TOP), (24, 34, 36)); d = ImageDraw.Draw(o)
        for k, side in enumerate((before, after)):
            im = Image.open(f'{src}/{side}/finale_{i:03d}.jpg'); o.paste(im, ((W-im.width)//2, TOP+H*k))
            d.rounded_rectangle((16, TOP+H*k+16, 156, TOP+H*k+66), 10, fill=(24, 34, 36)); d.text((86, TOP+H*k+41), ('改動前', '改動後')[k], font=F(32), fill=((200, 208, 208), (140, 240, 210))[k], anchor='mm')
        d.rectangle((0, TOP+H-2, W, TOP+H+1), fill=(24, 34, 36)); d.text((W//2, TOP//2), f'{title}　{where}', font=F(34), fill='white', anchor='mm')
        b = o.tobytes()
        for _ in range(slow): enc.stdin.write(b); total += 1
enc.stdin.close(); enc.wait(); print(f'{total/60:.0f} 秒')
