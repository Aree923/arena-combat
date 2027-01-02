import * as THREE from 'three';
import { hexagon } from '../animation/elsaPoses.js';
import { HANDOVER, encased } from '../animation/elsaActs.js';
import { UltimateStage, stageMaterial, tint } from './UltimateStage.js';

const BLUE = 0x58b4ea;
const ICE = 0xf2fcff;
const DEEP = 0x1c4a8c;
const COUNT = 6;
const SHOTS = 14; // 同時在飛的折射箭
const SPIKES = 8; // 破冰時往外衝的冰刺
const SHARDS = 50;
const BEAMS = 32;
const HALF = 1.45; // 鏡陣張開的半角：只站在離鏡頭較遠的那一側，不擋住人
const RADIUS = 2.7;
const TURN = 0.5; // 每支箭先在兩面鏡子之間折一次，這個比例之後才射向對手
const HOLD = 0.62; // 水晶花定格多久才碎
const BREAK = 0.4;

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => 1 - (1 - clamp01(u)) ** 3;
const smooth = (u) => { const t = clamp01(u); return t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0);

function build(position, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index ?? [...Array(position.length / 3).keys()]);
  return g;
}

/** 立著的六角水晶，高 1、底在原點。uv.x 的整數是第幾面，小數是離稜線多遠；uv.y 是高度 */
function crystalGeometry() {
  const position = [], uv = [];
  const at = (k, y) => [Math.sin((k / 6) * Math.PI * 2) * 0.13, y, Math.cos((k / 6) * Math.PI * 2) * 0.095];
  const tri = (face, ...points) => points.forEach(([p, e]) => { position.push(...p); uv.push(face + e * 0.96 + 0.01, p[1]); });
  for (let k = 0; k < 6; k++) {
    const [a, b, c, d] = [at(k, 0.2), at(k + 1, 0.2), at(k, 0.76), at(k + 1, 0.76)];
    const mid = (p, q) => p.map((v, i) => (v + q[i]) / 2);
    const [m, n] = [mid(a, b), mid(c, d)];
    tri(k, [a, 0], [m, 1], [n, 1]); tri(k, [a, 0], [n, 1], [c, 0]); tri(k, [m, 1], [b, 0], [d, 0]); tri(k, [m, 1], [d, 0], [n, 1]);
    tri(k, [c, 0], [n, 1], [[0, 1, 0], 0.35]); tri(k, [n, 1], [d, 0], [[0, 1, 0], 0.35]);
    tri(k, [a, 0], [[0, 0, 0], 0.35], [m, 1]); tri(k, [m, 1], [[0, 0, 0], 0.35], [b, 0]);
  }
  return build(position, uv);
}

/** 細長的八面體，沿 +y 長 1：折射箭與碎片共用 */
function shardGeometry() {
  const position = [], uv = [];
  const ring = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, z]) => [x * 0.07, 0.66, z * 0.07]);
  for (let k = 0; k < 4; k++) for (const tip of [1, 0]) for (const [p, e] of [[ring[k], 0], [ring[(k + 1) % 4], 1], [[0, tip, 0], 0.5]]) { position.push(...p); uv.push(k + e * 0.96 + 0.01, p[1]); }
  return build(position, uv);
}

/** 玻璃切面：每一面一個固定的色階，稜線全亮，斜斜的反光慢慢掃過；受光越多越白，碎掉時由裂縫散開 */
const GLASS = `float k=floor(vUv.x), e=fract(vUv.x), v=vUv.y, heat=vState.x, gone=vState.y;
  vec2 cell=vec2(k*2.3+e*1.6,v*6.); float shard=hash(floor(cell+vec2(floor(v*6.+e)*.5,0.))+k); if(shard<gone*1.05-.02) discard;
  float tone=hash(vec2(k,3.7)); vec3 c=mix(deep,color,.12+.95*tone); c=mix(c,light,pow(v,3.)*.3);
  float sweep=fract(v*.7+k*.37-time*.3); c=mix(c,light,smoothstep(.8,.97,sweep)*step(sweep,.97)*.55+step(.5,e)*step(v,.76)*.12);
  vec3 rainbow=.5+.5*cos(6.28318*(v*1.3+k*.16+vec3(0.,.33,.67))); c=mix(c,rainbow*.45+.55,step(e,.3)*.5);
  c=mix(c,light,step(e,.1)); c=mix(c,vec3(1.),heat*.7); float crack=step(abs(shard-gone),.06)*step(.01,gone); c=mix(c,vec3(1.),crack);`;

