// 由遊戲原始碼輸出 Blender 需要的資料：25 根骨骼、阿爾的臉（建議臉型）。不手動輸入座標。
import fs from 'node:fs';
import { createSkeleton } from '../../src/models/skeleton.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import * as THREE from 'three';

// 比例依使用者提供的 3D 參考調整：細長眼、鼻與嘴較低、下巴短而尖
export const FACE = { faceWidth: 0.108, jawWidth: 0.95, chinLength: 0.1445, eyeWidth: 0.062, eyeOpen: 0.035, eyeScale: 0.98, eyeSpacing: 0.105, eyeHeight: -0.0185, eyeTilt: 0.13, irisSize: 0.95, browHeight: 0.036, browTilt: 0.17, browThickness: 0.005, lashThickness: 0.0082, noseHeight: -0.056, noseLength: 0.0085, mouthHeight: -0.0885, mouthWidth: 0.044, mouthCurve: 0.001, shineSize: 0.7 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'fire', weapon: 'sword', gender: 'male' });
export const params = { ...FACE_PRESETS.male, ...appearance.face, ...FACE };

const { bones, names } = createSkeleton({ shoulder: 0 });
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
