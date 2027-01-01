"""蕾雅的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法來自艾米；由 leia.py 呼叫。
身體 1024（含戰斧、額冠）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
鋼甲：硬邊反光帶、稜線亮邊、凹折暗線、細刮痕與刻線；紋樣以「聲波」為主題（戰歌）。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(戰衣=.75, 胸甲=1.25, 胸甲紅邊=.6, 戰徽座=.9, 戰徽=1.2, 高領=.5, 護頸=.9, 護頸紅邊=.5, 束腰板甲=1.0, 束腰紅線=.5, 腰帶=.7, 腰扣=1.2, 腰扣寶石=1.1, 短褲_骨盆=.35, 腰甲=1.05, 腰甲紅邊=.5, 左肩甲=1.05, 左肩甲紅邊=.45, 左肩尖角=.75, 右肩甲=.95, 右肩甲紅邊=.45, 手臂=.8, 臂環=.5, 長手套=.5, 護臂=1.1, 護臂紅邊=.5, 手=.9, 長旗=.95, 長旗黑條=.4, 前布=1.0, 褲襪=.75, 腿環=.5, 靴筒=.6, 脛甲=1.05, 脛甲紅紋=.7, 膝甲=1.05, 膝甲紅邊=.6, 鐵靴=.9, 鞋底=.4, 斧_柄=.42, 斧_纏布=.6, 斧_鋼環=.6, 斧_刃=.95, 斧_戰紋=.55, 辮環=.7, 額冠=1.0, 額冠寶石=1.2, 頭皮=.22, 髮_瀏海底=.45, 髮_瀏海=.80, 髮_側面=.6, 髮_長髮內=.34, 髮_長髮=.52, 髮_長髮細=.5, 髮_單辮=.6, 頸=1.1, 額頭=1.0)
TUBES = {'戰衣', '褲襪', '靴筒', '手臂', '長手套', '短褲_骨盆', '長旗', '前布', '高領', '護臂', '左肩甲', '右肩甲', '左肩尖角', '束腰板甲', '胸甲', '護頸', '鐵靴', '斧_柄', '斧_鋼環', '斧_纏布', '腰帶'}  # 圓管或布：縱向的網格邊不是稜線
CREST = [(0, 1.0), (.16, .50), (.52, .62), (.30, .16), (.62, -.10), (.22, -.18), (0, -1.0)]  # 戰徽：向上的斧刃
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
    steel, dark, red, edge, gem, skin = A.m_('鋼'), A.m_('黑鋼'), A.m_('緋紅'), A.m_('刃白'), A.m_('戰紅'), A.m_('皮膚'); flag = A.m_('旗紅'); cloth = A.m_('戰衣', '內裡', '褲襪') | flag; leather = A.m_('手套', '靴子', '鞋底', '纏布'); metal = steel | dark | edge; axe = A.is_(*[d['name'] for d in A.objs if d['name'].startswith('斧_')])
    nu, nv = np.zeros_like(x), np.zeros_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; up = np.clip(N[..., 1:2], -1, 1); occ, hard = occ*~axe, hard*~axe
    # 布與皮
    c = tone(c, (cloth | leather)*(.55*occ+.45*hard), V(.52, .46, .58)); c = np.where((cloth | leather)[..., None], c*(1+.12*up), c)
    s_ = ndi.gaussian_filter(sh, 1.5); c = np.where(skin[..., None], hexc(0xffe2d2), c); c = tone(c, skin*(.45*occ+.10*smooth(.4, .6, s_)), V(.96, .78, .76)); c = over(c, skin*smooth(.55, .95, N[..., 2])*.28, V(1, .95, .92)); c = tone(c, skin*A.is_('手臂')*smooth(1.11, 1.08, y)*.35, V(1, .87, .84))
    # 鋼：天光、硬邊反光帶、地面的暖色反光
    lit = N@norm(V(.30, .78, .55)); gl = ndi.gaussian_filter(lit, 1.0)
    def plate(lo, mid, hi, top): t = gl[..., None]; o = lerp(hexc(lo), hexc(mid), smooth(-.55, -.05, t)); o = lerp(o, hexc(hi), smooth(.22, .30, t)); return lerp(o, hexc(top), smooth(.70, .76, t)*.8)
    c = np.where(steel[..., None], plate(0x6a7089, 0x949bb0, 0xb7becd, 0xe2e7f0), c); c = np.where(dark[..., None], plate(0x2e2e3a, 0x434452, 0x595a6c, 0x7d8096), c); c = np.where((red & ~A.is_('腰帶'))[..., None], plate(0x7c1420, 0xa81c29, 0xc92a36, 0xee5f5f), c); c = over(c, metal*smooth(-.25, -.8, N[..., 1])*.22, hexc(0x8a5a62))
    c = tone(c, metal*(.45*occ+.55*hard), V(.58, .56, .70)); c = tone(c, red*(.5*occ+.5*hard), V(.58, .46, .56))
    etch = np.zeros_like(x)  # 刻線：暗線，下緣一道亮邊
    # 胸甲：寶石往外三道聲波弧；背面戰徽；前中稜線
    q = A.is_('胸甲'); r = np.hypot(x, (y-1.215)*1.05); w = np.zeros_like(x)
    for k, a in ((.052, 1), (.066, .8), (.080, .6)): w = np.maximum(w, lines(r-k, .0017)*a*smooth(.35, .55, x/np.maximum(r, 1e-6)))
    etch = np.maximum(etch, q*(z > 0)*w*(y < 1.262)); bk = q & (z < 0); em = stencil([(both(fit(CREST, 0, 1.198, .040)), 255)], (-.06, 1.14, .06, 1.26))(P[..., 0], y)*bk/255; c = tone(c, np.clip(ndi.gaussian_filter(em, 2)*2.2, 0, 1)*.6, V(.4, .38, .5)); c = over(c, smooth(.35, .6, em), hexc(0xb01c2a)); etch = np.maximum(etch, bk*lines(np.hypot(x, y-1.198)-.050, .0016))
    # 束腰：背中線與斜刻線；腰甲：沿邊的刻線與中央聲波
    q = A.is_('束腰板甲'); etch = np.maximum(etch, q*(z < 0)*lines(x, .0016)); etch = np.maximum(etch, q*dark*lines(np.mod(np.arctan2(x, z)*.10+y*.5, .022)-.011, .0013)*.8)
    q = A.is_('腰甲'); t_ = np.clip((.966-y)/.25, 0, 1.2); etch = np.maximum(etch, q*dark*lines(np.mod(y+.10*np.abs(nu-.5), .020)-.010, .0013)*.55)
    # 肩甲：沿下緣的刻線、鉚釘
    for k_, cx, cy in (('左肩甲', .160, 1.288), ('右肩甲', .152, 1.284)): q = A.is_(k_); az = np.arctan2(z, x-cx); etch = np.maximum(etch, q*lines((nv-.66)*.05, .0015)*.9)
    q = A.is_('護臂') & steel; etch = np.maximum(etch, q*(x > .165)*(lines(y-.985, .0014)+lines(y-.977, .0010))); q = A.is_('膝甲') & steel; etch = np.maximum(etch, q*lines(np.abs(nu-.5)-.30, .012)*.8*(y > .42)*(y < .53)); q = A.is_('脛甲') & steel; etch = np.maximum(etch, q*lines(np.abs(nu-.5)-.36, .010)*.9*(y > .12)*(y < .36))
    q = A.is_('左肩尖角'); etch = np.maximum(etch, q*lines(np.mod(nv*7, 1)*.02-.010, .0012)*.55*smooth(.65, .45, nv)); c = over(c, q*smooth(.55, 1, nv)*.45, hexc(0xf4f7fc)); c = tone(c, q*smooth(.35, 0, nv)*.6, V(.55, .5, .62))
    q = A.is_('鐵靴') & steel; etch = np.maximum(etch, q*lines(y-.030, .0013)*.6)
    # 細刮痕：短、斜、稀疏，只在受磨的亮面；邊緣的磨損亮點
    rng = np.random.default_rng(72); sc = np.zeros_like(x); big = (steel | dark) & ~axe; ys, xs = np.nonzero(big)
    im = Image.new('L', (A.n, A.n)); dr = ImageDraw.Draw(im)
    for i in rng.integers(0, len(ys), 150): an, l = rng.normal(.9, .35), rng.uniform(6, 24); dr.line([(xs[i], ys[i]), (xs[i]+l*math.cos(an), ys[i]-l*math.sin(an))], fill=int(rng.uniform(70, 190)), width=1)
    sc = np.asarray(im, np.float32)/255*big; c = over(c, sc*.5, hexc(0xf4f6fb)); c = tone(c, np.roll(sc, 2, 0)*big*.4, V(.6, .6, .72))
    c = tone(c, etch*metal*.78, V(.42, .40, .54)); c = over(c, np.roll(etch, 3, 0)*metal*(1-etch)*.38, hexc(0xf6f8fd))
    # 布：戰衣車線、褲襪的細紋與膝後皺褶、手套
    q = A.is_('戰衣'); aa = np.arctan2(np.abs(z), x); c = tone(c, q*lines(z, .0016), V(.5, .45, .5)); c = over(c, q*smooth(1.20, 1.32, y)*.15, hexc(0x7a4a55))
    lx_ = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx_); q = A.is_('褲襪'); c = tone(c, q*lines(np.mod(a*.05, .0085)-.0042, .0009)*.30, V(.55, .5, .55)); c = over(c, q*smooth(.20, .10, np.abs(a-1.02))*smooth(.60, .66, y)*(1-smooth(.80, .86, y))*.34, hexc(0x8a6a74)); c = over(c, q*smooth(.20, .10, np.abs(a+.9))*smooth(.60, .66, y)*(1-smooth(.80, .86, y))*.16, hexc(0x8a6a74)); c = strokes(c, q, a*.050, y, [([(-.03, .482), (-.07, .472), (-.11, .480)], .005), ([(-.02, .456), (-.06, .448), (-.11, .455)], .005), ([(.03, .650), (.07, .640), (.11, .648)], .004)], V(.5, .45, .55), .7); c = over(c, q*lines(np.abs(a)-.02, .05)*.0, hexc(0))
    q = A.is_('靴筒'); c = strokes(c, q, a*.045, y, [([(-.01, .158), (-.05, .149), (-.10, .157)], .0045), ([(-.01, .255), (-.05, .245), (-.10, .252)], .0045), ([(-.02, .36), (-.06, .352), (-.10, .358)], .004)], V(.5, .45, .55), .7); c = tone(c, q*lines((np.abs(a)-math.pi)*.05, .0018), V(.5, .45, .5)); c = over(c, q*smooth(.22, .12, np.abs(a+1.9))*smooth(.13, .2, y)*.2, hexc(0x9a7a84)); q = A.is_('手', '鐵靴') & leather; c = over(c, q*smooth(.45, .8, N[..., 1])*.22, hexc(0x8a6a74))
    # 手臂：上臂外側淡淡的肌理亮面
    q = A.is_('腰帶') & red; c = over(c, q*smooth(.975, .986, y)*.35, hexc(0xf07070)); c = over(c, q*(np.mod(np.arctan2(P[..., 0], z)*.12, .0095) < .0056)*(lines(y-.9585, .0013)+lines(y-.9855, .0013))*.7, hexc(0xe9a8a0)); bolt = np.hypot(np.mod(np.arctan2(P[..., 0], z)*.12, .030)-.015, y-.972); c = tone(c, q*(1-smooth(.0055, .0062, bolt))*.8, V(.4, .3, .35)); c = over(c, q*(1-smooth(.0042, .0050, bolt)), hexc(0xc4cad8)); c = over(c, q*(1-smooth(.0012, .0020, np.hypot(np.mod(np.arctan2(P[..., 0], z)*.12, .030)-.0140, y-.9735))), V(1, 1, 1))
    # 旗：皺褶明暗、上深下亮、銀線邊、白色戰徽與聲波
    for k_, r0, u_w in (('長旗', .075, .072), ('前布', .05, .044)):
        q = A.is_(k_); uu = (nu-.5)*2; fold = np.sin(uu*5.2); v_ = np.where(np.ones_like(nv, bool), nv, nv); c = tone(c, q*smooth(.1, .95, -fold)*.42, V(.58, .46, .58)); c = over(c, q*smooth(.55, 1, fold)*.16, hexc(0xff8a80)); ln = .97-.0 ; c = over(c, q*lines((np.abs(uu)-.86)*u_w, .0019)*.9, hexc(0xd6c9cc))
    q = A.is_('長旗', '長旗黑條'); side = np.sign(P[..., 0]); yc = .665; cx = .074; xx = (x-cx)*1.0; em = stencil([(both(fit(CREST, 0, 0, .046)), 255)], (-.06, -.06, .06, .06))(xx, y-yc)*q/255; ring = np.zeros_like(x)
    c = over(c, smooth(.35, .6, em)*.95*(z < 0), hexc(0xeadfe0))
    for i in range(3): yy = .560-.020*i; c = over(c, q*lines((y-yy)+.012*np.cos(np.clip(xx/.045, -1, 1)*math.pi), .0026)*smooth(.046, .040, np.abs(xx))*(.9-.2*i), hexc(0xeadfe0))
    q = A.is_('前布'); em = stencil([(both(fit(CREST, 0, .800, .028)), 255)], (-.05, .75, .05, .85))(P[..., 0], y)*q/255; c = over(c, smooth(.35, .6, em)*.95, hexc(0xeadfe0)); c = tone(c, flag*smooth(.94, .98, y)*.5, V(.5, .42, .5))
    # 斧：柄的反光線、纏布斜紋、刃面霧黑底鋼紋、刃口亮線
    q = A.is_('斧_柄'); c = over(c, q*smooth(.25, .1, np.abs(np.arctan2(P[..., 1], P[..., 0])-.6))*.45, hexc(0x9a9db4)); q = A.is_('斧_纏布'); c = tone(c, q*lines(np.mod(P[..., 2]+np.arctan2(P[..., 0], P[..., 1])*.0032, .020)-.010, .0026)*.8, V(.45, .35, .42)); c = over(c, q*smooth(.004, .001, np.abs(np.mod(P[..., 2]+np.arctan2(P[..., 0], P[..., 1])*.0032, .020)-.0145))*.35, hexc(0xe2606a))
    q = A.is_('斧_刃') & steel; ra = np.abs(P[..., 1]); t = smooth(.03, .22, ra); c = np.where(q[..., None], lerp(hexc(0x6a7088), hexc(0xaab1c4), t[..., None]), c); c = over(c, q*smooth(.35, .6, np.sin((z-.955)*16+ra*30)*.5+.5)*.22, hexc(0xe4e9f3)); zc = np.abs(z-.955); front = P[..., 1] < 0; c = tone(c, q*front*lines(ra-.212+1.1*zc**2, .0024)*.7, V(.4, .4, .55)); etch2 = np.zeros_like(x)
    for k in (.235,): pass
    c = np.where(edge[..., None], lerp(hexc(0xc6ccda), hexc(0xffffff), smooth(.25, .75, nu if False else np.clip(1-np.abs(P[..., 0])/.012, 0, 1))[..., None]), c); c = over(c, axe*vex*metal*.5, hexc(0xf4f7fc))
    # 寶石：邊緣深、中間亮，上方一點白
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): w = (A.key == k) & gem; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0xb3121f), hexc(0xff4b4b), smooth(.03, .45, r)[..., None]), c); c = over(c, gem*smooth(.55, .95, r)*.65, hexc(0xffb09a)); c = over(c, gem*~axe*smooth(.45, .75, N[..., 1])*.4, hexc(0xffe4d8))
    c = over(c, steel*vex*.75, hexc(0xf8fafe)); c = over(c, dark*vex*.5, hexc(0x9fa3b8)); c = over(c, red*vex*.45, hexc(0xff9a92)); c = tone(c, metal*cave*.72, V(.40, .38, .52)); c = tone(c, (cloth | leather | red)*np.clip(cave, 0, 1)*.5, V(.5, .42, .52)); c = over(c, leather*vex*.15, hexc(0xb08a90))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.75*(~gem)*(~edge), V(.34, .30, .40))
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave, 0, 1)+.10*vex*metal; M[..., 0] = np.where(skin, M[..., 0]*.6+.24, M[..., 0]); M[..., 1] = gem; M[..., 2] = np.where(steel | edge, 1, np.where(dark, .8, np.where(red, .55, np.where(leather, .15, 0)))); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe4d4), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣酒紅、中段緋紅、底部亮珊瑚；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xffc9b0, 0xff7d68, 0xd42c3c, 0x7c1222, 0x340710))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xffd8c4)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.46, .22, .30)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xfff3ea)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xffb0c8))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x1c161e), hexc(0x5a2430), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x34343f), hexc(0x55566a), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc2484e), c)
    # 頭髮：深灰帶藍紫（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.56, .55, .70)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_長髮', '髮_後梳', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.66, .66, .78)); c = over(c, hair*light*.20, hexc(0xb4b8d0)); c = tone(c, hair*cave*.22, V(.50, .50, .64)); c = over(c, hair*vex*.10, hexc(0xaeb2cc))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.50, hexc(0x9ea4c4)); c = over(c, smooth(.45, .10, d)*vis*.28, hexc(0xe2e6fa)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('戰斧',): continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/leia_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/leia_{key}.png', optimize=True); m = tex_material({'body': '蕾雅_身體', 'head': '蕾雅_頭'}[key], f'{out}/leia_{key}.png', mask=f'{out}/leia_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
