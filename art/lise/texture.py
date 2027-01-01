"""莉絲的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py；顏色、圖樣與五官重新畫。由 lise.py 呼叫。
身體 1024（含匕首、披帶）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(上衣=1.25, 上衣_下緣=.7, 內衣=.6, 胸前嵌片=1.7, 胸前葉紋=1.3, 背縫=.7, 高領=1.1, 領口銀葉=1.2, 領口風晶=1.8, 紗巾=.9, 披帶扣=.9, 腰封=1.15, 腰封綁帶=.5, 腰結=.9, 裙片_外層=1.05, 裙片_內層=.62, 裙片_中脈=.5, 短褲_骨盆=.55, 短褲_褲管=.7, 短褲_滾邊=.5, 大腿=.8, 長靴=1.0, 靴上緣=.7, 膝飾=1.1, 靴_金線=.5, 踝環=.5, 踝翅=.9, 鞋身=.9, 鞋底=.4, 手臂=.85, 臂環=.6, 長手套=.95, 手套上緣=.6, 護片_下=1.0, 護片_上=1.1, 手=.9, 披帶L=.55, 披帶R=.55, 匕首_刀身=1.0, 匕首_護手=.7, 匕首_握把=.7, 匕首_風晶=1.2, 髮飾_銀羽=.9, 髮飾_風晶=1.8, 頭皮=.22, 髮_內層=0.3, 髮_下層=.85, 髮_上層=0.58, 髮_側面=0.55, 髮_瀏海=0.82, 髮_鬢髮=.9, 髮_細髮=.7, 頸=1.1, 額頭=1.0)
TUBES = {'上衣', '內衣', '手臂', '大腿', '長靴', '長手套', '短褲_褲管', '短褲_骨盆', '披帶L', '披帶R', '裙片_外層', '裙片_內層', '紗巾'}  # 圓管或薄布：縱向的網格邊不是稜線
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64); gold, silver, steel, gem, skin = A.m_('淡金'), A.m_('銀刃'), A.m_('暗銀'), A.m_('風晶'), A.m_('皮膚'); metal = gold | silver | steel
    white = A.m_('銀白', '紗領') | A.is_('裙片_內層', '腰結', '踝翅'); leather = A.m_('手套', '靴子', '鞋底') | A.is_('長手套', '長靴', '鞋身'); veil = A.is_('披帶L', '披帶R'); cloth = A.ok & ~(metal | gem | skin | white | leather | veil); G, Gd, Gl = hexc(0xd8bd7c), hexc(0x7d6233), hexc(0xfff0c2); mint = hexc(0x9ff0dc)
    nu, nv = np.zeros_like(x), np.zeros_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    ao = ao*np.where(A.is_('裙片_外層'), .45, np.where(A.is_('裙片_內層'), .6, 1)); occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45  # 裙片層層相疊，遮蔽太重會蓋掉漸層
    # 各種材質的遮蔽色：深色布偏藍綠、白布偏淡紫藍、皮膚偏暖紅
    c = tone(c, cloth*(.55*occ+.45*hard), V(.46, .56, .64)); c = tone(c, leather*(.6*occ+.4*hard), V(.48, .56, .64)); c = tone(c, white*(.55*occ+.45*hard), V(.70, .78, .88)); c = tone(c, veil*occ*.5, V(.72, .84, .90)); up = np.clip(N[..., 1:2], -1, 1); c = np.where((cloth | leather)[..., None], c*(1+.12*up), c)
    s_ = ndi.gaussian_filter(sh, 1.5); c = np.where(skin[..., None], hexc(0xffe3d3), c); c = tone(c, skin*(.60*occ+.30*smooth(.4, .6, s_)), V(.96, .78, .75)); c = tone(c, skin*A.is_('手臂')*np.exp(-((y-1.285)/.022)**2)*.5, V(1, .88, .85)); c = tone(c, skin*A.is_('大腿')*smooth(.70, .655, y)*.35, V(1, .87, .84)); c = over(c, skin*smooth(.55, .95, N[..., 2])*A.is_('大腿')*.30, V(1, .95, .91))
    # 上衣：公主線、肩胛上的風紋（三道旋開的葉形）、沿嵌片的細金線
    q = A.is_('上衣'); back = q & (z < 0); front = q & (z >= 0); aa = np.arctan2(np.abs(z), x); seam = q*lines((aa-(.62+.16*smooth(1.28, 1.08, y)))*.10, .0014)+q*lines(z, .0014)*(y < 1.24); c = tone(c, seam, V(.35, .45, .5)); c = over(c, np.roll(seam, 3, 1)*(1-seam)*.22*q, hexc(0x6fb7b0))
    e = lambda yy: np.interp(yy, [1.098, 1.14, 1.19, 1.235, 1.28, 1.32, 1.345], [.010, .024, .045, .060, .058, .044, .030]); c = over(c, front*lines(x-e(y)-.0085, .0016)*(y > 1.115), G); c = over(c, front*smooth(.016, .002, x-e(y))*.16, mint)
    def wing(x0, y0, h, w, bend): return K.tongue(x0, y0, h, w, bend, .5)
    em = stencil([(wing(.020, 1.168, .100, .026, .030), 255), (wing(.046, 1.180, .066, .019, .026), 255), (wing(.064, 1.196, .038, .013, .016), 255), (wing(.022, 1.180, .060, .010, .018), 90)], (-.02, 1.15, .12, 1.30))(x, y)*back/255; c = tone(c, np.clip(ndi.gaussian_filter(em, 3)*2, 0, 1)*(1-em)*.6, V(.4, .5, .55)); t = smooth(1.17, 1.27, y)[..., None]; c = np.where((em > .05)[..., None], over(c, smooth(.25, .45, em), hexc(0x2f9c8a)*(1-t)+hexc(0xb5f5e4)*t), c)
    # 胸前白片：斜紋暗花、由上往下轉薄荷；葉紋兩側壓影
    q = A.is_('胸前嵌片') & A.m_('銀白'); c = over(c, q*smooth(1.20, 1.10, y)*.38, hexc(0xa8e6d6)); d = np.minimum(np.abs(np.mod(x*.8+y, .017)-.0085), np.abs(np.mod(x*.8-y, .017)-.0085)); c = tone(c, q*lines(d, .0010)*.35, V(.80, .90, .93)); c = tone(c, q*smooth(.008, .001, e(y)*.9-x)*.45, V(.74, .82, .90)); w_ = .0165*np.sin(np.clip((y-1.112)/.0736, 0, 1)*math.pi/2); c = tone(c, q*smooth(.005, .0, x-w_)*(y < 1.30)*.5, V(.72, .82, .88))
    q = A.is_('胸前葉紋'); c = over(c, q*lines(x, .0016)*.8, hexc(0xe6fff6)); c = over(c, q*lines(np.mod(y-x*1.1, .020)-.010, .0009)*.45, hexc(0xd6fff2))
    q = A.is_('高領') & A.m_('黑綠'); c = over(c, q*smooth(1.388, 1.350, y)*.20, hexc(0x2c8c80)); q = A.is_('紗巾'); c = tone(c, q*smooth(.5, .9, np.abs(np.sin(nu*math.pi*11+nv*3)))*.16, V(.72, .88, .90))
    # 腰封：直條骨線、下緣轉亮
    q = A.is_('腰封') & A.m_('翠綠'); an = np.arctan2(x, z)*.085; bone = lines(np.mod(an, .0235)-.0118, .0013)*q; c = tone(c, bone, V(.45, .58, .62)); c = over(c, np.roll(bone, 3, 1)*(1-bone)*.3*q, hexc(0x86e0cf)); c = tone(c, q*smooth(.975, 1.02, y)*.42, V(.42, .58, .66))
    # 裙片：側脈由中線斜出、邊緣亮邊；內層是縱向細皺
    q = A.is_('裙片_外層'); w = np.abs(nu-.5)*2; vein = lines((np.mod(nv*11-w*1.5, 1)-.5)*.02, .0011)*smooth(.10, .2, nv)*(1-smooth(.80, .97, w)); c = over(c, q*vein*(.20+.45*nv), hexc(0xa4f2df)); c = over(c, q*smooth(.86, .92, w)*smooth(.06, .2, nv)*.65, lerp(hexc(0x3fae99), hexc(0xe4fff6), smooth(.1, .9, nv)[..., None])); c = tone(c, q*smooth(.14, 0, nv)*.4, V(.4, .5, .55)); c = tone(c, q*smooth(.30, .05, w)*smooth(.95, .2, nv)*.15, V(.5, .65, .7))
    q = A.is_('裙片_內層'); c = tone(c, q*smooth(.35, .9, np.sin(nu*31+1.5*np.sin(nv*5)))*.22, V(.70, .86, .90)); c = tone(c, q*smooth(.5, .1, nv)*.35, V(.55, .74, .78)); q = A.is_('腰結'); c = tone(c, q*smooth(.4, .95, np.sin(nv*34))*.25, V(.70, .86, .90))
    # 短褲、手套、長靴：車線、皺褶筆觸、縱向的硬邊反光
    q = A.is_('短褲_褲管'); c = over(c, q*lines(z, .0018)*(x > .07), hexc(0x2f9c8a)); c = tone(c, q*smooth(.80, .86, y)*.3, V(.5, .6, .65))
    arm = np.interp(-y, [-1.262, -1.13, -1.08, -1.02, -.95, -.90, -.872], [.1235, .149, .155, .161, .170, .177, .179]); q = A.is_('長手套'); a = np.arctan2(z, x-arm); c = over(c, q*smooth(.20, .14, np.abs(a-.95))*smooth(.90, .94, y)*(1-smooth(1.05, 1.10, y))*.42, hexc(0x6f9fa2)); c = strokes(c, q, a*.026, y, [([(-.02, 1.088), (.015, 1.078), (.05, 1.084)], .004), ([(.06, 1.068), (.025, 1.060), (-.01, 1.066)], .0045), ([(-.03, 1.050), (-.05, 1.042), (-.07, 1.048)], .004), ([(0, .912), (.03, .905), (.05, .910)], .0035)], V(.42, .52, .6), .7)
    lx = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx); q = A.is_('長靴'); c = over(c, q*smooth(.17, .11, np.abs(a-1.02))*(smooth(.15, .22, y)*(1-smooth(.38, .42, y))+smooth(.50, .54, y)*(1-smooth(.60, .64, y)))*.45, hexc(0x7fb0b2)); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0016), V(.4, .5, .55)); c = strokes(c, q, a*.044, y, [([(.02, .135), (.06, .127), (.10, .134)], .004), ([(-.01, .118), (-.05, .110), (-.09, .117)], .0042), ([(-.03, .482), (-.07, .472), (-.11, .480)], .005), ([(-.02, .456), (-.06, .448), (-.11, .455)], .005), ([(.03, .430), (.07, .424), (.10, .429)], .004)], V(.42, .52, .6), .7)
    q = A.is_('鞋身'); c = over(c, q*smooth(.55, .85, N[..., 1])*.35, hexc(0x9feadb)); c = tone(c, q*smooth(.055, .02, y)*.5, V(.45, .58, .62)); q = A.is_('膝飾', '護片_下'); c = tone(c, q*smooth(.5, .0, nv)*.35, V(.4, .58, .64)); c = over(c, q*smooth(.55, 1, nv)*.45, mint); q = A.is_('護片_上'); c = over(c, q*smooth(.5, 0, nv)*.5, hexc(0x9fe3d3)); c = over(c, q*lines((nu-.5)*.04, .0016)*.8, G)
    q = A.is_('踝翅', '髮飾_銀羽') & ~gem; w = np.mod(nu*2, 1); c = tone(c, q*lines((np.mod(nv*13-np.abs(w-.5)*2, 1)-.5)*.012, .0009)*.5, V(.62, .82, .86)); c = over(c, q*smooth(.35, 0, nv)*A.is_('髮飾_銀羽')*.35, hexc(0x8fdccb))
    # 披帶：縱向流線與一道風紋，越往末端越濃；邊緣亮線
    w = np.abs(nu-.5)*2; flow = .5+.5*np.sin(nu*26+2.2*np.sin(nv*6.5)); c = tone(c, veil*smooth(.62, .92, flow)*.28, V(.62, .88, .90)); c = over(c, veil*smooth(.90, .955, w)*.8, hexc(0xf4fffb)); c = over(c, veil*lines((nu-.5-.24*np.sin(nv*9))*.15, .0032)*smooth(.15, .4, nv)*.55, hexc(0xf0fffa)); c = over(c, veil*lines((nu-.5+.20*np.sin(nv*9+.7))*.15, .0018)*smooth(.35, .6, nv)*.5, hexc(0x3fae99))
    # 金屬：硬邊反光，稜線亮、凹處深；匕首刀身有刃光與霧面
    lit = N@norm(V(.35, .75, .55)); c = np.where(metal[..., None], c*(1+.12*smooth(.45, .5, lit)-.16*smooth(.05, 0, lit))[..., None], c); c = tone(c, gold*(.5*occ+.5*hard), V(.62, .50, .42)); c = tone(c, (silver | steel)*(.5*occ+.5*hard), V(.55, .66, .74)); c = over(c, gold*vex*.7, Gl); c = tone(c, gold*cave*.7, V(.5, .4, .32))
    q = A.is_('匕首_刀身') & (silver | steel); t = smooth(.10, .44, z)[..., None]; c = np.where(q[..., None], lerp(lerp(c, hexc(0xc4e4de), .5), lerp(c, hexc(0xffffff), .55), t), c); c = over(c, q*vex*.5, hexc(0xffffff)); c = over(c, silver*q*smooth(.5, .62, np.mod(z*9-P[..., 1]*9, 1))*smooth(.9, .78, np.mod(z*9-P[..., 1]*9, 1))*.35, hexc(0xffffff)); q = A.is_('匕首_護手'); c = tone(c, q*smooth(.5, .1, lit)*.35, V(.68, .80, .86)); c = over(c, q*vex*.4, hexc(0xffffff))
    q = gem & ~A.is_('匕首_刀身'); d = ndi.distance_transform_edt(q)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[q]): w = (A.key == k) & q; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(q[..., None], lerp(hexc(0x1fa58f), hexc(0x6ff5d6), smooth(.05, .45, r)[..., None]), c); c = over(c, q*smooth(.5, .9, r)*.85, hexc(0xe6fff8)); q = gem & A.is_('匕首_刀身'); c = np.where(q[..., None], lerp(hexc(0x35cfae), hexc(0xb8ffee), smooth(.06, .36, z)[..., None]), c)
    c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*.5, V(.45, .56, .64)); c = tone(c, white*cave*.4, V(.66, .78, .86)); c = over(c, (cloth | leather)*vex*.14, hexc(0x9fd8d0))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.75*(~gem), V(.30, .38, .42))
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(skin | white, M[..., 0]*.6+.24, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float), smooth(.3, .6, em)*.35); M[..., 2] = np.where(metal, 1, np.where(leather, .15, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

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
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xc9ffe9, 0x6fe6c6, 0x1f9d8a, 0x0c4f55, 0x082a38))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xe4fff4)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.25, .45, .50)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf4fffa)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0x9fd8ff))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x141c22), hexc(0x2a4a4c), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x2f8277), hexc(0x58ada0), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc4605e), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.40*occ+.05*hs), V(.46, .68, .76)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_上層', '髮_瀏海', '髮_側面', '髮_下層', '髮_鬢髮')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.55, .76, .80)); c = over(c, hair*light*.24, hexc(0xe6fff8)); c = tone(c, hair*cave*.22, V(.36, .58, .66)); c = over(c, hair*vex*.08, hexc(0xe6fff8))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.42, hexc(0xdcfff4)); c = over(c, smooth(.45, .10, d)*vis*.14, hexc(0xffffff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('匕首', '披帶'): continue  # 薄紗不擋光
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/lise_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/lise_{key}.png', optimize=True); m = tex_material({'body': '莉絲_身體', 'head': '莉絲_頭'}[key], f'{out}/lise_{key}.png', mask=f'{out}/lise_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
