// 參考圖用：正交投影，不屬於遊戲
import * as THREE from 'three';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Lighting } from '../../src/scene/Lighting.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { createRemasteredModel } from './remastered.js';
const q = new URLSearchParams(location.search);
const W = +q.get('w'), H = +q.get('h');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.append(renderer.domElement);
const scene = new THREE.Scene(); const light = new Lighting(scene);
const config = createCharacterConfig({ element: 'fire', weapon: 'sword', gender: 'male' });
const face = q.get('face') ? JSON.parse(q.get('face')) : {};
const model = q.get('model') === 'new' ? await createRemasteredModel() : createCharacterModel({ ...config.appearance, face: { ...config.appearance.face, ...face } }, 'sword');
model.group.scale.setScalar(1); scene.add(model.group);
if (q.get('noweapon')) Object.values(model.weapons).forEach((w) => w.removeFromParent());
if (q.get('zones')) {
  const m = model.group.children.find((o) => o.isSkinnedMesh).material; const ilm = m.onBeforeCompile && await createImageBitmap(await (await fetch('/tmp_ilm.png')).blob());
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(ilm, 0, 0, 2048, 2048); const d = x.getImageData(0, 0, 2048, 2048), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const px = (i / 4) % 2048, py = Math.floor(i / 4 / 2048), g = a[i + 1], b = a[i + 2]; const hair = px >= 706 && px < 1060 && py < 432; const k = hair ? [214, 64, 120] : b > 215 ? [255, 120, 20] : g > 140 ? [240, 190, 50] : b > 90 && b < 170 ? [246, 196, 170] : g > 18 ? [132, 92, 66] : [92, 104, 150]; a.set(k, i); }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  const flat = new THREE.MeshToonMaterial({ map: t }); model.group.traverse((o) => { if (o.isMesh) { if (o.material.side === THREE.BackSide) o.visible = false; else o.material = flat; } });
}
window.info = () => Object.fromEntries(Object.entries(model.bones).map(([k, b]) => [k, [b.getWorldPosition(new THREE.Vector3()).toArray(), b.parent?.name ?? '']]));
window.view = (deg, cx, cy, height, sx = 0) => { const a = deg * Math.PI / 180, h = height / 2, w = h * W / H; const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 40);
  const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); cam.position.copy(dir).multiplyScalar(8).add(new THREE.Vector3(0, cy, 0)); cam.lookAt(0, cy, 0); cam.translateX(cx);
  const l = new THREE.Vector3(Math.sin(a + 0.55) * 9, 12, Math.cos(a + 0.55) * 9); light.sun.position.copy(l); light.sun.target.position.set(0, 0, 0); renderer.render(scene, cam); return renderer.domElement.toDataURL(); };
window.ready = true;
