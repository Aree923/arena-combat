import * as THREE from 'three';
import { AMY_STEPS, createAmyClips } from '../animation/amyClips.js';
import { createAlderClips, createBladePath } from '../animation/alderClips.js';
import { AXE_BONES } from '../animation/axeRig.js';
import { createLeiaBlades, createLeiaClips } from '../animation/leiaClips.js';
import { createLiseBlades, createLiseClips } from '../animation/liseClips.js';
import { FeatherShot } from '../effects/FeatherShot.js';
import { StormShot } from '../effects/StormShot.js';
import { GunShot } from '../effects/GunShot.js';
import { crystalArrow, featherArrow, flameArrow, rainDrop } from '../effects/projectileShapes.js';
import { BOW_BONES } from '../animation/bowBones.js';
import { DORN_SHOULDER, createDornBlades, createDornClips } from '../animation/dornClips.js';
import { createNataBlades, createNataClips } from '../animation/nataClips.js';
import { createAliceBlades, createAliceClips } from '../animation/aliceClips.js';
import { createKyleBlades, createKyleClips } from '../animation/kyleClips.js';
import { ETHAN_STEPS, createEthanClips } from '../animation/ethanClips.js';
import { ELSA_STEPS, createElsaClips } from '../animation/elsaClips.js';
import { PHIL_STEPS, createPhilClips } from '../animation/philClips.js';
import { AMY } from './designs/amy.js';
import { ETHAN } from './designs/ethan.js';
import { ALICE_BONES } from './designs/aliceBones.js';
import { KYLE_BONES } from './designs/kyleBones.js';
import { LEIA } from './designs/leia.js';
import { PHIL } from './designs/phil.js';
import { ELSA_BONES } from './designs/elsaBones.js';
import { NATA_BONES } from './designs/nataBones.js';
import { poundTimes } from '../animation/leiaAnthem.js';
import { mountainBeats, MountainSlash } from '../effects/MountainSlash.js';
import { anthemBeats, AnthemSlash } from '../effects/AnthemSlash.js';
import { PhantomStage } from '../effects/PhantomStage.js';
import { MirrorStage } from '../effects/MirrorStage.js';
import { PrismShot } from '../effects/PrismShot.js';
import { PhoenixStage } from '../effects/PhoenixStage.js';
import { AbyssStage } from '../effects/AbyssStage.js';
import { GaleStage } from '../effects/GaleStage.js';
import { InkStage } from '../effects/InkStage.js';
import { StarStage } from '../effects/StarStage.js';
import { FlameStage } from '../effects/FlameStage.js';
import { LISE } from './designs/lise.js';
import { flameLooseness, longHairLooseness } from './looseParts.js';

/**
 * 每名正式角色不同的地方。共用的載入、描邊、陰影與材質在 artModel.js。
 * bones：專屬的飄動骨；scale：顯示倍率，讓身高與原本的模型相同，只影響畫面
 * held：武器是獨立網格，掛在右手；false 表示武器已經綁在手骨上，和身體一起畫
 * ink：描邊顏色；hair 有值時頭髮改用自己的細線。brow：眉毛淡淡透出瀏海
 * hemTip：後裙最長那片的末端，相對於最後一節飄動骨；比預設長時要寫，才不會穿進腿
 * hemSpread：後裙特別寬時，外側下角比飄動骨偏外多少，避開往旁邊踏的腿
 * hemPad：後裙離腿多遠；布片寬、末端會往內垂時要比預設大
 * loose：身體上會隨慣性飄動的部位；rival：同一名角色對打時對手的換色（GLSL），沒有時用共用的
 * shot：弓手與槍手專用。Effect 為出手的光效；style 的彈體換成 shape；height 為離手時的高度（公尺）。只影響畫面，判定不變
 * shoulder：骨架肩寬的增量（公尺），必須和檔案裡的骨架相同；沒有時為 0
 * steps：能邊移動邊出手的角色，出手時雙腳的步伐（見 Footwork.js）；沒有時整個身體照攻擊動作
 * thrown：會丟出去的武器所在的骨骼；飛行時手上那把會收起來，飛出去的那把用同一份模型
 * slashPaint：刀光的顏色，沒有時用角色的屬性色（艾莉絲是一筆墨、刃口一道銀）
 * Slash：專屬的刀光特效，沒有時用共用的 BladeSlash；slashBeats：一招分成好幾記重劈時，每一記刀光的時間與顏色
 * crestLift：大招最後一擊的徽記往上移多少公尺，才不會蓋住兩個人
 * stage：大招的專屬場景（見 UltimateStage.js）。owns 列出的招式由它演出，共用的徽記、命中圖案與天氣就不再畫；phantom 為殘影的顏色（暗部、輪廓）
 * hairLoose：頭髮的鬆動程度，沒有時用共用的
 * clone：檔案裡另有水墨分身的網格（見 inkClone.js）
 * slashSlim：刀光的 [寬度, 濃度]，1 為原本；只影響畫面，外緣仍對齊判定距離
 */
