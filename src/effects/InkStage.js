import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, stageMaterial, tint } from './UltimateStage.js';

const INK = 0x12141c;
const WASH = 0x7d879b;
const PAPER = 0xf4f5f8;
const SEAL = 0xc8281e;
const STABS = 11; // 大招最多幾刺
const LAST = STABS; // 收尾的那一大筆
const TRAIL = STABS + 1; // 銀流步在地上拖出的一筆
const COUNT = STABS + 2;
const BLOTS = 12; // 分身爆開：每個分身一朵立起來的墨花、一片地上的墨漬
const TIP = new THREE.Vector3(0, -0.045, 1.02); // 劍尖，手骨座標
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => u * u * (3 - 2 * u);

/** 一筆：起筆重、行筆乾、收筆飛白。state：寫到哪裡、乾掉多少 */
const BRUSH = `float x=vUv.x, y=vUv.y*2.-1.; if(x>vState.x-vState.x*noise(vec2(vUv.y*17.,3.))*.16) discard;
  float press=mix(1.,.42,smoothstep(.0,.55,x))*sqrt(clamp((x-.012*noise(vec2(y*5.,8.)))/.07,0.,1.))*mix(1.,.15,smoothstep(.72,1.,x)); // 墨由濃到淡、由寬到窄
  float ragged=(noise(vec2(x*26.,y*2.))-.5)*.16; float d=abs(y)/max(press+ragged*press,.001); if(d>1.) discard;
  float hair=noise(vec2(x*7.,y*23.+3.)); float dry=smoothstep(.22,1.05,x)*.75+vState.y*.9; if(hair<dry*.72) discard; // 飛白：筆毛分岔，露出底下
  float rim=smoothstep(.8,.9,d)*(1.-smoothstep(.0,.6,x)); vec3 c=mix(color,wash,clamp(hair*.35*x+vState.y*.5+rim*.4,0.,1.));
  gl_FragColor=vec4(c,(1.-vState.y*.55)*fade);`;

/** 墨水炸開：中間是一團濃墨，往外噴出長短不一的墨柱與墨點。state：整數部分是亂數種子、小數部分是張開多少；乾掉多少 */
const BLOT = `float sd=floor(vState.x), grow=fract(vState.x)/.98; vec2 p=vUv*2.-1.; float r=length(p)/max(grow,.05); vec2 d=p/max(length(p),.001);
  float jet=noise(d*5.5+sd*7.3), fine=noise(d*17.+sd*3.1); float edge=.34+.62*smoothstep(.45,.95,jet)+.12*fine;
  vec2 g=floor(p*8.+sd), f=fract(p*8.+sd)-.5; float spot=step(length(f),.36*hash(g+sd))*step(edge,r)*step(r,.97)*step(.62,hash(g+sd+5.));
  if(step(r,edge)+spot<.5) discard; float n=noise(p*9.+sd); if(n<vState.y*1.1) discard;
  float rim=smoothstep(edge-.12,edge-.02,r)*(1.-spot); gl_FragColor=vec4(mix(color,wash,clamp((1.-rim)*n*.55*vState.y*2.,0.,1.)),mix(.95,.72,vState.y)*fade);`;

/**
 * 艾莉絲「萬筆歸一」：單膝跪地把劍尖當成筆去蘸墨，墨在腳下暈開；接著每一刺都在空中留下一筆，由四面八方穿過對手。
 * 最後一刺時所有筆畫收攏成同一筆，橫過整個畫面，旁邊蓋上她的朱印，然後全部乾掉、剝落。
 * 也負責「群墨」畫的大圓和「銀流步」拖在地上的一筆。大的東西都很細或貼在地上，不擋人
 */
