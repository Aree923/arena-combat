// 模型檢視頁（開發用）：?id=fire_sword_male&model=old|new&view=front|quarter|side|back|face|hair&pose=idle|run|attack
import * as THREE from 'three';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Lighting } from '../../src/scene/Lighting.js';
import { createCharacterModel } from '../../src/models/characterModel.js';

const q = new URLSearchParams(location.search);
const get = (k, d) => q.get(k) ?? d;
const [w, h] = get('size', '700x1000').split('x').map(Number);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(+get('ratio', 2));
renderer.setSize(w, h);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcdb9c4);
const light = new Lighting(scene);
// 與選角畫面相近的受光方向：光從角色左前上方來
const [id] = [get('id', 'fire_sword_male')];
const [element, weapon, gender] = id.split('_');
const config = createCharacterConfig({ element, weapon, gender });
const make = get('model', 'old') === 'new' ? (await import('./remastered.js')).createRemasteredModel : createCharacterModel;
const model = await make(config.appearance, weapon);
scene.add(model.group);
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshToonMaterial({ color: 0xbfa9a6 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const VIEWS = {
  front: [0.12, 1.02, 3.4, 0.98], quarter: [0.7, 1.1, 3.4, 0.98], side: [1.57, 1.02, 3.4, 0.98], back: [3.3, 1.2, 3.4, 0.98], backq: [2.5, 1.3, 3.4, 0.98],
  face: [0.35, 1.66, 0.95, 1.6], facefront: [0, 1.62, 0.95, 1.6], faceside: [1.4, 1.62, 0.95, 1.6], hair: [2.7, 1.75, 1.05, 1.62], chest: [0.35, 1.3, 1.3, 1.2], legs: [0.5, 0.6, 1.5, 0.42], hand: [-1.1, 0.95, 0.8, 0.86],
};
const camera = new THREE.PerspectiveCamera(32, w / h, 0.05, 60);
const pose = get('pose', 'relax');
const b = model.bones;
if (pose === 'relax') { b.armL.rotation.z = 0.2; b.armR.rotation.z = -0.24; b.foreL.rotation.x = -0.25; b.foreR.rotation.x = -0.4; b.thighL.rotation.z = 0.05; b.thighR.rotation.z = -0.06; }
if (pose === 'act') { b.armR.rotation.set(-1.7, 0, -0.5); b.foreR.rotation.x = -0.7; b.armL.rotation.set(0.6, 0, 0.6); b.foreL.rotation.x = -0.9; b.thighL.rotation.x = -0.9; b.shinL.rotation.x = 1.1; b.thighR.rotation.x = 0.45; b.shinR.rotation.x = 0.35; b.chest.rotation.y = 0.35; b.spine.rotation.x = 0.12; b.head.rotation.y = -0.25; }
light.follow(model.group.position);
light.sun.position.set(...get('sun', '4,14,9').split(',').map(Number));
window.shot = (name) => {
  const [az, y, d, ty] = VIEWS[name];
  camera.position.set(Math.sin(az) * d, y, Math.cos(az) * d);
  camera.lookAt(0, ty, 0);
  renderer.render(scene, camera);
  return renderer.info.render.triangles;
};
window.shot(get('view', 'front'));
window.ready = true;
