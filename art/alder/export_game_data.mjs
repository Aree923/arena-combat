// 由遊戲原始碼輸出 Blender 需要的資料：25 根骨骼、阿爾的臉（建議臉型）。不手動輸入座標。
import fs from 'node:fs';
import { createSkeleton } from '../../src/models/skeleton.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { ALDER } from '../../src/models/designs/alder.js';
import * as THREE from 'three';

export const FACE = { faceWidth: 0.109, jawWidth: 0.95, chinLength: 0.147, eyeOpen: 0.0425, eyeWidth: 0.053, browThickness: 0.0052, noseLength: 0.0085, irisSize: 0.97 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'fire', weapon: 'sword', gender: 'male' });
export const params = { ...FACE_PRESETS.male, ...appearance.face, ...FACE };

const { bones, names } = createSkeleton({ shoulder: ALDER.shoulder });
const palette = facePalette(appearance);
const c = new THREE.Color();
const out = {
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
};
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(`骨骼 ${out.bones.length}，臉部部位 ${out.face.length}`);
