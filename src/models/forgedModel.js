import * as THREE from 'three';
import { createSkeleton } from './skeleton.js';
import { createForgedInk, createForgedToon } from './forgedMaterials.js';

/**
 * 以 Blender 製作的精緻模型（art/remaster）。回傳介面與 createCharacterModel 相同，
 * 骨架、動畫、特效與判定都不變。GLB 由自家工具輸出，只含靜態頂點與貼圖，這裡直接讀取。
 */
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const NAMES = { POSITION: 'position', NORMAL: 'normal', _INK: 'ink', TEXCOORD_0: 'uv', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };
const loaded = new Map();

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`模型載入失敗：${url}（${response.status}）`);
  const buffer = await response.arrayBuffer();
  const head = new DataView(buffer);
  const length = head.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const base = 28 + length;
  const view = ({ byteOffset, byteLength }) => [base + byteOffset, byteLength];
  const attribute = (i) => {
    const a = json.accessors[i];
    const [at] = view(json.bufferViews[a.bufferView]);
    return new THREE.BufferAttribute(new TYPES[a.componentType](buffer, at, a.count * SIZES[a.type]), SIZES[a.type], a.normalized ?? false);
  };
  const meshes = {};
  for (const { name, primitives: [p] } of json.meshes) {
    meshes[name] = { index: attribute(p.indices), attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [NAMES[k], attribute(i)])) };
  }
  const images = Object.fromEntries(await Promise.all(json.images.map(async ({ name, bufferView, mimeType }) => {
    const [at, size] = view(json.bufferViews[bufferView]);
    return [name, await createImageBitmap(new Blob([new Uint8Array(buffer, at, size)], { type: mimeType }), { colorSpaceConversion: 'none' })];
  })));
  return { meshes, images, ...json.scenes[0].extras };
}

const ready = new Map();
/** 已下載完成的精緻模型；還沒好時回傳 undefined，呼叫端改用原本的模型 */
export const readyForged = (name) => ready.get(name);

/** 預先載入；同一個模型只下載一次 */
export function loadForged(name, base = 'models/') {
  if (!loaded.has(name)) loaded.set(name, read(`${base}${name}.glb`).then((data) => { ready.set(name, data); return data; }).catch((error) => { loaded.delete(name); throw error; }));
  return loaded.get(name);
}

function texture(image, srgb) {
  const map = new THREE.Texture(image);
  map.flipY = false;
  map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
function geometryOf({ index, attributes }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  for (const [name, a] of Object.entries(attributes)) geometry.setAttribute(name, a);
  return geometry;
}

/** @param {Awaited<ReturnType<typeof loadForged>>} data */
export function createForgedModel(data) {
  const { skeleton, bones, root } = createSkeleton({ shoulder: data.shoulder });
  const map = texture(data.images.color, true);
  const ilm = texture(data.images.ilm, false);
  const material = createForgedToon({ map, ilm });
  const ink = createForgedInk({ map });
  const group = new THREE.Group();
  group.add(root);
  group.updateMatrixWorld(true);
  const body = geometryOf(data.meshes.body);
  const lined = geometryOf(data.meshes.body); // 襯裡與頭皮不需要外框線，少畫一次
  lined.setDrawRange(0, data.inkCount);
  for (const [geometry, m] of [[body, material], [lined, ink]]) {
    const mesh = new THREE.SkinnedMesh(geometry, m);
    mesh.castShadow = m === material;
    mesh.frustumCulled = false; // 動畫會離開靜態包圍球
    group.add(mesh);
    mesh.bind(skeleton);
  }
  const blade = new THREE.Mesh(geometryOf(data.meshes.weapon), material);
  blade.castShadow = true;
  blade.add(new THREE.Mesh(blade.geometry, ink));
  blade.position.set(0, -0.045, 0);
  bones.handR.add(blade);
  group.scale.setScalar(data.scale);
  return {
    group, bones, weapons: { right: blade }, flow: [],
    face: { object: null, materials: [], controller: null, setExpression() {} },
    setFlash: (value) => { material.userData.flash.value = value; },
    dispose() {
      group.removeFromParent();
      for (const x of [body, lined, blade.geometry, material, ink, map, ilm, skeleton]) x.dispose();
    },
  };
}
