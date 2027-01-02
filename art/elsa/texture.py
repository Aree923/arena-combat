"""艾莎的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py，臉與頭髮的畫法和菲爾同一套；由 elsa.py 呼叫。
身體 1024（含弓、水晶石、頭冠）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
重點：玻璃。每個切面自己一階明暗、邊緣亮線、斜斜的窗光；布料乾淨，只有車線與銀線。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(長衣=.9, 領緣=.5, 肩頸肌膚=.8, 馬甲=1.25, 馬甲鉛條=.4, 胸前水晶=1.4, 頸環=.7, 頸環水晶=1.2, 披肩銀邊=.4, 披肩鉛條=.3, 披肩扣=1.1, 雨披=.55, 晶裙_內=.55, 晶裙_外=1.0, 晶裙_鉛條=.35, 水晶石=1.0, 後腰水晶=.8, 手臂=.8, 手=.9, 長手套=.85, 手套銀邊=.5, 護片=1.2, 護片框=.5, 腕環=.5, 大腿=.7, 短褲_褲管=.3, 短褲_骨盆=.3, 長靴=.95, 靴口=.5, 脛甲=1.1, 脛甲框=.6, 踝環=.5, 鞋身=.85, 鞋底=.45, 頭冠=.6, 頭冠水晶=1.2, 耳墜=1.0, 弓_弓臂=.85, 弓_銀節=.6, 弓_弦=.3, 弓_握把=.6, 箭_身=.25, 箭_鏃=.7, 箭_羽=.5, 頭皮=.22, 髮_瀏海底=.45, 髮_瀏海=.85, 髮_側面=.62, 髮_長髮內=.32, 髮_長髮=.56, 頸=1.1, 額頭=1.0)
TUBES = {'長衣', '肩頸肌膚', '手臂', '手', '長手套', '大腿', '長靴', '短褲_褲管', '短褲_骨盆', '晶裙_內', '頸環', '馬甲'}  # 圓管或布：縱向的網格邊不是稜線
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64)
    metal, gem, skin, lining = A.m_('銀', '暗銀'), A.m_('水晶', '弦光'), A.m_('皮膚'), A.m_('內襯'); glass = A.m_('玻璃', '鏡面', '虹紫') & ~lining; veil = A.is_('雨披'); navy = A.m_('靛藍', '深靛', '握把'); white = A.m_('霧白', '手套', '靴子', '鞋藍') & ~lining; cloth = navy | white; robe = A.is_('晶裙_外') & ~lining
    nu, nv, cell = [np.zeros_like(x) for _ in range(3)]
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; up = np.clip(N[..., 1:2], -1, 1)
    # ── 肌膚
    s_ = ndi.gaussian_filter(sh, 1.5); c = np.where(skin[..., None], hexc(0xffe9df), c); c = tone(c, skin*(.45*occ+.12*smooth(.4, .6, s_)), V(.94, .80, .82)); c = over(c, skin*smooth(.55, .95, N[..., 2])*.25, V(1, .97, .95)); c = tone(c, A.is_('肩頸肌膚')*smooth(1.285, 1.262, y)*.4, V(.94, .80, .82))
    # ── 布：白布陰影帶藍紫，深藍布陰影往靛青
    c = np.where(lining[..., None], lerp(hexc(0x4c68b0), hexc(0x8d9fe0), nv[..., None]), c); c = tone(c, white*(.50*occ+.45*hard), V(.70, .76, .93)); c = tone(c, navy*(.50*occ+.45*hard), V(.46, .46, .66)); c = np.where(cloth[..., None], c*(1+.08*up), c)
    # ── 玻璃：切面各自一階明暗 → 內部折射的細面 → 邊緣亮線 → 斜斜的窗光
    lit = ndi.gaussian_filter(N@norm(V(.35, .70, .62)), .6); step = smooth(-.50, -.42, lit)*.34+smooth(-.05, .03, lit)*.33+smooth(.42, .50, lit)*.33; c = tone(c, glass*(1-step)*.62, V(.56, .66, .96)); c = over(c, glass*smooth(.80, .88, lit)*.30, V(.97, 1, 1))
    g1, g2 = np.floor(nu*3.0+nv*4.2), np.floor(nv*5.0-nu*2.3); h_ = np.modf(np.abs(np.sin(g1*12.9898+g2*78.233+A.key*.37)*43758.5453))[0]; c = np.where(glass[..., None], c*(1+.17*(h_-.5))[..., None], c); e1, e2 = np.mod(nu*3.0+nv*4.2+.5, 1)-.5, np.mod(nv*5.0-nu*2.3+.5, 1)-.5
    c = over(c, glass*np.maximum(lines(e1*.022, .0010), lines(e2*.022, .0010))*.38, hexc(0xf4fcff)); w_ = np.mod((X*.55+y*1.0+z*.35)/.115, 1); c = over(c, glass*(smooth(.10, .12, w_)*(1-smooth(.26, .28, w_))+.7*smooth(.32, .335, w_)*(1-smooth(.37, .385, w_)))*.42, V(1, 1, 1)); c = over(c, glass*vex*.95, V(1, 1, 1)); c = tone(c, glass*cave*.5, V(.55, .62, .92)); c = tone(c, glass*occ*.25, V(.70, .74, .95))
    # 裙片：兩側銀色鉛邊、往下越來越濃的稜鏡色
    uw = (nu-.5)*2; u_ = np.abs(uw); c = tone(c, robe*(uw < 0)*.14, V(.74, .80, .98)); c = tone(c, robe*smooth(.20, .02, nv)*.40, V(.62, .70, .92)); c = over(c, robe*smooth(.90, .93, u_)*.9, hexc(0xeef4fc)); c = tone(c, robe*lines((u_-.895)*.05, .0014)*.6, V(.45, .52, .82)); c = over(c, robe*smooth(.965, .985, nv)*.6, V(1, .97, 1))
    q = A.is_('晶裙_內') & ~lining; c = tone(c, q*smooth(.35, .9, np.sin(nu*15))*.16, V(.78, .82, .96)); c = over(c, q*lines((nv-.90-.05*u_)*.3, .0028)*.8, hexc(0x9fb4dc))
    # 披肩薄片：上緣淡、切面線清楚
    c = over(c, veil*np.maximum(lines(e1*.03, .0012), lines(e2*.03, .0012))*.30, V(1, 1, 1)); c = over(c, veil*(smooth(.10, .12, w_)*(1-smooth(.26, .28, w_)))*.35, V(1, 1, 1))
    # ── 長衣與馬甲
    aa = np.arctan2(np.abs(z), x); q = A.is_('長衣'); c = over(c, q*(z > 0)*lines((aa-.95)*.10, .0013)*(y > 1.19)*.7, hexc(0x9fb4dc)); c = tone(c, q*smooth(1.20, 1.16, y)*.30, V(.76, .80, .94)); c = tone(c, q*smooth(.35, .8, -up[..., 0])*.35, V(.76, .80, .94))
    an = np.arctan2(X, z); q = A.is_('馬甲') & navy; c = over(c, q*smooth(.35, .85, lit)*.30, hexc(0x6f95dd)); d1, d2 = np.mod((an*.085+(y-.95)*.62)/.030, 1)-.5, np.mod((an*.085-(y-.95)*.62)/.030, 1)-.5; c = over(c, q*np.maximum(lines(d1*.030, .0009), lines(d2*.030, .0009))*.42, hexc(0x9cc4f2)); hh = np.modf(np.abs(np.sin(np.floor((an*.085+(y-.95)*.62)/.030+.5)*12.99+np.floor((an*.085-(y-.95)*.62)/.030+.5)*78.2)*43758.5))[0]; c = np.where(q[..., None], c*(1+.16*(hh-.5))[..., None], c); c = tone(c, q*smooth(.3, 1, np.abs(np.sin(an)))*.25, V(.6, .6, .8))
    for n_ in ('頸環', '腕環', '踝環'): q = A.is_(n_); c = over(c, q*smooth(.35, .75, lit)*.4, hexc(0x7fa6ea)); c = over(c, q*lines((nv-.5)*.03, .0011)*.5, hexc(0xbfd8f8))
    # ── 手套與長靴：車線、皺褶；靴子往腳尖漸成冰藍
    arm = np.interp(-y, [-1.15, -1.0, -.88], [.147, .163, .178]); a = np.arctan2(z, x-arm); q = A.is_('長手套'); c = strokes(c, q, a*.032, y, [([(.02, 1.072), (.05, 1.062), (.085, 1.068)], .0042), ([(.085, 1.090), (.055, 1.082), (.02, 1.088)], .004), ([(-.02, .945), (.02, .937), (.06, .943)], .0036)], V(.68, .74, .92), .8); c = over(c, q*(lines(y-1.132, .0020)+lines(y-1.125, .0010))*.8, hexc(0x8ea6d6)); c = tone(c, q*smooth(.94, .89, y)*.35, V(.72, .84, 1))
    lx_ = np.interp(y, [0, .09, .30, .48, .70, .86], [.0735, .0725, .0705, .0665, .0655, .0650]); a = np.arctan2(z, x-lx_); q = A.is_('長靴'); c = strokes(c, q, a*.046, y, [([(-.03, .482), (-.07, .472), (-.11, .480)], .0048), ([(-.02, .456), (-.06, .448), (-.11, .455)], .0045), ([(.02, .150), (.06, .141), (.10, .148)], .004), ([(-.01, .132), (-.05, .123), (-.09, .131)], .0042)], V(.66, .73, .92), .8); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0014)*.8, V(.60, .68, .90)); c = over(c, q*smooth(.17, .11, np.abs(a-.95))*smooth(.16, .22, y)*(1-smooth(.36, .40, y))*.55, V(1, 1, 1)); c = tone(c, q*smooth(.10, .8, np.abs(a-1.2)/math.pi)*.16, V(.74, .80, .95))
    for y0, k in ((.290, .020), (.205, .024)): c = over(c, q*lines(y-y0-k*np.abs(np.sin(a-math.pi/2)), .0018)*.6, hexc(0x8fb2ea))
    q = A.is_('鞋身'); c = over(c, q*smooth(.55, .85, N[..., 1])*.40, hexc(0xbfe0ff)); c = tone(c, q*smooth(.040, .018, y)*.45, V(.58, .62, .90)); q = A.is_('弓_握把'); c = tone(c, q*lines((np.mod(nv*9+nu, 1)-.5)*.014, .0014)*.6, V(.5, .5, .7))
    c = over(c, navy*vex*.35, hexc(0x8fb8f4)); c = tone(c, cloth*np.clip(cave, 0, 1)*np.where(white, .30, .5), V(.56, .62, .86))
    # ── 銀：硬邊反光帶，暗部偏藍
    t = lit[..., None]; g_ = lerp(hexc(0x6f84b4), hexc(0xaebfe0), smooth(-.55, -.05, t)); g_ = lerp(g_, hexc(0xdde7f6), smooth(.20, .28, t)); g_ = lerp(g_, hexc(0xffffff), smooth(.62, .70, t)); c = np.where(metal[..., None], g_, c); c = tone(c, metal*(.40*occ+.45*hard), V(.60, .66, .88)); c = over(c, metal*vex*.7, V(1, 1, 1)); c = tone(c, metal*cave*.6, V(.46, .52, .78))
    # ── 水晶：邊緣深青、中心近白，切面保留明暗
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): w = (A.key == k) & gem; r[w] = d[w]/max(d[w].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0x3f8fe6), hexc(0x86dcff), smooth(.03, .5, r)[..., None]), c); c = tone(c, gem*(1-step)*.45, V(.50, .66, .98)); c = over(c, gem*smooth(.5, .95, r)*.65, hexc(0xe2fbff)); c = over(c, gem*vex*.8, V(1, 1, 1)); c = np.where(A.m_('弦光')[..., None], hexc(0xdffaff), c)
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.7*(~gem), V(.24, .28, .46)); stone = A.is_('水晶石', '頭冠水晶', '弓_弓臂')
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(white | glass | veil | skin, M[..., 0]*.5+.30, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float)*.9, stone*(.22+.5*vex)); M[..., 2] = np.where(metal, 1, np.where(glass, .35, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffeae1), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.95, V(1, .83, .82)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.32, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣靛紫、中段寶藍、底部冰青；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xd2f8ff, 0x86d4ff, 0x4f86ee, 0x3a44ac, 0x1c1c5e))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xd8f6ff)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.30, .30, .58)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf2fbff)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xc2b0ff))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x16193c), hexc(0x3c5496), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x6c96c8), hexc(0x93bfe4), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xc4606c), c)
    # 頭髮：髮根深藍、髮尾冰白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.50*occ+.08*hs), V(.50, .62, .84)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_長髮', '髮_瀏海', '髮_側面')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .008)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.62, .74, .90)); c = over(c, hair*light*.20, hexc(0xf2fcff)); c = tone(c, hair*cave*.22, V(.50, .60, .84)); c = over(c, hair*vex*.10, hexc(0xeefaff))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.50, hexc(0xe2f8ff)); c = over(c, smooth(.45, .10, d)*vis*.28, hexc(0xffffff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] == '弓': continue
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/elsa_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/elsa_{key}.png', optimize=True); m = tex_material({'body': '艾莎_身體', 'head': '艾莎_頭'}[key], f'{out}/elsa_{key}.png', mask=f'{out}/elsa_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
