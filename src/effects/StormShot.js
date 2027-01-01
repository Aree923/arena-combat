import * as THREE from 'three';
import { BowShot } from './BowShot.js';

const VIOLET = 0x7a4dff;
const PALE = 0xe9deff;
const QUILLS = 7; // 每邊翅膀幾根羽毛
const FEATHERS = 14;
const RING = 5.5; // 雷羽懸在外圈，不會站到兩人中間
const CLOUD = 6.2; // 雷從多高劈下來（公尺）
const BOLTS = 6;
const BOLT_LIFE = 0.3;
const FALL = 0.16; // 最後雷羽插到地上的時間
const NOISE = 'float hash(float n){ return fract(sin(n*127.1)*43758.5453); }';
/** 一根電光羽毛：中間一道白亮的羽軸，外緣被電流撕成鋸齒。u 為 -1～1，v 為根部到末端 */
const QUILL = `${NOISE}
  vec4 quill(float u,float v,float seed,float time,vec3 color,vec3 light,float heat){
    float jag=abs(fract(v*7.+seed*3.1)-.5)*.34+hash(floor(time*14.)+floor(v*9.)+seed*7.)*.12;
    float half_=sin(pow(clamp(v,0.,1.),.62)*3.1416)*.92; float e=abs(u)/max(.02,half_-jag*half_); if(e>1.) discard;
    float shaft=1.-smoothstep(.06,.2,abs(u)/max(.1,1.-v)); float barb=step(.72,fract(v*9.-abs(u)*1.6+seed));
    vec3 c=mix(color,light,max(barb*.55,smoothstep(.55,0.,e)*.7)+heat*.25); c=mix(c,color*.34,smoothstep(.74,.86,e)); c=mix(c,vec3(1.),shaft*.9);
    return vec4(c,.94); }`;

const plane = (rows) => {
  const g = new THREE.PlaneGeometry(2, 1, 1, rows).translate(0, 0.5, 0);
  return g.deleteAttribute('normal');
};

/**
 * 伊森專用的弓光：普攻與 Q、E 沿用 BowShot；大招「追獵雷雲」加上背後展開的雷翼、射進雲裡的一道雷、
 * 每次落雷真正劈下來的閃電，以及懸在外圈、最後一起插下的雷羽。只有畫面，不影響判定
 */
export class StormShot extends BowShot {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #v = new THREE.Vector3();
  #s = new THREE.Vector3();
  #time = 0;
  #open = 0;
  #fired = null;
  #rise = 0;
  #sunk = 0;
  #pulse = 0;
  #strikes = new Map();
  #next = 0;
  #done = false;

