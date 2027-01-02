import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BladeSlash } from '../effects/BladeSlash.js';
import { ALDER_ART, ART_SPECS } from './artSpecs.js';
import { setArtProvider } from './artRegistry.js';
import { LooseSway, addLooseness, bendLoose, hairLooseness } from './looseParts.js';
import { createInkClone } from './inkClone.js';
import { createSkeleton } from './skeleton.js';
import { INK, SHADE, createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

/**
 * 以 Blender 製作的正式角色（art/）。檔案是標準 glTF 2.0：body、face、shadow，視角色另有 sword（握在手上的武器）與 veil（半透明布料）。
 * 每名角色不同的地方（專屬骨骼、線條顏色、動作）寫在 artSpecs.js。
 * 骨架用遊戲自己的 createSkeleton，載入時逐根比對名稱、父骨骼與位置，不符就拒絕使用。
 * 回傳介面與 createCharacterModel 相同，因此動畫、特效與戰鬥不需要知道角色用哪一種模型。
 */
const ART_INK = Object.freeze({ body: Object.freeze({ scale: 0.0062, min: 0.0026, max: 0.0088 }), sword: INK.weapon });
const HAIR_INK = Object.freeze({ scale: 0.0048, min: 0.002, max: 0.0066 });
const BROW = 13; // _PART：眉毛
const TOLERANCE = 1e-4; // 公尺

function checkBones(gltf, { bones: extra, shoulder }) {
  const { bones, names } = createSkeleton({ extra, shoulder });
  const found = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isBone) found[o.name] = o; });
  const at = new THREE.Vector3(), want = new THREE.Vector3();
  if (Object.keys(found).length !== names.length) throw new Error(`骨骼數量不符：${Object.keys(found).length}，應為 ${names.length}`);
  for (const name of names) {
    const bone = found[name];
    if (!bone) throw new Error(`缺少骨骼：${name}`);
    if ((bone.parent.isBone ? bone.parent.name : null) !== (bones[name].parent?.name || null)) throw new Error(`父骨骼不符：${name}`);
    if (bone.getWorldPosition(at).distanceTo(bones[name].getWorldPosition(want)) > TOLERANCE) throw new Error(`骨骼位置不符：${name}`);
  }
  return names;
}

/** 把檔案內的骨骼編號換成遊戲骨架的編號 */
function remap(geometry, joints, names) {
  const table = joints.map((j) => names.indexOf(j.name));
  const index = geometry.getAttribute('skinIndex');
  const out = new Uint8Array(index.count * 4);
  for (let i = 0; i < out.length; i++) out[i] = table[index.array[i]];
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(out, 4));
}

/** 描邊用的外殼：法線換成平滑的描邊方向，並去掉不描邊的面（襯裡、頭皮、五官） */
function shellOf(geometry, only = () => true) {
  const ink = geometry.getAttribute('_ink');
  const shell = new THREE.BufferGeometry();
  for (const name of ['position', 'skinIndex', 'skinWeight', 'loose']) if (geometry.hasAttribute(name)) shell.setAttribute(name, geometry.getAttribute(name));
  shell.setAttribute('normal', ink);
  const keep = [];
  const { array } = geometry.index;
  const inked = (i) => Math.abs(ink.getX(i)) + Math.abs(ink.getY(i)) + Math.abs(ink.getZ(i)) > 0.1;
  for (let i = 0; i < array.length; i += 3) if (only(array[i]) && inked(array[i]) && inked(array[i + 1]) && inked(array[i + 2])) keep.push(array[i], array[i + 1], array[i + 2]);
  shell.setIndex(keep);
  return shell;
}

/** 同一份頂點，只取其中一部分的面 */
function part(geometry, keep) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  const index = [];
  const { array } = geometry.index;
  for (let i = 0; i < array.length; i += 3) if (keep(array[i])) index.push(array[i], array[i + 1], array[i + 2]);
  g.setIndex(index);
  return g;
}

