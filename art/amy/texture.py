"""艾米的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法來自莉絲；由 amy.py 呼叫。
身體 1024（含手槍、雨披、髮飾）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(外衣=1.0, 前片=1.3, 水滴扣=.8, 兜帽領=1.15, 領口水滴=1.3, 領口帶=.7, 雨披=.95, 雨披滾邊=.55, 傘骨=.4, 雨披水滴=.5, 袖=.85, 喇叭袖口=1.0, 袖帶=.6, 袖口水滴=.9, 手=.9, 腰帶=.8, 腰帶星扣=1.3, 水罐=.7, 水罐蓋=.45, 裙_外層=1.05, 裙_滾邊=.5, 裙_內層=.5, 裙_水滴=.5, 大腿=.8, 短褲_褲管=.5, 短褲_骨盆=.4, 過膝襪=.85, 襪口=.65, 靴筒=1.0, 靴口=.75, 靴水滴=1.0, 靴帶=.6, 鞋身=.9, 鞋底=.5, 槍_機身=1.2, 槍_槍管=.8, 槍_水槽=1.0, 槍_水槽環=.6, 槍_星徽=1.1, 髮圈=.9, 水滴髮夾=1.3, 星星髮夾=1.3, 頭皮=.22, 髮_內層=.3, 髮_後腦=.62, 髮_瀏海=.82, 髮_瀏海底=.45, 髮_側面=.6, 髮_馬尾=.62, 頸=1.1, 額頭=1.0)
TUBES = {'外衣', '大腿', '過膝襪', '靴筒', '短褲_褲管', '短褲_骨盆', '雨披', '裙_外層', '裙_內層', '袖', '喇叭袖口'}  # 圓管或薄布：縱向的網格邊不是稜線
DROP = [(0, 1.0), (.10, .74), (.30, .40), (.52, .05), (.60, -.25), (.50, -.60), (.28, -.84), (0, -.92)]
STAR = [(0, 1), (.235, .324), (.951, .309), (.380, -.124), (.588, -.809), (0, -.40)]
fit = lambda K_, x0, y0, r: [(x0+x*r, y0+y*r) for x, y in K_]
both = lambda K_: K_+[(-x, y) for x, y in K_[::-1]]
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64)
    gem, gold, grey, skin, veil = A.m_('水光'), A.m_('星黃'), A.m_('灰白'), A.m_('皮膚'), A.is_('雨披'); white = A.m_('白衣', '雨靴') | A.is_('裙_內層'); navy = A.m_('深藍', '內裡', '手套', '襪子', '內襯'); sky = A.m_('天藍', '靴底'); white &= ~navy
    nu, nv = np.zeros_like(x), np.zeros_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    c = np.where(A.m_('內襯')[..., None], hexc(0x36508a), c); occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; up = np.clip(N[..., 1:2], -1, 1)
    # 遮蔽色：白布偏淡紫藍，深藍更沉，天藍偏靛
    calm = np.where(A.is_('裙_外層'), .25, 1)  # 垂下的手臂不在裙子上留下一塊塊的陰影
    c = tone(c, white*calm*(.55*occ+.45*hard), V(.72, .79, .95)); c = tone(c, navy*(.55*occ+.45*hard), V(.56, .56, .74)); c = tone(c, sky*(.5*occ+.5*hard), V(.56, .66, .88)); c = tone(c, veil*occ*.3, V(.78, .86, .97)); c = np.where(navy[..., None], c*(1+.12*up), c); c = tone(c, white*smooth(.2, -.6, N[..., 1])*.28, V(.82, .88, .98))
    s_ = ndi.gaussian_filter(sh, 1.5); c = np.where(skin[..., None], hexc(0xffe4d6), c); c = tone(c, skin*(.45*occ+.06*smooth(.4, .6, s_)), V(.96, .78, .76)); c = tone(c, skin*smooth(.70, .655, y)*.35, V(1, .87, .84)); c = over(c, skin*smooth(.55, .95, N[..., 2])*.30, V(1, .95, .92))
    LINE, LT = V(.62, .72, .92), hexc(0x8fc4f6)
    # 外衣：公主線、肩線與沿前片的細線；前片是斜雨絲
    q = A.is_('外衣'); aa = np.arctan2(np.abs(z), x); seam = q*lines((aa-(.62+.16*smooth(1.28, 1.05, y)))*.10, .0014)+q*lines(z, .0013)*(y < 1.25)+(q & (z < 0))*lines(x, .0013); c = tone(c, seam, LINE); e = np.interp(y, [1.0, 1.08, 1.16, 1.24, 1.30, 1.34], [.030, .028, .040, .052, .046, .034]); c = over(c, q*(z > 0)*lines(x-e-.0095, .0016)*.9, LT)
    q = A.is_('前片') & A.m_('深藍'); rain = lines(np.mod(P[..., 0]*.94+y*.34, .0115)-.0058, .0008)*smooth(.35, .5, np.mod(y*17+np.floor((P[..., 0]*.94+y*.34)/.0115)*.37, 1)); c = over(c, q*rain*.38, hexc(0x7fb4f0)); c = tone(c, q*lines(P[..., 0], .0012)*.8, V(.5, .52, .7)); c = over(c, q*smooth(1.12, 1.01, y)*.22, hexc(0x4a86d8))
    # 兜帽：車線；背後一枚水滴徽，中間一顆星
    q = A.is_('兜帽領') & A.m_('白衣'); rim = q & (y > 1.365); c = tone(c, q*(z < 0)*lines(x-.052-.25*(y-1.30), .0013)*(y < 1.345)*.8, LINE); bk = q & (z < -.05) & (N[..., 2] < -.25); em = stencil([(both(fit(DROP, 0, 1.300, .036)), 255)], (-.06, 1.24, .06, 1.35))(P[..., 0], y)*bk/255; inn = stencil([(both(fit(DROP, 0, 1.299, .029)), 255)], (-.06, 1.24, .06, 1.35))(P[..., 0], y)*bk/255; st = stencil([(both(fit(STAR, 0, 1.290, .0145)), 255)], (-.06, 1.24, .06, 1.35))(P[..., 0], y)*bk/255; c = over(c, smooth(.25, .5, em), hexc(0x3f8fe2)); t = smooth(1.33, 1.27, y)[..., None]; c = np.where((inn > .3)[..., None], lerp(hexc(0xbfe6ff), hexc(0x62b6f8), t), c); c = over(c, smooth(.3, .5, st), hexc(0xffe07a)); q = A.is_('兜帽領') & A.m_('深藍'); c = over(c, q*smooth(1.34, 1.38, y)*.2, hexc(0x5a86d0))
    # 雨披：垂直的水痕、一圈圈漣漪、兩側亮邊；半透明，所以畫得比較重
    th = nu*7; gore = np.mod(th, 1)-.5; c = over(c, veil*smooth(.40, .49, np.abs(gore))*.45, hexc(0xffffff)); rng = np.random.default_rng(53)
    for i in range(64): u0, v0, l = rng.uniform(0, 7), rng.uniform(.18, .86), rng.uniform(.05, .13); w = np.exp(-((th-u0)/.018)**2)*smooth(v0-l, v0, nv)*(nv < v0); head_ = np.exp(-((th-u0)/.040)**2-((nv-v0)/.016)**2*1.0); c = over(c, veil*np.clip(w*.55+smooth(.35, .6, head_), 0, 1)*.75, hexc(0xffffff)); c = tone(c, veil*np.exp(-((th-u0-.016)/.030)**2-((nv-v0-.010)/.012)**2)*.4, V(.45, .65, .92))
    for i in range(7):
        for r_, k_ in ((.15, .9), (.25, .6), (.34, .35)): d = np.hypot((th-i-.5), (nv-.80)*1.9); c = over(c, veil*lines((d-r_)*.05, .0011)*k_, hexc(0xffffff))
    c = over(c, veil*smooth(.80, 1, nv)*.45, hexc(0x3f97ec))
    # 袖：手肘皺褶、外側車線；袖口內面
    arm = np.interp(-y, [-1.262, -1.13, -1.08, -1.02, -.95, -.90], [.1235, .149, .155, .161, .170, .177]); a = np.arctan2(z, x-arm); q = A.is_('袖'); c = tone(c, q*lines(z, .0013)*(x > arm), LINE); c = strokes(c, q, a*.032, y, [([(-.02, 1.118), (.015, 1.106), (.05, 1.113)], .0045), ([(.06, 1.092), (.02, 1.082), (-.02, 1.089)], .005), ([(-.05, 1.062), (-.01, 1.053), (.03, 1.059)], .0045), ([(.0, 1.225), (.03, 1.212), (.06, 1.216)], .004)], V(.66, .74, .92), .75); q = A.is_('喇叭袖口') & A.m_('白衣'); c = over(c, q*lines(y-.921+.0, .0015)*.9, LT); c = tone(c, q*smooth(.975, .985, y)*.5, V(.72, .8, .95))
    # 裙：褶子的暗面、裙腳一圈雨滴與星星、細線
    q = A.is_('裙_外層') & ~A.m_('內襯'); an = np.arctan2(P[..., 0], z); fold = np.cos(10*an); c = tone(c, q*smooth(-.1, -.95, fold)*smooth(.97, .86, y)*.55, V(.74, .82, .97)); c = over(c, q*smooth(.55, .98, fold)*smooth(.95, .88, y)*.35, hexc(0xffffff)); lev = nv if nv[q & (y < .83)].mean() > .5 else 1-nv; u_ = np.mod(10*an/math.tau+.5, 1)-.5; v_ = lev; d_ = stencil([(both(fit(DROP, 0, .0, .034)), 255)], (-.06, -.06, .06, .06))(u_*.155, (.775-v_)*.215)*q/255; c = over(c, smooth(.25, .5, d_)*.95, lerp(hexc(0xffffff), hexc(0xd6efff), .3)); u2 = np.mod(10*an/math.tau, 1)-.5; s2 = stencil([(both(fit(STAR, 0, 0, .0115)), 255)], (-.03, -.03, .03, .03))(u2*.145, (.66-v_)*.215)*q/255; c = over(c, smooth(.3, .5, s2)*.95, hexc(0xffe9a0)); c = over(c, q*lines((v_-.955)*.215, .0016)*.9, hexc(0xffffff)); c = tone(c, q*smooth(.10, 0, v_)*.45, V(.72, .8, .95))
    q = A.is_('裙_內層'); c = tone(c, q*smooth(.2, .9, -np.cos(15*an))*.35, V(.72, .82, .97))
    # 襪子：細直紋、膝後皺褶；靴子：亮面雨靴的長反光
    lx = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx); q = A.is_('過膝襪'); c = tone(c, q*lines(np.mod(a*.044, .0075)-.0037, .0007)*.35, V(.6, .6, .78)); c = over(c, q*smooth(.17, .09, np.abs(a-1.02))*smooth(.50, .54, y)*(1-smooth(.59, .63, y))*.28, hexc(0x86a8e0)); c = strokes(c, q, a*.044, y, [([(-.03, .482), (-.07, .472), (-.11, .480)], .005), ([(-.02, .456), (-.06, .448), (-.11, .455)], .005), ([(.03, .440), (.07, .434), (.10, .439)], .004)], V(.5, .52, .7), .7)
    q = A.is_('靴筒'); c = tone(c, q*lines((np.abs(a)-math.pi)*.05, .0016), LINE); c = tone(c, q*smooth(.0, -.9, np.cos(a-1.2))*.40, V(.76, .83, .97)); c = over(c, q*smooth(.20, .13, np.abs(a-1.00))*smooth(.15, .20, y)*(1-smooth(.31, .34, y)), hexc(0xffffff)); c = over(c, q*smooth(.05, .02, np.abs(a-.66))*smooth(.17, .22, y)*(1-smooth(.28, .33, y))*.9, hexc(0xffffff)); c = strokes(c, q, a*.045, y, [([(.02, .168), (.06, .159), (.10, .166)], .004), ([(-.01, .148), (-.05, .139), (-.09, .147)], .0042), ([(.0, .130), (.04, .123), (.09, .128)], .004)], V(.66, .75, .93), .75)
    q = A.is_('鞋身'); c = tone(c, q*smooth(.060, .030, y)*.45, V(.74, .82, .97)); c = tone(c, q*lines(z-.078+.5*np.maximum(0, .06-y), .0015)*.8, LINE); c = over(c, q*smooth(.6, .85, N[..., 1])*(z > .03)*.6, hexc(0xffffff)); q = A.is_('鞋底'); c = over(c, q*smooth(.5, .8, np.sin(z*260))*(y < .013)*.25, hexc(0xbfe0ff)); q = A.is_('手'); c = over(c, q*smooth(.45, .8, N[..., 1])*.2, hexc(0x86a8e0))
    # 手槍：沿 -Y 為前；機身分件線、側面藍條、上緣亮面
    g = A.is_('槍_機身') & A.m_('白衣'); c = tone(c, g*(lines(y+.105, .0013)+lines(y-.045, .0013)), LINE); c = over(c, g*lines(z-.040, .0042)*smooth(.045, .040, y)*smooth(-.105, -.100, y)*.95, hexc(0x4a9be8)); c = tone(c, g*smooth(.045, .020, z)*.35, V(.74, .8, .95)); q = A.is_('槍_機身') & A.m_('深藍'); c = tone(c, q*lines(np.mod(z, .011)-.0055, .0012)*.6, V(.5, .52, .7)); q = A.is_('槍_槍管'); c = over(c, q*smooth(.5, .8, N[..., 2])*.35, hexc(0xbfe0ff))
    # 水光：邊緣深、中間亮，左上一點白；星黃：稜線亮
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): w = (A.key == k) & gem; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0x2f86e6), hexc(0x6fd0ff), smooth(.03, .40, r)[..., None]), c); c = over(c, gem*smooth(.55, .95, r)*.75, hexc(0xe2f7ff)); c = over(c, gem*smooth(.55, .8, N[..., 1])*.35, hexc(0xf2fcff)); q = A.is_('槍_水槽', '水罐'); c = np.where((q & gem)[..., None], lerp(hexc(0x3a9af0), hexc(0x9fe2ff), smooth(-.2, .8, N@norm(V(.3, .5, .8)))[..., None]), c); wave = smooth(.02, .0, np.abs(np.mod(nv*3+.10*np.sin(nu*19), 1)-.5)); c = over(c, q*gem*wave*.6, hexc(0xf2fcff))
    lit = N@norm(V(.35, .75, .55)); c = np.where(gold[..., None], lerp(hexc(0xf0a93a), hexc(0xffe48a), smooth(-.1, .7, lit)[..., None]), c); c = over(c, gold*vex*.7, hexc(0xfff6cf)); c = tone(c, gold*(.5*occ), V(.8, .62, .45)); c = tone(c, grey*(.5*occ+.5*hard), V(.62, .7, .86)); c = over(c, grey*vex*.6, V(1, 1, 1))
    c = over(c, sky*vex*.35, hexc(0xbfe2ff)); c = tone(c, (navy | sky)*np.clip(cave, 0, 1)*.5, V(.5, .55, .78)); c = tone(c, white*cave*.45, V(.68, .77, .94)); c = over(c, navy*vex*.14, hexc(0x86a8e0))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.75*(~gem), V(.36, .42, .62)); soft = skin | white | veil
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave, 0, 1)+.10*vex*grey; M[..., 0] = np.where(soft, M[..., 0]*.6+.24, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float), smooth(.25, .5, em)*.3); M[..., 2] = np.where(grey | gold, 1, np.where(A.m_('雨靴', '天藍', '靴底'), .15, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe6d7), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深藍綠、中段翠綠、底部亮薄荷；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xd3f8ff, 0x7fd0ff, 0x2f7fe0, 0x1a439c, 0x0e2258))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xe2f8ff)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.28, .36, .66)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf4fdff)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xc4b8ff))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x1a2038), hexc(0x35518c), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x4a7ab8), hexc(0x7fb0e2), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc4605e), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.52, .68, .95)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_後腦', '髮_瀏海', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.62, .74, .94)); c = over(c, hair*light*.24, hexc(0xf2faff)); c = tone(c, hair*cave*.22, V(.46, .58, .84)); c = over(c, hair*vex*.08, hexc(0xf2faff))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.42, hexc(0xf0f9ff)); c = over(c, smooth(.45, .10, d)*vis*.14, hexc(0xffffff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('手槍', '披帶'): continue  # 薄紗不擋光
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/amy_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/amy_{key}.png', optimize=True); m = tex_material({'body': '艾米_身體', 'head': '艾米_頭'}[key], f'{out}/amy_{key}.png', mask=f'{out}/amy_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
