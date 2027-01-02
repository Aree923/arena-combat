import * as THREE from 'three';
import { NOISE } from './elementShaders.js';

const PLAIN = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** 每一份各有兩個數字（例如熱度與透明度），讀自 state 屬性 */
const INSTANCED = 'attribute vec2 state; varying vec2 vUv; varying vec2 vState; void main(){ vUv=uv; vState=state; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }';

/** 大招場景用的材質：半透明、不寫深度，顏色照遊戲的色彩空間輸出 */
export function stageMaterial(fragment, uniforms, { vertexShader = PLAIN, state, varyings = '', ...more } = {}) {
  const declare = Object.entries(uniforms).map(([name, { value }]) => `uniform ${value.isColor ? 'vec3' : 'float'} ${name};`).join(' ');
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, fade: { value: 0 }, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: state ? INSTANCED : vertexShader,
    fragmentShader: `varying vec2 vUv; ${state ? 'varying vec2 vState;' : ''} ${varyings} uniform float time; uniform float fade; ${declare} ${NOISE}
      void main(){ ${fragment}
        #include <colorspace_fragment>
      }`,
    ...more,
  });
}
export const tint = (hex) => ({ value: new THREE.Color(hex) });

/**
 * 一名角色的大招場景。共用的部分在這裡：找出自己的區域與落點、算出第幾擊、管理物件的釋放。
 * 子類別只管畫面：onFall（落點出現）、onLand（落下的瞬間）、draw（每幀）。只讀取模擬狀態，不影響判定。
 * 一個大招有：起手（attack）、持續的區域（zone）、一記記落點（strikes）、最後一擊（finale）。
 * 準則見 art/ULTIMATES.md
 */
export class UltimateStage {
  #falling = new Map();
  #attack = null;

  /** @param {{ultimate:string, beat:string, finale?:string}} ids 大招、每一記落點、最後一擊的招式編號 */
  constructor(scene, view, hazards, tools, ids) {
    Object.assign(this, { scene, view, hazards, ids, ...tools });
    this.owner = view.character;
    this.time = 0;
    this.beats = 0; // 這次大招已經落下幾記
    this.objects = [];
  }

  add(geometry, material, { order = 2, count } = {}) {
    const mesh = count ? new THREE.InstancedMesh(geometry, material, count) : new THREE.Mesh(geometry, material);
    Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: order });
    this.objects.push(mesh);
    this.scene.add(mesh);
    return mesh;
  }

  onCast() {}
  onFall() {}
  onLand() {}
  draw() {}

  update(dt, camera) {
    this.time += dt;
    const { owner, ids, hazards } = this;
    const attack = owner.attack?.def.id === ids.ultimate ? owner.attack : null;
    if (attack && attack !== this.#attack) { this.beats = 0; this.#falling.clear(); this.onCast(attack); }
    this.#attack = attack;
    const own = hazards.strikes.filter((s) => s.owner === owner && (s.def.id === ids.beat || s.def.id === ids.finale));
    for (const [strike, index] of this.#falling) {
      if (own.includes(strike)) continue;
      this.#falling.delete(strike);
      if (owner.isAlive) this.onLand(strike, index);
    }
    for (const strike of own) if (!this.#falling.has(strike)) { this.#falling.set(strike, this.beats); this.onFall(strike, this.beats++); }
    const zone = hazards.zones.find((z) => z.owner === owner && z.def.id === ids.ultimate);
    if (camera) this.draw(dt, { attack, zone, falling: this.#falling, camera });
  }

  dispose() {
    for (const mesh of this.objects) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose?.();
    }
  }
}

/** 面向鏡頭的蓄力光 */
export function glowMesh(stage, color, light) {
  const mesh = stage.add(new THREE.PlaneGeometry(2, 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x);
    float halo=pow(max(0.,1.-r),2.4), ray=pow(abs(cos(a*3.+time*1.4)),18.)*pow(max(0.,1.-r),1.5)*.7;
    gl_FragColor=vec4(mix(color,light,smoothstep(.5,.05,r))*(halo+ray)*fade,1.);`, { color: tint(color), light: tint(light) }, { blending: THREE.AdditiveBlending }), { order: 4 });
  /** power 0 時收起來 */
  mesh.userData.show = (power, camera, size = 0.55 + power * 0.5) => {
    mesh.visible = power > 0.01;
    if (!mesh.visible) return;
    mesh.quaternion.copy(camera.quaternion);
    mesh.scale.setScalar(size);
    mesh.material.uniforms.fade.value = power;
    mesh.material.uniforms.time.value = stage.time;
  };
  return mesh;
}

/**
 * 從地面衝起的一圈牆（火舌或水冠）。只畫離鏡頭較遠的那一半，永遠在人的後面，不會擋住人。
 * @param {string} shape GLSL：由 x（繞一圈 0～1）、phase（0～1）算出這裡的高度 h（0～1）
 */
export function wallMesh(stage, shape, color, light) {
  const geometry = new THREE.CylinderGeometry(1.12, 1, 1, 48, 1, true).translate(0, 0.5, 0);
  const mesh = stage.add(geometry, stageMaterial(`float x=vUv.x, y=vUv.y; float h; ${shape}
    float e=h-y; if(e<0.) discard;
    vec3 c=mix(light,color,smoothstep(.0,.75,y/max(h,.01))); c=mix(c,light,step(e,.035)); // 底部亮、往上變深，輪廓一道亮邊
    gl_FragColor=vec4(c,(.35+.6*step(e,.05)+.35*(1.-y))*fade);`, { phase: { value: 0 }, color: tint(color), light: tint(light) }, { side: THREE.BackSide }), { order: 1 });
  let life = 0, max = 1;
  mesh.userData.burst = ({ x, z }, radius, height, seconds) => { mesh.position.set(x, 0.02, z); mesh.scale.set(radius, height, radius); life = max = seconds; };
  mesh.userData.tick = (dt) => {
    life = Math.max(0, life - dt);
    mesh.visible = life > 0;
    const { uniforms } = mesh.material;
    uniforms.phase.value = 1 - life / max;
    uniforms.fade.value = Math.min(1, (life / max) * 2.5);
    uniforms.time.value = stage.time;
  };
  return mesh;
}