export class InkStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #spin = new THREE.Quaternion();
  #x = new THREE.Vector3();
  #y = new THREE.Vector3();
  #z = new THREE.Vector3();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #tip = new THREE.Vector3();
  #center = new THREE.Vector3();
  #strokes = [];
  #end = -1; // 收尾之後過了多久
  #pool = { at: new THREE.Vector3(), size: 0, goal: 0, dry: 1 };
  #ring = 9;
  #spun = null;
  #owed = 0;
  #trail = null;
  #blots = [];
  #from = new THREE.Vector3(); // 這一刺從哪裡出發

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'alice_u', beat: 'alice_u' });
    const sheet = new THREE.PlaneGeometry(1, 1);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(THREE.DynamicDrawUsage);
    sheet.setAttribute('state', this.state);
    this.strokes = this.add(sheet, stageMaterial(BRUSH, { color: tint(INK), wash: tint(WASH) }, { state: true }), { order: 4, count: COUNT });
    this.strokes.material.uniforms.fade.value = 1;
    // 地上的墨池：中間淡、邊緣積墨，外圈有噴開的墨點
    this.pool = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); float edge=.74+.10*noise(vec2(a*3.+9.,seed))+.07*noise(vec2(a*9.+30.,seed+4.)); 
      float n=noise(p*6.+seed), grain=noise(p*26.+seed); vec2 g=floor(p*9.), f=fract(p*9.)-.5; float dot_=step(length(f),.34*hash(g+seed))*step(edge,r)*step(r,.98)*step(.72,hash(g+seed+7.));
      float inside=step(r,edge); if(inside+dot_<.5) discard; if(n*.6+grain*.4<dry*1.05) discard;
      float bank=max(dot_,smoothstep(edge-.085,edge-.03,r)); vec3 c=mix(wash,color,clamp(bank+.45*smoothstep(.45,.7,n)+.3*smoothstep(.5,.0,r),0.,1.)); gl_FragColor=vec4(c,mix(.42,.88,bank)*fade);`, { color: tint(INK), wash: tint(WASH), dry: { value: 1 }, seed: { value: 3 } }), { order: 1 });
    // 群墨：劍尖在面前畫出的大圓，起筆處最濃，繞一圈越寫越乾
    this.ring = this.add(new THREE.PlaneGeometry(2, 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); float u=fract(atan(p.x,-p.y)/6.28318+1.02); if(u>reveal) discard;
      float w=mix(.13,.04,u)*smoothstep(0.,.03,u); float d=abs(r-.80-.03*sin(u*6.))/max(w*(1.+(noise(vec2(u*40.,r*3.))-.5)*.3),.001); if(d>1.) discard;
      float hair=noise(vec2(u*12.,r*60.)); if(hair<smoothstep(.35,1.,u)*.5+dry*1.1) discard; gl_FragColor=vec4(mix(color,wash,hair*u*.6),.92*fade);`, { color: tint(INK), wash: tint(WASH), reveal: { value: 0 }, dry: { value: 0 } }), { order: 3 });
    // 群墨引爆：分身化成的墨花與墨漬
    const blot = new THREE.PlaneGeometry(2, 2);
    this.blotState = new THREE.InstancedBufferAttribute(new Float32Array(BLOTS * 4), 2).setUsage(THREE.DynamicDrawUsage);
    blot.setAttribute('state', this.blotState);
    this.blots = this.add(blot, stageMaterial(BLOT, { color: tint(INK), wash: tint(WASH) }, { state: true }), { order: 3, count: BLOTS * 2 });
    this.blots.material.uniforms.fade.value = 1;
    // 朱印
    this.seal = this.add(new THREE.PlaneGeometry(1, 1), stageMaterial(`vec2 p=vUv*2.-1.; vec2 q=abs(p); float box=max(q.x,q.y); float n=noise(vUv*19.); if(box>.94-.06*n) discard; if(n<dry*1.1) discard;
      float cut=step(.74,box)*step(box,.8); cut=max(cut,step(abs(p.y-.38),.055)*step(q.x,.58)); cut=max(cut,step(abs(q.x-.26),.055)*step(.2,p.y)*step(p.y,.58)); // 草字頭
      cut=max(cut,step(abs(p.x-p.y*.62-.02),.075)*step(-.58,p.y)*step(p.y,.16)); cut=max(cut,step(abs(p.x+p.y*.62+.02),.075)*step(-.58,p.y)*step(p.y,.16)); // 乂
      if(n>.82) discard; gl_FragColor=vec4(mix(color,paper,cut),.96*fade);`, { color: tint(SEAL), paper: tint(PAPER), dry: { value: 0 } }, { depthTest: false }), { order: 6 });
  }

  onCast() {
    this.#from.copy(this.owner.position);
    for (let i = 0; i < STABS + 1; i++) this.#strokes[i] = null;
    this.#end = -1;
    this.#pool.at.copy(this.owner.position).setY(0);
    Object.assign(this.#pool, { size: 0, goal: 0, dry: 0 });
    this.pool.material.uniforms.seed.value = Math.random() * 40;
  }

  /** 瞬身到對手面前的那一刻，記下出發的位置 */
  onRush({ from, stab }) { if (stab) this.#from.copy(from); }

  /** 每一刺刺到底的瞬間：沿著刺過來的方向，在空中留下穿過對手的一筆 */
  onLand({ position: { x, z } }, index) {
    const last = index + 1 >= (this.owner.attack?.def.waves?.count ?? index + 1);
    const from = this.#from;
    const dir = this.#v.set(x - from.x, 0, z - from.z);
    const span = Math.max(0.01, dir.length());
    dir.divideScalar(span);
    const grow = Math.min(index, 10);
    this.#center.set(x, 1.15, z);
    this.#strokes[Math.min(index, STABS - 1)] = { at: new THREE.Vector3(x + dir.x * 0.35, 1.15 + [0.05, 0.3, -0.25][index % 3], z + dir.z * 0.35), dir: new THREE.Vector3(dir.x, [0.03, -0.14, 0.2][index % 3], dir.z).normalize(), long: 3.3 + grow * 0.16, wide: 0.3 + grow * 0.025, age: 0 };
    this.#pool.at.lerp(this.#p.set(x, 0, z), index ? 0.5 : 1);
    if (!index) this.#pool.size = 0.5;
    Object.assign(this.#pool, { goal: 1.3 + grow * 0.13 + (last ? 0.8 : 0), dry: 0 });
    this.#splash(this.#center, dir, last ? 46 : 8 + grow, last ? 9 : 5.5);
    if (!last) return;
    this.#end = 0;
    this.#strokes[LAST] = { at: this.#center.clone().setY(1.35), age: 0 };
  }

  /** 銀流步或引爆打中：一道墨由傷口往後濺開 */
  onHit({ id }, at, direction) {
    if (id !== 'alice_e' && id !== 'alice_burst') return;
    this.mark(this.owner, at, { form: 'round', size: 0.8, life: 0.16 });
    this.#splash(at, direction, 12, 6);
  }

  /** 一個分身炸成墨水：radius 是造成傷害的半徑，地上的墨漬剛好這麼大 */
  onBurst({ position, radius = 1.6 }) {
    if (this.#blots.length >= BLOTS) this.#blots.shift();
    this.#blots.push({ at: new THREE.Vector3(position.x, 0, position.z), radius, age: 0, seed: 1 + Math.floor(Math.random() * 40), turn: Math.random() * 6.28 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + Math.random() * 0.4, s = radius * (2 + Math.random() * 2.2);
      this.particles.spawn({ position: this.#p.set(position.x, 0.5 + Math.random() * 1.1, position.z), velocity: this.#v.set(Math.sin(a) * s, 2 + Math.random() * 3.5, Math.cos(a) * s), shape: SHAPE.DROP, color: i % 5 ? INK : WASH, life: 0.4 + Math.random() * 0.25, size: 0.09 + Math.random() * 0.14, gravity: 13, drag: 1.2 });
    }
  }

  #drawBlots(dt, camera) {
    for (const b of this.#blots) b.age += dt;
    if (!this.owner.isAlive) for (const b of this.#blots) b.age += dt * 2;
    this.#blots = this.#blots.filter((b) => b.age < 1.05);
    this.blots.visible = this.#blots.length > 0;
    if (!this.blots.visible) return;
    for (let i = 0; i < BLOTS; i++) {
      const b = this.#blots[i];
      for (const up of [0, 1]) {
        const k = i * 2 + up, t = b ? b.age : 9, end = up ? 0.34 : 1.05;
        if (t >= end) { this.blots.setMatrixAt(k, this.#m.makeScale(0, 0, 0)); continue; }
        const grow = 1 - (1 - clamp01(t / (up ? 0.14 : 0.2))) ** 3;
        const dry = clamp01((t - (up ? 0.1 : 0.4)) / (up ? 0.24 : 0.65));
        if (up) this.#q.copy(camera.quaternion); else this.#q.setFromAxisAngle(this.#x.set(1, 0, 0), -Math.PI / 2).premultiply(this.#spin.setFromAxisAngle(UP, b.turn));
        this.#p.copy(b.at).setY(up ? 1.05 : 0.05 + i * 0.002);
        this.blots.setMatrixAt(k, this.#m.compose(this.#p, this.#q, this.#v.setScalar(up ? Math.min(1.5, 0.6 + b.radius * 0.45) : b.radius)));
        this.blotState.setXY(k, b.seed + up + grow * 0.98, dry);
      }
    }
    this.blots.instanceMatrix.needsUpdate = this.blotState.needsUpdate = true;
  }

  /** 墨點：被劍帶著往前噴 */
  #splash(at, dir, count, speed) {
    for (let i = 0; i < count; i++) {
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.spawn({ position: this.#p.copy(at).add(this.#tip.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4)), velocity: this.#tip.set(dir.x * s + (Math.random() - 0.5) * 3, 1 + Math.random() * 3, dir.z * s + (Math.random() - 0.5) * 3), shape: SHAPE.DROP, color: i % 4 ? INK : WASH, life: 0.28 + Math.random() * 0.25, size: 0.07 + Math.random() * 0.12, gravity: 9, drag: 1.5 });
    }
  }

  draw(dt, { attack, camera }) {
    const own = this.owner.attack;
    if (this.#end >= 0) this.#end += dt;
    this.#drawWindup(dt, attack);
    this.#drawSkills(dt, own, camera);
    this.#drawStrokes(dt, attack, camera);
    this.#drawPool(dt, attack);
    this.#drawSeal(camera);
    this.#drawBlots(dt, camera);
  }

  /** 跪下蘸墨時墨在劍尖周圍暈開；舉劍時墨順著劍身往下滴 */
  #drawWindup(dt, attack) {
    if (!attack || attack.elapsed > attack.def.windup) return;
    const t = attack.elapsed / attack.def.windup;
    this.view.model.bones.handR.localToWorld(this.#tip.copy(TIP));
    if (t > 0.2 && t < 0.5) { if (this.#pool.goal === 0) this.#pool.at.set(this.#tip.x, 0, this.#tip.z); this.#pool.goal = 0.95; }
    if (t < 0.5) return;
    this.#owed += dt * 60;
    for (; this.#owed >= 1; this.#owed -= 1) this.particles.spawn({ position: this.#tip, velocity: this.#v.set((Math.random() - 0.5) * 0.8, -0.5, (Math.random() - 0.5) * 0.8), shape: SHAPE.DROP, color: INK, life: 0.35, size: 0.07, gravity: 8 });
  }

  #drawSkills(dt, attack, camera) {
    // 群墨
    const q = attack?.def.id === 'alice_q' ? attack : null;
    if (q && q !== this.#spun) this.#ring = 0;
    this.#spun = q;
    if (this.#ring < 1) this.#ring += dt;
    const { uniforms } = this.ring.material;
    const from = q ? q.def.windup * 0.42 : 0.12, to = q ? q.def.windup : 0.3;
    uniforms.reveal.value = clamp01((this.#ring - from) / (to - from)) * 1.02;
    uniforms.dry.value = clamp01((this.#ring - to - 0.12) / 0.34);
    uniforms.fade.value = 1;
    this.ring.visible = this.#ring < to + 0.5 && uniforms.reveal.value > 0 && this.owner.isAlive;
    if (this.ring.visible) {
      const { yaw, position: o } = this.owner;
      const away = 0.55 + uniforms.dry.value * 0.7;
      this.ring.position.set(o.x + Math.sin(yaw) * away, 1.2, o.z + Math.cos(yaw) * away);
      this.ring.rotation.set(0, yaw + Math.PI, 0);
      this.ring.scale.setScalar(1.15 * (1 + uniforms.dry.value * 0.25));
    }
    // 銀流步：沿著滑過的路在地上拖一筆
    const e = attack?.def.id === 'alice_e' ? attack : null;
    if (e && this.#trail?.attack !== e) this.#trail = { attack: e, from: new THREE.Vector3().copy(this.owner.position).setY(0.05) };
    if (e && e.elapsed >= e.def.windup * 0.8) this.#strokes[TRAIL] = { from: this.#trail.from, to: new THREE.Vector3().copy(this.owner.position).setY(0.05), age: 0, flat: true };
  }

  #drawStrokes(dt, attack, camera) {
    let on = false;
    const done = this.#end >= 0 ? clamp01((this.#end - 0.34) / 0.4) : 0;
    const gather = this.#end >= 0 ? ease(clamp01(this.#end / 0.1)) : 0; // 所有筆畫收成同一筆
    for (let i = 0; i < COUNT; i++) {
      const s = this.#strokes[i];
      if (s) s.age += dt;
      let reach = 0, dry = 0, long = 1, wide = 1;
      if (s && this.owner.isAlive) {
        if (s.flat) {
          this.#x.subVectors(s.to, s.from);
          long = Math.max(0.3, this.#x.length() + 0.5);
          this.#x.normalize();
          this.#z.copy(UP);
          this.#p.lerpVectors(s.from, s.to, 0.5);
          reach = 1; wide = 0.62; dry = clamp01((s.age - 0.25) / 0.6);
        } else {
          const view = this.#z.copy(camera.position).sub(s.at).normalize();
          if (i === LAST) { this.#x.set(1, 0.13, 0).applyQuaternion(camera.quaternion); long = 13; wide = 1.7; reach = clamp01(s.age / 0.1); dry = done; } else {
            this.#x.copy(s.dir);
            if (this.#x.dot(this.#y.set(1, 0, 0).applyQuaternion(camera.quaternion)) < 0 && gather) this.#x.lerp(this.#y.multiplyScalar(-1), gather); else if (gather) this.#x.lerp(this.#y, gather);
            long = s.long; wide = s.wide * (1 - gather * 0.9) * (s.age < 0.12 ? 1.35 - s.age * 2.9 : 1); reach = clamp01(s.age / 0.06); // 剛刺出去時最粗，接著收細留在空中
            dry = clamp01(0.12 + (s.age - 0.3) * 0.12 + gather);
            if (this.#end < 0 && !attack) dry = clamp01((s.lost = (s.lost ?? 0) + dt) * 4); // 中途倒下或被打斷
          }
          this.#p.copy(s.at);
          if (i === LAST) this.#p.addScaledVector(this.#tip.copy(view).setY(0).normalize(), -1.9); // 最後一大筆寫在兩個人的後面，不擋人
          this.#x.normalize();
          this.#z.copy(view).addScaledVector(this.#x, -view.dot(this.#x));
          if (this.#z.lengthSq() < 0.02) reach = 0; // 正對著鏡頭刺過來的那一筆只剩一個點，不畫
          this.#z.normalize();
        }
        this.#y.crossVectors(this.#z, this.#x).normalize();
        if (dry >= 1) { this.#strokes[i] = null; reach = 0; }
      }
      const live = reach > 0;
      on ||= live;
      this.#q.setFromRotationMatrix(this.#m.makeBasis(this.#x, this.#y, this.#z));
      this.strokes.setMatrixAt(i, this.#m.compose(this.#p, live ? this.#q : this.#q.identity(), live ? this.#v.set(long, wide, 1) : this.#v.setScalar(1e-4)));
      this.state.setXY(i, reach, dry);
    }
    this.strokes.visible = on;
    this.strokes.instanceMatrix.needsUpdate = this.state.needsUpdate = true;
  }

  #drawPool(dt, attack) {
    const p = this.#pool;
    const { uniforms } = this.pool.material;
    if (!attack || this.#end > 0.45) p.dry = Math.min(1, p.dry + dt * 1.7);
    p.size += (p.goal - p.size) * Math.min(1, dt * 9);
    this.pool.visible = p.size > 0.05 && p.dry < 1;
    this.pool.position.set(p.at.x, 0.045, p.at.z);
    this.pool.scale.setScalar(Math.max(0.01, p.size * 1.3));
    uniforms.dry.value = p.dry;
    uniforms.fade.value = this.owner.isAlive ? 1 : 1 - p.dry;
  }

  /** 收筆之後蓋印：由大往小壓下去，停住，再和墨一起乾掉 */
  #drawSeal(camera) {
    const t = this.#end - 0.14;
    const { uniforms } = this.seal.material;
    this.seal.visible = this.#end >= 0 && t > 0 && t < 0.7 && this.owner.isAlive;
    if (!this.seal.visible) return;
    this.seal.quaternion.copy(camera.quaternion);
    this.seal.position.copy(this.#center).add(this.#x.set(1.75, 0.95, 0).applyQuaternion(camera.quaternion));
    this.seal.scale.setScalar(0.62 * (1 + 0.9 * (1 - ease(clamp01(t / 0.07)))));
    uniforms.fade.value = clamp01(t / 0.05);
    uniforms.dry.value = clamp01((t - 0.3) / 0.38);
  }
}
