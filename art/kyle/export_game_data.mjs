// 由遊戲原始碼輸出凱爾的骨架（共用 25 根加圍巾 8 根）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { KYLE_BONES } from '../../src/models/designs/kyleBones.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 熱血青年：圓而有神的大眼、眉尾微揚、嘴角帶笑；臉比伊森短
export const FACE = { faceWidth: 0.1075, jawWidth: 1.04, chinLength: 0.139, eyeWidth: 0.0590, eyeOpen: 0.0350, eyeScale: 1.0, eyeSpacing: 0.1010, eyeHeight: -0.0235, eyeTilt: 0.07, irisSize: 1.0, browHeight: 0.0365, browTilt: 0.14, browThickness: 0.0082, lashThickness: 0.0088, noseHeight: -0.060, noseLength: 0.0080, mouthHeight: -0.0900, mouthWidth: 0.036, mouthCurve: 0.0042, shineSize: 0.9 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'wind', weapon: 'sword', gender: 'male' });
const params = { ...FACE_PRESETS.male, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: KYLE_BONES });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
