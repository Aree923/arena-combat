"""多恩的貼圖。排版、烘焙、筆觸沿用阿爾的 paint.py；由 dorn.py 呼叫。
身體 1024（含大劍、髮飾）、臉與頭髮 1024、遮罩 512（R 陰影偏移、G 發光、B 金屬）。
岩石全部用空間雜訊畫（同一塊石頭換面時紋路會接起來）：岩層、裂縫、斑點、缺角。"""
import paint as K
from paint import *
K.HEAD_SET = {'臉', '頭髮', '身體'}
K.DENSITY.clear(); K.DENSITY.update(皮背心=.80, 厚領=.75, 胸背岩甲=1.15, 胸前礦脈=.7, 手臂=.85, 上臂束帶=.6, 岩石護臂=.85, 護臂礦脈=.3, 手=.85, 岩拳=.75, 岩肩=.80, 肩上礦晶=.9, 寬腰帶=.7, 岩石帶釦=1.1, 帶釦礦晶=1.1, 後腰布=.72, 前垂布=1.0, 垂布山紋=.5, 岩石裙甲=.85, 長褲=.68, 褲腰=.3, 靴筒=.7, 靴口=.6, 岩石脛甲=.95, 脛甲礦晶=1.0, 鞋身=.7, 鞋底=.35, 岩石鞋頭=.75, 束帶=.9, 束帶結=.7, 束帶岩飾=1.1, 劍_刀身=.62, 劍_礦脈=.4, 劍_護手=.6, 劍_晶石=.8, 劍_握把=.5, 劍_箍=.5, 頭皮=.22, 髮_頂部=.80, 髮_瀏海=.9, 髮_兩側=.62, 髮_鬢角=.7, 短鬍=.9, 頸=1.1, 額頭=1.0)
TUBES = {'皮背心', '手臂', '手', '長褲', '褲腰', '靴筒', '後腰布', '前垂布', '厚領'}  # 縱向的網格邊不是稜線
SKIN_ = hexc(0xf3c6a0)
RIDGE = [(-.150, 1.205), (-.128, 1.196), (-.098, 1.232), (-.078, 1.216), (-.040, 1.276), (-.014, 1.236), (.012, 1.258), (.046, 1.204), (.070, 1.228), (.102, 1.190), (.130, 1.204), (.150, 1.212)]  # 與 dorn.py 的山稜相同
EMBLEM = [(-.066, 0), (-.030, .060), (-.016, .040), (.010, .094), (.034, .046), (.046, .060), (.072, 0)]  # 後腰布的山形大紋
class Sheet(Atlas):
    def creases(s):
        for d in s.objs: d['real'] = d['name']; d['name'] = '袖' if d['name'] in TUBES else d['name']
        out = super().creases()
        for d in s.objs: d['name'] = d['real']
        return out