/** glTF → 可重複使用的資料。骨架或網格不符規格時丟出錯誤，由呼叫端改用原本的模型 */
export function prepareArt(gltf, spec = ALDER_ART) {
  const names = checkBones(gltf, spec);
  const inkable = ['body', 'face', ...(spec.held ? ['sword'] : [])];
  const mesh = Object.fromEntries([...inkable, 'shadow', ...(spec.veil ? ['veil'] : []), ...(spec.clone ? ['clone'] : [])].map((name) => {
    const o = gltf.scene.getObjectByName(name);
    if (!o?.isMesh) throw new Error(`缺少網格：${name}`);
    return [name, o];
  }));
  const geometry = {};
  for (const [name, o] of Object.entries(mesh)) {
    geometry[name] = o.geometry;
    if (o.isSkinnedMesh) remap(o.geometry, o.skeleton.bones, names);
  }
  geometry.face.setAttribute('shade', geometry.face.getAttribute('_shade'));
  const { shade } = geometry.face.attributes;
  addLooseness(geometry.face, (x, y, z, i) => (Math.abs(shade.getX(i) - SHADE.hair) < 0.1 ? (spec.hairLoose ?? hairLooseness)(x, y, z) : 0));
  addLooseness(geometry.body, spec.loose);
  if (spec.held) addLooseness(geometry.sword, () => 0); // 劍和身體共用材質
  const isHair = (i) => Math.abs(shade.getX(i) - SHADE.hair) < 0.1;
  const shells = Object.fromEntries(inkable.map((name) => [name, shellOf(geometry[name], name === 'face' && spec.ink.hair ? (i) => !isHair(i) : undefined)]));
  if (spec.ink.hair) shells.hair = shellOf(geometry.face, isHair);
  if (spec.clone) { // 分身：墨色存在頂點顏色，描邊沿著自己的法線
    geometry.clone.setAttribute('color', geometry.clone.getAttribute('_tint'));
    shells.clone = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) shells.clone.setAttribute(name, geometry.clone.getAttribute(name));
    shells.clone.setIndex(geometry.clone.index);
  }
  if (spec.brow) geometry.brow = part(geometry.face, (i) => Math.round(geometry.face.getAttribute('_part').getX(i)) === BROW);
  if (spec.thrown) { // 飛出去的那把：從身體網格取出武器，改以握柄處為原點
    const bone = names.indexOf(spec.thrown);
    const { skinIndex } = geometry.body.attributes;
    const weapon = part(geometry.body, (i) => skinIndex.getX(i) === bone);
    const { skeleton, bones } = createSkeleton({ extra: spec.bones });
    const grip = bones[spec.thrown].getWorldPosition(new THREE.Vector3());
    skeleton.dispose();
    weapon.setAttribute('position', weapon.getAttribute('position').clone());
    geometry.thrown = weapon.translate(-grip.x, -grip.y, -grip.z);
  }
  geometry.ghost = part(geometry.shadow, () => true); // 分身用：面數少，而且不受陰影網格的顯示範圍影響
  const textures = { body: mesh.body.material.map, mask: mesh.body.material.metalnessMap, head: mesh.face.material.map };
  for (const t of Object.values(textures)) t.anisotropy = 4;
  return { geometry, shells, textures, spec };
}

/** 已有正式模型的造型；驗收通過一名才加一名 */
export const ART_DESIGNS = Object.freeze(Object.keys(ART_SPECS));
const RIVAL_HAIR = 0xdfe4f2; // characterFactory 的對手配色：雙方是同一名角色時，對手的髮色會換成這個
const WAIT = 5000; // 開場最多等多久（毫秒）；逾時就先用原本的模型，下一場再換
const TRIES = 3;
const ready = new Map();
const pending = new Map();
const failures = new Map();

/** 下載並檢查一個模型；同一個檔案只下載一次，失敗後可以重試 */
export function loadArt(name, base = 'models/') {
  if (ready.has(name)) return Promise.resolve(ready.get(name));
  if (!pending.has(name)) {
    pending.set(name, new GLTFLoader().loadAsync(`${base}${name}.glb?v=${__ART_VERSION__}`).then((gltf) => {
      const art = prepareArt(gltf, ART_SPECS[name]);
      ready.set(name, art);
      return art;
    }).catch((error) => {
      failures.set(name, (failures.get(name) ?? 0) + 1);
      throw error;
    }).finally(() => pending.delete(name)));
  }
  return pending.get(name);
}

/**
 * 啟用正式模型。只在建立角色的當下決定用哪一種，因此一場戰鬥中途不會更換。
 * 下載失敗或逾時不影響遊戲：先用原本的模型，下次建立角色時再試，最多三次。
 */
export async function enableArt({ base = 'models/', wait = WAIT } = {}) {
  setArtProvider(({ design: name, hair }) => {
    if (!ART_DESIGNS.includes(name)) return null;
    const art = ready.get(name);
    if (art) return createArtModel(art, { rival: hair === RIVAL_HAIR });
    if (!pending.has(name) && (failures.get(name) ?? 0) < TRIES) loadArt(name, base).catch(() => {});
    return null;
  });
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('模型下載逾時')), wait); });
  try {
    await Promise.race([Promise.allSettled(ART_DESIGNS.map((name) => loadArt(name, base))).then((all) => { const bad = all.find((r) => r.status === 'rejected'); if (bad) throw bad.reason; }), late]);
  } finally { clearTimeout(timer); }
}

/** 某名角色的水墨分身；還沒下載好或沒有分身時回傳 null。@param {{rival?:boolean}} [options] */
export const createCloneModel = (name, options) => (ready.get(name)?.geometry.clone ? createInkClone(ready.get(name), options) : null);

