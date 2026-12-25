import * as THREE from 'three';

/** [名稱, 父骨骼, 綁定姿勢下的世界座標]。角色面向 +Z，左側為 +X。 */
const createBones = (shoulder) => [
  ['hips', null, [0, 0.9, 0]],
  ['spine', 'hips', [0, 1.0, 0]],
  ['chest', 'spine', [0, 1.14, 0]],
  ['neck', 'chest', [0, 1.36, -0.005]],
  ['head', 'neck', [0, 1.43, 0]],
  ['pony1', 'head', [0, 1.62, -0.11]],
  ['pony2', 'pony1', [0, 1.42, -0.2]],
  ['tailL', 'hips', [0.08, 0.98, -0.05]],
  ['tailR', 'hips', [-0.08, 0.98, -0.05]],
  // 衣襬與飄帶的第二、三節：波浪由這裡傳到末端
  ['tailL2', 'tailL', [0.1, 0.82, -0.12]],
  ['tailL3', 'tailL2', [0.12, 0.66, -0.17]],
  ['tailR2', 'tailR', [-0.1, 0.82, -0.12]],
  ['tailR3', 'tailR2', [-0.12, 0.66, -0.17]],
  ...['L', 'R'].flatMap((side) => {
    const s = side === 'L' ? 1 : -1;
    return [
      [`arm${side}`, 'chest', [(0.15 + shoulder) * s, 1.31, 0]],
      [`fore${side}`, `arm${side}`, [(0.17 + shoulder) * s, 1.08, 0]],
      [`hand${side}`, `fore${side}`, [(0.18 + shoulder) * s, 0.86, 0]],
      [`thigh${side}`, 'hips', [0.08 * s, 0.86, 0]],
      [`shin${side}`, `thigh${side}`, [0.085 * s, 0.48, 0]],
      [`foot${side}`, `shin${side}`, [0.085 * s, 0.09, 0]],
    ];
  }),
];

export const BONE_NAMES = createBones(0).map(([name]) => name);
export const HIPS_HEIGHT = 0.9;

/**
 * @param {{shoulder?:number, extra?:[string,string,number[]][]}} [options] shoulder 為肩寬增量；extra 為專屬造型的飄動骨
 * @returns {{skeleton:THREE.Skeleton, bones:Record<string,THREE.Bone>, root:THREE.Bone, names:string[]}}
 */
export function createSkeleton({ shoulder = 0, extra = [] } = {}) {
  const definitions = [...createBones(shoulder), ...extra];
  const names = definitions.map(([name]) => name);
  const bones = {};
  const world = Object.fromEntries(definitions.map(([name, , p]) => [name, new THREE.Vector3(...p)]));
  for (const [name, parent] of definitions) {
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
  return { bones, names, root: bones.hips, skeleton: new THREE.Skeleton(names.map((n) => bones[n])) };
}
