// 由遊戲原始碼輸出艾莉絲的骨架（共用骨頭加長髮 3 根、銀帶 3 根）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { ALICE_BONES } from '../../src/models/designs/aliceBones.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 平靜、話少：眼睛半垂、眉毛平、嘴角不動
export const FACE = { faceWidth: 0.1045, jawWidth: 0.97, chinLength: 0.139, eyeWidth: 0.0625, eyeOpen: 0.0455, eyeScale: 1.02, eyeSpacing: 0.1020, eyeHeight: -0.0265, eyeTilt: 0.07, irisSize: 0.97, browHeight: 0.0350, browTilt: -0.02, browThickness: 0.0040, lashThickness: 0.0098, noseHeight: -0.058, noseLength: 0.0070, mouthHeight: -0.0880, mouthWidth: 0.029, mouthCurve: 0.0006, shineSize: 0.80 };
const { appearance } = createCharacterConfig({ element: 'physical', weapon: 'sword', gender: 'female' });
const params = { ...FACE_PRESETS.female, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: ALICE_BONES });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