/** 封住她的冰：中間一塊大的六角水晶，腳邊五塊小的往外斜。uv 與 crystalGeometry 相同，小塊的面編號加 6 */
function coffinGeometry() {
  const position = [], uv = [];
  const grow = (x, z, r, h, lean, turn, kind, high) => {
    const at = (k, y, s = 1) => { const a = (k / 6) * Math.PI * 2 + turn; return [x + Math.sin(a) * r * s + x * lean * y, y * h, z + Math.cos(a) * r * s + z * lean * y]; };
    for (let k = 0; k < 6; k++) {
      const put = (...points) => points.forEach(([p, e, v]) => { position.push(...p); uv.push(kind + k + e * 0.96 + 0.01, v); });
      const [a, b, c, d] = [at(k, 0, 0.86), at(k + 1, 0, 0.86), at(k, high), at(k + 1, high)];
      const tip = [x + x * lean, h, z + z * lean];
      put([a, 0, 0], [b, 1, 0], [d, 1, high]);
      put([a, 0, 0], [d, 1, high], [c, 0, high]);
      put([c, 0, high], [d, 1, high], [tip, 0.5, 1]);
    }
  };
  grow(0, 0, 0.66, 2.55, 0, 0.46, 0, 0.8);
  [[0.9, 0.95], [2.2, 0.7], [3.5, 1.05], [4.7, 0.75], [5.7, 0.55]].forEach(([a, h], i) => grow(Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.17, h, 0.55, i, 6, 0.62));
  return build(position, uv);
}

/** 冰：看得到裡面的人，稜線與斜光是實的；裂痕隨著 crack 一道一道長出來 */
const COFFIN = `float k=floor(vUv.x), e=fract(vUv.x), v=vUv.y; float big=1.-step(6.,k); float tone=hash(vec2(k,5.1));
  float rim=max(step(e,.035+.045*(1.-big)),step(.965-.045*(1.-big),e)); rim=max(rim,step(abs(v-.8),.006)*big);
  float q=fract(v*1.1+e*.5+tone); float sheen=step(.74,q)*step(q,.86)+step(.9,q)*step(q,.925);
  float line=0.; for(int i=0;i<3;i++){ float o=float(i)*7.3+k*3.1; float y=v*(5.+float(i))+hash(vec2(o,2.)); float n=floor(y); float x=mix(hash(vec2(n,o)),hash(vec2(n+1.,o)),fract(y))*.9+.05;
    float on=step(hash(vec2(o,8.))*.25+abs(v-.25-.5*hash(vec2(o,4.)))*1.1,crack); line=max(line,step(abs(e-x),.012+.012*crack)*on); }
  float facet=step(.5,hash(vec2(floor(v*3.+e*1.2),k)))*.12; float foot=smoothstep(.45,0.,v);
  vec3 c=mix(mix(deep,color,.62),color,tone+facet); c=mix(c,light,clamp(foot*.45+sheen*.35+facet,0.,1.)); c=mix(c,light,max(rim,line)); c=mix(c,vec3(1.),heat);
  float a=.38+.16*tone+facet+foot*.25+sheen*.1+(1.-big)*.22; a=max(a,max(rim,line)*.97); gl_FragColor=vec4(c,clamp(a+heat*.5,0.,1.)*fade);`;

/** 破冰範圍：預告開始時外圈亮起，它就是炸到哪裡；冰霜由她腳下往外長，長到外圈就是破冰的時候 */
const FROST = `vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.x,p.y);
  float s=abs(mod(a,1.0472)-.5236); float spoke=abs(sin(s))*r; float side=abs(fract(r*7.-s*1.6)-.5); float fern=step(spoke,.012+.012*(1.-r))+step(side,.07)*step(s,.34)*step(.1,r);
  float grown=step(r,charge); float edge=(step(.978,r)+step(abs(r-.95),.004))*warn; float front=step(abs(r-charge),.007)*step(.02,charge);
  float hex=r*cos(s); float wave=(step(abs(hex-blast),.022)+step(abs(hex-blast+.07),.008))*step(.01,blast)*(1.2-blast); float n=noise(p*5.); vec3 c=mix(color,light,clamp(fern*.75+edge*.8+front+n*.15+wave*2.,0.,1.)); c=mix(c,vec3(1.),flash);
  float al=edge*.95+grown*(.26+.14*n+min(fern,1.)*.4)+front*.9+wave+flash*(.75-r*.35); if(al<.01) discard; gl_FragColor=vec4(c,min(al,1.)*fade);`;

/** 鏡面：一池平靜的水。六角星線、落點的漣漪；最後沿著裂縫一片片掉落 */
const POOL = `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.x,p.y); if(r>reveal) discard;
  vec2 g=vec2(r*7.,a*3.8197); g.y+=step(1.,mod(g.x,2.))*.5; vec2 id=floor(g); float cell=hash(id); if(cell<broken*1.1-.05) discard;
  float seam=min(abs(fract(g.x)-.5),abs(fract(g.y)-.5)*r*1.6); float crack=step(.465,abs(fract(g.x)-.5))+step(.5-.03/max(r,.1),abs(fract(g.y)-.5));
  float s=abs(mod(a+.5236,1.0472)-.5236), hex=r*cos(s), star=r*cos(mod(a,1.0472)-.5236);
  float line=step(abs(hex-.84),.007)+step(abs(star-.84),.007)+step(abs(r-.985),.01)+step(abs(hex-.42),.005);
  float wave=0.; wave+=step(abs(r-ring),.016+.02*(1.-ring))*(1.-ring); 
  float sky=noise(p*2.4+vec2(time*.12,0.)); float glint=step(.72,fract((p.x+p.y*.6)*1.5+sky*.35))*.35;
  vec3 c=mix(deep,color,.35+sky*.5); c=mix(c,light,glint+min(line+wave*1.4,1.)*.9+step(reveal-.05,r)*.6); c=mix(c,vec3(1.),clamp(crack*power,0.,1.));
  gl_FragColor=vec4(c,(.34+.5*min(1.,line+wave+crack*power)+glint*.35)*fade*(1.-smoothstep(.92,1.02,r)*.4));`;