export const ALDER_ART = Object.freeze({
  bones: [], flow: [], scale: 1.09, held: true, veil: false, brow: false,
  ink: Object.freeze({ body: 0x2c1218 }), loose: flameLooseness, slashTint: null, slashSlim: [1, 1],
  createClips: createAlderClips, createBladePath,
  stage: Object.freeze({ Effect: FlameStage, owns: new Set(['blazing_domain', 'domain_eruption', 'domain_finale']) }),
});

/** 綠換成紫：皮膚、金色與白色的紅都不低於綠，不會被換到 */
const VIOLET = `
        vec3 rivalColor( vec3 c ) {
          float green = smoothstep( 0.02, 0.22, ( c.g - c.r ) / max( c.g, 0.004 ) );
          return mix( c, vec3( mix( c.r, c.g, 0.62 ), c.r * 0.9 + c.g * 0.06, max( c.g, c.b ) * 1.08 ), green );
        }`;
export const LISE_ART = Object.freeze({
  bones: LISE.bones, flow: LISE.flow, scale: 1.03, held: false, veil: true, brow: true,
  ink: Object.freeze({ body: 0x17332f, face: 0x7a3a30, hair: 0x2f7772 }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.27, -0.05), rival: VIOLET, slashTint: [0.3, 0.72, 0.78], slashSlim: [0.45, 0.72],
  createClips: createLiseClips, createBladePath: createLiseBlades,
  stage: Object.freeze({ Effect: PhantomStage, owns: new Set(['lise_myriad']), phantom: Object.freeze({ color: 0x0f7f68, light: 0xc8ffec }) }),
});

/** 弓綁在左手骨，弦、箭與弓臂各有骨骼，由動作帶動 */
export const ETHAN_ART = Object.freeze({
  bones: [...ETHAN.bones, ...BOW_BONES], flow: ETHAN.flow, scale: 1.05, held: false, veil: false, brow: true,
  ink: Object.freeze({ body: 0x17152c, hair: 0x2c2568 }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.29, -0.05), slashTint: null, slashSlim: [1, 1],
  shot: Object.freeze({ Effect: StormShot, style: 'arrow', shape: featherArrow, height: 1.45 }),
  steps: ETHAN_STEPS, createClips: createEthanClips, createBladePath: () => () => undefined,
});

/** 藍換成珊瑚粉：白色、皮膚與金色的藍都不比紅多，不會被換到 */
const CORAL = `
        vec3 rivalColor( vec3 c ) {
          float blue = smoothstep( 0.03, 0.3, ( c.b - c.r ) / max( c.b, 0.004 ) );
          return mix( c, vec3( c.b * 1.02, mix( c.r, c.g, 0.42 ), mix( c.r, c.g, 0.7 ) ), blue );
        }`;
/** 手槍綁在右手骨，和身體一起畫；雨披是半透明布料 */
export const AMY_ART = Object.freeze({
  bones: AMY.bones, flow: AMY.flow, scale: 1.03, held: false, veil: true, brow: true,
  ink: Object.freeze({ body: 0x22335c, face: 0x7a3a30, hair: 0x3f74ad }), loose: () => 0, rival: CORAL, slashTint: null, slashSlim: [1, 1],
  shot: Object.freeze({ Effect: GunShot, style: 'bullet', shape: rainDrop, height: 1.36 }),
  steps: AMY_STEPS, createClips: createAmyClips, createBladePath: () => () => undefined,
  stage: Object.freeze({ Effect: StarStage, owns: new Set(['amy_downpour', 'amy_drop', 'amy_burst']) }),
});

/** 全場最寬：骨架的肩膀每側多 5 公分。大劍雙手握，刀光寬而厚 */
const rips = new Map();
const dornBeats = (def) => (def.id === 'dorn_colossus' ? rips.get(def) ?? rips.set(def, mountainBeats(def)).get(def) : undefined);
export const DORN_ART = Object.freeze({
  bones: [], flow: [], shoulder: DORN_SHOULDER, scale: 1.12, held: true, veil: false, brow: false,
  ink: Object.freeze({ body: 0x2a1c14, hair: 0x5a3a18 }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.31, -0.04), hemSpread: 0.1, slashTint: [0.72, 0.5, 0.34], slashSlim: [1, 0.92],
  createClips: createDornClips, createBladePath: createDornBlades,
  Slash: MountainSlash, slashBeats: dornBeats, crestLift: 1.75,
});

