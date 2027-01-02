"""凱爾的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py；由 kyle.py 呼叫。
身體 1024（含彎刀、圍巾）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。"""
import paint as K
from paint import *
TAU = math.tau
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(內搭=.7, 外套=1.05, 斜襟白邊=.75, 下襬白邊=.6, 袖=.95, 袖口白邊=.7, 手臂=.85, 手=.95, 手腕繃帶=.8, 繃帶尾=.7, 圍巾=1.0, 圍巾結=.9, 圍巾尾_米=.80, 圍巾尾_白=.80, 腰帶=.75, 斜背帶=.85, 背帶扣=1.3, 風紋扣=1.1, 扣底=.8, 下襬=.9, 靴筒=.85, 靴口=.6, 靴帶=.6, 鞋身=.85, 鞋底=.4, 長褲=.72, 褲腰=.4, 劍_刀身=.8, 劍_護手=.8, 劍_金屬=.7, 劍_風晶=1.0, 劍_握把=.7, 頭皮=.22, 髮_後頸=.5, 髮_下層=.6, 髮_中層=.66, 髮_頭頂=.72, 髮_瀏海=.86, 髮_細束=.55, 髮_兩側=.66, 頸=1.1, 額頭=1.0)
TUBES = {'外套', '內搭', '袖', '長褲', '褲腰', '靴筒', '手', '手臂', '圍巾', '圍巾尾_米', '圍巾尾_白', '下襬'}  # 縱向的網格邊不是稜線
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out

