"""艾莉絲的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法和艾莎同一套；由 alice.py 呼叫。
身體 1024（含軍刀、軍帽）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
重點：紙、墨、銀。白布像宣紙，陰影帶灰藍；裙襬與銀帶有淡墨暈開；銀件硬邊反光。"""
import paint as K
from paint import *
TAU = math.tau
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(制服=1.15, 斜襟=.7, 斜襟銀線=.3, 銀釦=.9, 背縫=.3, 高領=.9, 領緣=.5, 束腰=.95, 束腰銀帶=.5, 束腰綁繩=.35, 銀腰帶=.6, 腰扣=.9, 腰間十字=1.1, 左肩章=.8, 褶裙=.62, 手=.85, 袖=.95, 手套腕=.5, 翻口袖=.85, 袖口銀邊=.45, 袖釦=.8, 褲襪=.6, 短褲_骨盆=.25, 軍靴=.85, 靴口=.55, 靴前銀線=.4, 靴帶=.5, 靴帶扣=.8, 鞋身=.85, 鞋底=.4, 肩結=.42, 銀帶=.65, 銀帶扣=.8, 帽圈=.75, 帽冠=.72, 帽冠銀邊=.4, 帽簷=.8, 帽繩=.4, 帽釦=.8, 帽徽=1.3, 劍_刀身=.75, 劍_握把=.6, 劍_籠手=.6, 頭皮=.22, 髮_瀏海底=.45, 髮_瀏海=.85, 髮_側面=.58, 髮_長髮內=.28, 髮_長髮=.50, 頸=1.1, 額頭=1.0)
TUBES = {'制服', '袖', '手', '手套腕', '褲襪', '軍靴', '短褲_骨盆', '高領', '束腰', '帽圈', '帽冠', '銀帶'}
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def noise(u, n, seed):
    """平滑的一維亂數：u 每走 1/n 換一個值"""
    r = np.random.default_rng(seed).uniform(0, 1, 997); q = u*n; i = np.floor(q).astype(int); f = q-i; f = f*f*(3-2*f); return r[i % 997]*(1-f)+r[(i+1) % 997]*f
