import * as THREE from 'three';
import { INK, createOutlineMaterial, createToonMaterial } from '../../models/toonMaterials.js';
import { paintSurface } from '../richLook.js';

/** 合併好的零件 → 有手繪質感的網格，加上描邊（可省略） */
export function inkedMeshes(kit, { ink = 0x2c3a52, outline = true, side = THREE.FrontSide, surface } = {}) {
  const { body, shell } = kit.build();
  const material = createToonMaterial({ shading: 'scene', rimStrength: 0, side });
  paintSurface(material, surface);
  const meshes = [new THREE.Mesh(body, material)];
  if (outline) meshes.push(new THREE.Mesh(shell, createOutlineMaterial(ink, INK.scene)));
  for (const m of meshes) m.matrixAutoUpdate = false;
  return meshes;
}

/** 換上這一區的光線、霧、界線與調色，leave 時還原成神殿的 */
export function createMood({ lighting: { sun, sky }, scene: { fog }, arena: { barrier } }, glow, mood) {
  const warm = glow.final.uniforms.warm.value;
  const read = () => ({ sun: [sun.color.getHex(), sun.intensity], sky: [sky.color.getHex(), sky.groundColor.getHex(), sky.intensity], fog: [fog.color.getHex(), fog.near, fog.far], barrier: [barrier.glowLow.value.toArray(), barrier.glowHigh.value.toArray()], warm: warm.toArray() });
  const apply = (m) => {
    sun.color.set(m.sun[0]);
    sun.intensity = m.sun[1];
    sky.color.set(m.sky[0]);
    sky.groundColor.set(m.sky[1]);
    sky.intensity = m.sky[2];
    fog.color.set(m.fog[0]);
    [, fog.near, fog.far] = m.fog;
    barrier.glowLow.value.fromArray(m.barrier[0]);
    barrier.glowHigh.value.fromArray(m.barrier[1]);
    warm.fromArray(m.warm);
  };
  let before = null;
  return { enter() { before = read(); apply(mood); }, leave() { if (before) apply(before); before = null; } };
}

/** 釋放整組物件的顯示卡資源 */
export function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (!o.material) return;
    o.material.map?.dispose();
    for (const { value } of Object.values(o.material.uniforms ?? {})) if (value?.isTexture) value.dispose();
    o.material.dispose();
  });
  group.removeFromParent();
}
