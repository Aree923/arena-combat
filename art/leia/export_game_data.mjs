// 由遊戲原始碼輸出蕾雅的骨架（共用 25 根加長髮 3 根、單辮 2 根、戰斧 1 根）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { AXE_BONES } from '../../src/animation/axeRig.js';
import { LEIA } from '../../src/models/designs/leia.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 眼尾上揚、眉毛有力、嘴角帶笑：膽子大、越打越興奮
export const FACE = { faceWidth: 0.1045, jawWidth: 0.94, chinLength: 0.139, eyeWidth: 0.0600, eyeOpen: 0.0425, eyeScale: 0.98, eyeSpacing: 0.1020, eyeHeight: -0.0235, eyeTilt: 0.17, irisSize: 0.96, browHeight: 0.0345, browTilt: 0.20, browThickness: 0.0050, lashThickness: 0.0098, noseHeight: -0.058, noseLength: 0.0072, mouthHeight: -0.0880, mouthWidth: 0.035, mouthCurve: 0.0050, shineSize: 0.85 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'physical', weapon: 'axe', gender: 'female' });
const params = { ...FACE_PRESETS.female, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: [...LEIA.bones, ...AXE_BONES] });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
