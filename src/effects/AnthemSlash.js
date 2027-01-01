import * as THREE from 'three';
import { BladeSlash } from './BladeSlash.js';

const CRIMSON = 0xd01424;
const GOLD = 0xff9c48;
const SWING = 0.13; // 每一記重劈往下劈的時間，刀光只畫這一段
const BANNERS = 14;
const RADIUS = 5.4; // 戰旗排在外圈，不會站到兩人中間
const CALLS = [0.66, 0.84, 1.02]; // 高唱時傳開的聲浪（佔起手的比例）

/** 大招每一記重劈的刀光：時間、顏色與寬度。一記比一記寬 */
export const anthemBeats = (pounds) => pounds.map((hit, i) => ({ from: hit - SWING, span: SWING, color: CRIMSON, light: GOLD, tint: [0.62, 0.2, 0.3], slim: [0.62 + i * 0.14, 1], thick: 1.1 + i * 0.35, reach: 1.8 + i * 0.15 }));

/** 蕾雅專用的刀光：普攻沿用共用的白色刀光；大招改成紅金色，加上斧頭的蓄力光、地面的聲浪與外圈升起的戰旗。只有畫面，不影響判定 */
export class AnthemSlash extends BladeSlash {
  #m = new THREE.Matrix4();
  #v = new THREE.Vector3();
  #called = 0;
  #struck = 0;
  #last = null;
  #rise = 0;
  #flash = 0;
  #time = 0;