def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64)
    metal = A.m_('銀', '暗銀', '刀刃', '鞋底'); blade = A.m_('刀刃'); silk = A.is_('銀帶'); white = A.m_('紙白'); dark = A.m_('墨黑', '深墨', '手套', '褲襪', '靴子'); leather = A.is_('軍靴', '鞋身', '靴帶', '帽簷', '手', '手套腕', '束腰'); cloth = white | (dark & ~leather); band = A.is_('帽圈'); metal = metal & ~band; white = white | band
    nu, nv = np.zeros_like(x), np.zeros_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; up = np.clip(N[..., 1:2], -1, 1); lit = ndi.gaussian_filter(N@norm(V(.35, .70, .62)), .6); soft = np.where(A.is_('褶裙'), .40, np.where(A.is_('袖'), .50, 1)); occ, hard = occ*soft, hard*soft
    # ── 布：白布的陰影是灰藍，黑布往靛墨；亮面都留一點冷光
    c = np.where(white[..., None], hexc(0xf8f8fb), c); c = tone(c, white*(.50*occ+.45*hard), V(.72, .76, .88)); c = tone(c, white*smooth(-.05, -.55, lit)*.30, V(.78, .81, .92)); c = np.where(dark[..., None], lerp(c, c*1.10+V(.012, .014, .022), smooth(-.1, .5, lit)[..., None]), c); c = tone(c, dark*(.50*occ+.45*hard), V(.46, .47, .60)); c = np.where(cloth[..., None], c*(1+.06*up), c)
    weave = np.where(cloth, lines((np.mod((y*.8+nu*.15)/.0075, 1)-.5)*.0075, .0006), 0); c = tone(c, weave*.10, V(.70, .74, .88))
    # ── 制服：車線、胸腰皺褶、側縫
    an = np.arctan2(X, z); q = A.is_('制服'); edge = np.interp(y, [.985, 1.05, 1.12, 1.20, 1.27, 1.315, 1.345], [-.014, -.026, -.044, -.054, -.049, -.034, -.020]); fr = z > 0
    dash = np.mod(y/.0085, 1) < .62; c = tone(c, q*fr*lines(X-edge+.0135, .0010)*dash*.75, V(.50, .55, .70)); c = tone(c, q*fr*lines(X-edge-.0175, .0010)*dash*.75, V(.50, .55, .70)); c = tone(c, q*lines((np.abs(an)-1.62)*.095, .0012)*.7, V(.60, .65, .80))
    for s in (1, -1): c = tone(c, q*fr*lines(X-s*(.052+.018*np.sin((y-1.06)*9)), .0011)*(y < 1.20)*.55, V(.62, .67, .82))
    c = strokes(c, q & fr, X, y, [([(.040, 1.078), (.056, 1.094), (.074, 1.101)], .0042), ([(.050, 1.066), (.064, 1.076), (.078, 1.080)], .0036), ([(-.060, 1.082), (-.072, 1.094), (-.084, 1.098)], .0042), ([(.060, 1.262), (.074, 1.250), (.086, 1.232)], .0040), ([(-.064, 1.262), (-.076, 1.250), (-.087, 1.232)], .0040), ([(.016, 1.160), (.032, 1.168), (.048, 1.166)], .0032)], V(.72, .76, .89), .75); c = tone(c, q*smooth(1.088, 1.060, y)*.40, V(.70, .74, .88)); c = tone(c, q*smooth(.35, .8, -up[..., 0])*.35, V(.76, .80, .92))
    # ── 袖：手肘皺褶、袖縫
    arm = np.interp(-y, [-1.15, -1.0, -.88], [.147, .163, .178]); a = np.arctan2(z, x-arm); q = A.is_('袖'); c = strokes(c, q, a*.032, y, [([(.02, 1.075), (.05, 1.064), (.085, 1.071)], .0046), ([(.085, 1.093), (.055, 1.084), (.02, 1.091)], .0042), ([(-.02, 1.052), (.02, 1.044), (.06, 1.051)], .0038), ([(.01, 1.235), (.045, 1.222), (.080, 1.232)], .0044), ([(-.03, 1.215), (.01, 1.204), (.045, 1.212)], .0038), ([(-.02, .995), (.02, .988), (.05, .994)], .0036)], V(.70, .75, .88), .85); c = tone(c, q*lines((np.abs(a)-math.pi+.15)*.03, .0011)*.6, V(.60, .65, .80)); c = tone(c, q*smooth(.992, .972, y)*.5, V(.66, .71, .86))
    q = A.is_('翻口袖'); c = over(c, q*(lines(y-.966, .0012)+lines(y-.915, .0012))*.55, hexc(0x8d97ac)); q = A.is_('高領'); c = over(c, q*lines(y-1.345, .0012)*.55, hexc(0x8d97ac)); c = over(c, A.is_('左肩章')*lines((np.abs(nu-.5)-.34)*.04, .0013)*.7, hexc(0xb7c1d2))
    # ── 束腰：皮革直縫與亮邊
    q = A.is_('束腰'); g_ = np.mod((an+math.pi)/(TAU/14), 1)-.5; c = tone(c, q*lines(g_*.045, .0014)*.7, V(.35, .36, .48)); c = over(c, q*smooth(.30, .10, np.abs(g_+.12))*smooth(.35, .7, lit)*.16, hexc(0x8f9bb4)); c = over(c, q*(lines(y-.9975, .0011)+lines(y-1.0515, .0011))*.45, hexc(0x97a2b8))
    # ── 褶裙：褶線明暗、白片下緣淡墨暈開、乾筆絲
    q = A.is_('褶裙'); ph = np.mod(np.degrees(an)-18+36, 72)-36; fold = np.abs(ph); wq, dq = q & A.m_('紙白'), q & A.m_('墨黑')
    c = tone(c, wq*smooth(13, 19.5, fold)*.30*smooth(.98, .90, y), V(.74, .78, .90)); c = tone(c, wq*smooth(3.5, .2, np.abs(ph+9.5))*.16*smooth(.96, .80, y), V(.74, .78, .90)); c = over(c, wq*smooth(3, .3, np.abs(ph-4.5))*.35*smooth(.96, .80, y), V(1, 1, 1)); c = tone(c, dq*smooth(27, 20, fold)*.55, V(.40, .42, .55)); c = over(c, dq*smooth(3.2, .4, np.abs(fold-31.5))*.20*smooth(.97, .80, y), hexc(0x8a95ae)); c = tone(c, q*smooth(.955, .985, y)*.35, V(.64, .69, .84))
    th_ = np.degrees(an)+180; low = .600+.055*noise(th_, 1/21, 3)+.006*noise(th_, 1/3.1, 4)+.022*np.sin(np.radians(th_*2+40)); hair_ = noise(th_, 1/.55, 5); d = (low-y)/.09; ink = smooth(-.05, .55, d)*(.45+.55*smooth(.25, .75, hair_+d*.45)); ink = ink*smooth(.506, .514, y); c = lerp(c, lerp(hexc(0xaab3c6), hexc(0x4a5163), smooth(.3, 1.1, d)[..., None]), (wq*ink*.74)[..., None]); rim = smooth(.10, .02, np.abs(d-.10))*wq*.14; c = tone(c, rim, V(.66, .71, .84))   # 墨暈的水痕邊
    # ── 腿、靴、皮件：長條反光
    lx_ = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx_); q = A.is_('褲襪'); c = over(c, q*smooth(.62, .15, np.abs(a-1.15))*.16, hexc(0x8791ab)); q = A.is_('軍靴'); c = over(c, q*smooth(.20, .11, np.abs(a-.95))*smooth(.15, .21, y)*(1-smooth(.35, .39, y))*.50, hexc(0xa8b4cb)); c = over(c, q*smooth(.10, .04, np.abs(a-2.35))*smooth(.17, .22, y)*(1-smooth(.30, .34, y))*.28, hexc(0xa8b4cb)); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0014)*.8, V(.3, .3, .4))
    c = strokes(c, q, a*.046, y, [([(.02, .165), (.06, .156), (.10, .163)], .0042), ([(-.01, .146), (-.05, .138), (-.09, .145)], .0042), ([(.03, .135), (.06, .129), (.09, .134)], .0036)], V(.35, .36, .48), .8); q = A.is_('鞋身'); c = over(c, q*smooth(.55, .85, N[..., 1])*.40, hexc(0x9ba7be)); q = A.is_('帽簷'); c = over(c, q*smooth(.06, .02, np.abs(nv-.45))*smooth(1.05, .5, np.abs(an))*(N[..., 1] > 0)*.55, hexc(0xb9c4d8)); c = over(c, q*smooth(.90, .95, nv)*.45, hexc(0x9ba7be)); q = A.is_('手', '手套腕'); c = over(c, q*smooth(.45, .85, lit)*.22, hexc(0x8a95ae))
    # ── 帽冠：車縫與頂面光澤；帽圈一道細紋
    q = A.is_('帽冠'); c = over(c, q*lines(y-1.690, .0013)*.0, hexc(0x8d97ac)); sm = np.mod((an+math.pi)/(TAU/8), 1)-.5; c = tone(c, q*lines(sm*.13, .0013)*(N[..., 1] < .6)*.8, V(.35, .36, .48)); c = over(c, q*smooth(.16, .05, np.abs(an-.75))*(N[..., 1] < .6)*.16, hexc(0x8f9bb4)); q = A.is_('帽圈'); wv = np.mod(an/(TAU/44), 1)-.5; c = tone(c, q*lines((np.abs(nv-.5)-.20)*.06, .0010)*.55, V(.56, .62, .78)); c = tone(c, q*(np.abs(nv-.5) < .17)*lines(wv*.02+(nv-.5)*.02, .0012)*.40, V(.62, .67, .82))
    # ── 銀帶：緞面直紋，尾端像乾筆收尾
    c = np.where(silk[..., None], lerp(hexc(0xf0f3f9), hexc(0xaab4c8), smooth(.45, 1, nv)[..., None]), c); c = tone(c, silk*smooth(.35, .9, np.sin(nu*13+nv*2))*.24, V(.68, .73, .87)); c = over(c, silk*smooth(.6, .95, np.sin(nu*13+2.4+nv*2))*.45, V(1, 1, 1)); dry = smooth(.42, .62, noise(nu, 19, 8)+.55*smooth(.70, 1, nv)-.28)*smooth(.62, .80, nv); c = lerp(c, hexc(0x343a48), (silk*dry*.80)[..., None]); c = tone(c, silk*lines((np.abs(nu-.5)-.455)*.06, .0011)*.7, V(.50, .55, .70)); c = tone(c, silk*.35*occ, V(.66, .71, .86))
    c = over(c, dark*vex*.38, hexc(0x8d98b0)); c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*np.where(white, .32, .5), V(.52, .57, .74))
    # ── 銀：硬邊反光帶
    t = lit[..., None]; g_ = lerp(hexc(0x5f6a82), hexc(0xa3aec4), smooth(-.55, -.05, t)); g_ = lerp(g_, hexc(0xd6deeb), smooth(.20, .28, t)); g_ = lerp(g_, hexc(0xffffff), smooth(.62, .70, t)); c = np.where(metal[..., None], g_, c); c = tone(c, metal*(.40*occ+.45*hard), V(.58, .62, .78)); c = over(c, metal*vex*.7, V(1, 1, 1)); c = tone(c, metal*cave*.6, V(.44, .48, .64)); c = np.where(A.m_('暗銀')[..., None], c*V(.86, .88, .93), c)
    q = A.is_('肩結', '帽繩'); c = tone(c, q*lines((np.mod(nv*34+nu*2, 1)-.5)*.010, .0016)*.55, V(.42, .46, .62)); q = blade; c = over(c, q*.55, hexc(0xf4f8ff)); c = over(c, A.is_('劍_刀身')*smooth(.0, .5, np.sin(nv*3.1))*.10, V(1, 1, 1)); q = A.is_('劍_握把'); c = over(c, q*lines((np.mod(nv*12+nu, 1)-.5)*.012, .0013)*.6, hexc(0x9aa6bb))
    ink = np.zeros_like(x)
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.6, V(.24, .26, .36))
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(white | silk, M[..., 0]*.5+.30, M[..., 0]); M[..., 2] = np.where(metal, 1, np.where(silk, .35, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffeae1), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣墨灰、中段銀灰、底部近白；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xf0f6ff, 0xbccbe2, 0x8292b0, 0x4b5670, 0x242a3a))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xeaf1fc)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.32, .34, .46)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf2fbff)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xcdd8f0))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x1b1e28), hexc(0x566078), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x8e98ae), hexc(0xb3bccd), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc4606c), c)
    # 頭髮：髮根灰藍、髮尾銀白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.66, .70, .84)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_長髮', '髮_瀏海', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .008)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.50, V(.72, .76, .88)); c = over(c, hair*light*.20, hexc(0xffffff)); c = tone(c, hair*cave*.22, V(.60, .65, .82)); c = over(c, hair*vex*.10, hexc(0xeefaff))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.55, hexc(0xffffff)); c = over(c, smooth(.45, .10, d)*vis*.28, hexc(0xffffff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] == '劍': continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/alice_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/alice_{key}.png', optimize=True); m = tex_material({'body': '艾莉絲_身體', 'head': '艾莉絲_頭'}[key], f'{out}/alice_{key}.png', mask=f'{out}/alice_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
