"""把 compare_film.mjs 拍的新舊畫面並排成影片：python3 compare_film.py <素材資料夾> <輸出.mp4> <角色名稱> [左標題 右標題]。每個動作先正常速度，再慢動作"""
import glob, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
src, out, who = sys.argv[1:4]; LEFT, RIGHT = sys.argv[4:6] or ('原本', '新的'); W, H, TOP = 800, 720, 90
f = ([p for p in glob.glob('/usr/share/fonts/**/*', recursive=True) if 'CJK' in p and 'Bold' in p] + ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'])[0]; F = lambda s: ImageFont.truetype(f, s)
# 名稱、標題、慢動作倍數（1 表示不重播）、正常速度播幾次
SKILLS = {'白銀・艾莉絲': ('普攻五段', 'Q 群墨', 'E 銀流步', '大招 萬筆歸一'), '嵐刃・凱爾': ('普攻五段', 'Q 嵐牙突進', 'E 迴嵐刃', '大招 嵐獄千斬'), '水鏡・艾莎': ('普攻四箭', 'Q 折光五矢', 'E 水鏡牆', '大招 萬鏡箭雨'), '焰心・阿爾': ('普攻五段', 'Q 焰刃', 'E 焰突', '大招 烈焰領域'), '山嶽・多恩': ('普攻三段', 'Q 石柱牢籠', 'E 負岳突進', '大招 擎天群岳'), '雷羽・伊森': ('普攻四箭', 'Q 傳雷箭', 'E 羽躍', '大招 追獵雷雲'), '鳳羽・菲爾': ('普攻四箭', 'Q 鳳羽', 'E 浴火', '大招 鳳凰降臨'), '雨星・艾米': ('普攻五段', 'Q 雨星水域', 'E 囚星泡', '大招 星墜暴雨'), '戰歌・蕾雅': ('普攻四段', 'Q 戰歌衝擊', 'E 迴旋戰斧', '大招 終章・萬軍'), '深淵・娜塔': ('普攻三段', 'Q 水壓牽引', 'E 深淵重壓', '大招 深淵漩渦')}.get(who, ('普攻六段', 'Q 雙影隨行', 'E 穿風', '大招 千影亂舞'))
LIST = [('idle', '待機', 1, 1), ('walk', '走路 側面', 3, 1), ('walk_front', '走路 正面', 3, 1), ('run', '跑步 側面', 3, 1), ('run_front', '跑步 正面', 3, 1), ('combo', SKILLS[0], 3, 1), ('heavy', '重攻擊', 3, 1), ('dash', '閃避接衝刺攻擊', 3, 1), ('dodge_front', '往前閃避', 4, 1), ('dodge_back', '往後閃避', 4, 1), ('dodge_left', '往左閃避', 4, 1), ('dodge_right', '往右閃避', 4, 1),
        ('skill1', SKILLS[1], 2, 1), ('skill2', SKILLS[2], 3, 1), ('ultimate', SKILLS[3], 2, 1), ('finale', SKILLS[3], 2, 1), ('storm', SKILLS[3]+' 看兩個人', 2, 1), ('hit_light', '受擊', 3, 1), ('hit_heavy', '被擊飛再起身', 2, 1), ('stunned', '失衡', 1, 1), ('defeated', '倒下', 1, 1),
        ('shoot_front', '往前走＋普攻', 3, 1), ('shoot_back', '後退＋普攻', 3, 1), ('shoot_left', '往左走＋普攻', 3, 1), ('shoot_right', '往右走＋普攻', 3, 1), ('shoot_slant', '斜前方走＋普攻', 3, 1), ('shoot_heavy', '斜後方走＋重攻擊', 3, 1)]
enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W*2}x{H+TOP}', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
total = 0; marks = []
def frame(name, i, title, slow):
    o = Image.new('RGB', (W*2, H+TOP), (24, 34, 36)); d = ImageDraw.Draw(o)
    for k, side in enumerate(('old', 'new')): o.paste(Image.open(f'{src}/{side}/{name}_{i:03d}.jpg'), (W*k, TOP))
    d.rectangle((W-2, TOP, W+1, H+TOP), fill=(24, 34, 36)); d.text((W, TOP//2), title, font=F(40), fill='white', anchor='mm'); d.text((30, TOP//2), LEFT, font=F(34), fill=(190, 200, 200), anchor='lm'); d.text((W*2-30, TOP//2), RIGHT, font=F(34), fill=(140, 240, 210), anchor='rm')
    if slow > 1: d.rounded_rectangle((W-110, TOP+14, W+110, TOP+62), 10, fill=(24, 34, 36)); d.text((W, TOP+38), f'慢動作 1/{slow}', font=F(28), fill=(255, 226, 150), anchor='mm')
    return o.tobytes()
for name, title, slow, times in LIST:
    n = min(len(glob.glob(f'{src}/{s}/{name}_[0-9][0-9][0-9].jpg')) for s in ('old', 'new'))
    if not n: continue
    marks.append(f'{total/60:5.1f} 秒　{title}')
    for s in [1]*times+([slow] if slow > 1 else []):
        for i in range(n):
            b = frame(name, i, title, s)
            for _ in range(s): enc.stdin.write(b); total += 1
enc.stdin.close(); enc.wait(); print('\n'.join(marks)); print(f'共 {total/60:.0f} 秒')