/**
 * 艾莎「萬鏡箭雨」：她把自己封進冰裡，身後的六塊水晶石飛出去，在對手身後長成六面水晶鏡。光從冰的尖端射出，
 * 在鏡子之間折了又折，一次比一次粗，冰上的裂痕也越來越多；最後六面鏡子射向中央，開成一朵水晶花，
 * 冰跟著炸開，冰刺從她四周衝到範圍的邊緣，然後全部碎掉。
 */
export class MirrorStage extends UltimateStage {
  #mode = 'none'; // none → lift（升空）→ array（鏡陣）→ dive（射向中央）→ bloom（水晶花）→ none
  #clock = 0;
  #placed = 0;
  #gone = 1;
  #heat = new Array(COUNT).fill(0);
  #glass = Array.from({ length: COUNT }, () => ({ at: new THREE.Vector3(), from: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), size: 0 }));
  #center = new THREE.Vector3();
  #away = new THREE.Vector3(0, 0, 1);
  #locked = false;
  #last = null;
  #shots = new Map();
  #beams = Array.from({ length: BEAMS }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), age: 9, life: 1, width: 0 }));
  #next = 0;
  #shards = Array.from({ length: SHARDS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, size: 0, age: 9 }));
  #ring = 1;
  #ice = 0; // 冰長到哪裡（0～1）
  #iceHeat = 0;
  #crack = 0;
  #broke = -1; // 破冰後過了幾秒；-1 還沒破
  #radius = 4;
  #blast = null; // 破冰的落點：出現時開始預告，落下時冰就炸開
  #home = new THREE.Vector3();
  #loosed = true;
  #p = new THREE.Vector3();
  #q = new THREE.Quaternion();
  #v = new THREE.Vector3();
  #s = new THREE.Vector3();
  #m = new THREE.Matrix4();
  #turn = new THREE.Quaternion();

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'elsa_u', beat: 'elsa_u', finale: 'elsa_break' });
    const colors = () => ({ color: tint(BLUE), light: tint(ICE), deep: tint(DEEP) });
    const states = (geometry, count) => { const s = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('state', s); return s; };
    const crystal = crystalGeometry(), sliver = shardGeometry(), ray = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
    this.pool = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(POOL, { ...colors(), reveal: { value: 0 }, ring: { value: 1 }, broken: { value: 0 }, power: { value: 0 } }), { order: 1 });
    this.glassState = states(crystal, COUNT + SPIKES);
    this.glass = this.add(crystal, stageMaterial(`${GLASS} gl_FragColor=vec4(c,.9);`, colors(), { state: true, depthWrite: true, side: THREE.FrontSide }), { order: 1, count: COUNT + SPIKES });
    this.sliverState = states(sliver, SHOTS + SHARDS);
    this.slivers = this.add(sliver, stageMaterial(`float k=floor(vUv.x), e=fract(vUv.x); vec3 c=mix(color,light,.25+.6*hash(vec2(k,1.3))); c=mix(c,vec3(1.),max(vState.x,step(e,.12))); c=mix(c,deep,step(.92,e)*.6); gl_FragColor=vec4(c,1.-vState.y);`, colors(), { state: true }), { order: 3, count: SHOTS + SHARDS });
    this.beamState = states(ray, BEAMS);
    this.rays = this.add(ray, stageMaterial(`float u=abs(vUv.y*2.-1.); float w=vState.x; if(u>w) discard; float q=u/max(w,.01);
      vec3 edge=mix(color,.6+.4*cos(6.28318*(vUv.x*1.5+vec3(0.,.33,.67))),.45); vec3 c=mix(vec3(1.),edge,smoothstep(.3,.55,q)); gl_FragColor=vec4(c,(1.-smoothstep(.75,1.,q)*.6)*vState.y);`, colors(), { state: true }), { order: 3, count: BEAMS });
    this.ice = this.add(coffinGeometry(), stageMaterial(COFFIN, { ...colors(), crack: { value: 0 }, heat: { value: 0 } }, { side: THREE.FrontSide }), { order: 4 });
    this.frost = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(FROST, { ...colors(), charge: { value: 0 }, warn: { value: 0 }, blast: { value: 0 }, flash: { value: 0 } }), { order: 1 });
  }

  onCast() {
    this.#mode = 'none';
    this.#clock = 0;
    this.#gone = 0;
    this.#last = null;
    this.#locked = false;
    this.#loosed = false;
    this.#ice = this.#crack = this.#iceHeat = 0;
    this.#broke = -1;
    this.#blast = null;
    this.#shots.clear();
    this.#heat.fill(0);
    this.pool.material.uniforms.broken.value = 0;
    this.pool.material.uniforms.reveal.value = 0;
  }

  get #total() { return this.owner.skills.list.find((s) => s.id === this.ids.ultimate).waves.count; }

  onFall(strike, index) {
    if (strike.def.shatters) { this.#blast = strike; this.#radius = strike.radius; return; } // 破冰的預告
    const { x, z } = strike.position;
    if (!this.#locked) { // 第一箭出手：六塊水晶石飛去對手身後
      this.#locked = true;
      this.#center.set(x, 0, z);
      this.#mode = 'array';
      this.#clock = 0;
      for (const g of this.#glass) g.from.copy(g.at);
    }
    if (index >= this.#total - 1) {
      this.#last = strike;
      this.#mode = 'dive';
      for (const g of this.#glass) g.from.copy(g.at);
      return;
    }
    // 由一側的鏡子折到另一側，再射向對手；每次換一對
    const a = (index * 2 + (index >> 1)) % COUNT;
    this.#shots.set(strike, { a, b: (COUNT - 1 - a + (index % 3 === 2 ? 1 : 0)) % COUNT, index, from: 0.55 + (index % 3) * 0.2, to: 0.5 + ((index + 1) % 3) * 0.2, bounced: false });
  }

  onLand(strike, index) {
    if (strike.def.shatters) { this.#blast = null; if (this.#broke < 0) this.#break(); return; }
    const { x, z } = strike.position;
    if (strike === this.#last) { this.#bloom(x, z); return; }
    const shot = this.#shots.get(strike);
    this.#shots.delete(strike);
    if (!shot) return;
    this.#chip(index);
    const grow = 1 + index * 0.1;
    this.#beam(this.#spot(shot.b, shot.to, this.#p), this.#v.set(x, 0.35, z), 0.2, 0.13 * grow);
    this.#ring = 0;
    this.mark(this.owner, this.#p.set(x, 0.07, z), { flat: true, form: 'round', size: 1.2 * grow, life: 0.28, color: BLUE, light: ICE });
    this.#burst(x, 0.15, z, 2 + (index >> 2), 2.4 * grow, 0.34 * grow);
    for (let i = 0; i < 7; i++) this.particles.spawn({ position: this.#p.set(x, 0.3, z), velocity: this.#v.set((Math.random() - 0.5) * 7, 1.5 + Math.random() * 4 * grow, (Math.random() - 0.5) * 7), color: i % 2 ? BLUE : ICE, life: 0.28, size: 0.07, drag: 3, stretch: 1.2 });
  }

  /** 冰擋下一擊：面向對手的那一側亮起一片六角形，冰多一道裂痕，碎冰往外彈 */
  onShield({ attacker }) {
    if (this.#broke >= 0) return;
    this.#iceHeat = Math.max(this.#iceHeat, 0.55);
    this.#crack = Math.min(0.8, this.#crack + 0.12);
    const dir = this.#s.set(attacker.position.x - this.#home.x, 0, attacker.position.z - this.#home.z).normalize();
    const at = (k, r, out) => { const a = (k / 6) * Math.PI * 2; return out.set(this.#home.x + dir.x * 0.82 + dir.z * Math.sin(a) * r, 1.2 + Math.cos(a) * r, this.#home.z + dir.z * 0.82 - dir.x * Math.sin(a) * r); };
    for (let k = 0; k < 6; k++) { this.#beam(at(k, 0.62, this.#p), at(k + 1, 0.62, this.#v), 0.3, 0.05); if (k % 2) this.#beam(at(k, 0.62, this.#p), at(k + 3, 0.62, this.#v), 0.18, 0.03); }
    at(0, 0, this.#p);
    this.#burst(this.#p.x, this.#p.y, this.#p.z, 4, 2.4, 0.26);
    const { x, y, z } = this.#p;
    for (let i = 0; i < 12; i++) this.particles.spawn({ position: this.#p.set(x, y, z), velocity: this.#v.set(dir.x * 5 + (Math.random() - 0.5) * 7, (Math.random() - 0.3) * 6, dir.z * 5 + (Math.random() - 0.5) * 7), color: i % 2 ? BLUE : ICE, life: 0.26, size: 0.08, drag: 3, stretch: 1.3 });
  }

  /** 破冰打中：冰刺在對手身上炸成一團碎冰 */
  onHit(attack, point) {
    if (attack.id !== 'elsa_break') return;
    const { x, y, z } = point;
    this.#burst(x, y, z, 8, 4, 0.4);
    this.mark(this.owner, this.#p.set(x, y, z), { element: 'none', size: 1.3, life: 0.22, color: BLUE, light: ICE });
    for (let i = 0; i < 14; i++) this.particles.spawn({ position: this.#p.set(x, y, z), velocity: this.#v.set((Math.random() - 0.5) * 11, (Math.random() - 0.2) * 7, (Math.random() - 0.5) * 11), color: i % 2 ? BLUE : ICE, life: 0.3, size: 0.09, drag: 3, stretch: 1.4 });
  }

  /** 每折中一下，冰就多一道裂痕，掉下一點碎冰 */
  #chip(index) {
    if (this.#broke >= 0) return;
    this.#crack = Math.max(this.#crack, (index + 1) / this.#total * 0.75);
    this.#iceHeat = Math.max(this.#iceHeat, 0.28);
    const a = index * 2.4;
    if (index % 2) this.#burst(this.#home.x + Math.sin(a) * 0.55, 1 + (index % 4) * 0.3, this.#home.z + Math.cos(a) * 0.55, 1, 1.4, 0.2);
  }

  /** 六面鏡子在中央開成水晶花 */
  #bloom(x, z) {
    this.#mode = 'bloom';
    this.#clock = 0;
    this.#center.set(x, 0, z);
    this.#last = null;
    this.#ring = 0;
    this.#heat.fill(1);
    for (const size of [2.4, 4.2]) this.mark(this.owner, this.#p.set(x, 0.07, z), { element: 'none', flat: true, size, life: 0.5, color: BLUE, light: ICE });
    this.#burst(x, 0.4, z, 14, 6, 0.55);
    for (let i = 0; i < 30; i++) { const a = Math.random() * Math.PI * 2; this.particles.spawn({ position: this.#p.set(x, 0.5, z), velocity: this.#v.set(Math.sin(a) * 9, Math.random() * 7, Math.cos(a) * 9), color: i % 3 ? ICE : BLUE, life: 0.42, size: 0.1, drag: 3, stretch: 1.5 }); }
  }

  #burst(x, y, z, count, speed, size) {
    for (let i = 0; i < count; i++) {
      const s = this.#shards[this.#next++ % SHARDS];
      const a = Math.random() * Math.PI * 2;
      s.at.set(x, y + Math.random() * 0.3, z);
      s.v.set(Math.sin(a) * speed * (0.5 + Math.random() * 0.5), speed * (0.5 + Math.random() * 0.7), Math.cos(a) * speed * (0.5 + Math.random() * 0.5));
      Object.assign(s, { spin: (Math.random() - 0.5) * 20, size: size * (0.6 + Math.random() * 0.6), age: 0 });
    }
  }

  #beam(a, b, life, width) {
    let old = this.#beams[0];
    for (const beam of this.#beams) if (beam.life - beam.age < old.life - old.age) old = beam;
    old.a.copy(a);
    old.b.copy(b);
    Object.assign(old, { life, width, age: 0 });
  }

  /** 第 i 面鏡子上、高度比例 h 的點 */
  #spot(i, h, out) { const g = this.#glass[i]; return out.copy(g.axis).multiplyScalar(g.size * h).add(g.at); }

  draw(dt, { attack, falling, camera }) {
    const { owner } = this;
    this.#clock += dt;
    this.#ring = Math.min(1, this.#ring + dt * 2.6);
    for (let i = 0; i < COUNT; i++) this.#heat[i] = Math.max(0, this.#heat[i] - dt * 4);
    const t = attack ? attack.elapsed / attack.def.windup : 9;
    let aim = null;
    for (const strike of falling.keys()) if (!strike.def.shatters) aim = strike;
    if (this.#mode === 'none' && attack && !this.#locked && t >= HANDOVER) { this.#mode = 'lift'; this.#clock = 0; }
    if ((this.#mode === 'lift' && !attack) || (this.#mode === 'array' && !attack && !aim) || !owner.isAlive) { if (this.#mode !== 'none' && this.#mode !== 'bloom') this.#mode = 'fade'; }
    if (!owner.isAlive && this.#mode === 'bloom') this.#clock = Math.max(this.#clock, HOLD);
    if (this.#mode !== 'bloom') {
      const near = this.#locked ? this.#center : owner.position;
      this.#away.set(near.x - camera.position.x, 0, near.z - camera.position.z).normalize();
    }
    if (aim && this.#mode === 'array') { // 鏡陣跟著對手滑動
      this.#p.set(aim.position.x, 0, aim.position.z).sub(this.#center);
      this.#center.addScaledVector(this.#p, Math.min(1, dt * 5));
    }
    this.#drawIce(dt, attack);
    this.#loose(attack, t);
    this.#moveGlass(dt);
    this.#drawGlass();
    this.#drawShots(dt);
    this.#drawBeams(dt, camera);
    this.#drawPool(dt);
  }

  #moveGlass(dt) {
    const { owner } = this;
    const [s, c] = [Math.sin(owner.yaw), Math.cos(owner.yaw)];
    const face = Math.atan2(this.#away.x, this.#away.z);
    if (this.#mode === 'fade' || this.#mode === 'none') {
      this.#gone = Math.min(1, this.#gone + dt * 3);
      if (this.#gone >= 1) this.#mode = 'none';
      return;
    }
    const ring = this.#mode === 'lift' ? hexagon([0, 1.5, -0.12], 0.78, 1.2) : null;
    this.#gone = this.#mode === 'bloom' ? clamp01((this.#clock - HOLD) / BREAK) : 0;
    this.#glass.forEach((g, i) => {
      const spread = i / (COUNT - 1) * 2 - 1; // 由左到右
      const a = face + spread * HALF;
      const tall = 2.15 + (i % 2 ? 0.45 : 0) + (1 - Math.abs(spread)) * 0.35;
      if (ring) { // 從她身邊散開、升高、放大
        const u = ease(this.#clock / 0.15);
        const [x, y, z] = ring[i];
        const k = 1 + u * 0.55;
        g.at.set(owner.position.x + (x * c + z * s) * k * 1.03, y * 1.03 - 0.17 + u * 0.3, owner.position.z + (-x * s + z * c) * k * 1.03);
        g.axis.copy(UP);
        g.size = 0.36 + u * 0.3;
        return;
      }
      this.#p.set(this.#center.x + Math.sin(a) * RADIUS, 0.03, this.#center.z + Math.cos(a) * RADIUS);
      if (this.#mode === 'array') {
        const u = clamp01((this.#clock - i * 0.018) / 0.24);
        const k = smooth(u);
        g.at.lerpVectors(g.from, this.#p, k).y += Math.sin(k * Math.PI) * 0.9;
        g.size = 0.66 + (tall - 0.66) * ease((u - 0.35) / 0.65);
        g.axis.set(Math.sin(a) * 0.1, 1, Math.cos(a) * 0.1).normalize();
        if (u > 0.98 && this.#placed !== i + 1 && this.#clock < 0.45) { this.#placed = i + 1; this.#burst(this.#p.x, 0.1, this.#p.z, 1, 2, 0.25); }
        return;
      }
      if (this.#mode === 'dive') { // 先拔起後仰蓄力，再一起射進中央
        const strike = this.#last;
        const u = 1 - strike.remaining / strike.delay;
        const rise = ease(u / 0.5);
        const drop = clamp01((u - 0.6) / 0.4) ** 2.4;
        this.#heat[i] = Math.max(this.#heat[i], rise * 0.55 + drop * 0.45);
        this.#v.set(strike.position.x, 0.9, strike.position.z);
        this.#p.set(strike.position.x + Math.sin(a) * (RADIUS + 0.5), 1.5 + (1 - Math.abs(spread)) * 0.5, strike.position.z + Math.cos(a) * (RADIUS + 0.5));
        this.#s.subVectors(this.#v, this.#p).normalize();
        g.axis.set(Math.sin(a) * 0.1, 1, Math.cos(a) * 0.1).lerp(this.#s, smooth(u / 0.45)).normalize();
        g.size = tall * (1 - rise * 0.25);
        g.at.lerpVectors(g.from, this.#p, rise).addScaledVector(this.#s, -g.size * 0.5 * rise).lerp(this.#v.addScaledVector(this.#s, -g.size * 0.9), drop);
        return;
      }
      // 水晶花：底部在對手背後收在一起，尖端往外張開，中間最高
      const open = ease(this.#clock / 0.12);
      const lean = spread * 1.12;
      g.at.set(this.#center.x + this.#away.x * 0.75 + this.#away.z * spread * 0.55, -0.12, this.#center.z + this.#away.z * 0.75 - this.#away.x * spread * 0.55);
      g.axis.set(this.#away.z * Math.sin(lean) + this.#away.x * 0.22, Math.cos(lean), -this.#away.x * Math.sin(lean) + this.#away.z * 0.22).normalize();
      g.size = (3.5 - Math.abs(spread) * 0.7) * (0.25 + 0.75 * open) * (1 + Math.min(this.#clock, HOLD) * 0.05);
    });
    if (this.#mode !== 'bloom') return;
    if (this.#clock >= HOLD && this.#clock - dt < HOLD) for (const g of this.#glass) { this.#spot(this.#glass.indexOf(g), 0.55, this.#p); this.#burst(this.#p.x, this.#p.y, this.#p.z, 5, 3, 0.5); }
    if (this.#clock > HOLD + BREAK) this.#mode = 'none';
  }

  #drawGlass() {
    const { glass } = this;
    const array = this.#gone < 1 && this.#mode !== 'none';
    const spikes = this.#broke >= 0 && this.#broke < 0.75;
    glass.visible = array || spikes;
    if (!glass.visible) return;
    this.#drawSpikes(spikes);
    const face = Math.atan2(this.#away.x, this.#away.z) + Math.PI;
    this.#glass.forEach((g, i) => {
      this.#q.setFromUnitVectors(UP, g.axis).multiply(this.#turn.setFromAxisAngle(UP, face + (i - 2.5) * 0.22));
      const thick = this.#mode === 'lift' ? 1 : 1.25;
      const size = array ? g.size : 0;
      glass.setMatrixAt(i, this.#m.compose(g.at, this.#q, this.#s.set(size * thick, size, size * thick)));
      this.glassState.setXY(i, this.#heat[i], this.#gone);
    });
    glass.material.uniforms.time.value = this.time;
    this.glassState.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  }

  /** 折射箭：鏡子 → 鏡子 → 對手，走過的路留下一道光；後面的欄位是碎片 */
  #drawShots(dt) {
    const { slivers } = this;
    let n = 0, shown = false;
    const put = (at, axis, length, width, heat, gone) => {
      slivers.setMatrixAt(n, this.#m.compose(at, this.#q.setFromUnitVectors(UP, axis), this.#s.set(width, length, width)));
      this.sliverState.setXY(n++, heat, gone);
      shown ||= length > 0;
    };
    const from = this.#p, to = this.#v;
    const head = new THREE.Vector3(), axis = new THREE.Vector3();
    for (const [strike, shot] of this.#shots) {
      if (n >= SHOTS || !this.owner.isAlive) break;
      const u = 1 - strike.remaining / strike.delay;
      const grow = 1 + shot.index * 0.1;
      if (this.#clock < 0.26 && this.#mode === 'array') continue; // 鏡子還沒站定，光先不折
      const second = u >= TURN;
      this.#spot(shot.a, shot.from, from);
      this.#spot(shot.b, shot.to, to);
      if (second && !shot.bounced) {
        shot.bounced = true;
        this.#heat[shot.b] = 1;
        this.#beam(from, to, 0.2, 0.075 * grow);
        for (let i = 0; i < 4; i++) this.particles.spawn({ position: to, velocity: axis.set((Math.random() - 0.5) * 5, (Math.random() - 0.3) * 5, (Math.random() - 0.5) * 5), color: ICE, life: 0.2, size: 0.07, drag: 3, stretch: 1.2 });
      }
      if (!second) this.#heat[shot.a] = Math.max(this.#heat[shot.a], 1 - u * 3);
      if (second) { from.copy(to); to.set(strike.position.x, 0.5, strike.position.z); }
      const k = second ? ((u - TURN) / (1 - TURN)) ** 1.5 : u / TURN;
      head.lerpVectors(from, to, k);
      axis.subVectors(to, from).normalize();
      this.#live.push({ a: from.clone(), b: head.clone(), width: 0.07 * grow });
      put(head.addScaledVector(axis, -0.4 * grow), axis, 0.95 * grow, 1.5 * grow, 0.45, 0);
    }
    while (n < SHOTS) put(head.set(0, -9, 0), UP, 0, 0, 0, 1);
    for (const s of this.#shards) {
      s.age += dt;
      const life = 0.75;
      if (s.age < life) { s.v.y -= 14 * dt; s.at.addScaledVector(s.v, dt); if (s.at.y < 0.04) { s.at.y = 0.04; s.v.set(s.v.x * 0.6, Math.abs(s.v.y) * 0.3, s.v.z * 0.6); } }
      axis.set(Math.sin(s.age * s.spin + s.spin), Math.cos(s.age * s.spin), Math.sin(s.spin * 3)).normalize();
      const on = s.age < life;
      put(s.at, axis, on ? s.size : 0, on ? s.size * 2 : 0, 0.2, on ? smooth((s.age - life * 0.6) / (life * 0.4)) : 1);
    }
    slivers.visible = shown;
    if (shown) this.sliverState.needsUpdate = slivers.instanceMatrix.needsUpdate = true;
  }
  #live = [];

  #drawBeams(dt, camera) {
    const { rays } = this;
    const list = [];
    for (const b of this.#beams) { b.age += dt; if (b.age < b.life) list.push([b.a, b.b, b.width * (1 - b.age / b.life), 1]); }
    for (const b of this.#live) list.push([b.a, b.b, b.width, 0.95]);
    this.#live.length = 0;
    rays.visible = list.length > 0;
    if (!rays.visible) return;
    const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < BEAMS; i++) {
      const [a, b, width = 0, alpha = 0] = list[i] ?? [];
      if (!a || a.distanceToSquared(b) < 1e-4) { rays.setMatrixAt(i, this.#m.makeScale(0, 0, 0)); continue; }
      x.subVectors(b, a);
      y.subVectors(camera.position, a).cross(x).normalize();
      z.crossVectors(x, y).normalize();
      rays.setMatrixAt(i, this.#m.makeBasis(x, y.multiplyScalar(width * 2), z).setPosition(a));
      this.beamState.setXY(i, 1, alpha);
    }
    this.beamState.needsUpdate = rays.instanceMatrix.needsUpdate = true;
  }

  #drawPool(dt) {
    const { pool } = this;
    const { uniforms } = pool.material;
    const on = this.#mode === 'array' || this.#mode === 'dive' || (this.#mode === 'bloom' && this.#clock < HOLD + BREAK);
    uniforms.fade.value = clamp01(uniforms.fade.value + (on ? dt * 8 : -dt * 5));
    pool.visible = uniforms.fade.value > 0;
    if (!pool.visible) return;
    pool.position.set(this.#center.x, 0.035, this.#center.z);
    pool.scale.setScalar(RADIUS + 0.75);
    uniforms.time.value = this.time;
    uniforms.ring.value = this.#ring;
    if (on) uniforms.reveal.value = Math.min(1.01, uniforms.reveal.value + dt * 3.4);
    uniforms.power.value = this.#mode === 'bloom' ? 1 : this.#mode === 'dive' ? 0.5 : 0;
    uniforms.broken.value = this.#mode === 'bloom' ? clamp01((this.#clock - HOLD) / BREAK) : 0;
  }

  /** 冰由腳底往上封住她；破冰的前一刻全部發白，接著炸開 */
  #drawIce(dt, attack) {
    const { ice, frost, owner } = this;
    const live = attack && owner.isAlive;
    if (live) {
      const to = encased(attack.def);
      const t = attack.elapsed;
      const radius = this.#radius;
      this.#home.set(owner.position.x, 0, owner.position.z);
      if (this.#broke < 0) {
        this.#ice = ease((t - 0.03) / 0.2);
        const last = clamp01((t - to + 0.22) / 0.22);
        this.#crack = Math.max(this.#crack, last);
        this.#iceHeat = Math.max(this.#iceHeat, 1 - clamp01((t - 0.12) / 0.2), last ** 3);
        const near = this.#blast ? 1 - this.#blast.remaining / this.#blast.delay : 0; // 預告開始前，冰霜只在她腳邊
        frost.material.uniforms.charge.value = 1.15 / radius * ease(t / 0.3) + (1 - 1.15 / radius) * near ** 1.4;
        frost.material.uniforms.warn.value = ease(near * 5);
      }
    } else if (this.#broke < 0) this.#ice = 0; // 中途倒下：冰直接散掉
    if (this.#broke >= 0) this.#broke += dt;
    this.#iceHeat = Math.max(0, this.#iceHeat - dt * 3.5);
    ice.visible = this.#broke < 0 && this.#ice > 0;
    if (ice.visible) {
      const u = this.#ice;
      ice.position.copy(this.#home);
      ice.rotation.y = owner.yaw;
      ice.scale.set(0.75 + 0.25 * u, u, 0.75 + 0.25 * u);
      const { uniforms } = ice.material;
      uniforms.fade.value = 1;
      uniforms.crack.value = this.#crack;
      uniforms.heat.value = this.#iceHeat * 0.8;
    }
    const { uniforms } = frost.material;
    const held = this.#broke < 0 ? this.#ice > 0 : this.#broke < 0.35;
    uniforms.fade.value = clamp01(uniforms.fade.value + (held ? dt * 8 : -dt * 3.5));
    uniforms.flash.value = this.#broke >= 0 ? Math.max(0, 0.7 - this.#broke * 5) : 0;
    uniforms.blast.value = this.#broke >= 0 ? 1.1 * ease(this.#broke / 0.32) : 0;
    frost.visible = uniforms.fade.value > 0;
    frost.position.set(this.#home.x, 0.03, this.#home.z);
    frost.scale.setScalar(this.#radius);
  }

  #break() {
    this.#broke = 0;
    const { x, z } = this.#home;
    const r = this.#radius;
    this.frost.material.uniforms.charge.value = 1;
    for (let i = 0; i < 5; i++) this.#burst(x, 0.3 + i * 0.45, z, 5, r * 1.9, 0.62);
    for (let i = 0; i < 44; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = r * (2.4 + Math.random() * 2.2);
      this.particles.spawn({ position: this.#p.set(x + Math.sin(a) * 0.5, 0.2 + Math.random() * 1.9, z + Math.cos(a) * 0.5), velocity: this.#v.set(Math.sin(a) * speed, Math.random() * 3, Math.cos(a) * speed), color: i % 3 ? ICE : BLUE, life: 0.4, size: 0.1, drag: 4, stretch: 1.5 });
    }
  }

  /** 冰刺：從她腳邊斜著往外衝，尖端剛好到範圍的邊緣 */
  #drawSpikes(on) {
    const u = ease(this.#broke / 0.11);
    const gone = smooth((this.#broke - 0.34) / 0.36);
    for (let i = 0; i < SPIKES; i++) {
      const a = (i + 0.5) / SPIKES * Math.PI * 2 + this.owner.yaw;
      const lean = 1.02 + (i % 2) * 0.12;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const size = on ? this.#radius * (i % 2 ? 0.6 : 0.68) * u : 0;
      const from = this.#radius - Math.sin(lean) * size;
      this.#v.set(s * Math.sin(lean), Math.cos(lean), c * Math.sin(lean));
      this.#q.setFromUnitVectors(UP, this.#v).multiply(this.#turn.setFromAxisAngle(UP, a));
      this.glass.setMatrixAt(COUNT + i, this.#m.compose(this.#p.set(this.#home.x + s * (0.4 + (from - 0.4) * u), -0.1, this.#home.z + c * (0.4 + (from - 0.4) * u)), this.#q, this.#s.set(size * 1.25, size, size * 1.25)));
      this.glassState.setXY(COUNT + i, Math.max(0, 0.9 - this.#broke * 4), gone);
    }
  }

  /** 放光：一道光從冰的尖端射向鏡陣 */
  #loose(attack, t) {
    if (!attack || this.#loosed || t < 1 || !this.#locked) return;
    this.#loosed = true;
    this.#iceHeat = 0.7;
    this.#p.set(this.#home.x, 2.5, this.#home.z);
    this.#beam(this.#p, this.#v.set(this.#center.x + this.#away.x * RADIUS, 1.9, this.#center.z + this.#away.z * RADIUS), 0.42, 0.16);
    this.#burst(this.#home.x, 2.3, this.#home.z, 3, 2, 0.2);
  }
}