  constructor(scene, view, look, onSlam, onSkid, { mark } = {}) {
    super(scene, view, look, onSlam, onSkid);
    this.mark = mark;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { power: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color(CRIMSON) }, light: { value: new THREE.Color(GOLD) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; uniform float power; uniform float time; uniform vec3 color; uniform vec3 light;
        void main(){ float r=length(vUv), a=atan(vUv.y,vUv.x);
          float halo=pow(max(0.,1.-r),2.4), ray=pow(abs(cos(a*3.+time*1.4)),18.)*pow(max(0.,1.-r),1.5)*.7;
          gl_FragColor=vec4(mix(color,light,smoothstep(.5,.05,r))*(halo+ray)*power,1.); }`,
    }));
    this.glow.visible = false;
    this.glow.renderOrder = 4;
    this.banners = this.#createBanners();
    scene.add(this.glow, this.banners);
  }

  /** 戰旗：旗桿與旗面同一個網格，旗面隨風擺動；半透明，從地面升起 */
  #createBanners() {
    const pole = new THREE.BoxGeometry(0.045, 2.7, 0.045).translate(0, 1.35, 0);
    const cloth = new THREE.PlaneGeometry(0.85, 1.25, 7, 4).translate(0.45, 1.98, 0);
    const [position, uv, index] = [[], [], []];
    for (const [g, isCloth] of [[pole, false], [cloth, true]]) {
      const base = position.length / 3;
      position.push(...g.attributes.position.array);
      for (let i = 0; i < g.attributes.uv.count; i++) uv.push(isCloth ? g.attributes.uv.getX(i) : -1, g.attributes.uv.getY(i));
      index.push(...Array.from(g.index.array, (k) => k + base));
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, flash: { value: 0 }, fade: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; uniform float time;
        void main(){ vUv=uv; vec3 p=position; vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);
          if(uv.x>=0.) p.z+=sin(uv.x*5.-time*9.+o.x*3.)*.13*uv.x;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float flash; uniform float fade;
        void main(){ vec3 c=vec3(.16,.09,.11); float a=.95;
          if(vUv.x>=0.){ float cut=abs(vUv.x-.5)*.42; if(vUv.y<.22-cut) discard; // 燕尾
            float edge=min(min(vUv.x,1.-vUv.x)*1.1,min(1.-vUv.y,vUv.y-.22+cut)*1.4);
            vec2 q=vec2(vUv.x-.5,(vUv.y-.64)*1.45); float gem=abs(q.x)+abs(q.y)*.62;
            c=mix(vec3(.93,.72,.36),vec3(.62,.05,.09),smoothstep(.045,.06,edge)); c=mix(c,vec3(.97,.86,.62),(1.-smoothstep(.15,.17,gem))*smoothstep(.085,.10,gem)+(1.-smoothstep(.04,.055,gem))); a=.88; }
          gl_FragColor=vec4(c*(1.+flash*.8),a*fade);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, BANNERS);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  update(dt, view, camera) {
    super.update(dt, view, camera);
    const { attack } = view.character;
    const def = attack && this.beats?.(attack.def) ? attack.def : null;
    this.#time += dt;
    if (def && this.#last !== attack) { this.#last = attack; this.#called = 0; this.#struck = 0; this.center = view.position.clone(); }
    this.#flash = Math.max(0, this.#flash - dt * 4.5);
    this.#rise = Math.min(1, Math.max(0, this.#rise + (def ? dt * 1.9 : -dt * 3.2)));
    let power = 0;
    if (def) {
      const t = attack.elapsed;
      const hits = this.beats(def).map((b) => b.from + b.span);
      while (this.#called < CALLS.length && t >= def.windup * CALLS[this.#called]) this.#call(view, 1.5 + this.#called++ * 0.8);
      while (this.#struck < hits.length && t >= hits[this.#struck]) { this.#flash = 1; this.#call(view, 2.6 + this.#struck++ * 1.1); }
      const charge = Math.min(1, Math.max(0, (t - def.windup * 0.45) / (hits[0] - def.windup * 0.6)));
      power = t < hits.at(-1) + 0.12 ? charge * (0.55 + 0.1 * Math.sin(this.#time * 30)) + this.#flash * 0.5 : this.#flash * 0.5;
    }
    this.#drawGlow(view, power, camera);
    this.#drawBanners(camera);
  }

  /** 聲浪：貼著地面往外傳，不會遮住人 */
  #call({ character, position }, size) {
    this.mark?.(character, this.#v.set(position.x, 0.07, position.z), { element: 'none', flat: true, size, life: 0.55, color: CRIMSON, light: CRIMSON });
  }

  #drawGlow(view, power, camera) {
    this.glow.visible = power > 0.01 && Boolean(camera);
    if (!this.glow.visible) return;
    view.model.bones.axe.localToWorld(this.glow.position.set(0, 0, 0.955)); // 斧刃的中心
    this.glow.quaternion.copy(camera.quaternion);
    this.glow.scale.setScalar(0.55 + power * 0.5);
    Object.assign(this.glow.material.uniforms.power, { value: power });
    this.glow.material.uniforms.time.value = this.#time;
  }

  #drawBanners(camera) {
    const { banners } = this;
    banners.visible = this.#rise > 0 && Boolean(camera);
    if (!banners.visible) return;
    const { uniforms } = banners.material;
    uniforms.time.value = this.#time;
    uniforms.flash.value = this.#flash;
    uniforms.fade.value = Math.min(1, this.#rise * 1.6);
    const face = Math.atan2(camera.position.x - this.center.x, camera.position.z - this.center.z);
    for (let i = 0; i < BANNERS; i++) {
      const a = (i / BANNERS) * Math.PI * 2;
      const near = Math.cos(a - face) > 0.3; // 鏡頭這一側不立旗，才不會擋住人
      const up = near ? 0 : Math.min(1, Math.max(0, this.#rise * 2 - ((i * 5) % BANNERS) / BANNERS)); // 一面接一面升起
      const s = 0.9 + (i % 3) * 0.12;
      this.#m.makeRotationY(face + Math.sin(i * 2.4) * 0.3).scale(this.#v.set(s, s, s));
      this.#m.setPosition(this.center.x + Math.sin(a) * (RADIUS + (i % 2) * 0.7), (1 - (1 - up) ** 3 - 1) * 2.9 * s, this.center.z + Math.cos(a) * (RADIUS + (i % 2) * 0.7));
      banners.setMatrixAt(i, up > 0 ? this.#m : this.#m.makeScale(0, 0, 0));
    }
    banners.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    super.dispose();
    for (const mesh of [this.glow, this.banners]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    this.banners.dispose();
  }
}
