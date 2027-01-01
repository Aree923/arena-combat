// 由遊戲原始碼輸出娜塔的骨架（共用 25 根加雙馬尾 8 根）與臉。node export_game_data.mjs <輸出.json>
import fs from 'node:fs';
import * as THREE from 'three';
import { createSkeleton } from '../../src/models/skeleton.js';
import { NATA_BONES } from '../../src/models/designs/nataBones.js';
import { generateFace } from '../../src/face/faceGenerator.js';
import { FACE_CENTER, FACE_PRESETS } from '../../src/face/faceParams.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

// 慵懶：眼皮半垂、眼尾微微下垂、眉毛平而放鬆、嘴角只帶一點笑
export const FACE = { faceWidth: 0.1045, jawWidth: 0.93, chinLength: 0.138, eyeWidth: 0.0610, eyeOpen: 0.0335, eyeScale: 1.0, eyeSpacing: 0.1020, eyeHeight: -0.0245, eyeTilt: -0.07, irisSize: 1.02, browHeight: 0.0370, browTilt: -0.05, browThickness: 0.0042, lashThickness: 0.0100, noseHeight: -0.058, noseLength: 0.0068, mouthHeight: -0.0880, mouthWidth: 0.029, mouthCurve: 0.0030, shineSize: 0.9 };
if (process.env.FACE) Object.assign(FACE, JSON.parse(process.env.FACE));
const { appearance } = createCharacterConfig({ element: 'water', weapon: 'greatsword', gender: 'female' });
const params = { ...FACE_PRESETS.female, ...appearance.face, ...FACE };
const { bones, names } = createSkeleton({ shoulder: 0, extra: NATA_BONES });
const palette = facePalette(appearance), c = new THREE.Color();
fs.writeFileSync(process.argv[2], JSON.stringify({
  params,
  bones: names.map((name) => ({ name, parent: bones[name].parent?.name || null, at: bones[name].getWorldPosition(new THREE.Vector3()).toArray() })),
  center: [FACE_CENTER.x, FACE_CENTER.y, FACE_CENTER.z],
  face: generateFace(params).map((p) => ({ name: p.name, position: p.position, normal: p.normal, quads: p.quads, color: p.tint.map((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()) })),
}));
console.log(`骨骼 ${names.length}`);
