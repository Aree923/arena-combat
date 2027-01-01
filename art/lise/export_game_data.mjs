// 由遊戲原始碼輸出莉絲的骨架（共用 25 根加 10 根飄動骨）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { LISE } from '../../src/models/designs/lise.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 杏眼、眼尾微揚、小鼻小嘴、下巴短而圓；和阿爾同一套比例，但眼睛較大、眉毛較細
export const FACE = { faceWidth: 0.108, jawWidth: 0.95, chinLength: 0.1375, eyeWidth: 0.0615, eyeOpen: 0.0445, eyeScale: 0.99, eyeSpacing: 0.1025, eyeHeight: -0.0235, eyeTilt: 0.17, irisSize: 1.0, browHeight: 0.0415, browTilt: 0.03, browThickness: 0.0038, lashThickness: 0.0098, noseHeight: -0.058, noseLength: 0.0068, mouthHeight: -0.0875, mouthWidth: 0.031, mouthCurve: 0.0046, shineSize: 0.95 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'wind', weapon: 'daggers', gender: 'female' });
const params = { ...FACE_PRESETS.female, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: LISE.extraBones ?? LISE.bones });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
