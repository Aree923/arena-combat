"""伊森的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py；由 ethan.py 呼叫。
身體 1024（含弓、羽毛、髮飾）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(外衣=1.15, 左襟=1.25, 閃電滾邊=.7, 銀扣=.8, 內搭領=.7, 立領=1.05, 袖=.85, 手=.9, 右袖口=.9, 左護臂=1.0, 護臂銀環=.45, 護臂雷紋=.8, 右肩片=1.0, 羽披_上=.85, 羽披_中=.80, 羽披_下=.90, 長翎=.80, 羽披扣=1.3, 腰帶=.7, 腰帶釦=1.0, 斜背帶=.7, 箭袋=.9, 箭袋銀環=.5, 雷箭=.45, 長擺=.95, 靴筒=.85, 靴口=.6, 靴雷紋=.7, 靴帶=.6, 鞋身=.85, 鞋底=.4, 長褲=.72, 褲腰=.4, 弓_弓臂=.8, 弓_羽翼=.7, 弓_雷光=.7, 弓_握把=.7, 髮束環=.8, 閃電髮夾=1.2, 頭皮=.22, 髮_後腦=.62, 髮_後層=.66, 髮_瀏海=.86, 髮_細束=.55, 髮_兩側=.62, 髮_馬尾=.62, 頸=1.1, 額頭=1.0)
TUBES = {'外衣', '袖', '長褲', '褲腰', '靴筒', '手', '左襟', '長擺', '內搭領'}  # 縱向的網格邊不是稜線
FEATHERS = ('羽披_上', '羽披_中', '羽披_下', '長翎', '弓_羽翼', '箭_羽')
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64); gem, metal = A.m_('雷光'), A.m_('銀'); plume = A.is_(*FEATHERS); lining = A.m_('內襯'); leather = A.m_('皮革', '手套', '靴子', '鞋底'); cloth = A.ok & ~(gem | metal | plume | lining | leather); glow = hexc(0xb795ff); pale = hexc(0xe6dcff)
    nu, nv, rib = np.zeros_like(x), np.zeros_like(x), np.zeros_like(x)
    for k in np.unique(A.key[A.ok]):
        q = A.key == k; a, b = A.size[k][:2]; u = L[q][:, 0]-a[0]; nu[q] = u/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6)
        if plume[q].any(): U = ISLANDS[k % 100000]['U']; t = np.interp(u, [0, U[2], U[4], U[5], ISLANDS[k % 100000]['W']], [-1, 0, 1, 0, -1]); rib[q] = t
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; occ = np.where(plume, smooth(.25, .75, ao), occ); up = np.clip(N[..., 1:2], -1, 1)
    c = tone(c, cloth*(.55*occ+.45*hard), V(.50, .48, .66)); c = tone(c, leather*(.6*occ+.4*hard), V(.50, .47, .62)); c = tone(c, lining*(.55*occ+.45*hard), V(.66, .62, .86)); c = np.where((cloth | leather)[..., None], c*(1+.12*up), c)
    # ── 羽毛：中脈、斜出的羽枝、邊緣的淡紫陰影；每枚羽毛的兩側明暗不同，才分得出一枚一枚
    w = np.abs(rib); e = ndi.gaussian_filter(plume.astype(float), 1); c = tone(c, plume*occ*.55, V(.74, .69, .92)); barb = (np.mod(nv*17-w*1.7, 1)-.5); c = tone(c, plume*lines(barb*.022, .0011)*smooth(.06, .2, w)*.34, V(.74, .69, .93)); c = over(c, plume*lines((barb-.22)*.022, .0009)*smooth(.1, .3, w)*.35, V(1, 1, 1)); c = tone(c, plume*(rib < 0)*smooth(.0, .15, w)*.30, V(.86, .83, .97)); c = tone(c, plume*smooth(.70, .98, w)*.50, V(.74, .68, .94)); c = over(c, plume*lines(w*.03, .0016)*smooth(1, .85, nv)*.85, hexc(0xffffff)); c = tone(c, plume*lines((w-.13)*.03, .0009)*smooth(1, .8, nv)*.45, V(.62, .56, .86))
    for k_, (v0, s_) in enumerate(((.62, 1), (.74, -1))): n_ = smooth(.05, .0, np.abs(nv-v0-w*.10)*(1.2+w))*smooth(.55, .8, w)*(rib*s_ > 0); c = tone(c, plume*n_*.6, V(.62, .55, .86))  # 羽片的裂口
    tip = smooth(.80, .99, nv); c = over(c, plume*A.is_('長翎', '羽披_下')*tip*.35, hexc(0x8a62ff))
    # ── 外衣：公主線、肩線、左襟沿閃電的微光
    q = A.is_('外衣'); back = q & (z < 0); aa = np.arctan2(np.abs(z), x); seam = q*lines((aa-(.64+.16*smooth(1.28, 1.05, y)))*.11, .0014)+back*lines(x, .0014)*(y < 1.30); c = tone(c, seam, V(.42, .40, .58)); c = over(c, np.roll(seam, 3, 1)*(1-seam)*.22*q, hexc(0x8d86d8))
    edge = [(.030, 1.352), (-.010, 1.300), (-.052, 1.262), (-.018, 1.222), (-.058, 1.160), (-.030, 1.118), (-.052, 1.040), (-.050, .985)][::-1]; ex = np.interp(y, [p[1] for p in edge], [p[0] for p in edge]); q = A.is_('左襟'); c = over(c, q*smooth(.030, .002, X-ex)*.24, hexc(0x9a7bff)); c = over(c, q*lines(X-ex-.0145, .0012)*.75, hexc(0xb9c2e0)); c = tone(c, q*lines(X-.078, .0014)*(y < 1.28), V(.42, .40, .58)); q = A.is_('外衣') & (z > 0); c = tone(c, q*smooth(.022, .0, ex-X)*(X < ex)*.5, V(.5, .46, .66))
    q = A.is_('立領') & A.m_('藍紫'); c = over(c, q*smooth(1.40, 1.35, y)*.12, hexc(0x6f66c8)); q = A.is_('立領') & lining; c = tone(c, q*smooth(1.41, 1.36, y)*.5, V(.62, .58, .84)); q = A.is_('內搭領'); c = tone(c, q*.25, V(.62, .58, .84)); c = tone(c, q*lines(np.mod(y, .0085)-.004, .0008)*.35, V(.6, .56, .8))
    q = A.is_('右肩片') & A.m_('深藍'); c = over(c, q*lines((np.mod(nv*3-np.abs(nu-.5)*1.2, 1)-.5)*.03, .0013)*.55, hexc(0x8f88da)); c = over(c, q*smooth(.5, 0, nv)*.18, hexc(0x8f88da))
    # ── 長擺：往下漸深、布紋直褶、下緣上方一排羽形織紋；內面斜紋
    q = A.is_('長擺') & A.m_('藍紫'); c = tone(c, q*smooth(.55, 1, nv)*.42, V(.55, .50, .74)); c = tone(c, q*smooth(.6, .95, np.sin(nu*19+.8*np.sin(nv*4)))*.22, V(.58, .55, .74)); c = over(c, q*smooth(.7, .98, np.sin(nu*19+1.6+.8*np.sin(nv*4)))*.10, hexc(0x8d86d8)); u_ = np.mod(nu*6, 1)-.5; v_ = (nv-.66)/.16; leaf = (np.abs(u_) < .30*np.sin(np.clip(v_, 0, 1)*math.pi)**.8)*(v_ > 0)*(v_ < 1); leaf = ndi.gaussian_filter((leaf & q).astype(float), 1); c = over(c, leaf*.55*q, lerp(hexc(0x6a60c4), hexc(0xb9a6ff), np.clip(v_, 0, 1)[..., None])); c = tone(c, leaf*lines(u_*.03, .0011)*q*.8, V(.4, .36, .58))
    q = A.is_('長擺') & lining; c = tone(c, q*smooth(.4, .95, np.sin(nu*19+.8*np.sin(nv*4)))*.28, V(.70, .66, .88)); c = tone(c, q*smooth(.35, 0, nv)*.45, V(.58, .54, .80))
    # ── 袖、褲：皺褶筆觸與車線
    q = A.is_('袖'); arm = np.interp(-y, [-1.29, -1.19, -1.08, -.97, -.90], [.148, .159, .165, .172, .178]); a = np.arctan2(z, x-arm); c = strokes(c, q, a*.040, y, [([(-.03, 1.118), (.01, 1.106), (.05, 1.113)], .0045), ([(.06, 1.092), (.02, 1.082), (-.02, 1.089)], .005), ([(-.05, 1.066), (-.01, 1.056), (.03, 1.062)], .0045), ([(.0, 1.236), (.04, 1.222), (.07, 1.226)], .004)], V(.46, .44, .62), .7); c = tone(c, q*lines(z, .0013)*(x > arm), V(.45, .43, .6))
    lx = .0770+np.maximum(0, .86-y)*.008; a = np.arctan2(z, x-lx); q = A.is_('長褲'); c = tone(c, q*lines(z+.004, .0016)*(x > lx), V(.5, .48, .66)); c = over(c, q*lines(z-.006, .0019)*(x > lx)*.9, hexc(0xaab0d8)); c = strokes(c, q, a*.055, y, [([(.05, .545), (.09, .534), (.13, .540)], .005), ([(-.02, .512), (-.07, .502), (-.12, .508)], .0055), ([(.03, .842), (.07, .822), (.11, .812)], .006), ([(.12, .800), (.15, .786), (.17, .782)], .005), ([(-.04, .600), (-.08, .590), (-.12, .596)], .0045)], V(.56, .54, .72), .7); c = tone(c, q*smooth(.50, .47, y)*.45, V(.5, .47, .66))
    # ── 皮革：靴面長反光、腳踝皺褶、箭袋與護臂壓紋
    q = A.is_('靴筒'); c = over(c, q*smooth(.17, .11, np.abs(a-1.05))*smooth(.19, .26, y)*(1-smooth(.39, .44, y))*.34, hexc(0x8a82b8)); c = over(c, q*smooth(.10, .06, np.abs(a-.25))*smooth(.22, .30, y)*(1-smooth(.36, .41, y))*.22, hexc(0x8a82b8)); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0016), V(.45, .42, .56)); c = strokes(c, q, a*.044, y, [([(.02, .168), (.06, .159), (.10, .166)], .004), ([(-.01, .150), (-.05, .141), (-.09, .149)], .0042), ([(.0, .134), (.04, .127), (.09, .132)], .004), ([(-.02, .245), (-.06, .236), (-.10, .242)], .004)], V(.46, .43, .58), .7)
    q = A.is_('鞋身') & leather; c = over(c, q*smooth(.55, .85, N[..., 1])*.28, hexc(0x8a82b8)); q = A.is_('箭袋'); c = over(c, q*smooth(.10, .05, np.abs(nu-.22))*.30, hexc(0x9a8fc0)); d = np.minimum(np.abs(np.mod(nu*8+nv*5, 1)-.5), np.abs(np.mod(nu*8-nv*5, 1)-.5)); c = tone(c, q*lines(d*.03, .0011)*.55, V(.5, .46, .6)); q = A.is_('左護臂'); c = over(c, q*smooth(.07, .03, np.abs(nu-.12))*.32, hexc(0x9a8fc0)); c = tone(c, q*lines(np.mod(nv, .33)*.1-.016, .0013)*.6, V(.48, .44, .58)); q = A.is_('腰帶', '斜背帶', '靴帶'); v2 = np.minimum(nv, 1-nv) if False else np.abs(up[..., 0]); st = (np.mod((x+y*.6)*95, 1) < .55); c = over(c, q*st*smooth(.10, .02, np.abs(ndi.distance_transform_edt(q)/SS-4)/4)*.35, hexc(0x9488b4))
    q = A.is_('手'); c = over(c, q*smooth(.45, .8, N[..., 1])*.18, hexc(0x8a82b8)); c = over(c, (cloth | leather)*vex*.16, hexc(0x9a93d6)); c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*.5, V(.5, .47, .66))
    # ── 銀：硬邊反光；弓臂有刃光與細刻線
    lit = N@norm(V(.35, .75, .55)); c = np.where(metal[..., None], c*(1+.14*smooth(.45, .5, lit)-.20*smooth(.05, 0, lit))[..., None], c); c = tone(c, metal*(.5*occ+.5*hard), V(.58, .58, .78)); c = over(c, metal*vex*.6, V(1, 1, 1)); c = tone(c, metal*cave*.6, V(.5, .5, .7)); q = A.is_('弓_弓臂'); c = over(c, q*smooth(.12, .05, np.abs(np.mod(nu*2, 1)-.28))*.55, V(1, 1, 1)); c = tone(c, q*smooth(.10, .04, np.abs(np.mod(nu*2, 1)-.78))*.5, V(.60, .60, .82)); c = tone(c, q*lines((np.mod(nv*16, 1)-.5)*.02, .0010)*smooth(.55, .35, nv)*.45, V(.5, .5, .74)); q = A.is_('弓_握把'); c = tone(c, q*lines((np.mod(nv*9+nu, 1)-.5)*.014, .0014)*.6, V(.5, .46, .6))
    # ── 雷光：中心近白、邊緣飽和
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): q = (A.key == k) & gem; r[q] = d[q]/max(d[q].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0x8b5cf6), hexc(0xc3a4ff), smooth(.05, .5, r)[..., None]), c); c = over(c, gem*smooth(.55, .95, r)*.8, hexc(0xf6f0ff))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.75*(~gem), V(.32, .30, .46)); soft = plume | lining
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(soft, M[..., 0]*.5+.28, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float), plume*A.is_('長翎', '羽披_下', '弓_羽翼')*tip*.35); M[..., 2] = np.where(metal, 1, np.where(leather, .15, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe2cf), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯（女性），鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.70, V(1, .90, .88)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.10, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深藍綠、中段翠綠、底部亮薄荷；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xe6d9ff, 0xb194ff, 0x6a48d8, 0x2f1f86, 0x170f4a))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xf0e8ff)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.36, .28, .58)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xfaf6ff)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0x9fd8ff))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x15131f), hexc(0x352d5e), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x352a80), hexc(0x5146a6), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xb0605a), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.40*occ+.05*hs), V(.50, .46, .74)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_後腦', '髮_後層', '髮_瀏海', '髮_細束', '髮_兩側')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.60, .58, .82)); c = over(c, hair*light*.22, hexc(0xd6d0ff)); c = tone(c, hair*cave*.22, V(.42, .40, .68)); c = over(c, hair*vex*.12, hexc(0xcfc8ff))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.46, hexc(0xcdc6ff)); c = over(c, smooth(.45, .10, d)*vis*.16, hexc(0xf4f0ff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('劍',): continue  # 弓放在原點，不能擋光
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/ethan_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/ethan_{key}.png', optimize=True); m = tex_material({'body': '伊森_身體', 'head': '伊森_頭'}[key], f'{out}/ethan_{key}.png', mask=f'{out}/ethan_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