/** 眉毛淡淡地透出瀏海：往鏡頭方向提前幾公分畫，因此從背後看不會穿過頭 */
function throughHair(material) {
  const [base, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.customProgramCacheKey = () => `${key}+through`;
  material.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    const { vertexShader } = shader;
    shader.vertexShader = vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 nearer = projectionMatrix * ( mvPosition + vec4( normalize( -mvPosition.xyz ) * 0.055, 0.0 ) );
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`);
    if (shader.vertexShader === vertexShader) throw new Error('Brow: shader changed');
  };
}

/** rival：雙方是同一名角色時，對手換成另一組配色。@param {ReturnType<typeof prepareArt>} art 幾何與貼圖由多個角色共用，dispose 只釋放自己的材質與骨架 */
export function createArtModel({ geometry, shells, textures, spec }, { rival = false } = {}) {
  const { skeleton, bones, root } = createSkeleton({ extra: spec.bones, shoulder: spec.shoulder });
  const look = { rival: rival && (spec.rival ?? true), vertexColors: false, rimStrength: 0.09 };
  const body = createToonMaterial({ map: textures.body, mask: textures.mask, ...look });
  const head = createToonMaterial({ map: textures.head, zones: true, ...look });
  const line = createOutlineMaterial(spec.ink.body, ART_INK.body);
  const sway = new LooseSway();
  const caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // 只投影，不畫到畫面上
  const [toon, lines] = [[body, head], [line]];
  const group = new THREE.Group();
  group.add(root);
  group.updateMatrixWorld(true);
  const add = (g, material, cast = false) => {
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.castShadow = cast;
    mesh.frustumCulled = false; // 動畫會離開靜態包圍球
    group.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  };
  add(geometry.body, body);
  add(geometry.face, head);
  add(shells.body, line);
  if (spec.ink.face) lines.push(createOutlineMaterial(spec.ink.face, ART_INK.body));
  add(shells.face, lines.at(-1));
  if (shells.hair) { lines.push(createOutlineMaterial(spec.ink.hair, HAIR_INK)); add(shells.hair, lines.at(-1)); }
  if (geometry.brow) {
    const brow = createToonMaterial({ map: textures.head, zones: true, ...look, transparent: true, opacity: 0.5, depthWrite: false });
    throughHair(brow);
    toon.push(brow);
    add(geometry.brow, brow).renderOrder = 1;
  }
  for (const m of [...toon, ...lines]) bendLoose(m, sway.uniform);
  if (spec.veil) {
    const veil = createToonMaterial({ map: textures.body, mask: textures.mask, ...look, rimStrength: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    toon.push(veil);
    add(geometry.veil, veil).renderOrder = 2;
  }
  // 簡化網格只在畫陰影時才有面；主畫面畫到它時是 0 面
  const shadow = add(geometry.shadow, caster, true);
  shadow.name = 'shadow';
  shadow.onBeforeShadow = () => geometry.shadow.setDrawRange(0, Infinity);
  shadow.onAfterShadow = () => geometry.shadow.setDrawRange(0, 0);
  const weapons = {};
  if (spec.held) {
    const blade = createOutlineMaterial(spec.ink.body, ART_INK.sword);
    lines.push(blade);
    const sword = new THREE.Mesh(geometry.sword, body);
    sword.castShadow = true;
    sword.add(new THREE.Mesh(shells.sword, blade));
    sword.position.set(0, -0.045, 0);
    bones.handR.add(sword);
    weapons.right = sword;
  }
  if (spec.thrown) weapons.right = new THREE.Mesh(geometry.thrown, body); // 只給飛行的特效複製，不加進場景
  group.scale.setScalar(spec.scale);
  return {
    group, bones, weapons, flow: spec.flow, sway,
    /** 分身用的簡化網格：完整身體一次三個會超過面數預算 */
    ghost: geometry.ghost,
    slashTint: spec.slashTint,
    slashSlim: spec.slashSlim,
    slashBeats: spec.slashBeats,
    crestLift: spec.crestLift,
    hemTip: spec.hemTip, hemPad: spec.hemPad, hemSpread: spec.hemSpread,
    /** 武器離手時收起手上那一把 */
    stowWeapon: spec.thrown && ((away) => bones[spec.thrown].scale.setScalar(away ? 1e-4 : 1)),
    steps: spec.steps && { ...spec.steps, scale: spec.scale },
    createClips(character, speed) {
      this.bladePath = spec.createBladePath(character.weapon, spec.scale, character.skills.list);
      return spec.createClips(character, { ...speed, scale: spec.scale });
    },
    createSlash: (...options) => (spec.shot ? new spec.shot.Effect(options[4], options[5]) : new (spec.Slash ?? BladeSlash)(...options)),
    /** 大招的專屬場景；owns 的招式不再畫共用的命中圖案與天氣 */
    createStage: spec.stage && ((...options) => new spec.stage.Effect(...options)),
    stageOwns: spec.stage?.owns,
    stageHush: spec.stage?.hush ?? false,
    phantomLook: spec.stage?.phantom,
    shot: spec.shot,
    face: { object: null, line: null, materials: [head], controller: null, setExpression() {} },
    setFlash: (value) => { for (const m of toon) m.userData.flash.value = value; },
    dispose() {
      group.removeFromParent();
      for (const x of [...toon, ...lines, caster, skeleton]) x.dispose();
    },
  };
}
