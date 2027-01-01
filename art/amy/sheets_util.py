"""排版共用：標題與一列圖"""
from PIL import Image, ImageDraw, ImageFont
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); BG, INK = (236, 236, 242), (34, 51, 92)
def row(d, o, y, items, w, h, crop=None):
    for i, (im, t) in enumerate(items): im = (im.crop(crop) if crop else im).resize((w, h), Image.LANCZOS); o.paste(im, (w*i, y), im); d.text((w*i+w//2, y+h+24), t, font=F(26), fill=INK, anchor='mm')
def new(w, h, t): o = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(o); d.text((30, 42), t, font=F(34), fill=INK, anchor='lm'); return o, d
