import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createAlderClips, createBladePath } from '../animation/alderClips.js';
import { BladeSlash } from '../effects/BladeSlash.js';
import { setArtProvider } from './artRegistry.js';
import { LooseSway, addLooseness, bendLoose, flameLooseness, hairLooseness } from './looseParts.js';
import { createSkeleton } from './skeleton.js';
import { INK, SHADE, createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

/**
 * 以 Blender 製作的正式角色（art/）。檔案是標準 glTF 2.0：body、face、sword、shadow 四個網格與 25 根骨骼。
 * 骨架用遊戲自己的 createSkeleton，載入時逐根比對名稱、父骨骼與位置，不符就拒絕使用。
 * 回傳介面與 createCharacterModel 相同，因此動畫、特效與戰鬥不需要知道角色用哪一種模型。
 */
const LINE = 0x2c1218;
const ART_INK = Object.freeze({ body: Object.freeze({ scale: 0.0062, min: 0.0026, max: 0.0088 }), sword: INK.weapon });
/** 顯示倍率：新模型比舊模型矮，放大後身高才相同。只影響畫面 */
export const ART_SCALE = 1.09;
const TOLERANCE = 1e-4; // 公尺

function checkBones(gltf) {
  const { bones, names } = createSkeleton();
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
function shellOf(geometry) {
  const ink = geometry.getAttribute('_ink');
  const shell = new THREE.BufferGeometry();
  for (const name of ['position', 'skinIndex', 'skinWeight', 'loose']) if (geometry.hasAttribute(name)) shell.setAttribute(name, geometry.getAttribute(name));
  shell.setAttribute('normal', ink);
  const keep = [];
  const { array } = geometry.index;
  const inked = (i) => Math.abs(ink.getX(i)) + Math.abs(ink.getY(i)) + Math.abs(ink.getZ(i)) > 0.1;
  for (let i = 0; i < array.length; i += 3) if (inked(array[i]) && inked(array[i + 1]) && inked(array[i + 2])) keep.push(array[i], array[i + 1], array[i + 2]);
  shell.setIndex(keep);
  return shell;
}

/** glTF → 可重複使用的資料。骨架或網格不符規格時丟出錯誤，由呼叫端改用原本的模型 */
export function prepareArt(gltf) {
  const names = checkBones(gltf);
  const mesh = Object.fromEntries(['body', 'face', 'sword', 'shadow'].map((name) => {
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
  addLooseness(geometry.face, (x, y, z, i) => (Math.abs(shade.getX(i) - SHADE.hair) < 0.1 ? hairLooseness(x, y, z) : 0));
  addLooseness(geometry.body, flameLooseness);
  addLooseness(geometry.sword, () => 0); // 劍和身體共用材質
  const shells = Object.fromEntries(['body', 'face', 'sword'].map((name) => [name, shellOf(geometry[name])]));
  const textures = { body: mesh.body.material.map, mask: mesh.body.material.metalnessMap, head: mesh.face.material.map };
  for (const t of Object.values(textures)) t.anisotropy = 4;
  return { geometry, shells, textures };
}

/** 已有正式模型的造型；驗收通過一名才加一名 */
export const ART_DESIGNS = Object.freeze(['alder']);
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
      const art = prepareArt(gltf);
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
    await Promise.race([Promise.all(ART_DESIGNS.map((name) => loadArt(name, base))), late]);
  } finally { clearTimeout(timer); }
}

/** rival：雙方是同一名角色時，對手換成銀髮深衣。@param {ReturnType<typeof prepareArt>} art 幾何與貼圖由多個角色共用，dispose 只釋放自己的材質與骨架 */
export function createArtModel({ geometry, shells, textures }, { rival = false } = {}) {
  const { skeleton, bones, root } = createSkeleton();
  const body = createToonMaterial({ map: textures.body, mask: textures.mask, rival, vertexColors: false, rimStrength: 0.09 });
  const head = createToonMaterial({ map: textures.head, zones: true, rival, vertexColors: false, rimStrength: 0.09 });
  const line = createOutlineMaterial(LINE, ART_INK.body);
  const blade = createOutlineMaterial(LINE, ART_INK.sword);
  const sway = new LooseSway();
  for (const m of [body, head, line]) bendLoose(m, sway.uniform);
  const caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // 只投影，不畫到畫面上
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
  add(shells.face, line);
  // 簡化網格只在畫陰影時才有面；主畫面畫到它時是 0 面
  const shadow = add(geometry.shadow, caster, true);
  shadow.onBeforeShadow = () => geometry.shadow.setDrawRange(0, Infinity);
  shadow.onAfterShadow = () => geometry.shadow.setDrawRange(0, 0);
  const sword = new THREE.Mesh(geometry.sword, body);
  sword.castShadow = true;
  sword.add(new THREE.Mesh(shells.sword, blade));
  sword.position.set(0, -0.045, 0);
  bones.handR.add(sword);
  group.scale.setScalar(ART_SCALE);
  return {
    group, bones, weapons: { right: sword }, flow: [], sway,
    createClips(character, speed) {
      this.bladePath = createBladePath(character.weapon, ART_SCALE, character.skills.list);
      return createAlderClips(character, { ...speed, scale: ART_SCALE });
    },
    createSlash: (...options) => new BladeSlash(...options),
    face: { object: null, line: null, materials: [head], controller: null, setExpression() {} },
    setFlash: (value) => { body.userData.flash.value = value; head.userData.flash.value = value; },
    dispose() {
      group.removeFromParent();
      for (const x of [body, head, line, blade, caster, skeleton]) x.dispose();
    },
  };
}
