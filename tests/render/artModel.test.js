import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { ART_SPECS } from '../../src/models/artSpecs.js';
import { createArtModel, prepareArt } from '../../src/models/artModel.js';
import { createInkClone } from '../../src/models/inkClone.js';
import { InkClones } from '../../src/effects/InkClones.js';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, run } from '../helpers.js';
import { artModelFor, setArtProvider } from '../../src/models/artRegistry.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { BONE_NAMES } from '../../src/models/skeleton.js';

const files = Object.fromEntries(Object.keys(ART_SPECS).map((name) => [name, readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url))]));
let file;
let length;
const use = (name) => { file = files[name]; length = file.readUInt32LE(12); };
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
  for (const name of ['body', 'face', 'sword', 'veil']) { const { material } = gltf.scene.getObjectByName(name) ?? {}; if (!material) continue; material.map = new THREE.Texture(); material.metalnessMap = new THREE.Texture(); }
  return gltf;
}
const tris = (g) => g.index.count / 3;
afterEach(() => setArtProvider(null));

describe.each([
  ['焰心・阿爾', 'alder', { element: 'fire', weapon: 'sword', gender: 'male' }, 1200],
  ['幻風・莉絲', 'lise', { element: 'wind', weapon: 'daggers', gender: 'female' }, 1400],
  ['雷羽・伊森', 'ethan', { element: 'thunder', weapon: 'bow', gender: 'male' }, 1600],
  ['水鏡・艾莎', 'elsa', { element: 'water', weapon: 'bow', gender: 'female' }, 600],
  ['鳳羽・菲爾', 'phil', { element: 'fire', weapon: 'bow', gender: 'female' }, 1300],
  ['雨星・艾米', 'amy', { element: 'water', weapon: 'pistol', gender: 'female' }, 1200],
  ['戰歌・蕾雅', 'leia', { element: 'physical', weapon: 'axe', gender: 'female' }, 1300],
  ['深淵・娜塔', 'nata', { element: 'water', weapon: 'greatsword', gender: 'female' }, 1600],
  ['嵐刃・凱爾', 'kyle', { element: 'wind', weapon: 'sword', gender: 'male' }, 1200],
  ['白銀・艾莉絲', 'alice', { element: 'physical', weapon: 'sword', gender: 'female' }, 1200],
])('正式角色模型：%s', (_, name, pick, weaponLimit) => {
  const spec = ART_SPECS[name];
  const { appearance } = createCharacterConfig(pick);
  const ART_SCALE = spec.scale;
  beforeEach(() => use(name));

  it('檔案是標準 glTF 2.0：不壓縮、不含動畫、圖片內嵌 PNG，3 MB 以內', () => {
    const data = json();
    expect(data.asset.version).toBe('2.0');
    expect(data.extensionsRequired ?? []).toEqual([]);
    expect(data.animations).toBeUndefined();
    expect(data.images.map((i) => [i.mimeType, i.uri])).toEqual(data.images.map(() => ['image/png', undefined]));
    expect(file.length).toBeLessThan(3e6);
  });

  it('骨架與遊戲一致，面數在上限內，每點最多四根骨骼且總和為一', async () => {
    const { geometry } = prepareArt(await read(), spec);
    // 武器綁在手上的角色，身體網格已經包含武器
    const held = spec.held ? tris(geometry.sword) : 0;
    expect(held).toBeLessThanOrEqual(weaponLimit);
    expect(tris(geometry.body) + tris(geometry.face)).toBeLessThanOrEqual(24000 + (spec.held ? 0 : weaponLimit));
    expect(tris(geometry.shadow)).toBeLessThanOrEqual(6100);
    for (const g of [geometry.body, geometry.face, geometry.shadow]) {
      const w = g.getAttribute('skinWeight'), b = g.getAttribute('skinIndex');
      let worst = 0;
      for (let i = 0; i < w.count; i++) worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1));
      expect(worst).toBeLessThan(0.005);
      expect(Math.max(...b.array)).toBeLessThan(BONE_NAMES.length + spec.bones.length);
    }
  });

  it('骨骼位置或名稱不符時拒絕使用', async () => {
    const move = (d) => { d.nodes.find((n) => n.name === 'foreL').translation[1] += 0.01; };
    const rename = (d) => { d.nodes.find((n) => n.name === 'handR').name = 'wristR'; };
    await expect(read(move).then((g) => prepareArt(g, spec))).rejects.toThrow('骨骼位置不符：foreL');
    await expect(read(rename).then((g) => prepareArt(g, spec))).rejects.toThrow('缺少骨骼：handR');
  });

  it('回傳介面與原本的模型相同，繪製次數不超過 9', async () => {
    const model = createArtModel(prepareArt(await read(), spec));
    const old = createCharacterModel(appearance, pick.weapon);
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
    expect(artModelFor(appearance)).toBeNull();
    const model = createCharacterModel(appearance, pick.weapon);
    expect(model.slashSlim).toBeUndefined(); // 只有正式模型才有
    model.dispose();
  });
});

