// 由遊戲原始碼輸出伊森的骨架（共用 25 根、6 根飄動骨、4 根弓骨）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { ETHAN } from '../../src/models/designs/ethan.js';
import { BOW_BONES } from '../../src/animation/bowBones.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 冷靜的獵人：細長眼、眼尾微揚、平直薄唇、臉型比阿爾窄
export const FACE = { faceWidth: 0.107, jawWidth: 1.07, chinLength: 0.145, eyeWidth: 0.0565, eyeOpen: 0.031, eyeScale: 0.97, eyeSpacing: 0.1, eyeHeight: -0.0225, eyeTilt: 0.13, irisSize: 0.96, browHeight: 0.0305, browTilt: 0.15, browThickness: 0.0072, lashThickness: 0.0084, noseHeight: -0.061, noseLength: 0.0085, mouthHeight: -0.0925, mouthWidth: 0.034, mouthCurve: -0.0004, shineSize: 0.8 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'thunder', weapon: 'bow', gender: 'male' });
const params = { ...FACE_PRESETS.male, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: [...ETHAN.bones, ...BOW_BONES] });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
