import * as THREE from 'three';

const SUN_OFFSET = new THREE.Vector3(9, 14, -7);
const SHADOW_EXTENT = 9;

/** 單一平行光加半球光；陰影範圍跟隨戰鬥中心以節省解析度。 */
export class Lighting {
  constructor(scene) {
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    const { camera } = this.sun.shadow;
    camera.left = camera.bottom = -SHADOW_EXTENT;
    camera.right = camera.top = SHADOW_EXTENT;
    camera.near = 1;
    camera.far = 40;
    this.sky = new THREE.HemisphereLight(0xc9d6ff, 0xd9a58c, 1.5);
    scene.add(this.sun, this.sun.target, this.sky);
  }

  /** 陰影貼圖的邊長；手機用小一點的，把運算留給畫面解析度 */
  setShadowSize(size) {
    this.sun.shadow.mapSize.set(size, size); // 下一幀 Three.js 會依新大小重建
  }

  follow(focus) {
    // 對齊格點，避免陰影邊緣隨鏡頭移動閃爍
    const snap = (v) => Math.round(v * 8) / 8;
    this.sun.target.position.set(snap(focus.x), 0, snap(focus.z));
    this.sun.position.copy(this.sun.target.position).add(SUN_OFFSET);
  }
}
