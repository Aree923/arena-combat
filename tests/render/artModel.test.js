import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it } from 'vitest';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { ART_SCALE, createArtModel, prepareArt } from '../../src/models/artModel.js';
import { artModelFor, setArtProvider } from '../../src/models/artRegistry.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { BONE_NAMES } from '../../src/models/skeleton.js';

const file = readFileSync(new URL('../../public/models/alder.glb', import.meta.url));
const length = file.readUInt32LE(12);
const json = () => JSON.parse(file.subarray(20, 20 + length).toString());
/** 測試環境不能解碼圖片，只拿掉貼圖，其餘照原檔讀取 */
async function read(change = () => {}) {
  const data = json();
  for (const m of data.materials) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
  delete data.textures; delete data.images;
  change(data);
  let text = JSON.stringify(data);
  text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const body = Buffer.from(text), rest = file.subarray(20 + length), head = Buffer.alloc(20);
  file.copy(head, 0, 0, 20);
  head.writeUInt32LE(20 + body.length + rest.length, 8);
  head.writeUInt32LE(body.length, 12);
  const all = Buffer.concat([head, body, rest]);
  const gltf = await new GLTFLoader().parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length), '');
  for (const name of ['body', 'face', 'sword']) { const { material } = gltf.scene.getObjectByName(name); material.map = new THREE.Texture(); material.metalnessMap = new THREE.Texture(); }
  return gltf;
}
const alder = createCharacterConfig({ element: 'fire', weapon: 'sword', gender: 'male' }).appearance;
const tris = (g) => g.index.count / 3;
afterEach(() => setArtProvider(null));

describe('正式角色模型：焰心・阿爾', () => {
  it('檔案是標準 glTF 2.0：不壓縮、不含動畫、圖片內嵌 PNG，3 MB 以內', () => {
    const data = json();
    expect(data.asset.version).toBe('2.0');
    expect(data.extensionsRequired ?? []).toEqual([]);
    expect(data.animations).toBeUndefined();
    expect(data.images.map((i) => [i.mimeType, i.uri])).toEqual(data.images.map(() => ['image/png', undefined]));
    expect(file.length).toBeLessThan(3e6);
  });

  it('骨架與遊戲一致，面數在上限內，每點最多四根骨骼且總和為一', async () => {
    const { geometry } = prepareArt(await read());
    expect(tris(geometry.body) + tris(geometry.face)).toBeLessThanOrEqual(24000);
    expect(tris(geometry.sword)).toBeLessThanOrEqual(1200);
    expect(tris(geometry.shadow)).toBeLessThanOrEqual(6100);
    for (const g of [geometry.body, geometry.face, geometry.shadow]) {
      const w = g.getAttribute('skinWeight'), b = g.getAttribute('skinIndex');
      let worst = 0;
      for (let i = 0; i < w.count; i++) worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1));
      expect(worst).toBeLessThan(0.005);
      expect(Math.max(...b.array)).toBeLessThan(BONE_NAMES.length);
    }
  });

  it('骨骼位置或名稱不符時拒絕使用', async () => {
    const move = (d) => { d.nodes.find((n) => n.name === 'foreL').translation[1] += 0.01; };
    const rename = (d) => { d.nodes.find((n) => n.name === 'handR').name = 'wristR'; };
    await expect(read(move).then(prepareArt)).rejects.toThrow('骨骼位置不符：foreL');
    await expect(read(rename).then(prepareArt)).rejects.toThrow('缺少骨骼：handR');
  });

  it('回傳介面與原本的模型相同，繪製次數不超過 9', async () => {
    const model = createArtModel(prepareArt(await read()));
    const old = createCharacterModel(alder, 'sword');
    for (const key of Object.keys(old)) expect(model).toHaveProperty(key);
    expect(Object.keys(model.bones)).toEqual(expect.arrayContaining(BONE_NAMES));
    expect(model.group.scale.x).toBe(ART_SCALE);
    let draws = 0;
    model.group.traverse((o) => { if (o.isMesh) draws += o.castShadow ? 2 : 1; });
    expect(draws).toBeLessThanOrEqual(9);
    model.dispose();
    old.dispose();
  });

  it('沒有啟用時，一律使用原本的模型', () => {
    expect(artModelFor(alder)).toBeNull();
    const model = createCharacterModel(alder, 'sword');
    expect(model.group.scale.x).not.toBe(ART_SCALE);
    model.dispose();
  });
});
