"""菲爾的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法來自蕾雅；由 phil.py 呼叫。
身體 1024（含弓、羽翼、鳳冠）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
重點：羽毛一枚一枚分得清楚（中脈、羽枝、裂口、燃燒的羽尖），布料乾淨，金飾硬邊反光。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(羽衣=1.0, 領口肌膚=.9, 交領=.95, 交領金邊=.4, 頸環=.7, 頸環焰滴=1.2, 腰封=1.15, 腰封紅繩=.55, 日輪扣=1.3, 日輪寶石=1.1, 羽裙_內=.62, 羽裙_外=.88, 羽裙_中脈=.35, 鳳尾=1.0, 鳳尾眼紋=.9, 鳳尾眼心=.8, 手臂=.8, 手=.9, 束袖=.8, 束袖金環=.5, 臂環=.5, 羽翼_長=.95, 羽翼_中=.85, 羽翼_短=.85, 羽翼寶石=1.0, 大腿=.7, 短褲_褲管=.35, 短褲_骨盆=.35, 長襪=.72, 襪口=.45, 靴筒=.8, 靴口=.6, 靴羽=.8, 鞋身=.85, 鞋底=.4, 靴焰滴=1.0, 鳳冠=.9, 鳳冠焰心=1.2, 鳳冠羽=.9, 鳳冠垂珠=.5, 弓_弓臂=.75, 弓_火羽=.72, 弓_弦=.3, 弓_焰心=.9, 弓_握把=.6, 箭_身=.25, 箭_鏃=.6, 箭_羽=.6, 頭皮=.22, 髮_梳底=.4, 髮_後梳=.78, 髮_側面=.6, 髮_長髮內=.32, 髮_長髮=.52, 頸=1.1, 額頭=1.0)
TUBES = {'羽衣', '領口肌膚', '手臂', '手', '束袖', '大腿', '長襪', '靴筒', '短褲_褲管', '短褲_骨盆', '交領', '羽裙_內', '羽裙_外', '頸環'}  # 圓管或布：縱向的網格邊不是稜線
FEATHERS = ('羽翼_長', '羽翼_中', '羽翼_短', '鳳尾', '靴羽', '鳳冠羽', '弓_火羽', '箭_羽')
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64)
    gold, gem, skin, lining = A.m_('金', '暗金'), A.m_('橙焰', '弦光'), A.m_('皮膚'), A.m_('內襯'); plume = A.is_(*FEATHERS); brocade = A.is_('腰封'); metal = gold & ~brocade; leather = A.m_('靴子', '鞋底', '握把'); red = A.m_('緋紅') & ~lining; white = A.m_('米白', '白襪') & ~lining; robe = A.is_('羽裙_外') & ~lining; cloth = A.ok & ~(metal | gem | skin | plume | leather)
    nu, nv, rib, under = [np.zeros_like(x) for _ in range(4)]
    for k in np.unique(A.key[A.ok]):
        q = A.key == k; a, b = A.size[k][:2]; u = L[q][:, 0]-a[0]; nu[q] = u/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
        if plume[q].any(): I = ISLANDS[k % 100000]; U = I['U']; rib[q] = np.interp(u, [0, U[1], U[2], U[3], I['W']], [-1, 0, 1, 0, -1]); under[q] = u > U[2]
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; occ = np.where(plume, smooth(.25, .78, ao), occ); up = np.clip(N[..., 1:2], -1, 1)
    # ── 肌膚
    s_ = ndi.gaussian_filter(sh, 1.5); c = np.where(skin[..., None], hexc(0xffe4d4), c); c = tone(c, skin*(.45*occ+.12*smooth(.4, .6, s_)), V(.97, .78, .74)); c = over(c, skin*smooth(.55, .95, N[..., 2])*.25, V(1, .96, .92)); c = tone(c, A.is_('手臂')*skin*smooth(1.11, 1.08, y)*.35, V(1, .87, .83)); q = A.is_('領口肌膚'); c = tone(c, q*smooth(1.25, 1.225, y)*.4, V(.97, .78, .74))
    # ── 布：陰影帶酒紅；白布陰影帶粉橘
    c = np.where(lining[..., None], np.where(A.is_('羽裙_外')[..., None], lerp(hexc(0x6e1a22), hexc(0xb8503a), nv[..., None]), hexc(0xe2c3a8)), c)
    c = tone(c, cloth*~white*(.50*occ+.45*hard), V(.58, .38, .50)); c = tone(c, white*(.50*occ+.45*hard), V(.86, .70, .70)); c = tone(c, leather*(.55*occ+.45*hard), V(.55, .38, .46)); c = np.where((cloth | leather)[..., None], c*(1+.10*up), c)
    # ── 羽毛：中脈、斜出的羽枝、裂口；兩側明暗不同；羽尖燃燒
    w = np.abs(rib); c = tone(c, plume*occ*(1-.5*under)*.60, V(.82, .58, .58)); barb = np.mod(nv*19-w*1.8, 1)-.5; c = tone(c, plume*lines(barb*.020, .0011)*smooth(.06, .2, w)*.30, V(.84, .58, .52)); c = over(c, plume*lines((barb-.24)*.020, .0009)*smooth(.1, .3, w)*.34, hexc(0xfff2cc)); c = tone(c, plume*(rib < 0)*smooth(0, .15, w)*.24, V(.90, .74, .74)); c = tone(c, plume*smooth(.72, .99, w)*.42, V(.82, .52, .48)); c = over(c, plume*lines(w*.03, .0019)*smooth(1, .88, nv)*.9, hexc(0xffe7a6)); c = tone(c, plume*lines((w-.14)*.03, .0010)*smooth(1, .85, nv)*.5, V(.72, .40, .38)); c = tone(c, plume*under*.30, V(.90, .70, .70)); c = over(c, plume*under*.10, hexc(0xffb070))
    for v0, sd in ((.60, 1), (.73, -1)): c = tone(c, plume*smooth(.05, .0, np.abs(nv-v0-w*.10)*(1.2+w))*smooth(.55, .8, w)*(rib*sd > 0)*.6, V(.66, .36, .38))
    tip = smooth(.84, .99, nv); long_ = A.is_('羽翼_長', '鳳尾', '弓_火羽'); c = over(c, plume*A.is_('羽翼_長', '羽翼_中')*lines((nv-.80-.10*w)*.2, .0042)*.75, hexc(0xffd071)); c = over(c, plume*A.is_('鳳尾')*tip*.5, hexc(0xfff0b0))
    # ── 羽衣：公主線、前胸兩側往上展開的金線羽紋、袖籠金邊
    q = A.is_('羽衣'); aa = np.arctan2(np.abs(z), x); seam = q*lines((aa-(.62+.14*smooth(1.28, 1.05, y)))*.11, .0014)+q*(z < 0)*lines(x, .0013); c = tone(c, seam, V(.50, .30, .40)); c = over(c, np.roll(seam, 3, 1)*(1-seam)*.25*q, hexc(0xff8a70)); c = tone(c, q*smooth(1.07, .99, y)*.35, V(.66, .42, .52)); c = over(c, q*smooth(.35, .8, up[..., 0])*.18, hexc(0xff9a7c))
    emb = [(tongue(.052+.010*i, 1.098+.030*i, .066-.008*i, .017-.002*i, .016, .42), 255) for i in range(3)]; e = stencil(emb, (.02, 1.08, .13, 1.27))(x, y)/255*q*(z > 0); rim = smooth(.25, .5, e)*(1-smooth(.62, .88, e)); c = over(c, smooth(.5, .8, e)*.40, hexc(0xee7a3a)); c = over(c, rim*.95, hexc(0xf6c860))
    c = strokes(c, q & (z > 0), aa*.115, y, [([(.03, 1.090), (.06, 1.080), (.10, 1.086)], .0045), ([(.05, 1.262), (.075, 1.232), (.105, 1.214)], .0045)], V(.56, .34, .44), .7)
    # ── 交領、束袖、襪：乾淨的白，只有車線與皺褶
    q = A.is_('交領'); c = tone(c, q*smooth(.75, 1, nv)*.25, V(.92, .80, .78)); q = A.is_('束袖'); arm = np.interp(-y, [-1.13, -1.0, -.88], [.149, .163, .178]); a = np.arctan2(z, x-arm); c = strokes(c, q, a*.036, y, [([(.02, 1.070), (.05, 1.060), (.085, 1.066)], .0045), ([(.085, 1.040), (.055, 1.030), (.02, 1.036)], .0045), ([(-.02, .945), (.02, .936), (.06, .943)], .004)], V(.84, .68, .68), .8); c = over(c, q*lines(np.abs(y-1.005)-.030-.006*np.cos(a*5), .0016)*.85, hexc(0xe9a94a)); c = over(c, q*lines(np.abs(y-1.005)-.036-.006*np.cos(a*5), .0010)*.7, hexc(0xe9a94a))
    lx_ = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx_); q = A.is_('長襪'); c = strokes(c, q, a*.050, y, [([(-.03, .482), (-.07, .472), (-.11, .480)], .005), ([(-.02, .456), (-.06, .448), (-.11, .455)], .005), ([(.05, .452), (.085, .444), (.12, .450)], .0038)], V(.88, .70, .68), .8); c = tone(c, q*smooth(.10, .7, np.abs(a-1.2)/math.pi)*.10, V(.95, .82, .80)); c = tone(c, q*smooth(.42, .345, y)*.28, V(.93, .76, .72))
    c = over(c, q*(lines(y-.640, .0022)+lines(y-.633, .0011))*.85, hexc(0xe6a040))
    # ── 腰封：金色織錦，交疊的羽鱗紋
    an = np.arctan2(X, z); q = brocade; r_ = .0105; row = np.floor((y-.96)/(r_*.75)); uu = np.mod(an*.105/(r_*2)+.5*np.mod(row, 2), 1)-.5; vv = (y-.96)-row*r_*.75; d1 = np.hypot(uu*r_*2, vv); c = np.where(q[..., None], lerp(hexc(0xd89a3e), hexc(0xf4c566), smooth(-.2, .8, N@norm(V(.3, .7, .6)))[..., None]), c); c = tone(c, q*(lines(d1-r_*.92, .0014)*.55+lines(d1-r_*.55, .0011)*.35), V(.66, .40, .26)); c = tone(c, q*(.5*occ+.5*hard), V(.66, .42, .40)); c = over(c, q*lines(d1-r_*.78, .0008)*.4, hexc(0xfff0bc))
    q = A.is_('腰封紅繩'); c = tone(c, q*lines(np.mod(an*.11+y*.9, .008)-.004, .0017)*.65, V(.50, .28, .36)); c = over(c, q*lines(np.mod(an*.11+y*.9, .008)-.0062, .0011)*.5, hexc(0xff8f78))
    # ── 羽裙外層：像一片片大羽毛，羽枝、眼紋、金邊；內層白布直褶與金線下緣
    q = robe; uw = (nu-.5)*2; u_ = np.abs(uw); c = tone(c, q*smooth(.45, 1, u_)*.30, V(.72, .44, .48)); bb = np.mod(nv*17-u_*1.5, 1)-.5; c = tone(c, q*lines(bb*.026, .0013)*smooth(.10, .22, u_)*.34, V(.70, .40, .44)); c = over(c, q*lines((bb-.25)*.026, .0010)*smooth(.10, .3, u_)*.30, hexc(0xffc27a)); c = tone(c, q*smooth(.22, .03, nv)*.45, V(.60, .38, .48)); c = tone(c, q*(uw < 0)*.16, V(.84, .66, .70)); ew, ev = uw/.42, (nv-.77)/.085; rr = np.hypot(ew, ev*(1+.25*np.sign(ev))); c = over(c, q*(1-smooth(.95, 1.06, rr)), hexc(0xffe39a)); c = over(c, q*(1-smooth(.68, .78, rr)), hexc(0xe2572e)); c = over(c, q*(1-smooth(.36, .46, rr)), hexc(0x7c1a26)); c = over(c, q*(1-smooth(.10, .18, np.hypot(ew+.12, ev-.0+.14))), hexc(0xfff6d8))
    q = A.is_('羽裙_內') & ~lining; c = tone(c, q*smooth(.35, .9, np.sin(nu*15))*.20, V(.90, .76, .74)); c = over(c, q*lines((nv-.90-.05*u_)*.3, .0030)*.85, hexc(0xe9a94a)); c = tone(c, q*smooth(.5, 0, nv)*.35, V(.88, .70, .70)); q = lining & A.is_('羽裙_外'); c = tone(c, q*lines((np.mod(nv*13-u_*1.3, 1)-.5)*.03, .0016)*.35, V(.66, .44, .5))
    # ── 靴：脛骨長反光、腳踝皺褶、縫線
    q = A.is_('靴筒'); c = over(c, q*smooth(.17, .11, np.abs(a-1.05))*smooth(.14, .20, y)*(1-smooth(.27, .31, y))*.42, hexc(0xff9478)); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0016), V(.5, .3, .38)); c = strokes(c, q, a*.044, y, [([(.02, .150), (.06, .141), (.10, .148)], .004), ([(-.01, .132), (-.05, .123), (-.09, .131)], .0042), ([(-.02, .225), (-.06, .216), (-.10, .222)], .004)], V(.50, .30, .40), .7); q = A.is_('鞋身') & leather; c = over(c, q*smooth(.55, .85, N[..., 1])*.34, hexc(0xff9478)); c = tone(c, q*smooth(.040, .018, y)*.5, V(.56, .36, .44)); q = A.m_('鞋底'); c = tone(c, q*.25, V(.7, .5, .4)); q = A.is_('弓_握把'); c = tone(c, q*lines((np.mod(nv*9+nu, 1)-.5)*.014, .0014)*.6, V(.5, .34, .36))
    c = over(c, (cloth & red | leather)*vex*.22, hexc(0xff9a84)); c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*np.where(white, .28, .5), V(.54, .34, .44))
    # ── 金：硬邊反光帶，暗部偏棕紅
    lit = ndi.gaussian_filter(N@norm(V(.30, .78, .55)), .8); t = lit[..., None]; g_ = lerp(hexc(0xa65a24), hexc(0xd99538), smooth(-.55, -.05, t)); g_ = lerp(g_, hexc(0xf6c660), smooth(.20, .28, t)); g_ = lerp(g_, hexc(0xffeeb4), smooth(.68, .75, t)*.9); c = np.where(metal[..., None], g_, c); c = tone(c, metal*(.45*occ+.5*hard), V(.70, .44, .36)); c = over(c, metal*vex*.7, hexc(0xfff6d2)); c = tone(c, metal*cave*.65, V(.58, .32, .28))
    q = A.is_('日輪扣'); dx, dy = X, y-1.024; th = np.arctan2(dx, dy); rr = np.hypot(dx, dy); c = tone(c, q*lines((np.mod(th*8/math.pi, 1)-.5)*rr*.39, .0012)*smooth(.019, .024, rr)*.6, V(.62, .36, .28)); q = A.is_('弓_弓臂'); c = over(c, q*smooth(.12, .05, np.abs(np.mod(nu*2, 1)-.28))*.5, hexc(0xfff2c4)); c = tone(c, q*lines((np.mod(nv*16, 1)-.5)*.02, .0010)*smooth(.55, .35, nv)*.45, V(.62, .36, .28)); q = A.is_('鳳尾眼心'); c = over(c, q*smooth(.5, .9, N[..., 1]*.5+.5)*.5, hexc(0xff7a4a))
    # ── 焰石：邊緣橙紅、中心亮黃
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): w = (A.key == k) & gem; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0xe2481c), hexc(0xff9a34), smooth(.03, .45, r)[..., None]), c); c = over(c, gem*smooth(.5, .95, r)*.85, hexc(0xffe48a)); c = np.where(A.m_('弦光')[..., None], hexc(0xffe9a8), c)
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.7*(~gem), V(.42, .22, .26)); soft = plume | white
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(soft | skin, M[..., 0]*.55+.26, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float), plume*long_*tip*.40); M[..., 2] = np.where(metal, 1, np.where(brocade, .45, np.where(leather, .15, 0))); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe6d6), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深琥珀、中段金橙、底部亮金；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xfff0a8, 0xffcf58, 0xee9424, 0x9c4a10, 0x4a1c06))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xfff2b8)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.52, .28, .20)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xfffbe6)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xffe0a0))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x2a1210), hexc(0x7a3018), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0xa8441c), hexc(0xd06a30), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc8524c), c)
    # 頭髮：髮根磚紅、髮尾金橙（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.72, .42, .44)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_長髮', '髮_後梳', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.80, .58, .54)); c = over(c, hair*light*.20, hexc(0xffd89a)); c = tone(c, hair*cave*.22, V(.68, .42, .42)); c = over(c, hair*vex*.10, hexc(0xffcf94))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.50, hexc(0xffd28a)); c = over(c, smooth(.45, .10, d)*vis*.28, hexc(0xfff4d4)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] == '弓': continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/phil_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/phil_{key}.png', optimize=True); m = tex_material({'body': '菲爾_身體', 'head': '菲爾_頭'}[key], f'{out}/phil_{key}.png', mask=f'{out}/phil_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
