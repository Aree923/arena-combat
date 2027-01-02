import * as THREE from 'three';
import { BladeSlash } from '../effects/BladeSlash.js';
import { createSkeleton } from './skeleton.js';
import { createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

/**
 * 水墨分身：白銀・艾莉絲畫出來的人。約 3,500 面、兩次繪製，和本體共用骨架規格與全部動作，
 * 回傳介面與 createArtModel 相同，所以動畫與特效不需要知道它是分身。
 * 顏色只有墨色濃淡（頂點顏色），閉著眼、小腿以下散成筆觸，一眼就分得出哪個是本人。
 * setReveal(0～1)：由腳往上一筆一筆畫出來；倒過來播就是被打散。setEdge：筆觸邊緣的顏色，對手的分身用不同顏色
 */
const INKED = Object.freeze({ scale: 0.0056, min: 0.0024, max: 0.008 });
const TOP = 1.85; // 骨架空間裡帽子最高處再高一點（公尺）

/** 沒畫到的地方不畫：邊界是橫向的乾筆毛邊，邊緣一圈濃墨 */
function brushed(material, uniforms, line) {
  const base = material.onBeforeCompile;
  material.customProgramCacheKey = () => `ink-clone:${line ? 1 : 0}`;
  material.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const swap = (stage, from, to) => {
      if (!shader[stage].includes(from)) throw new Error(`Ink clone: shader changed near "${from}"`);
      shader[stage] = shader[stage].replace(from, () => to);
    };
    swap('vertexShader', '#include <common>', '#include <common>\nvarying vec3 vPaper;');
    swap('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvPaper = position;');
    swap('fragmentShader', '#include <common>', `#include <common>
      varying vec3 vPaper; uniform float reveal; uniform float worn; uniform vec3 edge;
      float bristle( vec3 p ) { float a = p.x * 0.8 + p.z * 0.6; return sin( p.y * 210.0 + sin( a * 14.0 ) * 1.6 ) * 0.5 + sin( p.y * 97.0 - a * 9.0 ) * 0.3 + sin( a * 37.0 + p.y * 11.0 ) * 0.35; }`);
    swap('fragmentShader', '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float wet = reveal * ${(TOP + 0.3).toFixed(2)} - vPaper.y - 0.15 + bristle( vPaper ) * 0.07;
      float grain = fract( sin( dot( floor( vPaper * vec3( 46.0, 30.0, 46.0 ) ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ) * 0.45 + bristle( vPaper * 0.6 ) * 0.25 + 0.3; // 受傷或快消失：飛白越來越多
      if ( wet < 0.0 || grain < worn || ( worn > 0.4 && ! gl_FrontFacing ) ) discard;`);
    if (!line) swap('fragmentShader', '#include <opaque_fragment>', `outgoingLight = pow( outgoingLight, vec3( 1.5 ) ) * vec3( 0.66, 0.71, 0.84 ); // 整個人壓成淡墨，從背後看也不會和本人搞混
      outgoingLight = mix( outgoingLight, edge, ( 1.0 - smoothstep( 0.0, 0.09, wet ) ) * 0.9 );
      #include <opaque_fragment>`);
  };
}

/** @param {ReturnType<typeof import('./artModel.js').prepareArt>} art @param {{rival?:boolean}} [options] rival：對手的分身，墨裡帶一點酒紅 */
export function createInkClone({ geometry, shells, spec }, { rival = false } = {}) {
  const { skeleton, bones, root } = createSkeleton({ extra: spec.bones, shoulder: spec.shoulder });
  const uniforms = { reveal: { value: 1 }, worn: { value: 0 }, edge: { value: new THREE.Color(rival ? 0x5c1028 : 0x0b0d14) } };
  const paper = createToonMaterial({ rimStrength: 0, color: new THREE.Color(rival ? 0xffd9dd : 0xffffff).multiplyScalar(1.3), side: THREE.DoubleSide });
  const line = createOutlineMaterial(rival ? 0x3d0c1c : 0x0b0d14, INKED);
  brushed(paper, uniforms, false);
  brushed(line, uniforms, true);
  const group = new THREE.Group();
  group.add(root);
  group.updateMatrixWorld(true);
  for (const [g, material] of [[geometry.clone, paper], [shells.clone, line]]) {
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.frustumCulled = false; // 動畫會離開靜態包圍球
    group.add(mesh);
    mesh.bind(skeleton);
  }
  const outline = group.children.at(-1);
  group.scale.setScalar(spec.scale);
  return {
    group, bones, weapons: {}, flow: spec.flow, ghost: geometry.clone,
    slashTint: spec.slashTint, slashPaint: spec.slashPaint, slashSlim: [spec.slashSlim[0] * 0.8, spec.slashSlim[1] * 0.6], hemTip: spec.hemTip, hemPad: spec.hemPad,
    createClips(character, speed) {
      this.bladePath = spec.createBladePath(character.weapon, spec.scale, character.skills.list);
      return spec.createClips(character, { ...speed, scale: spec.scale });
    },
    createSlash: (...options) => new BladeSlash(...options),
    face: { object: null, line: null, materials: [paper], controller: null, setExpression() {} },
    setFlash: (value) => { paper.userData.flash.value = value; },
    /** 0～1：飛白變多，露出後面。受傷、快消失、或擋在鏡頭前面時用 */
    setWorn: (value) => { uniforms.worn.value = value; },
    /** 分身多的時候收起描邊，每個省一半的面與一次繪製：兩名本體約 156,000 面，全場超過 6 個分身就要關 */
    setOutline: (on) => { outline.visible = on; },
    setReveal: (value) => { uniforms.reveal.value = value; },
    dispose() {
      group.removeFromParent();
      for (const x of [paper, line, skeleton]) x.dispose();
    },
  };
}