describe('水墨分身', () => {
  beforeEach(() => use('alice'));
  it('面數低、只畫兩次，和本體共用骨架與動作，而且對手的顏色不同', async () => {
    const art = prepareArt(await read(), ART_SPECS.alice);
    expect(tris(art.geometry.clone)).toBeLessThanOrEqual(3600);
    const [mine, theirs] = [createInkClone(art), createInkClone(art, { rival: true })];
    let draws = 0;
    mine.group.traverse((o) => { if (o.isMesh) draws += 1; });
    expect(draws).toBe(2);
    expect(Object.keys(mine.bones)).toEqual(Object.keys(createArtModel(art).bones));
    expect(mine.face.materials[0].color.getHex()).not.toBe(theirs.face.materials[0].color.getHex());
    for (const m of [mine, theirs]) m.dispose();
  });
  it('戰鬥中的分身用這個模型：會畫出來、跟著動；全場超過六個時收起描邊，大招的筆畫交給專屬場景', async () => {
    await initPhysics();
    const art = prepareArt(await read(), ART_SPECS.alice);
    setArtProvider(() => createArtModel(art));
    const pick = { element: 'physical', weapon: 'sword', gender: 'female' };
    const sim = createBattle({ player: pick, enemy: pick });
    const scene = new THREE.Scene();
    const views = [sim.player, sim.enemy].map((c) => new CharacterView(c, scene));
    const ink = new InkClones(scene, sim, views);
    const show = () => run(sim, 0.6, () => ink.update(1 / 60, 1, new THREE.PerspectiveCamera()));
    const shown = () => [...ink.pools.values()].flat().filter((b) => b.group.visible);
    const faces = () => { let n = 0; for (const b of shown()) b.group.traverseVisible((o) => { if (o.isMesh) n += tris(o.geometry); }); return n; };
    for (let i = 0; i < 5; i++) sim.clones.draw(sim.player, { x: i - 2, z: -3 }, 0);
    show();
    expect(shown()).toHaveLength(5);
    expect(shown()[0].body.group.scale.x).toBeCloseTo(ART_SPECS.alice.scale);
    expect(faces()).toBe(5 * 2 * tris(art.geometry.clone));
    for (let i = 0; i < 5; i++) sim.clones.draw(sim.enemy, { x: i - 2, z: 3 }, 0);
    show();
    expect(shown()).toHaveLength(10);
    expect(faces()).toBe(10 * tris(art.geometry.clone));
    const before = ink.strokes.filter((s) => s.mesh?.visible ?? s.visible).length;
    sim.events.emit('rushed', { character: sim.player, from: { x: 0, y: 0, z: 0 }, to: { x: 2, y: 0, z: 0 }, stab: true });
    expect(ink.strokes.filter((s) => s.mesh?.visible ?? s.visible)).toHaveLength(before);
    ink.dispose(); views.forEach((v) => v.dispose()); sim.dispose();
  });
});
