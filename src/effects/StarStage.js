import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { MUZZLE } from '../animation/gunRig.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const SEA = 0x4fb4ff;
const PALE = 0xe2f6ff;
const GOLD = 0xffdc7a;
const HEIGHT = 3.05; // 星圖掛在頭上多高，不會蓋住人
const SPREAD = 1.95;
const BEHIND = 1.7; // 星圖在對手的後方（離鏡頭較遠的一側）
/** 星圖：八顆星連成一把傘，最後中央的大星落下。[橫, 直]，-1～1 */
const CHART = [[-0.95, -0.1], [-0.62, 0.44], [0, 0.72], [0.62, 0.44], [0.95, -0.1], [0.34, -0.02], [-0.34, -0.02], [0.02, -0.72]];
const LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [2, 7]];
const COUNT = CHART.length + 1; // 最後一顆是星瀑
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const pop = (u) => (u >= 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2); // 彈出來，稍微過頭再回來

/** 圓胖的五角星，中間鼓起 */
function starGeometry() {
  const position = [], uv = [], index = [];
  for (const side of [1, -1]) {
    const base = position.length / 3;
    position.push(0, 0, 0.26 * side); uv.push(0, 0);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const tip = Math.abs(((k / 2) % 2) - 1); // 1 在尖端、0 在凹處
      const r = 0.5 + 0.5 * tip ** 1.25;
      position.push(Math.sin(a) * r, Math.cos(a) * r, 0); uv.push(1, tip);
      index.push(base, ...(side > 0 ? [base + 1 + ((k + 1) % 20), base + 1 + k] : [base + 1 + k, base + 1 + ((k + 1) % 20)]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 艾米「星墜暴雨」：開槍後頭上畫出星圖，每一記都有一顆星掉下來，一顆比一顆大；最後整張星圖聚成一顆大星砸下，濺起水冠 */
export class StarStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #turn = new THREE.Quaternion();
  #flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  #z = new THREE.Vector3(0, 0, 1);
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #tip = new THREE.Vector3();
  #center = new THREE.Vector3();
  #age = 0;
  #fade = 0;
  #stars = []; // 每顆星：在天上、落下中（strike）、用掉了
  #owed = 0;
  #fired = true;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'amy_downpour', beat: 'amy_drop', finale: 'amy_burst' });
    const star = starGeometry();
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(THREE.DynamicDrawUsage); // 亮度、透明度
    star.setAttribute('state', this.state);
    this.stars = this.add(star, stageMaterial(`float rim=smoothstep(.62,.86,vUv.x); vec3 c=mix(mix(light,vec3(1.,.98,.9),smoothstep(.5,.1,vUv.x)),color,rim); c=mix(c,vec3(1.),vState.x*.6);
      gl_FragColor=vec4(c,vState.y);`, { color: tint(0xff9f3d), light: tint(GOLD) }, { state: true, depthWrite: true }), { order: 3, count: COUNT });
    // 星與星之間的連線：一條條由頭畫到尾
    const sheet = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
    this.lineState = new THREE.InstancedBufferAttribute(new Float32Array(LINES.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    sheet.setAttribute('state', this.lineState);
    this.lines = this.add(sheet, stageMaterial('if(vUv.x>vState.x) discard; float d=abs(vUv.y*2.-1.); gl_FragColor=vec4(mix(color,light,step(d,.45)),(step(d,.45)*.5+.45)*vState.y);', { color: tint(0x2f8fea), light: tint(0xffffff) }, { state: true }), { order: 2, count: LINES.length });
    // 星圖的外圈與刻度
    this.ring = this.add(new THREE.PlaneGeometry(2, 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.x,p.y)/6.28318+.5; if(a>reveal) discard;
      float tick=step(abs(fract(a*36.+time*.12)-.5),.05)*step(.9,r)*step(r,.955); float dots=step(length(vec2((fract(a*12.-time*.08)-.5)*r*.52,r-.82)),.016);
      float l=max(max(step(abs(r-.97),.014),step(abs(r-.885),.008)),max(tick,dots)); if(l<.5) discard; gl_FragColor=vec4(mix(color,light,max(tick,dots)),.9*fade);`, { reveal: { value: 0 }, color: tint(0x2f8fea), light: tint(0xffffff) }), { order: 2 });
    // 水冠：一滴滴尖尖的水花往上衝，再落下
    this.wall = wallMesh(this, `float n=22.; h=0.; float up=sin(min(1.,phase*1.1+.08)*3.14159);
      for(int k=0;k<2;k++){ float q=x*(n+float(k)*9.)+float(k)*.37; float tent=1.-abs(fract(q)*2.-1.); float one=hash(vec2(floor(q),3.+float(k))); h=max(h,(.16+pow(tent,2.6)*(.3+.7*one))*(k==0?1.:.7)); }
      float drop=length(vec2((fract(x*n)-.5)*.5,(y-.3-.68*hash(vec2(floor(x*n),3.))-phase*.12)*2.4)); h*=up; if(y>h&&drop<.07*up) h=y+.02;`, SEA, PALE);
    this.glow = glowMesh(this, SEA, PALE);
  }

  onCast() { this.#stars = []; this.#age = 0; this.#fired = false; }

  onFall(strike, index) {
    const last = strike.def.id === this.ids.finale;
    const k = last ? COUNT - 1 : index % CHART.length;
    this.#stars[k] = { strike, from: this.#spot(k, new THREE.Vector3()), gone: 0, size: last ? 1.15 : 0.4 + Math.min(index, 7) * 0.05 };
  }

  onLand(strike, index) {
    const { x, z } = strike.position;
    const last = strike.def.id === this.ids.finale;
    const star = this.#stars[last ? COUNT - 1 : index % CHART.length];
    if (star) star.gone = 1e-6;
    this.mark(this.owner, this.#p.set(x, 0.06, z), { element: 'none', flat: true, size: last ? 4.4 : 1.5 + index * 0.1, life: last ? 0.6 : 0.4, color: SEA, light: SEA });
    if (last) this.wall.userData.burst(strike.position, strike.radius * 0.95, 3.1, 0.8);
    for (let i = 0; i < (last ? 34 : 10 + index); i++) { // 星星的碎片彈開
      const a = (i / (last ? 34 : 10 + index)) * Math.PI * 2;
      const speed = (last ? 5.5 : 2.8) * (0.7 + Math.random() * 0.6);
      this.particles.spawn({ position: this.#p.set(x, 0.25, z), velocity: this.#v.set(Math.sin(a) * speed, 2.5 + Math.random() * (last ? 5 : 2.5), Math.cos(a) * speed), shape: i % 3 ? SHAPE.DROP : SHAPE.SPARK, color: i % 3 ? (i % 2 ? SEA : PALE) : GOLD, life: 0.4 + Math.random() * 0.3, size: i % 3 ? 0.12 : 0.16, gravity: 11, drag: 0.8, aspect: i % 3 ? 0.3 : 0 });
    }
  }

  /** 星圖上第 k 顆星現在的位置 */
  #spot(k, into) {
    const [x, y] = CHART[k] ?? [0, 0];
    return into.set(x * SPREAD, y * SPREAD, 0).applyQuaternion(this.#turn).add(this.#center);
  }

  draw(dt, { attack, zone, camera }) {
    this.#drawMuzzle(attack, camera);
    this.wall.userData.tick(dt);
    if (zone) { const away = this.#v.set(zone.position.x - camera.position.x, 0, zone.position.z - camera.position.z).normalize(); this.#center.set(zone.position.x + away.x * BEHIND, HEIGHT, zone.position.z + away.z * BEHIND); this.#age += dt; this.#rain(dt, zone); }
    const big = this.#stars[COUNT - 1];
    this.#fade = clamp01(this.#fade + (zone || (big && !big.gone) ? dt * 6 : -dt * 4));
    const show = this.#fade > 0;
    for (const m of [this.stars, this.lines, this.ring]) m.visible = show;
    if (!show) return;
    // 星圖斜斜地朝向鏡頭，從下方看得到整張圖
    const yaw = Math.atan2(camera.position.x - this.#center.x, camera.position.z - this.#center.z);
    this.#turn.setFromAxisAngle(this.#v.set(0, 1, 0), yaw).multiply(this.#q.setFromAxisAngle(this.#v.set(1, 0, 0), 0.25));
    const fold = big ? clamp01((1 - big.strike.remaining / big.strike.delay) / 0.35) : 0; // 收尾：整張星圖往中央聚攏
    const { uniforms } = this.ring.material;
    uniforms.reveal.value = clamp01(this.#age * 2.2);
    uniforms.time.value = this.stars.material.uniforms.time.value = this.time;
    uniforms.fade.value = this.#fade * (1 - fold);
    this.ring.position.copy(this.#center);
    this.ring.quaternion.copy(this.#turn);
    this.ring.scale.setScalar(SPREAD * 1.22 * (1 - fold * 0.8));
    this.#drawStars(dt, camera, fold);
    this.#drawLines(fold);
  }

  #drawStars(dt, camera, fold) {
    for (let k = 0; k < COUNT; k++) {
      const star = this.#stars[k];
      const last = k === COUNT - 1;
      let size = last ? 0 : 0.26 * pop(clamp01(this.#age * 5 - k * 0.3)) * (1 + 0.1 * Math.sin(this.time * 5 + k * 2));
      let bright = 0;
      this.#spot(k, this.#p);
      let roll = Math.sin(this.time * 1.6 + k) * 0.25;
      if (star) {
        const u = clamp01(1 - star.strike.remaining / star.strike.delay);
        if (star.gone) star.gone += dt;
        const start = last ? 0.35 : 0.2; // 先閃一下、變大，再掉下來
        const fall = clamp01((u - start) / (1 - start)) ** 2;
        size = star.gone ? Math.max(0, star.size * (1 - star.gone * 7)) : star.size * (last ? pop(clamp01(u / 0.4)) : 0.7 + 0.3 * clamp01(u * 5));
        bright = star.gone ? 1 : Math.max(0, 1 - Math.abs(u - start) * 6);
        const { x, z } = star.strike.position;
        this.#p.copy(last ? this.#center : star.from).lerp(this.#v.set(x, star.size * 0.6, z), star.gone ? 1 : fall);
        roll = fall * 9;
        if (fall > 0.02 && !star.gone) this.#trail(dt, star, last);
      } else if (fold) { this.#p.lerp(this.#center, fold); size *= 1 - fold; }
      this.#q.copy(camera.quaternion).multiply(this.#flat.setFromAxisAngle(this.#z, roll));
      this.stars.setMatrixAt(k, this.#m.compose(this.#p, this.#q, this.#v.setScalar(Math.max(size, 1e-4))));
      this.state.setXY(k, bright, this.#fade);
    }
    this.stars.instanceMatrix.needsUpdate = this.state.needsUpdate = true;
  }

  /** 流星的尾巴：水線拖在後面，夾著幾顆小星 */
  #trail(dt, star, last) {
    star.owed = Math.min(6, (star.owed ?? 0) + dt * (last ? 260 : 110));
    for (; star.owed >= 1; star.owed -= 1) {
      const r = star.size * 0.45;
      this.#tip.set(this.#p.x + (Math.random() - 0.5) * r * 2, this.#p.y + r * (0.6 + Math.random()), this.#p.z + (Math.random() - 0.5) * r * 2);
      const gold = Math.random() < 0.3;
      this.particles.spawn({ position: this.#tip, velocity: this.#v.set(0, -2.5, 0), color: gold ? GOLD : Math.random() < 0.5 ? SEA : PALE, life: 0.22 + Math.random() * 0.16, size: gold ? 0.11 : 0.09 + star.size * 0.1, drag: 1, stretch: gold ? 0 : 0.9 });
    }
  }

  #drawLines(fold) {
    LINES.forEach(([a, b], i) => {
      const [p, q] = [this.#spot(a, this.#p), this.#spot(b, this.#tip)];
      const cut = this.#stars[a] || this.#stars[b]; // 星星掉下來之後，連著它的線就斷了
      const length = p.distanceTo(q);
      const [[ax, ay], [bx, by]] = [CHART[a], CHART[b]];
      this.#q.copy(this.#turn).multiply(this.#flat.setFromAxisAngle(this.#z, Math.atan2(by - ay, bx - ax)));
      this.lines.setMatrixAt(i, this.#m.compose(p, this.#q, this.#v.set(length, 0.065, 1)));
      this.lineState.setXY(i, clamp01(this.#age * 3.2 - 0.35 - i * 0.14), cut ? 0 : this.#fade * (1 - fold));
    });
    this.lines.instanceMatrix.needsUpdate = this.lineState.needsUpdate = true;
  }

  /** 細雨：只有細線，越到後面越密 */
  #rain(dt, zone) {
    this.#owed = Math.min(8, this.#owed + dt * (110 + this.beats * 22));
    for (; this.#owed >= 1; this.#owed -= 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * zone.radius;
      this.#p.set(zone.position.x + Math.sin(a) * r, 3.9 + Math.random() * 1.4, zone.position.z + Math.cos(a) * r);
      this.particles.spawn({ position: this.#p, velocity: this.#v.set(0.3, -14, 0), color: Math.random() < 0.3 ? PALE : SEA, life: 0.3, size: 0.032, drag: 0, stretch: 1.3 });
    }
  }

  #drawMuzzle(attack, camera) {
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    const on = attack && t > 0.25 && t < 1.5;
    this.glow.userData.show(on ? (t < 1 ? clamp01((t - 0.25) * 1.5) * 0.75 : (1.5 - t) * 2) : 0, camera, t < 1 ? 0.25 + t * 0.25 : 0.65);
    if (!attack) return;
    this.view.model.bones.handR.localToWorld(this.#tip.set(...MUZZLE));
    this.glow.position.copy(this.#tip);
    if (this.#fired || t < 1) return;
    this.#fired = true;
    for (let i = 0; i < 26; i++) { // 一顆流星往天上射，尾巴是一道水柱
      this.#p.copy(this.#tip).setY(this.#tip.y + i * 0.11);
      this.particles.spawn({ position: this.#p, velocity: this.#v.set((Math.random() - 0.5) * 0.8, 12, (Math.random() - 0.5) * 0.8), color: i % 4 ? (i % 2 ? SEA : PALE) : GOLD, life: 0.25 + i * 0.006, size: 0.14, drag: 1.5, stretch: 1.2 });
    }
    this.mark(this.owner, this.#p.set(this.owner.position.x, 0.06, this.owner.position.z), { element: 'none', flat: true, size: 2.2, life: 0.5, color: SEA, light: SEA });
  }
}
