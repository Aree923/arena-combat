import fs from 'fs'; import { faceGeometry, facePalette } from '../arena-combat/src/face/faceMesh.js'; import { FACE_PRESETS, HEAD_BONE_Y } from '../arena-combat/src/face/faceParams.js'; import { LISE_FACE, LISE_LOOK } from './lise_face.js';
const g = faceGeometry({ ...FACE_PRESETS.female, ...LISE_FACE }, facePalette(LISE_LOOK), { expressions: true });
const rows = (a) => Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)].map((v) => +v.toFixed(7)));
fs.writeFileSync('face.json', JSON.stringify({ headY: HEAD_BONE_Y, position: rows(g.attributes.position), normal: rows(g.attributes.normal), color: rows(g.attributes.color), index: [...g.index.array], morphs: Object.fromEntries(g.morphAttributes.position.map((m) => [m.name, rows(m)])) }));