  constructor(onSkid, tools) {
    super(onSkid, tools);
    this.hazards = tools.hazards;
    this.uniforms = { time: { value: 0 }, color: { value: new THREE.Color(VIOLET) }, light: { value: new THREE.Color(PALE) } };
    this.wings = this.#createWings();
    this.ring = this.#createRing();
    this.bolts = Array.from({ length: BOLTS }, () => this.#createBolt());
    tools.scene?.add(this.wings, this.ring, ...this.bolts);
  }

  /** 雷翼：一張網格，羽毛在著色器裡由收攏轉到張開 */
  #createWings() {
    const quill = plane(6);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quill.index;
    geometry.setAttribute('position', quill.attributes.position);
    const slot = [];
    for (const side of [-1, 1]) for (let i = 0; i < QUILLS; i++) slot.push(side, i / (QUILLS - 1));
    geometry.setAttribute('slot', new THREE.InstancedBufferAttribute(new Float32Array(slot), 2));
    geometry.instanceCount = QUILLS * 2;
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, open: { value: 0 }, fade: { value: 0 }, heat: { value: 0 }, behind: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 slot; uniform float open; uniform float behind; uniform float time; varying vec3 vQ;
        void main(){ float k=slot.y, o=clamp(open*1.5-(1.-k)*.5,0.,1.); o=o*o*(3.-2.*o);
          float a=mix(-1.45,mix(mix(-.72,.72,behind),mix(1.12,1.38,behind),k),o)+sin(time*7.+k*2.)*.035*o, l=mix(.62,1.52,sin((k*.72+.28)*1.5708))*(.35+.65*o), w=mix(.11,.17,k)*(1.-.3*behind);
          vec2 d=vec2(cos(a),sin(a)), n=vec2(-d.y,d.x), p=vec2(.1,.02+k*.1)+d*position.y*l+n*position.x*w;
          vQ=vec3(position.x,position.y,k+slot.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*slot.x,p.y,-.16-position.y*(.3+.45*k)*o-k*.03,1.); }`,
      fragmentShader: `varying vec3 vQ; uniform float time; uniform float fade; uniform float heat; uniform vec3 color; uniform vec3 light; ${QUILL}
        void main(){ vec4 c=quill(vQ.x,vQ.y,vQ.z,time,color,light,heat); gl_FragColor=vec4(c.rgb,c.a*fade);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    quill.dispose();
    return mesh;
  }

  /** 外圈懸空的雷羽，羽尖朝下 */
  #createRing() {
    const geometry = plane(4);
    const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, fade: { value: 0 }, heat: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vQ; void main(){ vQ=vec3(position.x,1.-position.y,instanceMatrix[3].x+instanceMatrix[3].z); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vQ; uniform float time; uniform float fade; uniform float heat; uniform vec3 color; uniform vec3 light; ${QUILL}
        void main(){ vec4 c=quill(vQ.x,vQ.y,floor(vQ.z*3.),time,color,light,heat); gl_FragColor=vec4(c.rgb,c.a*fade);
          #include <colorspace_fragment>
        }`,
    }), FEATHERS);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  /** 一道閃電：主幹加三根分岔，在著色器裡面向鏡頭折成鋸齒 */
  #createBolt() {
    const [position, lane, index] = [[], [], []];
    for (const [from, to, lean, width] of [[0, 1, 0, 1], [0.34, 0.66, 0.5, 0.42], [0.52, 0.86, -0.56, 0.42], [0.16, 0.4, -0.4, 0.34]]) {
      const base = position.length / 3;
      const n = lean ? 6 : 20;
      for (let i = 0; i <= n; i++) {
        const t = from + ((to - from) * i) / n;
        for (const s of [-1, 1]) { position.push(s, t, i / n); lane.push(lean, width * (lean ? 1 - i / n : 1), from); }
        if (i < n) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, age: { value: 1 }, seed: { value: 0 }, from: { value: new THREE.Vector3() }, to: { value: new THREE.Vector3() }, size: { value: 1 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 lane; uniform vec3 from; uniform vec3 to; uniform float seed; uniform float size; uniform float age; varying vec2 vB; ${NOISE}
        float zig(float t,float k){ float i=floor(t*20.+.5); return ((hash(i+seed*13.+k)-.5)*.3+(hash(floor(i/3.)+seed*5.+k)-.5)*.5)*smoothstep(0.,.08,t)*smoothstep(1.,.93,t); }
        void main(){ float t=position.y; vec3 p=mix(from,to,t); vec4 v=viewMatrix*vec4(p,1.);
          float root=lane.x==0.?0.:zig(lane.z,0.)*(1.-position.z);
          v.x+=(lane.x==0.?zig(t,0.):root+lane.x*position.z*2.1+zig(t,5.)*.6)*(.7+size*.3)+position.x*.17*size*lane.y*(1.-age*.75);
          vB=vec2(position.x,t); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying vec2 vB; uniform float age; uniform vec3 color; uniform vec3 light;
        void main(){ float u=abs(vB.x); if(vB.y>age*9.) discard; vec3 c=mix(vec3(1.),mix(light,color,smoothstep(.4,.62,u)),smoothstep(.28,.4,u)); c=mix(c,color*.42,smoothstep(.8,.88,u));
          gl_FragColor=vec4(c,1.-smoothstep(.55,1.,age));
          #include <colorspace_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  #strike(from, to, size) {
    const bolt = this.bolts[this.#next++ % BOLTS];
    const { uniforms } = bolt.material;
    uniforms.from.value.copy(from);
    uniforms.to.value.copy(to);
    uniforms.seed.value = (this.#next * 7.31) % 17;
    uniforms.size.value = size;
    uniforms.age.value = 0;
    bolt.visible = true;
  }

  update(dt, view, camera) {
    super.update(dt, view);
    const { character } = view;
    const { attack } = character;
    const storm = attack?.def.id === 'ethan_storm' ? attack : null;
    this.#time += dt;
    this.uniforms.time.value = this.#time;
    this.#pulse = Math.max(0, this.#pulse - dt * 4);
    for (const { visible, material: { uniforms: { age } } } of this.bolts) if (visible) age.value += dt / BOLT_LIFE;
    for (const b of this.bolts) if (b.visible && b.material.uniforms.age.value >= 1) b.visible = false;
    if (storm && this.#fired !== storm && storm.elapsed >= storm.def.windup) {
      this.#fired = storm;
      this.#pulse = 1;
      const from = view.model.bones.handL.getWorldPosition(new THREE.Vector3());
      this.#strike(from, this.#v.set(from.x, CLOUD + 1.5, from.z), 0.75); // 一箭射進雲裡
      this.mark?.(character, this.#v.set(view.position.x, 0.07, view.position.z), { flat: true, form: 'round', size: 2.2, life: 0.45, color: VIOLET, light: PALE });
    }
    this.#drawWings(dt, view, storm, camera);
    this.#followStorm(dt, character, camera);
  }

  #drawWings(dt, { model, character }, storm, camera) {
    const { windup = 1, active = 0, recovery = 1 } = storm?.def ?? {};
    const t = storm?.elapsed ?? 0;
    const goal = storm && t > windup * 0.44 && t < windup + active + recovery * 0.45 ? 1 : 0;
    this.#open += (goal - this.#open) * (1 - Math.exp(-dt * (goal ? 15 : 9)));
    this.wings.visible = this.#open > 0.03;
    if (!this.wings.visible) return;
    const { uniforms } = this.wings.material;
    uniforms.open.value = this.#open;
    uniforms.fade.value = Math.min(1, this.#open * 1.5);
    uniforms.heat.value = this.#pulse;
    if (camera) { // 從自己背後看：翅膀往上收、淡一點，才看得到前面的對手
      const at = this.#v.copy(camera.position).sub(this.wings.position).setY(0).normalize();
      uniforms.behind.value = Math.min(1, Math.max(0, (-at.x * Math.sin(character.yaw) - at.z * Math.cos(character.yaw) - 0.3) * 2.5));
      uniforms.fade.value *= 1 - uniforms.behind.value * 0.5;
    }
    const { chest } = model.bones;
    chest.getWorldPosition(this.wings.position).y += 0.08;
    this.wings.quaternion.setFromAxisAngle(this.#v.set(0, 1, 0), character.yaw); // 朝著對手張開；跟著側身轉的話，近的那一邊會蓋住身體
  }

  /** 雷雲還在時：雷羽繞著外圈懸浮；每次判定落下，就真的劈一道閃電 */
  #followStorm(dt, owner, camera) {
    const zone = this.hazards?.zones.find((z) => z.owner === owner && z.def.id === 'ethan_storm');
    const present = new Set();
    for (const s of this.hazards?.strikes ?? []) {
      if (s.owner !== owner || (s.def.id !== 'ethan_bolt' && s.def.id !== 'ethan_judgement')) continue;
      present.add(s);
      this.#strikes.set(s, { x: s.position.x, z: s.position.z, left: s.remaining, last: s.def.id === 'ethan_judgement' });
    }
    for (const [s, at] of this.#strikes) {
      if (present.has(s)) continue;
      this.#strikes.delete(s);
      if (at.left > 0.05) continue; // 戰鬥結束等原因被清掉的，不算落下
      this.#land(owner, at);
    }
    if (zone) {
      if (!this.center || this.#rise === 0) this.center = new THREE.Vector3(zone.position.x, 0, zone.position.z);
      this.center.lerp(this.#v.set(zone.position.x, 0, zone.position.z), 1 - Math.exp(-dt * 3));
      this.#done = false;
    }
    const waiting = [...this.#strikes.values()].some((s) => s.last);
    if (zone || waiting) { this.#rise = Math.min(1, this.#rise + dt * 1.7); this.#sunk = 0; }
    else if (this.#rise > 0) {
      this.#sunk += dt;
      if (this.#sunk > (this.#done ? 0.5 : 0)) this.#rise = Math.max(0, this.#rise - dt * 3.2);
    }
    this.#drawRing(camera);
  }

  #land(owner, { x, z, last }) {
    const size = last ? 1.9 : 0.95;
    this.#pulse = last ? 1.4 : 0.8;
    const ground = new THREE.Vector3(x, 0.04, z);
    this.#strike(this.#v.set(x + (Math.random() - 0.5) * 1.6, CLOUD, z + (Math.random() - 0.5) * 1.6), ground, size);
    this.mark?.(owner, this.#v.set(x, 0.07, z), { flat: true, form: last ? 'star' : 'round', size: last ? 3.4 : 1.5, life: last ? 0.55 : 0.3, color: VIOLET, light: PALE });
    if (!last) return;
    this.#done = true;
    for (let i = 0; i < 3; i++) { // 審判：旁邊再劈三道細的，離中間遠一點才看得到人
      const a = (i / 3) * Math.PI * 2 + 0.5;
      this.#strike(this.#v.set(x + Math.sin(a) * 2, CLOUD, z + Math.cos(a) * 2), this.#s.set(x + Math.sin(a) * 2.3, 0.04, z + Math.cos(a) * 2.3), 0.9);
    }
  }

  #drawRing(camera) {
    const { ring, center } = this;
    ring.visible = this.#rise > 0 && Boolean(camera) && Boolean(center);
    if (!ring.visible) return;
    ring.material.uniforms.fade.value = Math.min(1, this.#rise * 1.4) * 0.95;
    ring.material.uniforms.heat.value = this.#pulse;
    const face = Math.atan2(camera.position.x - center.x, camera.position.z - center.z);
    const drop = this.#done ? Math.min(1, this.#sunk / FALL) ** 2 : 0;
    for (let i = 0; i < FEATHERS; i++) {
      const a = (i / FEATHERS) * Math.PI * 2 + this.#time * 0.22;
      const near = Math.cos(a - face);
      const up = Math.min(1, Math.max(0, this.#rise * 2 - ((i * 5) % FEATHERS) / FEATHERS)) * Math.min(1, Math.max(0, (0.38 - near) * 5)); // 鏡頭這一側淡出，不會擋住人
      const s = (0.9 + (i % 3) * 0.16) * up;
      const [x, z] = [center.x + Math.sin(a) * RING, center.z + Math.cos(a) * RING];
      const hover = 1.35 + (i % 2) * 0.55 + Math.sin(this.#time * 2.2 + i * 1.7) * 0.12 + (1 - up) * 1.4;
      this.#q.setFromAxisAngle(this.#v.set(0, 1, 0), Math.atan2(camera.position.x - x, camera.position.z - z) + Math.sin(i * 2.1 + this.#time) * 0.35);
      ring.setMatrixAt(i, up > 0.01 ? this.#m.compose(this.#v.set(x, hover * (1 - drop) - drop * 0.12, z), this.#q, this.#s.set(0.15 * s, 1.5 * s, 1)) : this.#m.makeScale(0, 0, 0));
    }
    ring.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    super.dispose();
    for (const mesh of [this.wings, this.ring, ...this.bolts]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    this.ring.dispose();
  }
}
