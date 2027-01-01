import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, stageMaterial, tint } from './UltimateStage.js';

const MINT = 0x2fd6a0;
const PALE = 0xdcfff2;
const CUTS = 11; // 九記斬痕，加上最後交叉的兩道
const clamp01 = (u) => Math.min(1, Math.max(0, u));
/** 每一道斬痕的傾斜角：依序錯開，越疊越像一張網 */
const ANGLES = [0.35, -0.6, 1.2, -0.15, 0.85, -1.05, 1.5, 0.1, -0.35, 0.72, -0.72];
const SHIFT = [0.1, -0.15, 0.05, 0.25, -0.1, 0.15, -0.05, -0.28, 0.2, 0, 0];

/** 莉絲「千影亂舞」：背後升起一彎細月，殘影每斬一刀就留下一道細線；最後一刀落下時全部斷開，碎成風 */
export class PhantomStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #roll = new THREE.Quaternion();
  #z = new THREE.Vector3(0, 0, 1);
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #tip = new THREE.Vector3();
  #center = new THREE.Vector3();
  #cuts = [];
  #break = -1; // 全部斷開之後過了多久
  #moon = 0;
  #owed = 0;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'lise_myriad', beat: 'lise_myriad' });
    const sheet = new THREE.PlaneGeometry(1, 1);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(CUTS * 2), 2).setUsage(THREE.DynamicDrawUsage); // 畫到哪裡、斷開的程度
    sheet.setAttribute('state', this.state);
    this.cuts = this.add(sheet, stageMaterial(`float x=vUv.x, d=abs(vUv.y*2.-1.); if(x>vState.x) discard; float w=pow(1.-pow(abs(x*2.-1.),2.2),.8); // 兩端收尖
      float cut=vState.y; if(noise(vec2(x*16.,2.))<cut*1.2) discard; if(d>w) discard;
      gl_FragColor=vec4(mix(color,light,step(d,w*.5)),.55+.4*step(d,w*.5));`, { color: tint(MINT), light: tint(0xffffff) }, { state: true }), { order: 4, count: CUTS });
    this.moon = this.add(new THREE.PlaneGeometry(2, 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); float inner=length(p-vec2(.2,.13)); if(r>.96||inner<.83) discard;
      float n=noise(vUv*11.); if(n<gone*1.2) discard; float a=atan(p.y,p.x); if(fract(a/6.28318+.72)>reveal) discard;
      float edge=max(step(.925,r),step(inner,.85)); gl_FragColor=vec4(mix(mix(color,light,.72),vec3(1.),edge),(.5+.45*edge)*fade);`, { color: tint(MINT), light: tint(PALE), reveal: { value: 0 }, gone: { value: 0 } }), { order: 1 });
    // 地面：九片月牙圍成一圈，每斬一刀亮一片
    this.circle = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.x,p.y)/6.28318+.5; float s=a*9.; float id=floor(s); float f=fract(s)-.5;
      float lit=step(id+.5,count); vec2 q=vec2(f*r*.698,r-.84); float leaf=step(length(q),.1)*step(.105,length(q-vec2(.05,.03)));
      float ring=step(abs(r-.975),.008)+step(abs(r-.7),.005); float l=max(ring,leaf*(.35+.65*lit)); if(l<.05) discard;
      gl_FragColor=vec4(mix(color,light,leaf*lit),l*.85*fade);`, { color: tint(MINT), light: tint(PALE), count: { value: 0 } }), { order: 2 });
  }

  onCast() { this.#cuts = []; this.#break = -1; this.#moon = 0; }

  onLand(strike, index) {
    this.#center.set(strike.position.x, 1.1, strike.position.z);
    this.#cuts[index] = { age: 0 };
    const last = index === 8;
    if (!last) return;
    this.#cuts[9] = { age: 0 }; this.#cuts[10] = { age: -0.03 };
    this.#break = 0;
    for (const size of [2.2, 3.8]) this.mark(this.owner, this.#p.set(strike.position.x, 0.06, strike.position.z), { element: 'none', flat: true, size, life: 0.45, color: MINT, light: MINT });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const speed = 6 + Math.random() * 6;
      this.particles.spawn({ position: this.#p.set(this.#center.x + Math.sin(a) * 0.9, 0.3 + Math.random() * 1.8, this.#center.z + Math.cos(a) * 0.9), velocity: this.#v.set(Math.sin(a) * speed, 1 + Math.random() * 3, Math.cos(a) * speed), shape: i % 3 ? SHAPE.SLIVER : SHAPE.STREAM, color: i % 2 ? MINT : PALE, life: 0.3 + Math.random() * 0.3, size: 0.2, drag: 3.5, turn: 5, aspect: 2.2 });
    }
  }

  draw(dt, { attack, falling, camera }) {
    const active = Boolean(attack) || falling.size > 0;
    if (this.#break >= 0) this.#break += dt;
    for (const c of this.#cuts) if (c) c.age += dt;
    this.#sweep(dt, attack);
    // 還沒斬下之前，月亮與地面的圈先在落點升起
    const next = falling.keys().next().value;
    if (next && !this.#cuts.length) this.#center.set(next.position.x, 1.1, next.position.z);
    const open = falling.size > 0 || this.#cuts.length > 0;
    this.#moon = open && active && this.#break < 0 ? Math.min(1, this.#moon + dt * 3) : this.#moon;
    const gone = this.#break < 0 ? 0 : clamp01((this.#break - 0.06) / 0.34);
    const lost = this.#break < 0 && !active; // 中途被打斷
    if (lost) { this.#moon = Math.max(0, this.#moon - dt * 5); if (!this.#moon) this.#cuts = []; }
    const show = this.#moon > 0 && gone < 1;
    for (const m of [this.cuts, this.moon, this.circle]) m.visible = show;
    if (!show) return;
    const away = this.#v.set(this.#center.x - camera.position.x, 0, this.#center.z - camera.position.z).normalize();
    this.moon.position.set(this.#center.x + away.x * 2, 1.95, this.#center.z + away.z * 2);
    this.moon.quaternion.copy(camera.quaternion);
    this.moon.scale.setScalar(2.05 * (1 + gone * 0.2));
    const { uniforms } = this.moon.material;
    uniforms.reveal.value = this.#moon;
    uniforms.gone.value = gone;
    uniforms.fade.value = this.#break >= 0 && this.#break < 0.08 ? 1.5 : 1;
    this.circle.position.set(this.#center.x, 0.05, this.#center.z);
    this.circle.rotation.y = this.time * 0.5;
    this.circle.scale.setScalar(2.5 * (0.8 + 0.2 * this.#moon + gone * 0.5));
    this.circle.material.uniforms.fade.value = this.#moon * (1 - gone);
    this.circle.material.uniforms.count.value = this.#cuts.filter(Boolean).length;
    this.#drawCuts(camera, gone);
  }

  /** 斬痕：一瞬間劃過去，接著收成很細的一條線停在原地，越後面的越長 */
  #drawCuts(camera, gone) {
    for (let i = 0; i < CUTS; i++) {
      const c = this.#cuts[i];
      const cross = i > 8;
      const age = c ? c.age : -1;
      const head = clamp01(age / 0.05);
      const snap = this.#break >= 0 ? Math.max(0, 1 - Math.abs(this.#break - 0.05) * 14) : 0; // 斷開前一刻一起亮一下
      const width = (cross ? 0.3 : 0.13 + i * 0.006) * Math.max(cross ? 0 : 0.24, 1 - age * (cross ? 3.2 : 7)) + snap * 0.05;
      const length = cross ? 7.5 : 3 + i * 0.28;
      this.#q.copy(camera.quaternion).multiply(this.#roll.setFromAxisAngle(this.#z, ANGLES[i]));
      this.#p.copy(this.#center);
      this.#p.y += SHIFT[i];
      this.cuts.setMatrixAt(i, this.#m.compose(this.#p, this.#q, age > 0 ? this.#v.set(length, width, 1) : this.#v.setScalar(1e-4)));
      this.state.setXY(i, head, gone);
    }
    this.cuts.instanceMatrix.needsUpdate = this.state.needsUpdate = true;
  }

  /** 她自己揮過的地方：刀尖拖出細細的風 */
  #sweep(dt, attack) {
    const t = attack?.elapsed ?? 0;
    if (!attack || t < attack.def.windup * 0.4 || t > attack.def.windup + 0.42) return;
    const { bones } = this.view.model;
    this.#owed = Math.min(6, this.#owed + dt * 200);
    for (; this.#owed >= 1; this.#owed -= 1) {
      const hand = Math.random() < 0.5 ? bones.handR : bones.handL;
      hand.localToWorld(this.#tip.set(0, -0.05, 0.3 + Math.random() * 0.12));
      this.particles.spawn({ position: this.#tip, velocity: this.#v.set(0, 0.2, 0), color: Math.random() < 0.4 ? PALE : MINT, life: 0.2, size: 0.05, drag: 2, soft: 0.3 });
    }
  }
}
