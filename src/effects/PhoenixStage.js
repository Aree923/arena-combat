import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const FIRE = 0xff6a22;
const GOLD = 0xffd884;
const DARK = 0x8e1f14;
const PLUMES = 15; // 每次俯衝插下三根
const SPAN = 1.55; // 單邊翅膀的長度（尺寸 1 時，公尺）
const CLIMB = 0.3; // 俯衝後拉起來的時間（秒）
const REBIRTH = 1.25;

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => 1 - (1 - clamp01(u)) ** 3;
const smooth = (u) => { const t = clamp01(u); return t * t * (3 - 2 * t); };

/**
 * 鳳凰：頭朝 +z、雙翼沿 x 張開、背朝 +y。每片羽毛是中間略厚的長葉。
 * uv.x 為羽毛左右（0～1），uv.y 的整數是部位（0 身體、1 飛羽、2 覆羽、3 尾羽），小數是由根到尖
 */
function phoenixGeometry() {
  const position = [], uv = [], index = [];
  const leaf = (root, tip, width, rows, kind, bow = 0, lift = 0) => {
    const base = position.length / 3;
    const [dx, dz] = [tip[0] - root[0], tip[2] - root[2]];
    const l = Math.hypot(dx, dz);
    for (let i = 0; i <= rows; i++) {
      const v = i / rows;
      const w = width * Math.sin(Math.PI * Math.min(1, 0.16 + v * 0.84)) ** 0.7 + 0.004;
      const b = Math.sin(v * Math.PI) * bow;
      const [x, y, z] = [root[0] + dx * v - (dz / l) * b, root[1] + (tip[1] - root[1]) * v, root[2] + dz * v + (dx / l) * b];
      for (const s of [-1, 0, 1]) { position.push(x - (dz / l) * w * s, y + (s ? 0 : lift), z + (dx / l) * w * s); uv.push((s + 1) / 2, kind + v * 0.98); }
      if (i === rows) break;
      const a = base + i * 3;
      for (const k of [0, 1]) index.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3);
    }
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) { // 飛羽：越外側越長，像攤開的扇子
      const t = i / 8;
      const a = -1.25 + t * 1.55; // 由朝後轉到朝外、略往前
      const at = 0.14 + t * 0.62;
      const l = 0.62 + Math.sin(t * 1.9) * 0.36;
      leaf([s * at, 0.01 - i * 0.004, 0.1 + Math.sin(t * 3.1) * 0.1], [s * (at + Math.cos(a) * l), -0.02 - i * 0.004, 0.1 + Math.sin(a) * l], 0.085, 4, 1, s * 0.05, 0.012);
    }
    for (let i = 0; i < 6; i++) { // 覆羽：蓋住飛羽根部
      const t = i / 5;
      const a = -1.15 + t * 1.35;
      const at = 0.1 + t * 0.58;
      leaf([s * at, 0.045, 0.16 + Math.sin(t * 3.1) * 0.09], [s * (at + Math.cos(a) * 0.38), 0.035, 0.16 + Math.sin(a) * 0.38], 0.075, 3, 2, s * 0.02, 0.014);
    }
  }
  [[0, 1.9], [-0.3, 1.55], [0.3, 1.55], [-0.52, 1.1], [0.52, 1.1]].forEach(([x, l], i) => leaf([x * 0.1, -0.01 - i * 0.003, -0.3], [x, -0.02, -0.3 - l], i ? 0.07 : 0.085, 6, 3, x * 0.34, 0.012));
  const rings = [[-0.42, 0.02, 0], [-0.24, 0.1, 0], [0.02, 0.145, 0], [0.24, 0.115, 0.02], [0.4, 0.06, 0.05], [0.52, 0.075, 0.075], [0.6, 0.055, 0.07], [0.76, 0.003, 0.03]]; // 尾根、腹、胸、頸、頭、喙
  const base = position.length / 3;
  for (const [z, r, y] of rings) for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2; position.push(Math.sin(a) * r, y + Math.cos(a) * r * 0.9, z); uv.push(k / 6, (z + 0.42) * 0.8); }
  for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < 6; k++) { const a = base + r * 7 + k; index.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); }
  for (const [x, l] of [[0, 0.42], [-0.07, 0.34], [0.07, 0.34]]) leaf([x * 0.4, 0.13, 0.54], [x * 2.4, 0.3, 0.54 - l], 0.03, 3, 3, 0, 0.01); // 冠羽
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 插在地上的羽毛：羽軸在原點，往上長、末端微彎 */
function plumeGeometry() {
  const position = [], uv = [], index = [];
  const rows = 6;
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const w = 0.15 * Math.sin(Math.PI * clamp01((v - 0.1) / 0.9) ** 0.8) + 0.012;
    for (const s of [-1, 0, 1]) { position.push(s * w + v * v * 0.2, v * 1.15, (s ? 0 : 0.03) + v * v * 0.05); uv.push((s + 1) / 2, v); }
    if (i === rows) break;
    const a = i * 3;
    for (const k of [0, 1]) index.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 翅膀拍動（flap，弧度）與收攏（fold，0～1）：離肩膀越遠彎得越多；尾羽跟著擺 */
const FLY = `uniform float flap; uniform float fold; uniform float time; varying vec2 vUv;
  void main(){ vUv=uv; vec3 p=position; float k=floor(uv.y+.001);
    if(k>.5&&k<2.5){ float s=sign(p.x), d=max(0.,abs(p.x)-.08); float a=fold*1.25; vec2 w=vec2(d*cos(a)+(p.z-.12)*sin(a)*.55, .12+(p.z-.12)*mix(1.,.8,fold)-d*sin(a));
      float b=flap*(.55+.45*d/${SPAN}); p=vec3(s*(.08+w.x*cos(b)), p.y+w.x*sin(b), w.y); }
    if(k>2.5){ float v=fract(uv.y); p.y+=sin(time*7.-v*4.)*.12*v; p.x+=sin(time*5.-v*3.+p.x*2.)*.06*v; p.x*=1.-fold*.5*v; }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;

/** 羽毛的顏色：金色羽軸、橘紅羽片、深紅外緣，邊緣被火咬出缺口 */
const PAINT = `float k=floor(vUv.y+.001), v=clamp((vUv.y-k)/.98,0.,1.), u=abs(vUv.x*2.-1.);
  float n=noise(vec2(vUv.x*3.+k*7.,v*6.-time*2.6)); float burn=noise(vec2(vUv.x*5.+k*3.,v*9.))*.75+n*.25;
  if(burn<gone*1.05-.02) discard;
  vec3 c; if(k<.5){ float f=.5+.5*cos(vUv.x*6.28318); vec2 g=vec2(vUv.x*6.,v*13.); g.x+=step(1.,mod(g.y,2.))*.5; float scale=length(vec2(fract(g.x)-.5,fract(g.y)-.1)); c=mix(color,light,smoothstep(.3,.9,f*.7+v*.35)); c=mix(c,mix(color,dark,.35),step(.56,scale)*(1.-step(.68,v))*.8); c=mix(c,dark,step(.88,v)); }
  else { float barb=step(.66,fract(v*(k>2.5?11.:8.)-u*1.3)); c=mix(light,color,smoothstep(.1,.62,v*.75+u*.35+n*.2-heat*.2)); c=mix(c,c*.72,barb*.55);
    float rim=max(smoothstep(.74,.8,u),smoothstep(.86,.9,v)); c=mix(c,dark,rim); c=mix(c,vec3(1.,.95,.78),(1.-smoothstep(.05,.13,u))*(1.-v*.7));
    if(k>2.5){ float e=length(vec2((vUv.x*2.-1.)*.8,(v-.8)*6.)); c=mix(c,light,step(e,.55)); c=mix(c,dark,step(e,.28)); } }
  c=mix(c,vec3(1.,.93,.7),step(burn,gone*1.05+.05)*step(.01,gone));`;

/**
 * 菲爾「鳳凰降臨」：她跪下點燃自己，鳳凰從背後張翼而起。之後每一次判定都是鳳凰真的穿過對手，
 * 落處插下燃燒的羽毛；最後收翼墜地，把自己燒盡，再從火裡重生、展翅定格
 */
export class PhoenixStage extends UltimateStage {
  #mode = 'none'; // none → rise（背後張翼）→ fly → blaze（墜落）→ reborn
  #clock = 0;
  #gone = 1; // 1＝看不見
  #size = 1;
  #fold = 0;
  #flap = 0;
  #heat = 0;
  #side = 1;
  #dive = null;
  #owed = 0;
  #planted = 0;
  #lit = true;
  #feathers = Array.from({ length: PLUMES }, () => ({ x: 0, z: 0, yaw: 0, lean: 0, size: 0, age: -1 }));
  #burn = 0; // 羽毛最後一起燒盡的進度
  #from = new THREE.Vector3();
  #last = new THREE.Vector3();
  #goal = new THREE.Vector3();
  #away = new THREE.Vector3();
  #target = new THREE.Vector3();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #e = new THREE.Euler();

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'phil_phoenix', beat: 'phil_dive', finale: 'phil_blaze' });
    const colors = () => ({ color: tint(FIRE), light: tint(GOLD), dark: tint(DARK) });
    this.bird = this.add(phoenixGeometry(), stageMaterial(`${PAINT} gl_FragColor=vec4(c,1.);`, { ...colors(), gone: { value: 1 }, heat: { value: 0 }, flap: { value: 0 }, fold: { value: 0 } }, { vertexShader: FLY, depthWrite: true }), { order: 1 });
    const plume = plumeGeometry();
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(PLUMES * 2), 2).setUsage(THREE.DynamicDrawUsage); // 熱度、燒掉多少
    plume.setAttribute('state', this.state);
    this.plumes = this.add(plume, stageMaterial(`float u=abs(vUv.x*2.-1.), v=vUv.y, heat=vState.x; float n=noise(vec2(vUv.x*4.,v*6.-time*3.)); float burn=noise(vec2(vUv.x*6.,v*7.))*.6+(1.-v)*.4;
      if(burn<vState.y*1.05-.02) discard; float barb=step(.66,fract(v*9.-u*1.3));
      vec3 c=mix(color,light,clamp(heat+(n-.5)*.9,0.,1.)); c=mix(c,c*.74,barb*.5*(1.-heat)); c=mix(c,dark,smoothstep(.7,.78,u)); c=mix(c,vec3(1.,.95,.78),1.-smoothstep(.06,.14,u));
      c=mix(c,vec3(1.,.93,.7),step(burn,vState.y*1.05+.06)*step(.01,vState.y)); gl_FragColor=vec4(c,1.);`, colors(), { state: true, depthWrite: true }), { order: 1, count: PLUMES });
    // 日輪：一圈細線與十二片羽毛形的光，在她點燃自己時、以及最後墜落的地方出現
    this.sigil = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.x,p.y)+time*.35;
      float s=abs(fract(a*1.90986)-.5)*2.; float petal=sin(clamp((r-.42)/.5,0.,1.)*3.14159)*.62; float edge=abs(s-petal); float in_=step(.42,r)*step(r,.92);
      float l=step(edge,.06+.03/r)*in_+step(s,.05)*in_*step(s,petal)+step(abs(r-.36),.012)+step(abs(r-.97),.008); if(l<.5||r>reveal) discard;
      gl_FragColor=vec4(mix(color,light,smoothstep(.3,1.,power+step(reveal-.08,r)*.8)),fade);`, { color: tint(FIRE), light: tint(GOLD), reveal: { value: 0 }, power: { value: 0 } }), { order: 2 });
    this.wall = wallMesh(this, `h=0.; for(int k=0;k<2;k++){ float n=k==0?13.:23.; float q=x*n+float(k)*.4+sin(y*4.-time*8.+x*40.)*.2*y; float tent=1.-abs(fract(q)*2.-1.);
      h=max(h,pow(tent,.7)*(.4+.6*hash(vec2(floor(q),float(k))))*(k==0?1.:.6)); } h=(h*.85+.14)*smoothstep(0.,.14,phase)*(1.-phase*.75);`, FIRE, GOLD);
    this.glow = glowMesh(this, FIRE, GOLD);
  }

  onCast() {
    this.#mode = 'rise';
    this.#clock = 0;
    this.#gone = 1;
    this.#side = 1;
    this.#dive = null;
    this.#planted = 0;
    this.#burn = 0;
    this.#lit = false;
    for (const f of this.#feathers) f.age = -1;
  }

  onFall(strike, index) {
    const finale = strike.def.id === this.ids.finale;
    this.#from.copy(this.bird.position);
    this.#dive = { strike, index };
    this.#mode = finale ? 'blaze' : 'fly';
    this.#target.set(strike.position.x, 0, strike.position.z);
  }

  onLand(strike, index) {
    const { x, z } = strike.position;
    const finale = strike.def.id === this.ids.finale;
    this.#heat = 1;
    if (finale || this.#mode !== 'blaze') { // 已經升空準備墜落時，前一記落點只剩地面的火
      this.#dive = null;
      this.#clock = 0;
      this.#target.set(x, 0, z);
      this.#from.copy(this.bird.position);
    }
    if (finale) {
      this.#mode = 'reborn';
      this.wall.userData.burst(strike.position, strike.radius * 0.95, 4, 0.8);
      for (const size of [2.2, 3.6]) this.mark(this.owner, this.#p.set(x, 0.07, z), { element: 'none', flat: true, size, life: 0.5, color: FIRE, light: GOLD });
      this.#spray(x, z, 34, 3.2, 1.5);
      return;
    }
    this.#side *= -1;
    const grow = 1 + index * 0.17;
    this.wall.userData.burst(strike.position, 1.15 * grow, 1.5 * grow, 0.4);
    this.mark(this.owner, this.#p.set(x, 0.07, z), { flat: true, form: 'round', size: 1.7 * grow, life: 0.36 });
    this.#spray(x, z, 10 + index * 4, 1.3 * grow, grow);
    this.#plant(x, z, index);
  }

  /** 火焰由落點往外竄，中央留空才看得到人 */
  #spray(x, z, count, radius, grow) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.5 + Math.random() * 0.5);
      this.particles.spawn({ position: this.#p.set(x + Math.sin(a) * r, 0.1, z + Math.cos(a) * r), velocity: this.#v.set(Math.sin(a) * 2, (2.6 + Math.random() * 3) * grow, Math.cos(a) * 2), shape: SHAPE.FLAME, color: i % 3 ? FIRE : GOLD, life: 0.32 + Math.random() * 0.22, size: 0.26 * grow, drag: 2, gravity: -2, sway: 6, aspect: 0.8 });
    }
  }

  /** 三根羽毛插在落點的左右與後方；靠鏡頭那一側不插 */
  #plant(x, z, index) {
    const face = Math.atan2(this.#away.x, this.#away.z);
    for (let k = 0; k < 3; k++) {
      const a = face + [-1.35, 0.15, 1.3][k] + Math.sin(index * 2.3 + k) * 0.28;
      const r = 1.15 + ((index * 2 + k) % 3) * 0.34;
      Object.assign(this.#feathers[this.#planted++ % PLUMES], { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, yaw: face + Math.sin(index + k * 2) * 0.5, lean: Math.sin(index * 1.7 + k * 2.1) * 0.3, size: 0.85 + index * 0.08 + (k % 2) * 0.15, age: 0 });
    }
  }

  draw(dt, { attack, zone, camera }) {
    const alive = this.owner.isAlive;
    this.#clock += dt;
    this.#heat = Math.max(0, this.#heat - dt * 3);
    const look = zone?.position ?? this.#target;
    const near = this.#mode === 'rise' ? this.owner.position : look; // 鳳凰永遠在人的後面（離鏡頭較遠的那一側），不會蓋住人
    this.#away.set(near.x - camera.position.x, 0, near.z - camera.position.z).normalize();
    if (this.#mode !== 'none' && !alive) { this.#mode = 'none'; this.#burn = Math.max(this.#burn, 0.4); }
    if (this.#mode === 'fly' && !zone && !this.#dive && this.#clock > 1.2) this.#mode = 'none'; // 區域提早結束
    this.#last.copy(this.bird.position);
    this.#drawCast(attack, camera);
    if (this.#mode === 'rise') this.#rise(attack);
    else if (this.#mode === 'fly') this.#fly(look);
    else if (this.#mode === 'blaze') this.#plunge();
    else if (this.#mode === 'reborn') this.#reborn();
    else this.#gone = Math.min(1, this.#gone + dt * 4);
    this.#drawBird(dt);
    this.#drawPlumes(dt, zone);
    this.#drawSigil(dt, attack);
    this.wall.userData.tick(dt);
  }

  /** 在她背後張開翅膀：身體直立、翼面永遠正對鏡頭 */
  #rise(attack) {
    const { owner } = this;
    const { windup, active, recovery } = this.owner.skills.list.find((s) => s.id === this.ids.ultimate);
    const t = attack ? attack.elapsed : Math.max(this.#clock, windup + active + recovery);
    const u = clamp01((t - windup * 0.5) / (windup * 0.5));
    if (!attack && this.#clock > 2.5) this.#mode = 'none';
    const up = smooth((t - windup - active) / (recovery * 0.8));
    const back = 0.55 + up * 0.9;
    const over = smooth((t - windup - active - recovery * 0.35) / 0.5) * 2.4; // 升空後讓到旁邊，看得到對手
    this.view.model.bones.chest.getWorldPosition(this.#p);
    this.bird.position.set(owner.position.x + this.#away.x * (back + over * 0.8) + this.#away.z * over, this.#p.y + 0.3 + up * 1.2, owner.position.z + this.#away.z * (back + over * 0.8) - this.#away.x * over);
    this.#gone = attack ? 1 - smooth(u * 1.5) : 0;
    this.#size = 0.75 + ease(u) * 0.4 + up * 0.25;
    this.#fold = 1 - ease(u * 1.15);
    this.#flap = 0.12 - up * Math.sin(up * 9) * 0.5;
    this.bird.quaternion.setFromEuler(this.#e.set(-Math.PI / 2 + 0.12 + up * 0.5, Math.atan2(this.#away.x, this.#away.z), 0, 'YXZ'));
  }

  /** 盤旋：停在對手後上方的左邊或右邊；判定前收翼俯衝，落下的瞬間正好穿過對手，再從另一邊拉起 */
  #fly(look) {
    const { bird } = this;
    const stage = Math.min(this.beats, 6);
    this.#size = 1.35 + stage * 0.16;
    this.#gone = 0;
    const away = this.#away;
    this.#goal.set(look.x + away.x * 2 + away.z * this.#side * 2.9, 2.35 + stage * 0.05, look.z + away.z * 2 - away.x * this.#side * 2.9);
    const beat = this.#dive;
    if (beat) {
      const u = 1 - beat.strike.remaining / beat.strike.delay;
      const wind = smooth(u / 0.4);
      const drop = clamp01((u - 0.34) / 0.66) ** 2;
      this.#p.copy(this.#from).lerp(this.#goal, wind).y += Math.sin(wind * Math.PI * 0.5) * 0.45;
      bird.position.lerpVectors(this.#p, this.#v.set(beat.strike.position.x, 1.05, beat.strike.position.z), drop);
      bird.position.y -= Math.sin(drop * Math.PI) * 0.25;
      this.#fold = smooth((u - 0.36) / 0.3) * 0.62;
      this.#flap = 0.55 * (1 - drop) * Math.sin(u * 9 + 1) + 0.25;
      const d = this.#v.set(beat.strike.position.x, 0.9, beat.strike.position.z).sub(this.#p);
      const nose = smooth((u - 0.2) / 0.3);
      this.#aim(Math.atan2(d.x, d.z), THREE.MathUtils.lerp(-0.75, Math.atan2(-d.y, Math.hypot(d.x, d.z)), nose), -this.#side * 0.35 * nose);
      return;
    }
    const u = ease(this.#clock / CLIMB);
    bird.position.lerpVectors(this.#from, this.#goal, u);
    bird.position.y += Math.sin(u * Math.PI) * 0.35;
    this.#fold = (1 - smooth(this.#clock / 0.16)) * 0.62;
    this.#flap = 0.2 - Math.cos(this.#clock * 15) * 0.5 * Math.min(1, this.#clock * 8);
    const face = Math.atan2(-this.#away.x, -this.#away.z);
    const turn = smooth((this.#clock - 0.08) / 0.3);
    const out = Math.atan2(this.#goal.x - this.#from.x, this.#goal.z - this.#from.z);
    this.#aim(out + Math.atan2(Math.sin(face - out), Math.cos(face - out)) * turn, -0.75, this.#side * 0.4 * (1 - turn));
  }

  /** 最後一擊：直直升到最高、收起翅膀，頭朝下墜進地面 */
  #plunge() {
    const { strike } = this.#dive ?? {};
    if (!strike) return;
    const u = 1 - strike.remaining / strike.delay;
    const { x, z } = strike.position;
    const up = ease(u / 0.5);
    const drop = clamp01((u - 0.55) / 0.45) ** 2.2;
    this.#target.set(x, 0, z);
    this.#goal.set(x + this.#away.x * 2, 3.3, z + this.#away.z * 2);
    this.bird.position.lerpVectors(this.#from, this.#goal, up).lerp(this.#v.set(x + this.#away.x * 0.4, 0.2, z + this.#away.z * 0.4), drop);
    this.#size = 2 + up * 0.35;
    this.#fold = smooth((u - 0.42) / 0.22) * 0.95;
    this.#flap = 0.15 + Math.sin(u * 14) * 0.35 * (1 - up);
    this.#heat = Math.max(this.#heat, u * 0.6);
    this.#burn = Math.max(this.#burn, smooth((u - 0.3) / 0.7) * 0.5);
    this.#aim(Math.atan2(-this.#away.x, -this.#away.z), THREE.MathUtils.lerp(-1.25, 1.5, smooth((u - 0.4) / 0.25)), 0);
  }

  /** 重生：從爆開的火裡升起，翅膀完全張開停住，再由邊緣燒成灰 */
  #reborn() {
    const t = this.#clock;
    const up = ease((t - 0.08) / 0.34);
    this.bird.position.set(this.#target.x + this.#away.x * 1.5, 0.5 + up * 1.75 + t * 0.12, this.#target.z + this.#away.z * 1.5);
    this.#size = 1.7 + up * 0.75;
    this.#fold = 1 - ease((t - 0.1) / 0.3);
    this.#flap = 0.16 + Math.sin(t * 5) * 0.05;
    this.#gone = t < 0.08 ? 1 : t < 0.74 ? 1 - smooth((t - 0.08) / 0.14) : smooth((t - 0.74) / 0.5);
    this.#heat = Math.max(this.#heat, 0.35);
    this.#aim(Math.atan2(-this.#away.x, -this.#away.z), -1.42, 0);
    this.#burn = 0.5 + clamp01(t / 0.55) * 0.5;
    if (t > REBIRTH) this.#mode = 'none';
  }

  #aim(yaw, pitch, bank) {
    this.bird.quaternion.slerp(this.#q.setFromEuler(this.#e.set(pitch, yaw, bank, 'YXZ')), this.#mode === 'reborn' ? 1 : 0.4);
  }

  #drawBird(dt) {
    const { bird } = this;
    bird.visible = this.#gone < 0.99;
    if (!bird.visible) return;
    bird.scale.setScalar(this.#size);
    const { uniforms } = bird.material;
    uniforms.time.value = this.time;
    uniforms.gone.value = this.#gone;
    uniforms.heat.value = this.#heat;
    uniforms.flap.value = this.#flap;
    uniforms.fold.value = clamp01(this.#fold);
    const speed = dt > 0 ? this.#last.distanceTo(bird.position) / dt : 0;
    this.#owed = Math.min(8, this.#owed + dt * (this.#mode === 'rise' ? 30 : 50 + Math.min(speed, 24) * 9));
    for (; this.#owed >= 1; this.#owed -= 1) { // 飛過的地方留下一道火
      this.#p.lerpVectors(this.#last, bird.position, Math.random());
      const wide = this.#size * (speed > 8 ? 0.3 : 0.9);
      this.#p.x += (Math.random() - 0.5) * wide;
      this.#p.y += (Math.random() - 0.5) * wide * 0.6;
      this.#p.z += (Math.random() - 0.5) * wide;
      this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, 0.6, 0), shape: SHAPE.FLAME, color: Math.random() < 0.3 ? GOLD : FIRE, life: 0.2 + Math.random() * 0.22, size: 0.12 + Math.random() * 0.14 * this.#size, drag: 2, gravity: -1.5, aspect: 0.75 });
    }
  }

  #drawPlumes(dt, zone) {
    if (this.#mode === 'none' || this.#mode === 'reborn') this.#burn = Math.min(1, this.#burn + dt * 2);
    let shown = false;
    this.#feathers.forEach((f, i) => {
      const on = f.age >= 0 && this.#burn < 1;
      if (on) { f.age += dt; shown = true; }
      const drop = ease(f.age / 0.12); // 從上面射下來插住
      this.#q.setFromEuler(this.#e.set(0, f.yaw + Math.PI, f.lean + Math.sin(this.time * 6 + i) * 0.03, 'YXZ'));
      const size = on ? f.size * (1 + Math.min(this.#burn, 0.5) * 0.7) : 0;
      this.plumes.setMatrixAt(i, this.#m.compose(this.#p.set(f.x, (1 - drop) * 1.4 - 0.04, f.z), this.#q, this.#v.setScalar(size)));
      this.state.setXY(i, clamp01(1 - f.age * 2.5) * 0.7 + 0.15 + this.#burn * 1.4, clamp01((this.#burn - 0.5) * 2));
    });
    this.plumes.visible = shown;
    if (!shown) return;
    this.plumes.material.uniforms.time.value = this.time;
    this.state.needsUpdate = this.plumes.instanceMatrix.needsUpdate = true;
  }

  #drawSigil(dt, attack) {
    const { sigil } = this;
    const { uniforms } = sigil.material;
    const last = this.#mode === 'blaze' && this.#dive;
    const t = attack ? attack.elapsed / attack.def.windup : 9;
    const on = last || (this.#mode === 'rise' && t < 1.35);
    uniforms.fade.value = clamp01(uniforms.fade.value + (on ? dt * 9 : -dt * 4));
    sigil.visible = uniforms.fade.value > 0;
    if (!sigil.visible) return;
    uniforms.time.value = this.time;
    if (!on) return;
    const u = last ? 1 - last.strike.remaining / last.strike.delay : t;
    sigil.position.set(last ? last.strike.position.x : this.owner.position.x, 0.045, last ? last.strike.position.z : this.owner.position.z);
    sigil.scale.setScalar(last ? last.strike.radius : 1.7);
    uniforms.reveal.value = Math.min(1.01, u * 2.2);
    uniforms.power.value = u;
  }

  /** 起手：胸前的火越燒越旺，站起來的瞬間整個人被火包住 */
  #drawCast(attack, camera) {
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    const on = attack && t > 0.1 && t < 1.1;
    this.glow.userData.show(on ? clamp01((t - 0.1) * 2) * clamp01((1.1 - t) * 5) * 0.7 : 0, camera, 0.35 + t * 0.35);
    if (!on) return;
    this.view.model.bones.chest.getWorldPosition(this.glow.position);
    this.glow.position.x += Math.sin(this.owner.yaw) * 0.3;
    this.glow.position.z += Math.cos(this.owner.yaw) * 0.3;
    if (this.#lit || t < 0.5) return;
    this.#lit = true;
    this.wall.userData.burst(this.owner.position, 1.1, 2.3, 0.5);
    this.#spray(this.owner.position.x, this.owner.position.z, 16, 1, 1.2);
  }
}
