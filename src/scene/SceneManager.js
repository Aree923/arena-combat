import * as THREE from 'three';
import { CAMERA } from '../config/gameConfig.js';
import { Arena } from './Arena.js';
import { Lighting } from './Lighting.js';

const SLOW_FRAME = 1 / 48;
const FAST_FRAME = 1 / 58;

/** Renderer、場景與鏡頭的擁有者。解析度會依實際影格時間自動調整。 */
export class SceneManager {
  #average = 1 / 60;
  #cooldown = 2;

  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xe2ab9c, 36, 135);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 400);
    this.lighting = new Lighting(this.scene);
    this.arena = new Arena(this.scene, this.renderer);
    // 手機螢幕密度高但顯示晶片較弱，上限低一些，畫面仍清楚
    this.maxRatio = Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
    this.ratio = this.maxRatio;
    this.adaptive = true;
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
  };

  /** @param {number} delta 真實影格時間 */
  /** 開戰前先把場上所有材質（含還沒出現的特效）交給驅動程式編譯，避免第一次放招時停頓 */
  prepare() {
    this.renderer.compile(this.scene, this.camera);
  }

  render(delta, focus) {
    this.lighting.follow(focus);
    this.renderer.render(this.scene, this.camera);
    if (this.adaptive) this.#adaptResolution(delta);
  }

  #adaptResolution(delta) {
    if (delta <= 0 || delta > 0.25) return; // 忽略切換分頁造成的停頓
    this.#average += (delta - this.#average) * 0.05;
    this.#cooldown -= delta;
    if (this.#cooldown > 0) return;
    let next = this.ratio;
    if (this.#average > SLOW_FRAME) next = Math.max(0.6, this.ratio * 0.85);
    else if (this.#average < FAST_FRAME) next = Math.min(this.maxRatio, this.ratio * 1.1);
    if (Math.abs(next - this.ratio) > 0.01) {
      this.ratio = next;
      this.resize();
    }
    this.#cooldown = 2;
  }
}
