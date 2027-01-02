// 由遊戲原始碼輸出艾莎的骨架（共用 25 根加長髮 4 根、水晶石 6 根、弓 4 根）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { ELSA_BONES } from '../../src/models/designs/elsaBones.js';
import { BOW_BONES } from '../../src/animation/bowBones.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 眼睛略細、眼尾微揚、眉毛平直、嘴角平：冷靜挑剔的工匠
export const FACE = { faceWidth: 0.1030, jawWidth: 0.92, chinLength: 0.141, eyeWidth: 0.0605, eyeOpen: 0.0420, eyeScale: 0.98, eyeSpacing: 0.1020, eyeHeight: -0.0235, eyeTilt: 0.075, irisSize: 0.94, browHeight: 0.0325, browTilt: 0.01, browThickness: 0.0040, lashThickness: 0.0100, noseHeight: -0.058, noseLength: 0.0074, mouthHeight: -0.0880, mouthWidth: 0.029, mouthCurve: 0.0008, shineSize: 0.9 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'water', weapon: 'bow', gender: 'female' });
const params = { ...FACE_PRESETS.female, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: [...ELSA_BONES, ...BOW_BONES] });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
