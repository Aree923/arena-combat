// 莉絲整體展示：可以自己轉、放大的 3D 頁面。材質與描邊用遊戲同一套；模型以文字檔載入（那裡不能放 .glb）
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Lighting } from '../../../src/scene/Lighting.js';
import { SHADE, createToonMaterial, createOutlineMaterial } from '../../../src/models/toonMaterials.js';

const say = document.querySelector('#say'), stage = document.querySelector('#stage');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.append(renderer.domElement);
const scene = new THREE.Scene(), light = new Lighting(scene), root = new THREE.Group(), cam = new THREE.PerspectiveCamera(22, 1, 0.1, 60); scene.add(root);
const orbit = new OrbitControls(cam, renderer.domElement); Object.assign(orbit, { enableDamping: true, enablePan: false, minDistance: 1.0, maxDistance: 8, maxPolarAngle: 1.75, minPolarAngle: 0.5, autoRotate: !still, autoRotateSpeed: 1.6 });

const bytes = async (name) => { const r = await fetch(`./models/${name}.json`); if (!r.ok) throw new Error(`${name} ${r.status}`); const s = atob((await r.json()).map((x) => x.data).join('')); return Uint8Array.from(s, (c) => c.charCodeAt(0)).buffer; };
const model = async (name) => (await new GLTFLoader().parseAsync(await bytes(name), '')).scene;

function dress(group, mask) {
  const inks = { face: [], hair: [], body: [] }; group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, map = o.material.map, face = /^face/.test(o.name) || o.name === '額頭', skin = face || o.name === '頸', tint = !map && g.getAttribute('_tint'), name = o.material.name;
    if (tint) g.setAttribute('color', tint);
    if (map) map.anisotropy = 4;
    o.material = createToonMaterial({ shading: 'body', rimStrength: skin ? 0 : 0.09, vertexColors: !!tint, map, color: tint || map ? 0xffffff : o.material.color, ...(map ? (/身體/.test(name) ? { mask } : { zones: true }) : {}) });
    g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(skin ? SHADE.skin : /髮|頭皮/.test(o.name) ? SHADE.hair : 0), 1));
    if (/薄紗/.test(name) || /披帶[LR]/.test(o.name)) { Object.assign(o.material, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }); return; }
    if ((face && !/skin|ear/.test(o.name)) || o.name === '頭皮') return;
    const p = new THREE.BufferGeometry(); p.setAttribute('position', g.getAttribute('position').clone()); p.setIndex(g.index.clone()); p.applyMatrix4(o.matrixWorld);
    const m = mergeVertices(p, 1e-5); m.computeVertexNormals(); inks[face ? 'face' : /^髮_/.test(o.name) ? 'hair' : 'body'].push(m);
  });
  root.add(group);
  for (const [k, color, min] of [['face', 0x7a3a30, 0.0014], ['hair', 0x2f7772, 0.0015], ['body', 0x17332f, 0.0021]]) root.add(new THREE.Mesh(mergeGeometries(inks[k]), createOutlineMaterial(color, { scale: 0.0042, min, max: 0.0075 })));
}

// 名稱：[水平角度, 高低角度, 看的高度, 要看到的高度]
const SHOTS = { front: [0, 0.03, 0.89, 1.95], q: [32, 0.06, 0.89, 1.95], side: [90, 0.03, 0.89, 1.95], back: [180, 0.05, 0.89, 1.95], face: [18, 0.02, 1.50, 0.52] };
let goal = null, width = 0, shot = 'q';
const place = ([deg, up, y, h]) => { const a = deg * Math.PI / 180, fit = Math.max(h, (h > 1 ? 1.35 : 0.45) / cam.aspect), d = fit / 2 / Math.tan(cam.fov * Math.PI / 360); return { at: new THREE.Vector3(0, y, 0), pos: new THREE.Vector3(Math.sin(a) * Math.cos(up) * d, y + Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d) }; };
const size = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h); if (w !== width) { width = w; const p = place(SHOTS[shot]); cam.position.copy(p.pos); orbit.target.copy(p.at); } };
const spin = document.querySelector('#spin'), mark = () => { spin.setAttribute('aria-pressed', orbit.autoRotate); spin.textContent = orbit.autoRotate ? '停止旋轉' : '自動旋轉'; };
spin.onclick = () => { orbit.autoRotate = !orbit.autoRotate; goal = null; mark(); };
const go = (k) => { shot = k; orbit.autoRotate = false; mark(); goal = place(SHOTS[k]); if (still) { cam.position.copy(goal.pos); orbit.target.copy(goal.at); goal = null; } };
for (const b of document.querySelectorAll('[data-shot]')) b.onclick = () => go(b.dataset.shot);
orbit.addEventListener('start', () => { goal = null; orbit.autoRotate = false; mark(); });

const draw = () => {
  if (goal) { // 繞著角色轉過去，不從身體中間穿過
    const k = 0.12, now = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target)), end = new THREE.Spherical().setFromVector3(goal.pos.clone().sub(goal.at)); let d = end.theta - now.theta; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    now.theta += d * k; now.phi += (end.phi - now.phi) * k; now.radius += (end.radius - now.radius) * k; orbit.target.lerp(goal.at, k); cam.position.setFromSpherical(now).add(orbit.target); if (Math.abs(d) < 0.002 && Math.abs(end.radius - now.radius) < 0.002) goal = null;
  }
  orbit.update(); const a = Math.atan2(cam.position.x, cam.position.z) + 0.6; light.sun.position.set(Math.sin(a) * 9, 11, Math.cos(a) * 9); light.sun.target.position.set(0, 0, 0); light.sun.target.updateMatrixWorld(); renderer.render(scene, cam);
};
try {
  const [body, dagger, mask] = await Promise.all([model('lise'), model('dagger'), new THREE.TextureLoader().loadAsync('./models/lise_mask.png')]);
  mask.flipY = false; mask.anisotropy = 4;
  for (const x of [-0.18, 0.18]) { const d = dagger.clone(true); d.traverse((o) => { if (o.isMesh) o.geometry = o.geometry.clone(); }); d.position.set(x, 0.815, 0); body.add(d); }
  dress(body, mask);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 64), new THREE.MeshBasicMaterial({ color: 0x7d4f4a, transparent: true, opacity: 0.28 })); disc.rotation.x = -Math.PI / 2; disc.position.y = -0.004; root.add(disc);
  new ResizeObserver(size).observe(stage); size(); mark(); say.hidden = true; renderer.setAnimationLoop(draw);
  window.lise = { ready: true, go, draw, shot: (deg, up, y, h) => { orbit.autoRotate = false; goal = null; const p = place([deg, up, y, h]); cam.position.copy(p.pos); orbit.target.copy(p.at); for (let i = 0; i < 40; i++) draw(); return renderer.domElement.toDataURL(); } };
} catch (e) { say.textContent = '模型沒有載入成功，請重新整理頁面。'; console.error(e); }