/** 緋紅換成靛藍：皮膚、鋼與頭髮的紅都沒有高出綠藍這麼多，不會被換到 */
const AZURE = `
        vec3 rivalColor( vec3 c ) {
          float red = smoothstep( 0.25, 0.6, ( c.r - max( c.g, c.b ) ) / max( c.r, 0.004 ) );
          return mix( c, vec3( c.g * 0.9 + c.r * 0.08, c.g * 0.7 + c.r * 0.3, c.r * 1.05 ), red );
        }`;
/** 戰斧綁在自己的骨骼上，和身體一起畫 */
const beats = new Map(); // 同一招每次都用同一份，才分得出是哪一記
const leiaBeats = (def) => (def.id === 'leia_anthem' ? beats.get(def) ?? beats.set(def, anthemBeats(poundTimes(def))).get(def) : undefined);
export const LEIA_ART = Object.freeze({
  bones: [...LEIA.bones, ...AXE_BONES], flow: LEIA.flow, scale: 1.03, held: false, veil: false, brow: true, thrown: 'axe',
  ink: Object.freeze({ body: 0x1c1418, face: 0x7a3a30, hair: 0x23232d }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.25, -0.06), hemPad: 0.065, rival: AZURE, slashTint: null, slashSlim: [1, 1],
  createClips: createLeiaClips, createBladePath: createLeiaBlades,
  Slash: AnthemSlash, slashBeats: leiaBeats, crestLift: 1.75,
});

/** 緋紅換成藍紫，金色與橙色羽尖保留 */
const INDIGO = `
        vec3 rivalColor( vec3 c ) {
          float red = smoothstep( 0.3, 0.62, ( c.r - c.g * 1.25 - c.b * 0.2 ) / max( c.r, 0.004 ) );
          return mix( c, vec3( c.g * 0.8 + c.r * 0.22, c.g * 0.7 + c.r * 0.18, c.r * 0.95 ), red );
        }`;
/** 弓綁在左手骨（骨骼規格和伊森共用）；前臂的羽翼跟著手臂開合 */
export const PHIL_ART = Object.freeze({
  bones: [...PHIL.bones, ...BOW_BONES], flow: PHIL.flow, scale: 1.03, held: false, veil: false, brow: true,
  ink: Object.freeze({ body: 0x4a1418, face: 0x7a3a30, hair: 0x7a2412 }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.27, -0.06), hemPad: 0.065, rival: INDIGO, slashTint: null, slashSlim: [1, 1],
  shot: Object.freeze({ Effect: FeatherShot, style: 'arrow', shape: flameArrow, height: 1.43 }),
  steps: PHIL_STEPS, createClips: createPhilClips, createBladePath: () => () => undefined,
  stage: Object.freeze({ Effect: PhoenixStage, owns: new Set(['phil_phoenix', 'phil_dive', 'phil_blaze', 'phil_ash']) }),
});

/** 大劍綁在右手骨，和身體一起畫；及膝雙馬尾各四節 */
const NATA_FLOW = ['L', 'R'].map((s, i) => Object.freeze({ bones: [1, 2, 3, 4].map((k) => `twin${s}${k}`), gain: 0.7, offset: 0.4 + i * 0.9, avoid: 'back' }));
export const NATA_ART = Object.freeze({
  bones: NATA_BONES, flow: NATA_FLOW, scale: 1.05, held: false, veil: false, brow: true,
  ink: Object.freeze({ body: 0x0f1834, face: 0x7a3a30, hair: 0x16265c }), loose: () => 0, hemTip: new THREE.Vector3(-0.04, -0.3, -0.1), hemPad: 0.06, rival: CORAL, slashTint: [0.35, 0.55, 0.95], slashSlim: [1, 0.92],
  createClips: createNataClips, createBladePath: createNataBlades,
  stage: Object.freeze({ Effect: AbyssStage, owns: new Set(['nata_u', 'nata_press', 'nata_end']) }),
});

