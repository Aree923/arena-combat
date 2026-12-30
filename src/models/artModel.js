import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSkeleton } from './skeleton.js';
import { INK, createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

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
  for (const name of ['position', 'skinIndex', 'skinWeight']) if (geometry.hasAttribute(name)) shell.setAttribute(name, geometry.getAttribute(name));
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
  const shells = Object.fromEntries(['body', 'face', 'sword'].map((name) => [name, shellOf(geometry[name])]));
  const textures = { body: mesh.body.material.map, mask: mesh.body.material.metalnessMap, head: mesh.face.material.map };
  for (const t of Object.values(textures)) t.anisotropy = 4;
  return { geometry, shells, textures };
}

const ready = new Map();
const pending = new Map();
/** 已下載完成的正式模型；還沒好時是 undefined */
export const readyArt = (name) => ready.get(name);

export function loadArt(name, base = 'models/') {
  if (!pending.has(name)) {
    pending.set(name, new GLTFLoader().loadAsync(`${base}${name}.glb`).then((gltf) => {
      const art = prepareArt(gltf);
      ready.set(name, art);
      return art;
    }).catch((error) => { pending.delete(name); throw error; }));
  }
  return pending.get(name);
}

/** @param {ReturnType<typeof prepareArt>} art 幾何與貼圖由多個角色共用，dispose 只釋放自己的材質與骨架 */
export function createArtModel({ geometry, shells, textures }) {
  const { skeleton, bones, root } = createSkeleton();
  const body = createToonMaterial({ map: textures.body, mask: textures.mask, vertexColors: false, rimStrength: 0.09 });
  const head = createToonMaterial({ map: textures.head, zones: true, vertexColors: false, rimStrength: 0.09 });
  const line = createOutlineMaterial(LINE, ART_INK.body);
  const blade = createOutlineMaterial(LINE, ART_INK.sword);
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
  add(geometry.shadow, caster, true);
  const sword = new THREE.Mesh(geometry.sword, body);
  sword.castShadow = true;
  sword.add(new THREE.Mesh(shells.sword, blade));
  sword.position.set(0, -0.045, 0);
  bones.handR.add(sword);
  group.scale.setScalar(ART_SCALE);
  return {
    group, bones, weapons: { right: sword }, flow: [],
    face: { object: null, line: null, materials: [head], controller: null, setExpression() {} },
    setFlash: (value) => { body.userData.flash.value = value; head.userData.flash.value = value; },
    dispose() {
      group.removeFromParent();
      for (const x of [body, head, line, blade, caster, skeleton]) x.dispose();
    },
  };
}
