// 舊角色回歸比對用：72 名角色各拍兩張（一般、受擊閃白），回傳像素
import * as THREE from 'three';
import { Lighting } from '../../src/scene/Lighting.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
const S = 360, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(S, S); r.shadowMap.enabled = true; r.setClearColor(0x8a90a0); document.body.append(r.domElement);
const scene = new THREE.Scene(); new Lighting(scene).follow(new THREE.Vector3()); const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(1.6, 1.7, 4.2); cam.lookAt(0, 0.95, 0);
window.names = allChoices().map((c) => createCharacterConfig(c).name ?? `${c.element}-${c.weapon}-${c.gender}`);
window.shot = (i, flash) => {
  const c = allChoices()[i], m = createCharacterModel(createCharacterConfig(c).appearance, c.weapon); scene.add(m.group);
  const seen = new Set(); m.group.traverse((o) => { if (o.material) for (const x of [o.material].flat()) { seen.add(x); if (x.userData.flash) x.userData.flash.value = flash; } });
  r.render(scene, cam); const gl = r.getContext(), px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); scene.remove(m.group); m.dispose?.();
  let s = ''; for (let k = 0; k < px.length; k += 32768) s += String.fromCharCode(...px.subarray(k, k + 32768)); return btoa(s);
};
window.ready = true;
