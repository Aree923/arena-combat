import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const DEEP = 0x0f5a48;
const JADE = 0x2fc79a;
const PALE = 0xdcfff0;
const CREAM = 0xf0dfb4;
const WHITE = 0xfbfdf6;
const STEPS = 72;
const CUTS = 5; // 輪流用的嵐斬
const LAST = CUTS; // 最後一刀
const RIFTS = 4; // 技能「嵐牙突進」沿路留下的風隙
const TIP = new THREE.Vector3(0, -0.045, -1.02); // 劍尖，手骨座標；他反手握劍，所以在後方
const Z = new THREE.Vector3(0, 0, 1);
/** 每一記嵐斬的傾斜角，一左一右交錯 */
const TILTS = [0.5, Math.PI - 0.45, 1.15, Math.PI - 0.1, 0.15, Math.PI - 1.0, 0.8];
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => u * u * (3 - 2 * u);

/** 兩條風巾。uv.x 由下端 0 到上端 1，uv.y 是寬度；arm：第幾條。位置全部在頂點著色器裡算 */
function scarfGeometry() {
  const position = [], uv = [], arm = [], index = [];
  for (let k = 0; k < 2; k++) {
    const base = position.length / 3;
    for (let i = 0; i <= STEPS; i++) for (const s of [0, 1]) {
      position.push(0, 0, 0); uv.push(i / STEPS, s); arm.push(k);
      if (i < STEPS && s) { const j = base + i * 2; index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('arm', new THREE.Float32BufferAttribute(arm, 1));
  g.setIndex(index);
  return g;
}

/**
 * 凱爾「嵐獄千斬」：他身上那條圍巾的兩條長尾化成巨大的風巾。起手時先繞著自己往上捲，劍一指就飛出去把對手一圈圈捲住；
 * 每斬一刀，風巾就收緊一點、轉得更快；最後一刀橫著掃過，風巾從中間斷成兩截，上下飛散
 */
export class GaleStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #roll = new THREE.Quaternion();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #tip = new THREE.Vector3();
  #from = new THREE.Vector3();
  #cuts = [];
  #rifts = [];
  #last = null;
  #wrap = 0; // 風巾已經捲出多少
  #fly = 0; // 0 繞著自己、1 捲住對手
  #tight = 0;
  #pulse = 0;
  #turn = 0;
  #owed = 0;
  #thrown = true;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'kyle_u', beat: 'kyle_slash', finale: 'kyle_end' });
    const shape = { turn: { value: 0 }, tight: { value: 0 }, burst: { value: 0 }, size: { value: 1 }, reveal: { value: 0 }, look: { value: 0 } };
    this.scarf = this.add(scarfGeometry(), stageMaterial(`float u=vUv.x; if(u>reveal) discard; float d=abs(vUv.y*2.-1.);
      float tip=smoothstep(.0,.004,u-.8+.02*sin(vUv.y*25.)); vec3 c=vArm<.5?cream:white; c=mix(c,jade,tip);
      float fold=sin(u*70.-time*9.+vUv.y*3.)+sin(u*31.-time*6.); c*=fold>.75?.86:1.; // 布面的皺褶只有一階暗部
      vec2 q=vec2(fract(u*17.)-.5,(vUv.y-.5)*.8); float qa=atan(q.y,q.x), qr=length(q); float curl=step(abs(qr-.1-.034*(qa+3.14159)),.032)*step(qr,.36)*tip*step(.815,u); c=mix(c,white,curl); // 圍巾上的風紋：一圈圈往外捲
      float line=step(.84,d); c=mix(c,deep,line); if(gl_FrontFacing==false) c*=.84;
      float near=smoothstep(-.15,.35,vNear)*(1.-smoothstep(2.3,2.7,vHigh))*smoothstep(.25,.5,vHigh); // 靠鏡頭、擋在人前面的那一段只留淡淡的輪廓
      float a=mix(1.,.16+.3*line,near); gl_FragColor=vec4(c,a*fade);`, { cream: tint(CREAM), white: tint(WHITE), jade: tint(JADE), deep: tint(DEEP), ...shape }, {
      varyings: 'varying float vArm; varying float vNear; varying float vHigh;',
      vertexShader: `attribute float arm; uniform float turn; uniform float tight; uniform float burst; uniform float size; uniform float look; uniform float time; varying vec2 vUv; varying float vArm; varying float vNear; varying float vHigh;
        void main(){ vUv=uv; vArm=arm; float u=uv.x; float a=turn+u*(11.+arm*1.3+tight*2.2)+arm*3.14159;
          float half_=sign(u-.46); float r=(1.62-.68*tight+.34*pow(1.-u,2.)+.42*u*u+.07*sin(u*19.-time*8.+arm*2.))*size; r*=1.+burst*(1.1+.5*arm);
          float y=(.12+u*3.15+.08*sin(u*13.-time*7.+arm*3.))*mix(.62,1.,smoothstep(.4,1.,size)); y+=half_*burst*(half_>0.?1.9:.25);
          float wide=(.17+.05*sin(u*9.+arm*2.))*smoothstep(0.,.05,u)*mix(1.,.5,smoothstep(.93,1.,u))*mix(.6,1.,size); float s=(uv.y*2.-1.)*wide;
          float lean=.35*sin(u*15.-time*5.+arm); vec3 p=vec3(sin(a)*(r+s*lean),y+s*(1.-.3*abs(lean)),cos(a)*(r+s*lean));
          vNear=cos(a-look); vHigh=y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 3 });
    // 嵐斬：一彎像他的劍一樣帶弧度的刀光。state：畫到哪裡、消失多少
    const sheet = new THREE.PlaneGeometry(1, 1);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array((CUTS + 1 + RIFTS) * 2), 2).setUsage(THREE.DynamicDrawUsage);
    sheet.setAttribute('state', this.state);
    this.cuts = this.add(sheet, stageMaterial(`float x=vUv.x*2.-1.; if(vUv.x>vState.x) discard; float arc=(vUv.y-.18)-.62*(1.-x*x); float w=.3*pow(max(0.,1.-x*x),.8)*(1.-vState.y*.75); float e=-arc; if(e<0.||e>w) discard;
      float k=e/max(w,.001); float tail=noise(vec2(x*9.,e*26.)); if(k>.45&&tail<vState.y*1.3+(k-.45)*.9) discard;
      vec3 c=k<.3?vec3(1.):(k<.62?mix(color,light,.55):color); c=mix(c,deep,step(.9,k)*.5); gl_FragColor=vec4(c,(1.-vState.y*vState.y)*(k<.62?1.:.75));`, { deep: tint(DEEP), color: tint(JADE), light: tint(PALE) }, { state: true }), { order: 4, count: CUTS + 1 + RIFTS });
    // 地面：往外捲開的細風紋
    this.floor = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.y,p.x);
      float s=fract((a*4.-log(max(r,.05))*6.+turn*4.)/6.28318), w=.2*smoothstep(1.,.5,r)*smoothstep(.18,.45,r); float band=step(s,w), edge=step(s,w)*step(w-.05,s);
      if(band<.5) discard; gl_FragColor=vec4(mix(color,light,edge),band*.7*fade);`, { color: tint(0x1d9c78), light: tint(PALE), turn: shape.turn }), { order: 1 });
    this.wall = wallMesh(this, `float n=16.; h=0.; float up=sin(min(1.,phase*1.15+.1)*3.14159); for(int k=0;k<2;k++){ float q=x*(n+float(k)*5.)+float(k)*.4+phase*.9; float f=fract(q); float one=hash(vec2(floor(q),3.+float(k))); h=max(h,pow(1.-f,1.7)*(.45+.55*one)*(k==0?1.:.75)); } h*=up;`, JADE, PALE); // 一片片往同一邊彎的風刃
    this.glow = glowMesh(this, JADE, PALE);
  }

  onCast() {
    Object.assign(this, { beats: 0 });
    this.#cuts = []; this.#last = null; this.#wrap = this.#fly = this.#tight = this.#pulse = 0; this.#thrown = false;
  }

  onFall(strike) { if (strike.def.id === this.ids.finale) this.#last = { strike, gone: 0 }; }

  onLand(strike, index) {
    const { x, z } = strike.position;
    const last = strike.def.id === this.ids.finale;
    const n = Math.min(index, 9);
    if (last) { if (this.#last) this.#last.gone = 1e-6; } else { this.#cuts[index % CUTS] = { x, z, age: 0, tilt: TILTS[index % TILTS.length], size: 2.5 + n * 0.17 }; this.#pulse = 1; this.#tight = Math.min(1, this.#tight + 0.11); }
    this.mark(this.owner, this.#p.set(x, 0.06, z), { element: 'none', flat: true, size: last ? 5 : 1.5 + n * 0.1, life: last ? 0.55 : 0.28, color: JADE, light: PALE });
    if (last) this.wall.userData.burst(strike.position, strike.radius * 0.9, 2.6, 0.75);
    const count = last ? 44 : 7 + n;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2, speed = (last ? 9 : 4.5) * (0.7 + Math.random() * 0.6);
      this.particles.spawn({ position: this.#p.set(x + Math.sin(a) * 0.5, 0.4 + Math.random() * 1.6, z + Math.cos(a) * 0.5), velocity: this.#v.set(Math.sin(a) * speed, 0.6 + Math.random() * (last ? 5 : 2), Math.cos(a) * speed), shape: i % 3 ? SHAPE.SLIVER : SHAPE.STREAM, color: i % 4 === 0 ? CREAM : i % 2 ? JADE : PALE, life: 0.3 + Math.random() * 0.3, size: last ? 0.24 : 0.16, drag: 3.2, turn: 6, aspect: 2.4 });
    }
  }

  draw(dt, { attack, zone, camera }) {
    this.wall.userData.tick(dt);
    this.#pulse = Math.max(0, this.#pulse - dt * 6);
    this.#drawBlade(dt, attack, camera);
    this.#drawScarf(dt, attack, zone, camera);
    this.#drawCuts(dt, camera);
  }

  #drawScarf(dt, attack, zone, camera) {
    const { uniforms } = this.scarf.material;
    const last = this.#last;
    if (last?.gone) last.gone += dt;
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    const rising = attack && t > 0.34 && t < 1.25 && !zone; // 起手：繞著自己往上捲
    const on = this.owner.isAlive && (rising || zone || (last && !last.gone));
    this.#wrap = on ? Math.min(1, this.#wrap + dt * (zone ? 3.4 : 1.7)) : this.#wrap;
    const burst = last?.gone ? ease(clamp01(last.gone / 0.5)) : 0;
    uniforms.fade.value = last?.gone ? clamp01(1.15 - last.gone / 0.42) : clamp01(uniforms.fade.value + (on ? dt * 7 : -dt * 6));
    const show = (this.scarf.visible = uniforms.fade.value > 0 && this.#wrap > 0);
    const goal = last ? 13 : zone ? 6.5 + this.#tight * 4 + this.#pulse * 5 : 11;
    this.#turn -= goal * dt;
    if (zone) this.#fly = Math.min(1, this.#fly + dt * 4.2);
    const { position: own } = this.owner;
    if (zone || rising) {
      this.#from.set(own.x, 0, own.z);
      if (zone) { const k = ease(this.#fly); this.#v.set(zone.position.x, 0, zone.position.z); this.scarf.position.lerpVectors(this.#from, this.#v, k).setY(Math.sin(k * Math.PI) * 0.5); } else this.scarf.position.copy(this.#from);
    }
    if (show) {
      Object.assign(uniforms.turn, { value: this.#turn }); uniforms.tight.value = clamp01(this.#tight + this.#pulse * 0.25); uniforms.burst.value = burst;
      uniforms.size.value = 0.55 + 0.45 * ease(this.#fly); uniforms.reveal.value = ease(this.#wrap) * 1.02; uniforms.time.value = this.time;
      uniforms.look.value = Math.atan2(camera.position.x - this.scarf.position.x, camera.position.z - this.scarf.position.z);
    }
    const floor = this.floor.material.uniforms;
    floor.fade.value = clamp01(floor.fade.value + (on && !last?.gone ? dt * 4 : -dt * 4));
    this.floor.visible = floor.fade.value > 0;
    this.floor.position.set(this.scarf.position.x, 0.04, this.scarf.position.z);
    this.floor.scale.setScalar((1.3 + 1.9 * ease(this.#fly)) * (1 + burst * 0.5));
    if (!zone) return;
    this.#owed += dt * 46;
    for (; this.#owed >= 1; this.#owed -= 1) { // 被捲上去的風
      const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 1.3, v = 5 + this.#tight * 3;
      this.particles.spawn({ position: this.#p.set(zone.position.x + Math.sin(a) * r, 0.1 + Math.random() * 1.8, zone.position.z + Math.cos(a) * r), velocity: this.#v.set(-Math.cos(a) * v, 1.6 + Math.random() * 2, Math.sin(a) * v), shape: SHAPE.SLIVER, color: Math.random() < 0.3 ? CREAM : Math.random() < 0.5 ? PALE : JADE, life: 0.3, size: 0.12, drag: 1, aspect: 2.6 });
    }
  }

  #put(i, x, y, z, camera, tilt, long, high, reach, gone) {
    if (reach > 0) this.#q.copy(camera.quaternion).multiply(this.#roll.setFromAxisAngle(Z, tilt)); else this.#q.identity();
    this.cuts.setMatrixAt(i, this.#m.compose(this.#p.set(x, y, z), this.#q, reach > 0 ? this.#v.set(long, high, 1) : this.#v.setScalar(1e-4)));
    this.state.setXY(i, reach, gone);
    return reach > 0;
  }

  #drawCuts(dt, camera) {
    let on = false;
    for (let i = 0; i < CUTS; i++) {
      const c = this.#cuts[i];
      if (c) c.age += dt;
      const live = c && c.age < 0.3 && this.owner.isAlive;
      on = this.#put(i, c?.x ?? 0, 1.15, c?.z ?? 0, camera, c?.tilt ?? 0, c?.size * 1.25, c?.size * 0.62, live ? clamp01(c.age / 0.06 + 0.15) : 0, live ? clamp01((c.age - 0.06) / 0.24) : 1) || on;
    }
    // 最後一刀：橫著掃過整個畫面
    const last = this.#last, go = last?.gone && last.gone < 0.5 && this.owner.isAlive;
    on = this.#put(LAST, last?.strike.position.x ?? 0, 1.35, last?.strike.position.z ?? 0, camera, Math.PI - 0.16, 11, 2.7, go ? clamp01(last.gone / 0.09) : 0, go ? clamp01((last.gone - 0.14) / 0.36) : 1) || on;
    on = this.#drawRifts(dt, camera) || on;
    this.cuts.visible = on;
    this.cuts.instanceMatrix.needsUpdate = this.state.needsUpdate = true;
  }

  /** 技能「嵐牙突進」：沿路立著一道道還沒合上的風隙，時間到一起往上撕開 */
  #drawRifts(dt, camera) {
    const own = this.hazards.strikes.filter((s) => s.owner === this.owner && s.def.id === 'kyle_rift');
    for (const strike of own) if (!this.#rifts.some((r) => r?.strike === strike)) { const k = Array.from({ length: RIFTS }, (_, i) => i).sort((a, b) => (this.#rifts[a]?.born ?? -1) - (this.#rifts[b]?.born ?? -1))[0]; this.#rifts[k] = { strike, born: this.time, gone: 0, side: this.#rifts.filter((r) => r && own.includes(r.strike)).length % 2 ? 1 : -1 }; }
    let on = false;
    for (let i = 0; i < RIFTS; i++) {
      const r = this.#rifts[i];
      if (r && !own.includes(r.strike)) r.gone += dt;
      const live = r && r.gone < 0.26 && this.owner.isAlive;
      const u = r ? clamp01(1 - r.strike.remaining / r.strike.delay) : 0;
      const size = r?.gone ? 2.6 + r.gone * 3 : 1.0 + u * 0.5;
      on = this.#put(CUTS + 1 + i, r?.strike.position.x ?? 0, r?.gone ? 1.1 : 0.75, r?.strike.position.z ?? 0, camera, Math.PI / 2 + (r?.side ?? 1) * 0.28, size, size * (r?.gone ? 0.55 : 0.3), live ? clamp01(u * 5 + r.gone * 20) : 0, live ? (r.gone ? clamp01(r.gone / 0.26) : 0.35) : 1) || on;
    }
    return on;
  }

  /** 起手轉圈時劍尖拖出的風，以及舉到最高時劍尖的光 */
  #drawBlade(dt, attack, camera) {
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    this.glow.userData.show(attack && t > 0.72 && t < 1.3 ? (t < 1 ? (t - 0.72) / 0.28 : (1.3 - t) / 0.3) : 0, camera, 0.5);
    if (!attack) return;
    this.view.model.bones.handR.localToWorld(this.#tip.copy(TIP));
    this.glow.position.copy(this.#tip);
    if (t > 0.3 && t < 0.95) {
      this.#owed += dt * 130;
      for (; this.#owed >= 1; this.#owed -= 1) this.particles.spawn({ position: this.#tip, velocity: this.#v.set((Math.random() - 0.5) * 2, 0.6 + Math.random() * 1.5, (Math.random() - 0.5) * 2), shape: SHAPE.SLIVER, color: Math.random() < 0.4 ? PALE : JADE, life: 0.3, size: 0.14, drag: 1.5, aspect: 2.4 });
    }
    if (this.#thrown || t < 1) return;
    this.#thrown = true;
    const { x, z } = this.owner.position;
    this.mark(this.owner, this.#p.set(x, 0.06, z), { element: 'none', flat: true, size: 2.6, life: 0.4, color: JADE, light: PALE });
  }
}