_G = np.random.default_rng(11).uniform(0, 1, (32, 32, 32)).astype(np.float32)
def noise(P, size, seed=0):
    """空間雜訊，0～1；size 為一格的公尺數"""
    q = P/size+seed*7.31; i = np.floor(q).astype(int); t = q-i; t = t*t*(3-2*t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for d in (0, 1): o = o+(t[..., 0] if a else 1-t[..., 0])*(t[..., 1] if b else 1-t[..., 1])*(t[..., 2] if d else 1-t[..., 2])*_G[(i[..., 0]+a) % 32, (i[..., 1]+b) % 32, (i[..., 2]+d) % 32]
    return o
def line(d, w): return 1-smooth(w*.5, w*.5+.0009, np.abs(d))
def polyline(u, v, P):
    """到折線的距離"""
    o = np.full(np.shape(u), 9.)
    for (a, b), (a1, b1) in zip(P, P[1:]): e = V(a1-a, b1-b); t = np.clip(((u-a)*e[0]+(v-b)*e[1])/(e@e), 0, 1); o = np.minimum(o, np.hypot(u-a-t*e[0], v-b-t*e[1]))
    return o

def body(A, ao, sh, cave, vex):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; X, Y_ = P[..., 0], P[..., 1]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; c = A.f['rgb'].astype(np.float64); S_ = np.stack([np.where(A.is_('胸背岩甲', '岩肩', '岩石裙甲', '岩石帶釦', '後腰布'), X, x), y, z], -1); U_, W_ = L[..., 0], L[..., 1]
    gem, blade, bronze = A.m_('礦脈'), A.m_('刃面'), A.m_('古銅'); rock = A.m_('岩石', '暗岩'); skin = A.m_('皮膚'); lining = A.m_('內襯'); leather = A.m_('皮革', '手套', '靴子', '鞋底'); cloth = A.m_('赭布', '米白', '長褲', '深布'); ochre, cream = A.m_('赭布'), A.m_('米白'); sword = A.is_('劍_刀身')
    nu, nv, wid, hgt = [np.zeros_like(x) for _ in range(4)]
    for k in np.unique(A.key[A.ok]): q = A.key == k; a, b = A.size[k][:2]; wid[q], hgt[q] = b[0]-a[0], b[1]-a[1]; nu[q] = (U_[q]-a[0])/max(b[0]-a[0], 1e-6); nv[q] = (W_[q]-a[1])/max(b[1]-a[1], 1e-6)
    occ = smooth(.10, .55, ao); hard = smooth(.24, .30, ao)*.55+smooth(.42, .48, ao)*.45; up = np.clip(N[..., 1], -1, 1)
    # ── 岩石：面的明暗 → 大塊斑駁 → 岩層 → 裂縫 → 細點 → 稜邊缺角
    big, mid, small = noise(S_, .060, 1), noise(S_, .021, 2), noise(S_, .0065, 3); c = np.where(rock[..., None], c*(1+.16*up+.07*smooth(.35, .6, N[..., 2])*(~sword))[..., None], c)
    c = tone(c, rock*smooth(.42, .66, big)*.42, V(.80, .76, .76)); c = over(c, rock*smooth(.60, .40, big)*smooth(.50, .64, mid)*.20, hexc(0xd9c9ac)); lay = np.where(sword, z*.55+Y_, y+.25*S_[..., 0])+.014*big+.004*mid; band = np.mod(lay, .0235)/.0235
    c = tone(c, rock*smooth(.0, .10, band)*smooth(.34, .12, band)*.30, V(.72, .67, .66)); c = over(c, rock*smooth(.93, 1, band)*.30, hexc(0xe4d9c4)); c = tone(c, rock*smooth(.60, .72, noise(S_*V(1, 3, 1), .030, 9))*.20, V(.84, .74, .62))
    r1 = np.abs(noise(S_, .034, 5)-.5)+.25*np.abs(mid-.5)-.04; crack = rock*smooth(.020, .006, r1)*smooth(.48, .60, noise(S_, .075, 6)); c = tone(c, crack*.80, V(.42, .37, .38)); c = over(c, np.roll(crack, 3, 0)*(1-crack)*rock*.38, hexc(0xe9dfcc))
    c = tone(c, rock*smooth(.70, .80, small)*.28, V(.70, .66, .66)); c = over(c, rock*smooth(.28, .20, small)*.25, hexc(0xe6dcc8)); chip = smooth(.38, .58, noise(S_, .012, 8)); wide = np.clip(ndi.gaussian_filter(vex*rock, 2.6)*2.2, 0, 1); c = over(c, rock*np.maximum(vex*.72*(.35+.65*chip), wide*smooth(.5, .7, chip)*.45), hexc(0xefe5d2)); c = tone(c, rock*np.clip(cave*.9, 0, 1), V(.44, .39, .40)); c = tone(c, rock*(.60*occ+.40*hard), V(.56, .49, .54))
    c = over(c, A.is_('胸背岩甲')*(z > 0)*smooth(.022, .004, polyline(X, y+.008, RIDGE))*.42, hexc(0xffb45a))  # 礦脈旁的岩石被照亮
    # ── 皮膚：與臉同色；陰影偏暖，肌肉的分界用筆觸
    c = np.where(skin[..., None], SKIN_, c); c = tone(c, skin*(.45*occ+.35*hard), V(.90, .66, .58)); a = np.arctan2(z, x-np.interp(y, [1.01, 1.10, 1.19, 1.285], [.224, .2195, .213, .200])); c = strokes(c, skin, a*.055, y, [([(.075, 1.252), (.092, 1.222), (.082, 1.192)], .0038), ([(-.02, 1.238), (.0, 1.206), (.022, 1.196)], .0036), ([(.118, 1.196), (.098, 1.166), (.088, 1.128)], .0036), ([(-.060, 1.214), (-.072, 1.180), (-.066, 1.140)], .004), ([(.060, 1.112), (.085, 1.104), (.110, 1.110)], .0030)], V(.86, .60, .52), .75); c = over(c, skin*smooth(.35, .8, up)*.25, V(1, .88, .76))
    # ── 布：織紋、皺褶、磨白；腰布下緣一排山形織紋，長的那片有大山紋
    weave = .5+.5*np.sin(U_*TAU_/.0034)*np.sin(W_*TAU_/.0034); c = tone(c, (cloth | lining)*weave*.10, V(.70, .62, .62)); c = tone(c, cloth*smooth(.5, .72, mid)*.14, V(.78, .68, .66)); c = tone(c, (cloth | lining)*(.55*occ+.45*hard), V(.60, .42, .46)); c = np.where(cloth[..., None], c*(1+.10*up)[..., None], c)
    q = A.is_('後腰布', '前垂布'); c = tone(c, q*ochre*smooth(.30, 0, nv)*.50, V(.62, .44, .46)); fold = np.sin(nu*15.5+1.1*np.sin(nv*3.2)); c = tone(c, q*(~lining)*smooth(.45, .95, fold)*.34*(.5+.5*nv), V(.62, .46, .48)); c = over(c, q*ochre*smooth(.70, .98, -fold)*.20, hexc(0xe08a50)); c = tone(c, q*lining*smooth(.3, .95, fold)*.35, V(.62, .5, .52))
    w = A.is_('後腰布') & ochre; hem = (1-nv)*hgt; tri = np.abs(np.mod(nu*np.round(wid/.046), 1)-.5)*2; E = np.maximum.reduce([line(hem-.098-.020*tri, .0042), line(hem-.120-.020*tri, .0022), line(hem-.083, .0022)])*w
    lng = w & (hgt > hgt[w].max()-.02); u, v = (nu-.5)*wid, hem-.235; top = np.interp(u, *zip(*EMBLEM)); snow = ndi.gaussian_filter(((v < top) & (v > top*.66+.006*np.sin(u*420)) & (v > 0)).astype(float), 1); E = np.maximum(E, lng*np.maximum.reduce([line(polyline(u, v, EMBLEM), .0060), line(v+.010, .0030)*(np.abs(u) < .078), line(v+.019, .0022)*(np.abs(u) < .058), snow*.80])); c = tone(c, w*ndi.gaussian_filter(E, 2.2)*(1-np.clip(E, 0, 1))*.6, V(.55, .38, .40)); c = over(c, E*.90, hexc(0xe9dcc0))
    c = over(c, q*ochre*smooth(.05, .0, np.minimum(nu, 1-nu))*smooth(.45, .66, noise(S_, .010, 12))*.35, hexc(0xe3a06a)); c = tone(c, cream*smooth(.45, .7, mid)*.35, V(.84, .74, .62)); c = tone(c, cream*(.5*occ+.3*hard), V(.74, .60, .54)); q = A.is_('束帶', '上臂束帶', '靴口', '厚領') & ochre; c = tone(c, q*smooth(.55, .9, np.sin(U_*300+3*mid))*.18, V(.64, .48, .48))
    # ── 皮革：壓紋、側邊綁繩、背中縫；長褲皺褶、靴面反光、腰帶車線
    grain = noise(S_, .0045, 14); c = tone(c, leather*smooth(.55, .75, grain)*.25, V(.66, .58, .56)); c = over(c, leather*smooth(.40, .25, grain)*.10, hexc(0xa8856a)); c = tone(c, leather*(.6*occ+.4*hard), V(.52, .42, .46)); c = np.where(leather[..., None], c*(1+.12*up)[..., None], c)
    q = A.is_('皮背心'); aa = np.arctan2(z, x); seam = q*np.maximum.reduce([line((aa-.05)*.15, .0018), line((aa-1.02-.10*smooth(1.2, 1.0, y))*.12, .0016)*(z > 0), line(x, .0016)*(z < 0)]); c = tone(c, seam, V(.42, .34, .36)); c = over(c, np.roll(seam, 3, 1)*(1-seam)*.25*q, hexc(0xb08d70)); s_ = (aa-.05)*.16; c = over(c, q*(np.abs(s_) < .017)*np.maximum(line(np.mod(y+s_, .026)-.013, .0030), line(np.mod(y-s_, .026)-.013, .0030))*(y < 1.20)*(y > 1.03)*.85, hexc(0xb98a58)); c = strokes(c, q & (z > 0), aa*.13, y, [([(.03, 1.090), (.07, 1.076), (.12, 1.082)], .006), ([(.05, 1.050), (.10, 1.040), (.16, 1.046)], .006), ([(.02, 1.066), (.05, 1.060), (.08, 1.063)], .0045)], V(.50, .40, .44), .7)
    a = np.arctan2(z, x-.087); q = A.is_('長褲'); c = tone(c, q*line(z+.004, .0018)*(x > .087), V(.5, .42, .46)); c = strokes(c, q, a*.072, y, [([(.05, .600), (.09, .588), (.14, .595)], .006), ([(-.02, .585), (-.08, .572), (-.14, .580)], .007), ([(.03, .842), (.07, .818), (.12, .806)], .007), ([(.14, .800), (.18, .780), (.21, .776)], .006), ([(-.05, .670), (-.10, .655), (-.16, .664)], .006), ([(-.03, .470), (-.09, .458), (-.15, .466)], .006), ([(.16, .700), (.19, .672), (.21, .640)], .0055)], V(.54, .44, .50), .75); c = over(c, q*smooth(.30, .10, np.abs(a-1.1))*smooth(.5, .62, y)*smooth(.80, .70, y)*.10, hexc(0xa08c80))
    q = A.is_('靴筒'); c = over(c, q*smooth(.15, .09, np.abs(a+2.2))*smooth(.17, .24, y)*.28, hexc(0xa98468)); c = tone(c, q*line((np.abs(a)-math.pi)*.05, .0018), V(.45, .36, .38)); c = strokes(c, q, a*.050, y, [([(-.03, .180), (-.08, .170), (-.13, .178)], .0045), ([(.02, .160), (.07, .150), (.11, .158)], .0045), ([(-.02, .150), (-.07, .141), (-.12, .149)], .0045)], V(.46, .36, .40), .7); c = over(c, A.is_('鞋身', '手')*leather*smooth(.45, .85, up)*.22, hexc(0xa98468))
    q = A.is_('寬腰帶'); c = over(c, q*(np.mod(np.arctan2(x, z)*.13, .0095) < .0058)*(line(y-.948, .0020)+line(y-1.004, .0020))*.8, hexc(0xc79a66)); c = tone(c, q*(line(y-.955, .0018)+line(y-.997, .0018))*.7, V(.45, .36, .38))
    c = tone(c, (cloth | leather)*np.clip(cave, 0, 1)*.5, V(.5, .40, .44)); c = over(c, (cloth | leather)*vex*.16, hexc(0xe0b890))
    # ── 大劍：石面已在上方畫好；刃口磨亮，有斜磨痕與缺口；握把纏繩；古銅箍
    q = blade & sword; t = np.clip(-Y_/np.maximum(np.interp(z, [.215, .30, .66, 1.06, 1.42, 1.60], [.072, .086, .095, .094, .070, .002]), 1e-3), 0, 1); c = np.where(q[..., None], lerp(hexc(0xa79f95), hexc(0xefeae0), smooth(.45, .98, t)[..., None]), c); c = tone(c, q*smooth(.50, .44, t)*.5, V(.66, .60, .60)); O = np.zeros_like(x); gr = noise(np.stack([O, z+Y_*.55, O], -1), .0026, 3); c = tone(c, q*smooth(.60, .85, gr)*.32, V(.74, .70, .70)); c = over(c, q*smooth(.35, .15, gr)*.35, V(1, 1, .98)); c = over(c, q*line(t*.09-.083, .0045)*.7, V(1, 1, .98)); c = tone(c, q*smooth(.66, .74, noise(np.stack([O, O+.3, z], -1), .017, 4))*smooth(.80, .97, t)*.6, V(.60, .55, .55))
    q = A.is_('劍_握把'); t = z/.019+np.arctan2(Y_, X)/TAU_; c = tone(c, q*line((np.mod(t, 1)-.5)*.019, .0030)*.75, V(.38, .30, .32)); c = over(c, q*line((np.mod(t, 1)-.2)*.019, .0030)*.25, hexc(0xb08c70)); lit = N@norm(V(.35, .75, .55)); c = np.where(bronze[..., None], c*(1+.24*smooth(.45, .5, lit)-.22*smooth(.05, 0, lit))[..., None], c); c = over(c, bronze*vex*.6, hexc(0xffe0a0))
    # ── 礦晶：中心亮黃、邊緣深橘
    d = ndi.distance_transform_edt(gem)/SS; r = np.zeros_like(d)
    for k in np.unique(A.key[gem]): q = (A.key == k) & gem; r[q] = d[q]/max(d[q].max(), 1)
    c = np.where(gem[..., None], lerp(hexc(0xe2701a), hexc(0xffab2e), smooth(.05, .5, r)[..., None]), c); c = over(c, gem*smooth(.45, .95, r)*.75, hexc(0xffe48a)); c = over(c, gem*vex*.5, hexc(0xfff2c0))
    ink = np.zeros_like(x)  # 材質交界的墨線
    for ax in (0, 1):
        for sgn in (1, -1): b = np.roll(A.mat, sgn, ax); k = np.roll(A.key, sgn, ax); ink = np.maximum(ink, (b != A.mat) & (b >= 0) & (k == A.key) & A.ok)
    ink = np.clip(ndi.gaussian_filter(ink.astype(float), .9)*1.6, 0, 1); c = tone(c, ink*.7*(~gem)*(~sword), V(.38, .28, .30))
    M = np.zeros(c.shape); M[..., 0] = .5-.30*np.clip(.6*occ+.4*hard+.5*cave, 0, 1)+.10*vex*(rock | bronze); M[..., 0] = np.where(skin, .5-.16*np.clip(occ, 0, 1), M[..., 0]); M[..., 1] = gem; M[..., 2] = np.where(blade | bronze, .85, np.where(leather, .15, 0)); return np.clip(c, 0, 1), np.clip(M, 0, 1)
TAU_ = math.tau

def face_hair(A, ao, sh, cave, vex, head, q_):
    P, N, L = A.f['P'], A.f['N'], A.f['L']; Q = head(P); x, y, z = np.abs(Q[..., 0]), Q[..., 1], Q[..., 2]; c = A.f['rgb'].astype(np.float64); skin = A.is_('face.skin', '額頭', '頸', 'face.ear'); hair = np.isin(A.obj, [i for i, d in enumerate(A.objs) if d['coll'] == '頭髮']); g = lambda a, b, sa, sb: np.exp(-((x-a)/sa)**2-((y-b)/sb)**2); ex, ey = q_['eyeSpacing']/2, q_['eyeHeight']; wd, hg = q_['eyeWidth']*q_['eyeScale']/2, q_['eyeOpen']*q_['eyeScale']/2
    face = A.is_('face.skin', '額頭'); c = np.where(skin[..., None], SKIN_, c); s = smooth(.42, .58, ndi.gaussian_filter(sh, 1.5)); c = tone(c, np.where(face, smooth(-.006, .012, y)*.55, A.is_('頸')*s*.75), V(.965, .81, .80)); c = tone(c, A.is_('face.ear')*smooth(.2, .5, ao)*.6, V(.95, .76, .73))
    # 血色淡；左頰一道舊疤，鼻樑兩側與下顎加重，輪廓才硬
    c = tone(c, face*g(.060, -.056, .024, .0125)*.28, V(1, .90, .88))
    c = tone(c, face*g(0, -.0605, .008, .006)*.65, V(1, .83, .80)); c = tone(c, face*g(0, -.126, .020, .010)*.35, V(1, .88, .86)); c = tone(c, face*g(0, q_['mouthHeight']-.0095, .009, .003)*.5, V(.97, .82, .80)); c = over(c, face*g(0, -.0525, .0020, .0040)*.8, V(1, .97, .94))
    r = np.hypot((x-ex)/(wd*1.16), (y-ey)/(hg*1.05)); lid = smooth(1.40, .95, r)*smooth(-.004, .010, y-ey); c = tone(c, face*lid*.65, V(.98, .78, .78)); c = tone(c, face*smooth(1.28, .95, r)*smooth(-.004, -.014, y-ey)*.35, V(1, .82, .80)); c = tone(c, face*g(ex+wd*1.02, ey-.001, .009, .009)*.25, V(1, .74, .74)); c = tone(c, face*g(ex-wd*1.0, ey-.003, .006, .010)*.35, V(.97, .82, .80))
    q = A.is_('face.white'); top = ey+hg*.82-.55*((x-ex)/wd)**2*.012; c = np.where(q[..., None], hexc(0xf4f8fc), c); c = over(c, q*smooth(-.011, -.006, y-top), hexc(0xaebfd6)); c = over(c, q*smooth(wd*.78, wd*1.08, np.abs(x-ex))*.45, hexc(0xf0c9c8))
    # 虹膜：上緣深褐、中段琥珀、底部亮金；放射紋與月牙光
    q = A.is_('face.iris'); cx, cy = [float(np.median(v[q])) for v in (x, y)]; rx, ry = float(np.ptp(x[q]))/2, float(np.ptp(y[q]))/2; dx, dy = (x-cx)/rx, (y-cy)/ry; rr = np.hypot(dx, dy); th = np.arctan2(dy, dx); t = np.clip((dy+1)/2, 0, 1)
    ir = np.stack([np.interp(t, [0, .22, .48, .74, 1], [k[i] for k in map(hexc, (0xffd890, 0xe59a3a, 0xa85a1c, 0x5a2a10, 0x2a130a))]) for i in range(3)], -1); c = np.where(q[..., None], ir, c); ray = (.5+.5*np.sin(th*23+2*np.sin(th*7)))*smooth(.35, .6, rr)*(1-smooth(.80, .92, rr)); c = over(c, q*ray*.32*smooth(.75, .3, t), hexc(0xffe7b0)); c = tone(c, q*smooth(.80, .98, rr)*.75, V(.45, .30, .24)); c = over(c, q*smooth(.10, .02, np.abs(rr-.66))*smooth(-.35, -.75, dy)*.85, hexc(0xfff3d6)); c = over(c, q*g(cx+rx*.45, cy+ry*.15, rx*.22, ry*.20)*.35, hexc(0xffd07a))
    q = A.is_('face.lash'); c = np.where(q[..., None], lerp(hexc(0x1b100b), hexc(0x4a2c18), smooth(ex+wd*.5, ex+wd*1.3, x)[..., None]), c); q = A.is_('face.brow'); c = np.where(q[..., None], lerp(hexc(0x4a2c14), hexc(0x6e4520), smooth(.03, .08, x)[..., None]), c); q = A.is_('face.lip'); c = np.where(q[..., None], hexc(0xa35744), c)
    # 頭髮：髮根深、髮尾近白（頂點色）＋遮蔽＋順著髮流的髮絲＋斷續光澤
    occ = smooth(.12, .62, ao); hs = smooth(.35, .65, ndi.gaussian_filter(sh, 1.2)); c = tone(c, hair*(.40*occ+.05*hs), V(.56, .42, .40)); rng = np.random.default_rng(5); fine, light, jag, hw, rowy = [np.zeros_like(x) for _ in range(5)]; outer = A.is_('髮_頂部', '髮_瀏海', '髮_兩側', '髮_鬢角')
    for k in np.unique(A.key[hair]):
        w = A.key == k; I = ISLANDS[k]; u = L[w][:, 0]/I['W']; v = L[w][:, 1]/max(I['V'][-1], 1e-6); f, l = np.zeros(len(u)), np.zeros(len(u)); sc = I['W']
        for _ in range(max(3, int(sc/.024))):
            u0, a, b = rng.uniform(.04, .84), rng.uniform(0, .40), rng.uniform(.65, 1.05); wdt = rng.uniform(.0010, .0024)/sc; pos = u0+rng.normal(0, .03)*(v-.5); env = smooth(a, a+.15, v)*(1-smooth(b-.2, b, v)); st = (1-smooth(wdt*.5, wdt*.5+.0008/sc, np.abs(u-pos)))*env
            if rng.random() < .58: f = np.maximum(f, st)
            else: l = np.maximum(l, st)
        fine[w] = f; light[w] = l; n = max(4, int(sc/.013)); hN = np.interp(u*n, np.arange(n+1), rng.uniform(-1, 1, n+1)); hw[w] = np.interp(u*n, np.arange(n+1), rng.uniform(0, 1, n+1)*np.where(np.arange(n+1) % 2, .45, 1))*np.interp(u*4, np.arange(5), rng.uniform(.25, 1, 5)); jag[w] = hN*.006; rowy[w] = rng.uniform(-.006, .006)+(.024*(1-(2*u-1)**2)-.010)*min(1, .08/sc)
    c = tone(c, hair*fine*.34, V(.62, .50, .44)); c = over(c, hair*light*.22, hexc(0xf2cf86)); c = tone(c, hair*cave*.22, V(.46, .34, .32)); c = over(c, hair*vex*.12, hexc(0xf0cb80))
    # 光澤：一道平滑的弧，上緣柔、下緣往髮尾拉出長短不一的尖；不點白點，才不會變成珠子
    vis = outer*(1-smooth(.25, .55, ao)); dy = y-(.070-.014*smooth(.03, -.05, z)+rowy); wid = .009+.008*hw; tail = .010+.022*hw; d = np.where(dy > 0, dy/wid, -dy/tail); c = over(c, smooth(1, .35, d)*vis*.46, hexc(0xffdf9c)); c = over(c, smooth(.45, .10, d)*vis*.16, hexc(0xfff3d0))
    X = Q[..., 0]; u = X-.052-(y+.052)*.35; v = np.abs(y+.054)*(1+9*(X < 0)); c = tone(c, face*smooth(.0016, .0006, np.abs(u))*smooth(.019, .013, v)*.75, V(.88, .66, .58)); c = over(c, face*smooth(.0012, .0004, np.abs(u-.0018))*smooth(.017, .011, v)*.5, V(1, .88, .78))
    c = tone(c, face*smooth(.075, .096, x)*smooth(-.02, -.07, y)*.40, V(.93, .76, .68)); c = tone(c, face*g(.0095, -.040, .0035, .018)*.30, V(.93, .78, .70)); c = tone(c, face*g(0, -.118, .030, .016)*.10, V(.80, .72, .68)); return np.clip(c, 0, 1)

def run(out, HEAD, LIFT, params, pivot=(0, 1.412, -.012), centre=(0, 1.555, .012)):
    objs = bake_objects(); pv, ct = V(*pivot), V(*centre); head = lambda P: (P-pv-V(0, LIFT, 0))/HEAD+pv-ct; VV, F, n = [], [], 0
    for d in objs:
        if d['coll'] in ('劍',): continue  # 劍放在原點，不能擋光
        VV.append(d['P']); F.append(d['tri']+n); n += len(d['P'])
    tree = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(F).tolist()); sun = norm(V(.18, .80, .60))
    for key, sel in (('body', lambda k: k not in K.HEAD_SET), ('head', lambda k: k in K.HEAD_SET)):
        A = Sheet([d for d in objs if sel(d['coll'])], head); A.raster(); cave, vex = A.creases(); ao, sh = A.light(tree, sun)
        if key == 'body': col, mask = body(A, ao, sh, cave, vex); finish(mask, A.ok, 512).save(f'{out}/dorn_mask.png', optimize=True)
        else: col = face_hair(A, ao, sh, cave, vex, head, params)
        finish(col, A.ok, SIZE).save(f'{out}/dorn_{key}.png', optimize=True); m = tex_material({'body': '多恩_身體', 'head': '多恩_頭'}[key], f'{out}/dorn_{key}.png', mask=f'{out}/dorn_mask.png' if key == 'body' else None)
        for d in A.objs:
            me = d['me']; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
            for a in ('isl', '_TINT'):
                if me.attributes.get(a): me.attributes.remove(me.attributes[a])
        print(f'部位 貼圖 {key}：每公尺 {A.S:.0f} 像素，使用率 {A.ok.mean()*100:.0f}%，{len(A.rect)} 塊')
