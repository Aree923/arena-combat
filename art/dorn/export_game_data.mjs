// 由遊戲原始碼輸出多恩的骨架（共用 25 根，肩膀加寬 0.05）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { DORN } from '../../src/models/designs/dorn.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 成熟、沉穩：方下顎、窄眼、粗而平的眉毛
export const FACE = { faceWidth: 0.113, jawWidth: 1.16, chinLength: 0.149, eyeWidth: 0.055, eyeOpen: 0.033, eyeScale: 0.96, eyeSpacing: 0.101, eyeHeight: -0.021, eyeTilt: 0.05, irisSize: 0.94, browHeight: 0.031, browTilt: 0.13, browThickness: 0.0086, lashThickness: 0.0074, noseHeight: -0.064, noseLength: 0.0098, mouthHeight: -0.097, mouthWidth: 0.041, mouthCurve: -0.0012, shineSize: 0.7 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'earth', weapon: 'greatsword', gender: 'male' });
const params = { ...FACE_PRESETS.male, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: DORN.shoulder });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