/** 單手劍綁在右手骨，和身體一起畫；圍巾的兩條長尾各四節，由左肩後方垂下 */
const KYLE_FLOW = ['scarfA', 'scarfB'].map((name, i) => Object.freeze({ bones: [1, 2, 3, 4].map((k) => `${name}${k}`), gain: 1.1, offset: 0.3 + i * 1.3, avoid: 'back' }));
export const KYLE_ART = Object.freeze({
  bones: KYLE_BONES, flow: KYLE_FLOW, scale: 1.06, held: false, veil: false, brow: false,
  ink: Object.freeze({ body: 0x12241f, hair: 0x35594d }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.06, -0.03), rival: VIOLET, slashTint: null, slashSlim: [0.8, 0.9],
  createClips: createKyleClips, createBladePath: createKyleBlades,
  stage: Object.freeze({ Effect: GaleStage, owns: new Set(['kyle_u', 'kyle_slash', 'kyle_end', 'kyle_rift']), phantom: Object.freeze({ color: 0x14735a, light: 0xdcfff0 }) }),
});

/** 弓綁在左手骨；六塊水晶石各一根骨，由動作帶著換隊形；披肩是半透明的獨立網格 */
export const ELSA_ART = Object.freeze({
  bones: [...ELSA_BONES, ...BOW_BONES], flow: [{ bones: ['mane1', 'mane2', 'mane3', 'mane4'], gain: 0.5, offset: 0.7, avoid: 'back' }], scale: 1.03, held: false, veil: true, brow: true,
  ink: Object.freeze({ body: 0x1d2f55, face: 0x7a3a30, hair: 0x3f6a98 }), loose: () => 0, hemTip: new THREE.Vector3(0, -0.27, -0.06), hemPad: 0.065, rival: CORAL, slashTint: null, slashSlim: [1, 1],
  shot: Object.freeze({ Effect: PrismShot, style: 'arrow', shape: crystalArrow, height: 1.43 }),
  steps: ELSA_STEPS, createClips: createElsaClips, createBladePath: () => () => undefined,
  stage: Object.freeze({ Effect: MirrorStage, owns: new Set(['elsa_u', 'elsa_break']), hush: true }),
});

/** 她只有黑白銀三色，換色改成明暗對調不好認，所以對手把黑制服換成酒紅、銀髮染成暖色；中間的皮膚與臉不動 */
const WINE = `
        vec3 rivalColor( vec3 c ) {
          float top = max( c.r, max( c.g, c.b ) ), low = min( c.r, min( c.g, c.b ) );
          float grey = 1.0 - smoothstep( 0.16, 0.34, ( top - low ) / max( top, 0.004 ) ), dark = 1.0 - smoothstep( 0.05, 0.16, top );
          return mix( c, mix( c * vec3( 1.0, 0.8, 0.72 ), vec3( top * 2.6 + 0.05, top * 0.45, top * 0.7 ), dark ), max( grey, dark * 0.9 ) );
        }`;
/** 軍刀綁在右手骨，和身體一起畫；及腿長髮三節，左肩後方的銀帶三節 */
/** 銀流步：滑過去時一左一右兩道墨色的橫斬 */
const aliceBeats = (def) => (def.id === 'alice_e' ? [0, 1].map((i) => ({ from: def.windup + i * def.multiHit.interval, span: i ? def.active - def.multiHit.interval : 0.1, sweep: true, lift: true, color: 0x1c212e, slim: [1, 1] })) : undefined);

export const ALICE_ART = Object.freeze({
  bones: ALICE_BONES, flow: [Object.freeze({ bones: ['mane1', 'mane2', 'mane3'], gain: 0.5, offset: 0.7, avoid: 'back' }), Object.freeze({ bones: ['sash1', 'sash2', 'sash3'], gain: 0.9, offset: 1.6, avoid: 'back' })], scale: 1.04, held: false, veil: false, brow: true, clone: true,
  ink: Object.freeze({ body: 0x14161d, face: 0x7a3a30, hair: 0x6c7690 }), loose: () => 0, hairLoose: longHairLooseness, hemTip: new THREE.Vector3(0, -0.2, -0.05), hemPad: 0.06, rival: WINE, slashTint: [0.55, 0.6, 0.72], slashSlim: [0.8, 0.95], slashPaint: Object.freeze({ glow: 0x343b4e, light: 0xdfe7f6 }), slashBeats: aliceBeats,
  createClips: createAliceClips, createBladePath: createAliceBlades,
  stage: Object.freeze({ Effect: InkStage, hush: true, owns: new Set(['alice_u', 'alice_q', 'alice_e', 'alice_burst', 'alice_bloom']), phantom: Object.freeze({ color: 0x12141c, light: 0xe4ecfb }) }),
});

export const ART_SPECS = Object.freeze({ alder: ALDER_ART, lise: LISE_ART, ethan: ETHAN_ART, amy: AMY_ART, dorn: DORN_ART, leia: LEIA_ART, phil: PHIL_ART, nata: NATA_ART, elsa: ELSA_ART, kyle: KYLE_ART, alice: ALICE_ART });
