// 檢查用畫面：正式版模型套上遊戲的卡通材質與描邊；正交或透視
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Lighting } from '../../src/scene/Lighting.js';
import { SHADE, createToonMaterial, createOutlineMaterial } from '../../src/models/toonMaterials.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
const q = new URLSearchParams(location.search), W = +q.get('w'), H = +q.get('h');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.shadowMap.enabled = !!q.get('shadow'); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), light = new Lighting(scene), root = new THREE.Group(); scene.add(root);
if (q.get('model') === 'old') { const [element, weapon, gender] = (q.get('who') ?? 'fire_sword_male').split('_'); root.add(createCharacterModel(createCharacterConfig({ element, weapon, gender }).appearance, weapon).group); }
else {
  const load = (name) => new GLTFLoader().loadAsync(`/art_preview/${name}.glb`), gltf = await load(q.get('glb') ?? 'blockout');
  if (q.get('hold')) for (const x of q.get('hold') === '2' ? [-0.18, 0.18] : [-0.18]) { const s = (await load('sword')).scene; s.position.set(x, 0.815, 0); gltf.scene.add(s); } // hold=2：雙手各一把
  const plainLook = q.get('plain'), flash = +(q.get('flash') ?? 0); // plain=1：不用分區，看貼圖原樣
  const mask = plainLook || q.get('mask') === 'none' ? null : await new THREE.TextureLoader().loadAsync(`/art_preview/${q.get('mask') ?? 'alder_mask.png'}`); if (mask) { mask.flipY = false; mask.anisotropy = 4; }
  const inks = { body: [], face: [], hair: [] }, INK = q.get('ink') ? parseInt(q.get('ink'), 16) : 0x2c1218;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'shadow' || (o.name === 'sword' && q.get('glb') !== 'sword')) { o.visible = false; return; } // 正式檔裡的陰影用簡化網格、沒放到手上的劍，不顯示
    const g = o.geometry; const map = o.material.map, face = /^face/.test(o.name) || o.name === '額頭', skin = face || o.name === '頸'; const tint = !map && g.getAttribute('_tint');
    if (tint) g.setAttribute('color', tint);
    if (map) map.anisotropy = 4;
    const c = o.material.color; o.material = q.get('wire') ? new THREE.MeshBasicMaterial({ color: 0x30303a, wireframe: true }) : createToonMaterial({ shading: (plainLook || q.get('mask') === 'none') && skin ? 'face' : 'body', rimStrength: skin ? 0 : 0.09, vertexColors: !!tint, map, color: tint || map ? 0xffffff : c, ...(map && !plainLook ? (/身體/.test(o.material.name) ? { mask } : { zones: true }) : {}) });
    g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(skin ? SHADE.skin : /髮|頭皮/.test(o.name) ? SHADE.hair : 0), 1)); if (o.material.userData.flash) o.material.userData.flash.value = flash;
    if (/薄紗/.test(o.material.name) || /披帶[LR]|^veil|^雨披$/.test(o.name)) { Object.assign(o.material, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }); return; } // 薄紗不描邊
    if ((face && !/skin|ear/.test(o.name)) || o.name === '頭皮') return;
    const plain = new THREE.BufferGeometry(); plain.setAttribute('position', g.getAttribute('position').clone()); plain.setIndex(g.index.clone()); plain.applyMatrix4(o.matrixWorld);
    const m = mergeVertices(plain, 1e-5); m.computeVertexNormals(); inks[face ? 'face' : q.get('hairink') && /^髮_/.test(o.name) ? 'hair' : 'body'].push(m);
  });
  root.add(gltf.scene);
  if (!q.get('wire')) for (const [k, list] of Object.entries(inks)) if (list.length) root.add(new THREE.Mesh(mergeGeometries(list), createOutlineMaterial(k === 'face' ? 0x7a3a30 : k === 'hair' ? parseInt(q.get('hairink'), 16) : INK, { scale: 0.0042, min: k === 'face' ? 0.0014 : k === 'hair' ? 0.0015 : 0.0021, max: 0.0075 })));
}
window.view = (deg, cx, cy, height, up = 0, dist = 0) => {
  const a = deg * Math.PI / 180, h = height / 2, w = h * W / H; let cam;
  const dir = new THREE.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));
  if (dist) cam = new THREE.PerspectiveCamera(2 * Math.atan(h / dist) * 180 / Math.PI, W / H, 0.1, 60); else cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 40);
  cam.position.copy(dir).multiplyScalar(dist || 8).add(new THREE.Vector3(0, cy, 0)); cam.lookAt(0, cy, 0); cam.translateX(cx);
  light.sun.position.set(Math.sin(a + 0.6) * 9, 11, Math.cos(a + 0.6) * 9); light.sun.target.position.set(0, 0, 0); renderer.render(scene, cam); return renderer.domElement.toDataURL();
};
window.pick = (deg, cx, cy, height, u, v) => { window.view(deg, cx, cy, height); const a = deg * Math.PI / 180, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), o = d.clone().multiplyScalar(8).add(new THREE.Vector3(0, cy, 0)).addScaledVector(side, cx + (u - 0.5) * height * W / H).add(new THREE.Vector3(0, (0.5 - v) * height, 0)), r = new THREE.Raycaster(o, d.negate()); return r.intersectObject(root, true).slice(0, 8).map((h) => `${h.object.name || 'ink:' + h.object.material.type} side${h.object.material.side} ${h.distance.toFixed(4)} n${h.face.normal.toArray().map((q) => q.toFixed(1))}`); }; // 查某個像素由前到後是哪些部位
window.ready = true;
