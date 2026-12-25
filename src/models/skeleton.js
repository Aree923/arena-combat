import * as THREE from 'three';

/** [名稱, 父骨骼, 綁定姿勢下的世界座標]。角色面向 +Z，左側為 +X。 */
const BONES = [
  ['hips', null, [0, 0.9, 0]],
  ['spine', 'hips', [0, 1.0, 0]],
  ['chest', 'spine', [0, 1.14, 0]],
  ['neck', 'chest', [0, 1.36, -0.005]],
  ['head', 'neck', [0, 1.43, 0]],
  ['pony1', 'head', [0, 1.62, -0.11]],
  ['pony2', 'pony1', [0, 1.42, -0.2]],
  ['tailL', 'hips', [0.08, 0.98, -0.05]],
  ['tailR', 'hips', [-0.08, 0.98, -0.05]],
  ...['L', 'R'].flatMap((side) => {
    const s = side === 'L' ? 1 : -1;
    return [
      [`arm${side}`, 'chest', [0.15 * s, 1.31, 0]],
      [`fore${side}`, `arm${side}`, [0.17 * s, 1.08, 0]],
      [`hand${side}`, `fore${side}`, [0.18 * s, 0.86, 0]],
      [`thigh${side}`, 'hips', [0.08 * s, 0.86, 0]],
      [`shin${side}`, `thigh${side}`, [0.085 * s, 0.48, 0]],
      [`foot${side}`, `shin${side}`, [0.085 * s, 0.09, 0]],
    ];
  }),
];

export const BONE_NAMES = BONES.map(([name]) => name);
export const HIPS_HEIGHT = 0.9;

/** @returns {{skeleton:THREE.Skeleton, bones:Record<string,THREE.Bone>, root:THREE.Bone}} */
export function createSkeleton() {
  const bones = {};
  const world = Object.fromEntries(BONES.map(([name, , p]) => [name, new THREE.Vector3(...p)]));
  for (const [name, parent] of BONES) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(world[name]);
    if (parent) {
      bone.position.sub(world[parent]);
      bones[parent].add(bone);
    }
    bones[name] = bone;
  }
  bones.hips.updateMatrixWorld(true);
  return { bones, root: bones.hips, skeleton: new THREE.Skeleton(BONE_NAMES.map((n) => bones[n])) };
}
