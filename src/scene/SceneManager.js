import * as THREE from 'three';
import { CAMERA } from '../config/gameConfig.js';
import { Arena } from './Arena.js';
import { sceneLook } from './lookRegistry.js';
import { Lighting } from './Lighting.js';
import { DEFAULT_QUALITY, ResolutionScaler, qualityLimits } from './ResolutionScaler.js';

/** Renderer、場景與鏡頭的擁有者。解析度會依實際影格時間自動調整。 */
export class SceneManager {
  #stale = false; // 畫布大小變了，下一幀繪製前要重新調整

  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xe2ab9c, 36, 135);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 400);
    this.lighting = new Lighting(this.scene);
    this.arena = new Arena(this.scene, this.renderer);
    this.adaptive = true;
    this.look = sceneLook()?.(this) ?? null; // 新畫面試用；平常是空的
    this.setQuality(DEFAULT_QUALITY);
    // 網址列收合、進出全螢幕時畫布會變大小；觀察畫布本身，不必每幀去量
    new ResizeObserver(() => { this.#stale = true; }).observe(canvas);
    window.addEventListener('resize', this.resize);
  }

  /** 畫質選項：決定解析度範圍與陰影細緻度，立即生效 */
  setQuality(id) {
    const limits = qualityLimits(id, { density: window.devicePixelRatio || 1, coarse: window.matchMedia('(pointer: coarse)').matches });
    this.quality = id;
    this.scaler = new ResolutionScaler(limits);
    this.ratio = limits.start;
    this.lighting.setShadowSize(limits.shadow);
    this.resize();
  }

  /** 以畫布在頁面上的實際大小為準；手機網址列收合時，視窗高度與畫布高度可能不同，用錯會被拉伸變糊 */
  resize = () => {
    const { canvas } = this;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    this.#stale = false;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
  };

  /** 開戰前先把場上所有材質（含還沒出現的特效）交給驅動程式編譯，避免第一次放招時停頓 */
  prepare() {
    this.renderer.compile(this.scene, this.camera);
    this.scaler.settle(2);
  }

  /** 試煉各區的場景；null 為雲上神殿。只換畫面，場地與碰撞不變。舊畫面（?art=old）沒有分區 */
  setRegion(id = null) {
    this.look?.setRegion(id);
  }

  /** @param {number} delta 真實影格時間 */
  render(delta, focus) {
    // 先調整大小再繪製：改變大小會清空畫布，順序反過來會閃一幀空白
    if (this.adaptive && this.scaler.push(delta)) {
      this.ratio = this.scaler.ratio;
      this.resize();
    } else if (this.#stale) this.resize();
    this.lighting.follow(focus);
    this.renderer.render(this.scene, this.camera);
    this.look?.finish();
  }
}
