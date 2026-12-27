import * as THREE from 'three';
import { IMPACT_FORMS, IMPACT_FRAGMENT } from './elementShaders.js';
import { MODE } from './elementStyles.js';

const COUNT = 10;
const VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** 命中與落點的圖形：固定數量的方片，圖案由元素決定。mode 0 是不屬於元素的共用提示圈。 */
export class ImpactMarks {
  #next = 0;

  constructor(scene) {
    const shape = new THREE.PlaneGeometry(2, 2);
    this.marks = Array.from({ length: COUNT }, () => {
      const material = new THREE.ShaderMaterial({
        uniforms: { mode: { value: 0 }, form: { value: 0 }, phase: { value: 0 }, seed: { value: 0 }, flat_: { value: 0 }, size: { value: 1 }, color: { value: new THREE.Color() }, light: { value: new THREE.Color() } },
        vertexShader: VERTEX, fragmentShader: IMPACT_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shape, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      mesh.userData.life = 0;
      scene.add(mesh);
      return mesh;
    });
  }

  /** @param {{element?:string, color:number, light?:number, flat?:boolean, form?:string, size?:number, life?:number}} o */
  show(position, { element = 'none', color, light = color, flat = false, form = 'round', size = 1, life = 0.25 }) {
    const mesh = this.marks[this.#next];
    this.#next = (this.#next + 1) % COUNT;
    const { uniforms } = mesh.material;
    mesh.position.copy(position);
    mesh.scale.setScalar(size);
    mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    uniforms.mode.value = MODE[element];
    uniforms.form.value = IMPACT_FORMS.indexOf(form);
    uniforms.seed.value = Math.random();
    uniforms.flat_.value = flat ? 1 : 0;
    uniforms.size.value = size;
    uniforms.color.value.set(color);
    uniforms.light.value.set(light);
    Object.assign(mesh.userData, { life, max: life, flat });
  }

  update(dt, camera) {
    for (const mesh of this.marks) {
      const d = mesh.userData;
      mesh.visible = d.life > 0;
      if (!mesh.visible) continue;
      mesh.material.uniforms.phase.value = 1 - d.life / d.max;
      d.life -= dt;
      if (!d.flat) mesh.quaternion.copy(camera.quaternion);
    }
  }

  dispose() {
    for (const mesh of this.marks) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    this.marks[0].geometry.dispose();
  }
}
