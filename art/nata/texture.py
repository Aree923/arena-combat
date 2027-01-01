"""娜塔的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法來自艾米；由 nata.py 呼叫。
身體 1024（含大劍、髮飾）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
深海黑甲：硬邊反光帶、銀邊；紋樣以「魚鱗」與「水波」為主題，觸手與傘緣有發光的斑點。"""
import paint as K
from paint import *
TAU = 2*math.pi
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(貼身衣=.6, 胸甲=1.25, 胸甲銀邊=.55, 護頸=.9, 護頸銀邊=.5, 肩甲下片=.9, 肩甲下片銀邊=.5, 晶石座=.9, 深海晶石=1.3, 束腰甲=1.0, 束腰銀線=.5, 高領=.6, 頸環=.6, 頸環晶=1.0, 水母肩甲=1.15, 肩甲銀邊=.55, 肩甲脊=.45, 肩甲晶=1.0, 手臂=.8, 長手套=.5, 護臂=1.1, 護臂銀邊=.5, 護臂晶=1.0, 手=.9, 腰帶=.8, 腰帶銀邊=.45, 腰晶座=.9, 腰晶=1.2, 短褲_骨盆=.35, 傘裙=1.05, 傘裙銀邊=.5, 傘裙脊=.45, 觸手裙片=.8, 觸手光脈=.4, 大腿=.6, 過膝襪=.7, 襪口=.6, 靴筒=.8, 脛甲=1.1, 脛甲藍紋=.7, 膝甲=1.0, 膝晶=1.0, 靴銀邊=.5, 鐵靴=.9, 鞋底=.4, 劍_刀身=.85, 劍_光脈=.5, 劍_護手=.8, 劍_晶石=.9, 劍_握把=.5, 劍_箍=.5, 扇貝=1.2, 珍珠=.9, 燈柄=.5, 燈帽=.6, 小燈=1.1, 頭皮=.22, 髮_後腦=.62, 髮_瀏海=.82, 髮_瀏海底=.45, 髮_側面=.6, 髮_馬尾=.62, 頸=1.1, 額頭=1.0)
TUBES = {'貼身衣', '大腿', '過膝襪', '靴筒', '手臂', '長手套', '短褲_骨盆', '高領', '護臂', '水母肩甲', '束腰甲', '胸甲', '鐵靴', '腰帶', '傘裙', '觸手裙片', '肩甲觸手', '劍_握把', '燈柄', '小燈', '珍珠'}
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64)
    silver, gem, pearl, edge, blade, skin = [A.m_(k) for k in ('銀藍', '晶光', '珍珠', '刃白', '刀身', '皮膚')]; bell = A.is_('水母肩甲', '傘裙') & ~A.m_('內裡'); dark = A.m_('深甲') & ~bell; blue = A.m_('藍甲'); cloth = A.m_('內裡', '襪', '手套', '鞋底'); ten = A.m_('觸手'); rib = A.m_('薄膜'); metal = silver | dark | blue | blade | edge; sw = A.is_('劍_刀身', '劍_光脈', '劍_護手', '劍_晶石', '劍_握把', '劍_箍')
    nu, nv, W_, H_ = [np.zeros_like(x) for _ in range(4)]
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; W_[q], H_[q] = b[0]-a[0], b[1]-a[1]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao)*~sw; hard = (smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45)*~sw; under = A.is_('傘裙') & bell; occ, hard = occ*np.where(under, .25, 1), hard*np.where(under, .1, 1); up = np.clip(N[..., 1:2], -1, 1); s_ = ndi.gaussian_filter(sh, 1.5); px, pz = P[..., 0], P[..., 2]
    def scales(a, b, w, h):
        """魚鱗：一排排錯開的圓弧，回傳（弧線, 鱗片下緣的暗面）"""
        r = np.floor(b/h); u = np.mod(a/w+.5*np.mod(r, 2), 1)-.5; v = b/h-r; d = v-(1-np.sqrt(np.clip(1-(2*u)**2, 0, 1)))*.9; return lines(d*h, .0011), smooth(.5, 0, d)*(d > 0)
    # 布與皮膚
    c = tone(c, cloth*(.55*occ+.45*hard), V(.50, .50, .64)); c = np.where(cloth[..., None], c*(1.06+.16*up), c)
    c = np.where(skin[..., None], hexc(0xffe9df), c); c = tone(c, skin*(.45*occ+.10*smooth(.4, .6, s_)), V(.95, .79, .80)); c = over(c, skin*smooth(.55, .95, N[..., 2])*.28, V(1, .96, .94)); c = tone(c, skin*A.is_('手臂')*smooth(1.20, 1.25, y)*.35, V(.90, .80, .88)); c = tone(c, skin*A.is_('大腿')*smooth(.80, .86, y)*.5, V(.90, .78, .84)); c = tone(c, skin*A.is_('大腿')*smooth(.752, .742, y)*.5, V(.94, .78, .78))
    # 甲：硬邊反光帶，地面反著水色的光
    lit = N@norm(V(.30, .78, .55)); gl = ndi.gaussian_filter(lit, 1.0)
    def plate(lo, mid, hi, top): t = gl[..., None]; o = lerp(hexc(lo), hexc(mid), smooth(-.55, -.05, t)); o = lerp(o, hexc(hi), smooth(.22, .30, t)); return lerp(o, hexc(top), smooth(.70, .76, t)*.8)
    c = np.where(dark[..., None], plate(0x162040, 0x1f2b52, 0x2a3a6a, 0x46629e), c); c = np.where(blue[..., None], plate(0x1f4088, 0x2b57ae, 0x3d74cc, 0x6fa6ee), c); c = np.where(silver[..., None], plate(0x6f8cc0, 0x9cb8e2, 0xc2d7f5, 0xf0f7ff), c); c = np.where(blade[..., None], plate(0x1c3474, 0x274688, 0x31569e, 0x4470bc), c)
    c = tone(c, (dark | blue | silver)*(.45*occ+.5*hard), V(.48, .52, .70)); c = over(c, (dark | blue)*smooth(-.2, -.8, N[..., 1])*.30, hexc(0x2f7fb8))
    etch, dot = np.zeros_like(x), np.zeros_like(x)
    # 魚鱗：胸甲兩側、護臂、脛甲、束腰
    an = np.arctan2(px, pz)
    for nm, a, b, w, h, m_ in (('胸甲', an*.115, y, .020, .0145, smooth(.045, .075, x)*smooth(1.250, 1.225, y)), ('束腰甲', an*.10, y+.013*np.abs(np.cos(2*an)), .016, .0115, np.ones_like(x)), ('護臂', np.arctan2(pz, x-.172)*.045, y, .0155, .0125, smooth(.900, .906, y)*smooth(1.022, 1.012, y)*(x > .165)), ('脛甲', px, y, .0165, .0135, smooth(.11, .13, y)), ('膝甲', px, y, .0165, .0135, smooth(.44, .46, y)*.7)):
        q = A.is_(nm); ln, sd = scales(a, b, w, h); c = tone(c, q*sd*m_*.38, V(.55, .60, .80)); etch = np.maximum(etch, q*ln*m_*.85); c = over(c, q*np.roll(ln, 3, 0)*m_*(1-ln)*.30, hexc(0x6f9be0))
    # 胸甲背面：中線與兩道水波
    q = A.is_('胸甲') & (z < 0); etch = np.maximum(etch, q*(x < .05)*np.maximum(lines(x, .0014), lines(y-1.205-.006*np.cos(px*95), .0016)))
    q = A.is_('腰帶'); etch = np.maximum(etch, q*lines(y-.980-.0045*np.sin(an*16), .0014)); q = A.is_('鐵靴') & dark; etch = np.maximum(etch, q*lines(y-.034-.005*np.sin(z*110), .0014)*.8); q = A.is_('靴筒'); c = tone(c, q*lines(np.mod(y+.006*np.cos(an*3), .045)-.022, .0022)*.55, V(.5, .5, .65))
    q = A.is_('過膝襪'); c = over(c, q*smooth(.66, .735, y)*.30, hexc(0x3a5cae)); c = over(c, q*lines(np.mod(y-.5, .5)-.205-.005*np.sin(an*9), .0016)*.8, hexc(0x8fb4ee)); q = A.is_('貼身衣'); c = over(c, q*lines(np.mod(y+.010*np.cos(px*60), .020)-.010, .0010)*.30*(y > 1.24), hexc(0x4d6fb8))
    # 傘面（肩甲、傘裙）：頂端深、下緣透亮，帶放射細紋與發光斑點
    c = tone(c, bell*(.40*occ+.35*hard), V(.46, .54, .78)); ver = A.is_('水母肩甲'); k_ = np.where(ver, 6, 8); th = np.where(ver, nu, np.mod(an/TAU, 1)); t_ = np.where(ver, nv, np.clip((.966-y)/.128, 0, 1)); cell = np.mod(th*k_, 1)-.5
    c = over(c, bell*smooth(.42, .30, np.abs(cell))*smooth(.15, .6, t_)*.16, hexc(0x8fd0ff)); c = over(c, bell*smooth(.30, .75, gl)*smooth(.5, .1, t_)*.35, hexc(0x5f8fd8)); fine = lines((np.mod(th*k_*4, 1)-.5)*.02, .0011); c = over(c, bell*fine*smooth(.35, .9, t_)*.35, hexc(0x9fdcff))
    for (tt, cc, rr) in ((.80, 0., .0052), (.66, .22, .0034), (.66, -.22, .0034), (.54, 0., .0030)): w_ = np.where(ver, .58, .9)/k_; dot = np.maximum(dot, bell*smooth(rr, rr*.72, np.hypot((cell-cc)*w_, (t_-tt)*np.where(ver, .14, .135))))
    # 觸手：中間亮、兩側深，越往末端斑點越密
    c = tone(c, ten*(.45*occ+.25*hard), V(.46, .56, .80)); e_ = np.abs(nu-.5)*2; q = A.is_('觸手裙片'); c = tone(c, q*smooth(.55, 1, e_)*.45, V(.45, .55, .82)); ser = np.mod(nv*13, 1)-.5; dot = np.maximum(dot, q*smooth(.30, .20, np.hypot((e_-.58)*1.35, ser*.9))*smooth(.15, .35, nv)*smooth(.98, .85, nv)*.75)
    c = np.where(rib[..., None], lerp(hexc(0x4c8ad8), hexc(0x9fdcff), smooth(-.2, .6, gl)[..., None]), c); c = tone(c, rib*hard*.3, V(.55, .65, .85))
    # 大劍：刀面的水波由護手往刀尖散開，刃口亮
    q = A.is_('劍_刀身') & blade; zz = P[..., 2]; yy = P[..., 1]; wv = lines(np.mod(yy+.013*np.sin(zz*17)+.05*zz, .026)-.013, .0016); c = over(c, q*wv*.55*smooth(1.5, .5, zz), hexc(0x7fb4f4)); c = tone(c, q*smooth(.42, .22, zz)*.5, V(.5, .55, .75)); q = A.is_('劍_刀身') & edge; c = np.where(q[..., None], lerp(hexc(0xa8cdf0), hexc(0xffffff), smooth(.012, .003, np.abs(px))[..., None]), c); c = over(c, q*lines(np.mod(yy+.008*np.sin(zz*22), .05)-.02, .0018)*.35, hexc(0x8fbce8)); q = A.is_('劍_握把'); c = over(c, q*lines(np.mod(zz+np.arctan2(px, yy)*.0045, .028)-.014, .0024)*.6, hexc(0x5b7cc4))
    for k_ in (.040, .054): etch = np.maximum(etch, A.is_('胸甲')*(z > 0)*lines(np.hypot(x, (y-1.222)*1.1)-k_, .0018)*smooth(.25, .5, (x+.2*(1.222-y))/np.maximum(np.hypot(x, y-1.222), 1e-6))*(y < 1.25))
    q = A.is_('肩甲下片'); etch = np.maximum(etch, q*lines((nv-.30)*.06, .0016)*.9); q = A.is_('護頸'); etch = np.maximum(etch, q*lines(y-1.318+.012*np.cos(an)*(pz > 0), .0015)*.9)
    c = tone(c, etch*.75, V(.42, .46, .66)); c = over(c, np.roll(etch, 3, 0)*metal*(1-etch)*.18, hexc(0xa8c8f4))
    # 扇貝：放射溝；珍珠：柔和的彩光
    q = A.is_('扇貝'); c = tone(c, q*lines((np.mod(nu*9, 1)-.5)*.02, .0035)*.5*smooth(.1, .4, nv), V(.62, .72, .92)); c = np.where(pearl[..., None], lerp(hexc(0xc8d4f4), hexc(0xffffff), smooth(-.5, .5, gl)[..., None]), c); c = over(c, pearl*smooth(.2, -.6, gl)*.4, hexc(0xe8c8f0))
    # 晶石：邊緣深、中間亮
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): w = (A.key == k) & gem; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0x1c8fd0), hexc(0x56e6ff), smooth(.03, .5, r)[..., None]), c); c = over(c, gem*smooth(.55, .95, r)*.7, hexc(0xd8fcff)); c = over(c, dot, hexc(0x8ff6ff))
    c = over(c, dark*vex*.65, hexc(0x5f84c8)); c = over(c, blue*vex*.5, hexc(0x8fbcf4)); c = over(c, silver*vex*.7, hexc(0xffffff)); c = over(c, blade*vex*.5, hexc(0x8fbcf4)); c = tone(c, metal*cave*.6, V(.40, .44, .62)); c = tone(c, (cloth | ten | bell)*np.clip(cave, 0, 1)*.4, V(.46, .50, .68))
    M = np.zeros(c.shape); M[..., 0] = .5-.28*np.clip(.6*occ+.4*hard+.5*cave, 0, 1)+.08*vex*metal; M[..., 0] = np.where(skin, M[..., 0]*.6+.24, M[..., 0]); M[..., 1] = np.maximum(gem, dot*.9); M[..., 2] = np.where(silver | edge, .9, np.where(blade | blue, .7, np.where(dark, .6, 0))); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe9df), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深藍綠、中段翠綠、底部亮薄荷；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xb8fbff, 0x58d4f4, 0x2c74d8, 0x18348c, 0x0b1644))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xe2f8ff)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.28, .36, .66)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf4fdff)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xc4b8ff))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x10142c), hexc(0x2a3f86), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x1e3070), hexc(0x3c5cae), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc4605e), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.48, .54, .78)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_後腦', '髮_瀏海', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.60, .66, .84)); c = over(c, hair*light*.20, hexc(0x8fb4f4)); c = tone(c, hair*cave*.22, V(.44, .50, .74)); c = over(c, hair*vex*.10, hexc(0x8fb4f4))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.50, hexc(0x86aef2)); c = over(c, smooth(.45, .10, d)*vis*.20, hexc(0xc4dcff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('劍',): continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/nata_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/nata_{key}.png', optimize=True); m = tex_material({'body': '娜塔_身體', 'head': '娜塔_頭'}[key], f'{out}/nata_{key}.png', mask=f'{out}/nata_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