def swirl(u, v, cx, cy, r, turns=1.4, w=.1, a0=0.):
    """一道往內捲的風：回傳 0～1 的線條"""
    dx, dy = (u-cx)/r, (v-cy)/r; d = np.hypot(dx, dy); a = np.mod(np.arctan2(dy, dx)-a0, TAU)/TAU; out = np.zeros_like(u)
    for k in range(int(turns)+1): R = 1-(a+k)/turns*.88; out = np.maximum(out, smooth(w, w*.45, np.abs(d-R))*((a+k) < turns))
    return out

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64); gem, metal = A.m_('翠光'), A.m_('銀', '刀刃'); white = A.m_('米白', '繃帶', '米黃'); leather = A.m_('皮革', '手套', '靴子', '鞋底'); skin = A.m_('皮膚'); green = A.m_('墨綠', '深綠'); cloth = A.ok & ~(gem | metal | white | leather | skin); glow = hexc(0x35d69a); light = hexc(0x6fb8a2)
    nu, nv, W = np.zeros_like(x), np.zeros_like(x), np.ones_like(x)
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; nu[q] = (L[q][:, 0]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (L[q][:, 1]-a[1])/max(b[1]-a[1], 1e-6); W[q] = max(b[0]-a[0], 1e-6)
    ao = np.where(A.is_('褲腰', '長褲') & (y > .74), ao*.30, ao); occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; soft_ = smooth(.18, .70, ao); up = np.clip(N[..., 1:2], -1, 1)
    c = tone(c, cloth*(.55*occ+.45*hard), V(.46, .60, .60)); c = tone(c, leather*(.6*occ+.4*hard), V(.54, .48, .50)); c = tone(c, white*soft_*.85, V(.74, .80, .82)); c = tone(c, skin*soft_*.6, V(.95, .76, .73)); c = np.where((cloth | leather)[..., None], c*(1+.12*up), c)
    # ── 外套：肩線、背中線、左襟的風紋刺繡
    q = A.is_('外套'); back = q & (z < 0); aa = np.arctan2(np.abs(z), x); seam = q*lines((aa-(.66+.16*smooth(1.28, 1.05, y)))*.11, .0014)*(z < 0)+back*lines(x, .0014)*(y < 1.33); c = tone(c, seam, V(.44, .54, .54)); c = over(c, np.roll(seam, 3, 1)*(1-seam)*.28*q, light); c = over(c, q*smooth(1.22, 1.36, y)*.10, light); c = tone(c, q*smooth(1.12, 1.04, y)*.22, V(.60, .70, .72))
    f = q & (z > 0) & (X > 0); wind = np.zeros_like(x)
    for cx, cy, r, tn, a0, w in ((.072, 1.118, .034, 1.5, 1.2, .11), (.046, 1.082, .020, 1.3, 3.6, .15), (.088, 1.074, .016, 1.2, .2, .18)): wind = np.maximum(wind, swirl(X, y, cx, cy, r, tn, w, a0))
    wind = np.maximum(wind, lines(y-(1.096+.010*np.sin(X*62)), .0016)*(X > .03)*(X < .108)); c = over(c, f*wind*.85, hexc(0xdcebd9))
    b_ = np.zeros_like(x)
    for cx, cy, r, tn, a0, w in ((-.034, 1.225, .044, 1.6, .6, .10), (-.078, 1.178, .024, 1.3, 2.9, .14), (-.030, 1.160, .018, 1.2, 4.6, .17)): b_ = np.maximum(b_, swirl(X, y, cx, cy, r, tn, w, a0))
    c = over(c, back*b_*.62, hexc(0xbfe0cf))
    q = A.is_('袖'); arm = np.interp(-y, [-1.29, -1.19], [.148, .159]); c = tone(c, q*lines(z, .0013)*(x > arm), V(.44, .54, .54)); c = over(c, q*smooth(1.24, 1.32, y)*.12, light); a = np.arctan2(z, x-arm); c = strokes(c, q, a*.040, y, [([(-.03, 1.225), (.01, 1.212), (.05, 1.220)], .0045), ([(.05, 1.20), (.02, 1.192), (-.02, 1.198)], .0045)], V(.50, .62, .62), .6)
    q = A.is_('內搭'); c = tone(c, q*lines(np.mod(x, .011)-.0055, .0010)*.5, V(.6, .66, .68))
    # ── 白布：圍巾順著繞的摺紋；長尾尾端翠綠，上方兩道細線；繃帶的布紋
    q = A.is_('圍巾', '圍巾結'); fold = np.sin(nv*TAU*3+nu*9+np.sin(nu*23)*.8); fine = np.sin(nu*TAU*4+np.sin(nv*TAU*2)*1.4); c = tone(c, q*smooth(.55, .95, fine)*.26, V(.78, .84, .85)); c = tone(c, q*smooth(.80, .98, np.sin(nu*TAU*7+nv*5))*.16, V(.72, .80, .82)); c = tone(c, q*cave*.35, V(.66, .74, .78))
    for name in ('圍巾尾_米', '圍巾尾_白'):
        q = A.is_(name); v = np.where(q, nv, 0); g = smooth(.795, .80, v); c = tone(c, q*smooth(.5, .95, np.sin(nu*13+2.2*np.sin(v*5)))*.30*(1-g), V(.80, .84, .84)); c = tone(c, q*smooth(.86, 1, np.sin(nu*13+1.9+2.2*np.sin(v*5)))*.22*(1-g), V(.70, .77, .78)); c = np.where((q*g > .5)[..., None], lerp(hexc(0x2f9f7c), hexc(0x3fd39a), smooth(.80, 1, v)[..., None]), c); c = over(c, q*lines((v-.775)*1., .0045)*.9, hexc(0x3a9a7b)); c = over(c, q*lines((v-.752)*1., .0025)*.8, hexc(0x3a9a7b)); s_ = np.zeros_like(x)
        for k in range(3): s_ = np.maximum(s_, swirl(nu, (v-.80)*3.6, .22+.28*k, .36+.10*(k % 2), .17, 1.3, .14, 1.0+k*2))
        c = over(c, q*g*s_*.75, hexc(0xd8ffe9)); c = tone(c, q*g*smooth(.5, .95, np.sin(nu*13+2.2*np.sin(v*5)))*.25, V(.62, .78, .76))
    q = A.is_('手腕繃帶', '繃帶尾', '靴帶'); c = tone(c, q*lines(np.mod(nu*W, .0042)-.0021, .0005)*.18, V(.74, .76, .72)); c = tone(c, q*cave*.5, V(.66, .68, .66)); q = A.is_('靴口', '袖口白邊', '下襬白邊', '斜襟白邊'); c = tone(c, q*cave*.4, V(.66, .74, .76)); c = over(c, white*vex*.5, V(1, 1, 1))
    # ── 下襬：往下漸深、中線、尖端風紋
    q = A.is_('下襬') & A.m_('墨綠'); c = tone(c, q*smooth(.35, 0, nv)*.35, V(.55, .66, .68)); c = tone(c, q*lines((nu-.5)*W, .0012)*.8, V(.46, .56, .56)); c = over(c, q*np.roll(lines((nu-.5)*W, .0012), 3, 1)*.25, light); c = over(c, q*swirl((nu-.5)*W, nv*.27, .0, .165, .026, 1.5, .12, 1.0)*.7, hexc(0xcfe6d6)); q = A.is_('下襬') & A.m_('深綠'); c = tone(c, q*smooth(.4, .95, np.sin(nu*19))*.28, V(.6, .7, .7))
    # ── 褲：車線、皺褶；皮革：車縫線、磨損、反光
    lx = .0770+np.maximum(0, .86-y)*.008; a = np.arctan2(z, x-lx); q = A.is_('長褲'); c = tone(c, q*lines(z+.004, .0016)*(x > lx), V(.5, .58, .58)); c = over(c, q*lines(z-.002, .0010)*(x > lx)*.35, hexc(0x8aa79c)); c = strokes(c, q, a*.055, y, [([(.05, .545), (.09, .534), (.13, .540)], .005), ([(-.02, .512), (-.07, .502), (-.12, .508)], .0055), ([(.03, .842), (.07, .822), (.11, .812)], .006), ([(.12, .800), (.15, .786), (.17, .782)], .005), ([(-.04, .600), (-.08, .590), (-.12, .596)], .0045)], V(.56, .64, .64), .7); c = tone(c, q*smooth(.44, .41, y)*.5, V(.5, .56, .56))
    q = A.is_('靴筒'); c = over(c, q*smooth(.17, .11, np.abs(a-1.05))*smooth(.15, .22, y)*(1-smooth(.34, .38, y))*.30, hexc(0xb08c66)); c = tone(c, q*lines((np.abs(a)-math.pi)*.045, .0016), V(.5, .44, .44)); c = strokes(c, q, a*.044, y, [([(.02, .178), (.06, .169), (.10, .176)], .004), ([(-.01, .165), (-.05, .156), (-.09, .164)], .0042), ([(.0, .112), (.04, .105), (.09, .110)], .004), ([(-.02, .285), (-.06, .276), (-.10, .282)], .004)], V(.52, .46, .46), .7)
    q = A.is_('鞋身'); c = over(c, q*smooth(.55, .85, N[..., 1])*.26, hexc(0xb08c66)); c = tone(c, q*lines(z-.072-.35*(y-.05), .0016)*.8, V(.5, .44, .44)); edge_ = ndi.distance_transform_edt(A.is_('腰帶', '斜背帶'))/SS; q = A.is_('腰帶', '斜背帶'); st = np.mod((x+y*.9+z*.4)*95, 1) < .55; c = over(c, q*st*smooth(1.4, .5, np.abs(edge_-4.5))*.55, hexc(0xc9a277)); c = tone(c, q*smooth(2.4, .6, edge_)*.5, V(.5, .44, .44)); q = A.is_('手') & leather; c = over(c, q*smooth(.45, .8, N[..., 1])*.18, hexc(0x6f8a88)); c = over(c, (cloth | leather)*vex*.16, hexc(0x8fc4b2)); c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*.5, V(.5, .58, .6)); c = tone(c, skin*cave*.35, V(.93, .70, .66))
    q = A.is_('手臂'); c = tone(c, q*smooth(1.135, 1.165, y)*.9, V(.93, .74, .71)); c = tone(c, q*np.exp(-((y-1.075)/.010)**2)*smooth(.012, .0, np.abs(x-.160))*(z > 0)*.25, V(.95, .74, .70))
    # ── 銀、刀：硬邊反光；刀身的刃紋像一道風
    lit = N@norm(V(.35, .75, .55)); c = np.where(metal[..., None], c*(1+.14*smooth(.45, .5, lit)-.20*smooth(.05, 0, lit))[..., None], c); c = tone(c, metal*(.5*occ+.5*hard), V(.60, .70, .72)); c = over(c, metal*vex*.6, V(1, 1, 1)); c = tone(c, metal*cave*.6, V(.5, .62, .64)); q = A.is_('劍_刀身') & A.m_('刀刃'); bz = .055*np.maximum(0, (z-.10)/.98)**1.9; hamon = (y-bz)+.0165+.0030*np.sin(z*60)+.0016*np.sin(z*131); c = over(c, q*smooth(.0015, -.0015, hamon)*.75, V(1, 1, 1)); c = tone(c, q*lines(hamon, .0011)*.5, V(.62, .78, .76)); q = A.is_('劍_刀身') & A.m_('銀'); c = tone(c, q*.25, V(.66, .76, .76)); c = over(c, q*smooth(.2, .02, np.abs(np.mod(z*3.1, 1)-.4))*.4, V(1, 1, 1))
    q = A.is_('劍_護手'); c = tone(c, q*lines((np.mod(nv*7-np.abs(nu-.5)*2, 1)-.5)*.012, .0011)*.5, V(.66, .80, .78)); c = tone(c, q*smooth(.35, 0, nv)*.4, V(.66, .78, .78)); q = A.is_('劍_握把'); c = tone(c, q*lines((np.mod(nv*9+nu, 1)-.5)*.014, .0014)*.6, V(.5, .46, .46))
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): q = (A.key == k) & gem; r[q] = d[q]/max(d[q].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0x1fa377), hexc(0x62eab4), smooth(.05, .5, r)[..., None]), c); c = over(c, gem*smooth(.55, .95, r)*.8, hexc(0xf0fff8))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.7*(~gem), V(.34, .42, .42)); pale = white | skin; tail = A.is_('圍巾尾_米', '圍巾尾_白')*smooth(.795, .80, nv)
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave*(~metal), 0, 1)+.10*vex*metal; M[..., 0] = np.where(pale, M[..., 0]*.5+.28, M[..., 0]); M[..., 1] = np.maximum(gem.astype(float), tail*.28); M[..., 2] = np.where(metal, 1, np.where(leather, .15, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], hexc(0xffe2cf), c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色：臉頰較明顯，鼻尖、下巴、眼尾淡淡一層；臉頰再加兩三道細斜線
    c = tone(c, face*g(.060, -.056, .024, .0125)*.70, V(1, .90, .88)); blush = np.zeros_like(x)
    for k in (-1, 0, 1): blush = np.maximum(blush, lines((x-.0595-k*.0075)-(y+.055)*.55, .0013)*smooth(.0065, .004, np.abs(y+.055)))
    c = tone(c, face*blush*.10, V(.98, .66, .66)); c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.55, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深藍綠、中段翠綠、底部亮薄荷；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xd2ffe8, 0x6fe8b4, 0x23a37a, 0x0c5a49, 0x07342c))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xe4fff2)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.26, .46, .42)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xf4fffa)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xb8ffd8))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x15131f), hexc(0x24443c), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x38594e), hexc(0x547a6c), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xb0605a), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.40*occ+.05*hs), V(.52, .66, .66)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_下層', '髮_中層', '髮_頭頂', '髮_瀏海', '髮_細束', '髮_兩側')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.62, .76, .74)); c = over(c, hair*light*.22, hexc(0xffffff)); c = tone(c, hair*cave*.22, V(.48, .62, .62)); c = over(c, hair*vex*.12, hexc(0xffffff))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.30, hexc(0xffffff)); c = over(c, smooth(.45, .10, d)*vis*.16, hexc(0xffffff)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('劍',): continue  # 刀放在原點，不能擋光
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/kyle_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/kyle_{key}.png', optimize=True); m = tex_material({'body': '凱爾_身體', 'head': '凱爾_頭'}[key], f'{out}/kyle_{key}.png', mask=f'{out}/kyle_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
