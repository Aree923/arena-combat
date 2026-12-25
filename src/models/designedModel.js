import * as THREE from 'three';
import { createFace } from '../face/faceMesh.js';
import { DESIGNS } from './designs/index.js';
import { createAtlas } from './kit/atlas.js';
import { HEAD } from './kit/hair.js';
import { MeshKit, createGeometry } from './kit/MeshKit.js';
import { remember } from './kit/cache.js';
import { createSkeleton } from './skeleton.js';
import { INK, createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

const LINE = 0x1a1420;
const shapes = new Map();

/** 執行設計檔，產生身體與武器的頂點資料 */
function sculpt(design, names) {
  const kit = new MeshKit(names);
  kit.soften([HEAD[0], HEAD[1] - 0.01, HEAD[2] - 0.02], 0.55, 1.42, () => design.hair(kit));
  design.body(kit);
  const weapons = new Map();
  for (const make of new Set(Object.values(design.weapons))) {
    const own = new MeshKit();
    make(own);
    weapons.set(make, own.pack().solid);
  }
  return { body: kit.pack(), weapons };
}

/**
 * 有專屬造型的角色。設計檔（designs/）只描述形狀與骨骼，這裡負責貼圖、材質、描邊、骨架與釋放。
 * 回傳介面與 createCharacterModel 相同，因此動畫、特效與戰鬥不需要知道角色用哪一種模型。
 */
export function createDesignedModel(appearance) {
  const design = DESIGNS[appearance.design];
  const { skeleton, bones, root, names } = createSkeleton({ shoulder: design.shoulder ?? 0, extra: design.bones });
  const shape = remember(shapes, appearance.design, () => sculpt(design, names));

  const map = createAtlas(appearance);
  const body = createToonMaterial({ map, vertexColors: false });
  const sheer = createToonMaterial({ map, vertexColors: false, rimStrength: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const line = createOutlineMaterial(LINE, INK.body);
  const materials = [body, sheer];

  const group = new THREE.Group();
  group.add(root);
  group.updateMatrixWorld(true);
  const addSkinned = (geometry, material, shadow) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // 動畫會離開靜態包圍球
    group.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  };
  const solid = createGeometry(shape.body.solid);
  addSkinned(solid.body, body, true);
  addSkinned(solid.shell, line, false);
  if (shape.body.sheer) addSkinned(createGeometry(shape.body.sheer).body, sheer, true);

  const face = createFace({
    provider: appearance.faceProvider, appearance, params: appearance.face,
    material: createToonMaterial({ shading: 'face', rimStrength: 0 }), outline: createOutlineMaterial(LINE, INK.face),
  });
  bones.head.add(face.object);

  const weaponLine = createOutlineMaterial(LINE, INK.weapon);
  const weaponMaterial = createToonMaterial({ map, vertexColors: false, rimStrength: 0.12 });
  materials.push(weaponMaterial);
  const weapons = {};
  const built = new Map();
  for (const [slot, hand] of [['right', 'handR'], ['left', 'handL']]) {
    const make = design.weapons[slot];
    if (!make) continue;
    if (!built.has(make)) built.set(make, createGeometry(shape.weapons.get(make), false));
    const { body: blade, shell } = built.get(make);
    const mesh = new THREE.Mesh(blade, weaponMaterial);
    mesh.castShadow = true;
    mesh.add(new THREE.Mesh(shell, weaponLine));
    mesh.position.set(0, -0.045, 0);
    bones[hand].add(mesh);
    weapons[slot] = mesh;
  }
  if (design.scale) group.scale.setScalar(design.scale); // 只影響外觀；碰撞體與其他角色相同

  const flashes = [...materials, ...face.materials].map((m) => m.userData.flash);
  return {
    group, bones, weapons, face,
    /** 額外的飄動骨鏈，由 AnimationController 驅動 */
    flow: design.flow ?? [],
    setFlash: (value) => flashes.forEach((f) => (f.value = value)),
    dispose() {
      group.removeFromParent();
      const used = new Set();
      group.traverse((o) => { if (o.isMesh) used.add(o.geometry).add(o.material); });
      for (const x of used) x.dispose();
      map.dispose();
      face.dispose();
      skeleton.dispose();
    },
  };
}
