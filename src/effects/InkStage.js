import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, stageMaterial, tint } from './UltimateStage.js';

const INK = 0x12141c;
const WASH = 0x7d879b;
const STABS = 11; // 大招最多幾刺
const TRAIL = STABS; // 銀流步在地上拖出的一筆
const COUNT = STABS + 1;
const BLOTS = 48; // 同時最多幾片墨花：分身爆開各有一朵立起來的、一片地上的；大招的每一筆爆成兩朵
const TIP = new THREE.Vector3(0, -0.045, 1.02); // 劍尖，手骨座標
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (u) => Math.min(1, Math.max(0, u));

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
 * 對手被墨纏住，每中一刺纏緊一點；最後她背對對手甩劍，空中所有的筆畫同時炸開。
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
  #end = -1; // 最後一刺之後過了多久
  #boom = -1; // 筆跡引爆之後過了多久
  #turns = 0; // 對手身上纏了幾圈墨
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
    this.blotState = new THREE.InstancedBufferAttribute(new Float32Array(BLOTS * 2), 2).setUsage(THREE.DynamicDrawUsage);
    blot.setAttribute('state', this.blotState);
    this.blots = this.add(blot, stageMaterial(BLOT, { color: tint(INK), wash: tint(WASH) }, { state: true }), { order: 3, count: BLOTS });
    this.blots.material.uniforms.fade.value = 1;
    // 困住對手的墨：從地上的墨池往上纏，一圈圈繞在身上，每中一刺多一圈、纏得更緊
    this.bind = this.add(new THREE.CylinderGeometry(0.37, 0.6, 1.5, 40, 1, true).translate(0, 0.75, 0), stageMaterial(`float x=vUv.x, y=vUv.y, a=x*6.28318; float hit=0., rim=0.;
      for(float k=0.;k<4.;k++){ float on=clamp(turns-k,0.,1.); if(on<=0.) continue; float c=.2+k*.185+.075*sin(a+k*2.3+time*.7); float u=fract(x+k*.37); if(u>on*1.02) continue;
        float w=(.042+.02*noise(vec2(u*9.+k,2.)))*(.35+.65*sin(u*3.14159)); float d=abs(y-c)/w; if(d<1.&&noise(vec2(u*16.,y*60.))>.12+dry){ hit=1.; rim=max(rim,smoothstep(.62,.9,d)); } }
      float s=fract(x*6.+.08*sin(y*9.+time)); float leg=.5*clamp(turns,0.,1.)*(.7+.3*noise(vec2(floor(x*6.),4.))); float sw=.17*(1.-y/max(leg,.01)); if(y<leg&&abs(s-.5)<sw&&noise(vec2(s*7.,y*20.))>dry) hit=1.; // 從墨池拉上來的幾束
      if(hit<.5) discard; gl_FragColor=vec4(mix(color,wash,rim*.8),.93*fade);`, { color: tint(INK), wash: tint(0x9aa6bf), turns: { value: 0 }, dry: { value: 0 } }), { order: 4 });
  }

  onCast() {
    this.#from.copy(this.owner.position);
    for (let i = 0; i < STABS; i++) this.#strokes[i] = null;
    this.#end = this.#boom = -1;
    this.#turns = 0;
    this.#pool.at.copy(this.owner.position).setY(0);
    Object.assign(this.#pool, { size: 0, goal: 0, dry: 0 });
    this.pool.material.uniforms.seed.value = Math.random() * 40;
  }

  /** 瞬身到對手面前的那一刻，記下出發的位置 */
  onRush({ from, to, stab }) {
    if (stab) this.#from.copy(from);
    for (const at of stab ? [from] : [from, to]) this.#bloom(at, 1.05, 0.5, 0.2); // 離開和出現的地方各散開一小團墨，看得出換了位置
  }

  /** 空中留下的每一筆同時炸開 */
  onInkBurst({ position, radius = 3 }) {
    this.#boom = 0;
    this.#center.set(position.x, 1.15, position.z);
    this.#bloom(position, 0.05, radius, 1.1, false);
    this.#bloom(position, 1.25, 1.7, 0.42);
    this.#pool.goal = radius;
  }

  #bloom({ x, z }, y, size, life, up = true) {
    if (this.#blots.length >= BLOTS) this.#blots.shift();
    this.#blots.push({ at: new THREE.Vector3(x, y, z), size, life, up, age: 0, seed: 1 + Math.floor(Math.random() * 40), turn: Math.random() * 6.28 });
  }

  /** 每一刺刺到底的瞬間：沿著刺過來的方向，在空中留下穿過對手的一筆 */
  onLand({ position: { x, z } }, index) {
    const last = index + 1 >= (this.owner.attack?.def.waves?.count ?? index + 1);
    const from = this.#from;
    const dir = this.#v.set(x - from.x, 0, z - from.z);
    const span = Math.max(0.01, dir.length());
    dir.divideScalar(span);
    const grow = Math.min(index, 10);
    this.#center.set(x, 1.15, z);
    this.#strokes[Math.min(index, STABS - 1)] = { at: new THREE.Vector3(x + dir.x * 0.35, 1.15 + [0.05, 0.3, -0.25][index % 3], z + dir.z * 0.35), dir: new THREE.Vector3(dir.x, [0.03, -0.14, 0.2][index % 3], dir.z).normalize(), long: 3.3 + grow * 0.16, wide: 0.27 + grow * 0.012, age: 0 };
    this.#pool.at.lerp(this.#p.set(x, 0, z), index ? 0.5 : 1);
    if (!index) this.#pool.size = 0.5;
    Object.assign(this.#pool, { goal: 1.3 + grow * 0.13 + (last ? 0.4 : 0), dry: 0 });
    this.#splash(this.#center, dir, last ? 24 : 8 + grow, last ? 7 : 5.5);
    if (last) this.#end = 0;
  }

  /** 銀流步或引爆打中：一道墨由傷口往後濺開 */
  onHit({ id }, at, direction) {
    if (id !== 'alice_e' && id !== 'alice_burst') return;
    this.mark(this.owner, at, { form: 'round', size: 0.8, life: 0.16 });
    this.#splash(at, direction, 12, 6);
  }

  /** 一個分身炸成墨水：radius 是造成傷害的半徑，地上的墨漬剛好這麼大 */
  onBurst({ position, radius = 1.6 }) {
    this.#bloom(position, 1.05, Math.min(1.5, 0.6 + radius * 0.45), 0.34);
    this.#bloom(position, 0.05, radius, 1.05, false);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + Math.random() * 0.4, s = radius * (2 + Math.random() * 2.2);
      this.particles.spawn({ position: this.#p.set(position.x, 0.5 + Math.random() * 1.1, position.z), velocity: this.#v.set(Math.sin(a) * s, 2 + Math.random() * 3.5, Math.cos(a) * s), shape: SHAPE.DROP, color: i % 5 ? INK : WASH, life: 0.4 + Math.random() * 0.25, size: 0.09 + Math.random() * 0.14, gravity: 13, drag: 1.2 });
    }
  }

  #drawBlots(dt, camera) {
    for (const b of this.#blots) b.age += dt;
    if (!this.owner.isAlive) for (const b of this.#blots) b.age += dt * 2;
    this.#blots = this.#blots.filter((b) => b.age < b.life);
    this.blots.visible = this.#blots.length > 0;
    if (!this.blots.visible) return;
    for (let i = 0; i < BLOTS; i++) {
      const b = this.#blots[i];
      if (!b) { this.blots.setMatrixAt(i, this.#m.makeScale(0, 0, 0)); continue; }
      const u = b.age / b.life;
      const grow = 1 - (1 - clamp01(u / (b.up ? 0.4 : 0.19))) ** 3;
      if (b.up) this.#q.copy(camera.quaternion); else this.#q.setFromAxisAngle(this.#x.set(1, 0, 0), -Math.PI / 2).premultiply(this.#spin.setFromAxisAngle(UP, b.turn));
      this.#p.copy(b.at);
      if (!b.up) this.#p.y += i * 0.001;
      this.blots.setMatrixAt(i, this.#m.compose(this.#p, this.#q, this.#v.setScalar(b.size)));
      this.blotState.setXY(i, b.seed + grow * 0.98, clamp01((u - (b.up ? 0.3 : 0.38)) / (b.up ? 0.7 : 0.62)));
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
    if (this.#boom >= 0) this.#boom += dt;
    this.#drawWindup(dt, attack);
    this.#drawSkills(dt, own, camera);
    this.#drawStrokes(dt, attack, camera);
    this.#drawPool(dt, attack);
    this.#drawBind(dt, attack);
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
    const wet = this.#end >= 0 ? clamp01(this.#end / 0.2) : 0; // 最後一刺之後，所有筆畫重新吸飽墨、開始顫動，等她甩劍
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
          this.#x.copy(s.dir);
          long = s.long;
          wide = s.wide * (s.age < 0.12 ? 1.35 - s.age * 2.9 : 1) * (1 + wet * (0.12 + 0.14 * Math.sin(this.time * 70 + i * 2))); // 剛刺出去時最粗，接著收細留在空中
          reach = clamp01(s.age / 0.06);
          dry = clamp01(0.1 + (s.age - 0.3) * 0.07) * (1 - wet);
          if (this.#boom < 0 && !attack) dry = clamp01((s.lost = (s.lost ?? 0) + dt) * 4); // 中途倒下或被打斷
          if (this.#boom >= i * 0.014) { this.#shatter(s); dry = 1; }
          this.#p.copy(s.at);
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

  /** 一筆炸成兩朵墨花，墨點沿著筆畫往外噴 */
  #shatter({ at, dir, long }) {
    for (const k of [-0.22, 0.24]) {
      this.#tip.copy(at).addScaledVector(dir, k * long);
      this.#bloom(this.#tip, this.#tip.y, 0.75 + Math.random() * 0.45, 0.3 + Math.random() * 0.12);
    }
    for (let i = 0; i < 12; i++) {
      const k = (Math.random() - 0.5) * long * 0.9, side = (Math.random() - 0.5) * 9;
      this.particles.spawn({ position: this.#p.copy(at).addScaledVector(dir, k), velocity: this.#v.set(-dir.z * side + dir.x * k * 2, 1.5 + Math.random() * 4.5, dir.x * side + dir.z * k * 2), shape: SHAPE.DROP, color: i % 5 ? INK : WASH, life: 0.45 + Math.random() * 0.3, size: 0.09 + Math.random() * 0.15, gravity: 12, drag: 1.1 });
    }
  }

  /** 墨纏在對手身上：中第一刺開始，引爆的瞬間崩開 */
  #drawBind(dt, attack) {
    const foe = this.foeOf(this.owner);
    const held = Boolean(attack && foe?.isAlive && this.#boom < 0 && this.#held(attack, foe));
    const goal = held ? Math.min(4, 1.4 + this.beats * 0.5) : 0;
    this.#turns = held ? this.#turns + (goal - this.#turns) * Math.min(1, dt * 14) : this.#turns;
    const { uniforms } = this.bind.material;
    uniforms.dry.value = held ? 0 : Math.min(1, uniforms.dry.value + dt * 6);
    if (!held && uniforms.dry.value >= 1) this.#turns = 0;
    this.bind.visible = this.#turns > 0.02;
    if (!this.bind.visible) return;
    const squeeze = 1 + 0.12 * Math.max(0, goal - this.#turns); // 每中一刺猛地收緊一下
    this.bind.position.set(foe.position.x, foe.position.y, foe.position.z);
    this.bind.rotation.y = this.time * 0.9;
    this.bind.scale.set(squeeze, 1, squeeze);
    uniforms.turns.value = this.#turns;
    uniforms.time.value = this.time;
    uniforms.fade.value = 1;
  }

  #held(attack, foe) {
    return this.beats > 0 && attack.releases > 0; // TEMP
  }

  #drawPool(dt, attack) {
    const p = this.#pool;
    const { uniforms } = this.pool.material;
    if (!attack || this.#boom > 0.5) p.dry = Math.min(1, p.dry + dt * 1.7);
    p.size += (p.goal - p.size) * Math.min(1, dt * 9);
    this.pool.visible = p.size > 0.05 && p.dry < 1;
    this.pool.position.set(p.at.x, 0.045, p.at.z);
    this.pool.scale.setScalar(Math.max(0.01, p.size * 1.3));
    uniforms.dry.value = p.dry;
    uniforms.fade.value = this.owner.isAlive ? 1 : 1 - p.dry;
  }
}
