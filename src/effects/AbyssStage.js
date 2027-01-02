import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const DEEP = 0x12307e;
const SEA = 0x2f86ec;
const PALE = 0xc4f0ff;
const LAMP = 0x63f2ff;
const HEIGHT = 2.7; // 傘緣離地多高，不會蓋住人
const SIZE = 1.45;
const BEHIND = 2.7; // 水母在對手的後方（離鏡頭較遠的一側）
const ARMS = 9;
const COLUMNS = 3;
const HEAVY = COLUMNS; // 第四道：技能「深淵重壓」的大水柱
const TIP = new THREE.Vector3(0, -0.045, 1.5); // 劍尖，手骨座標
const ROPES = 3; // 技能「水壓牽引」的觸手
const GRAB = 0.62; // 抓住之後幾秒放開
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => u * u * (3 - 2 * u);
const pop = (u) => (u >= 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2);

/** 傘：上面圓、下緣微微內收。uv.y 由頂端 0 到傘緣 1 */
function bellGeometry() {
  const ROWS = 7, COLS = 27;
  const position = [], uv = [], index = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const v = r / ROWS, a = (c / COLS) * Math.PI * 2, t = v * 1.72;
    const lip = v === 1 ? 0.05 * Math.cos(a * ARMS) : 0; // 傘緣一瓣一瓣的
    position.push(Math.sin(a) * Math.sin(t), Math.cos(t) * 0.82 + 0.12 + lip, Math.cos(a) * Math.sin(t)); uv.push(c / COLS, v);
    if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; index.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2); }
  }
  return build(position, uv, index);
}
/** 觸手：一圈長短不一的帶子，掛在傘緣內側。arm：第幾條；uv.y 由根部 0 到末端 1 */
function armGeometry() {
  const STEPS = 9;
  const position = [], uv = [], arm = [], index = [];
  for (let k = 0; k < ARMS; k++) {
    const a = ((k + 0.5) / ARMS) * Math.PI * 2, base = position.length / 3, long = 1.5 + 0.5 * Math.abs(Math.sin(k * 2.4));
    for (let i = 0; i <= STEPS; i++) for (const s of [-1, 1]) {
      const v = i / STEPS, w = 0.075 * (1 - v) ** 0.7 + 0.008;
      position.push(Math.sin(a) * 0.74 + Math.cos(a) * w * s, 0.06 - v * long, Math.cos(a) * 0.74 - Math.sin(a) * w * s); uv.push(s * 0.5 + 0.5, v); arm.push(k);
      if (i < STEPS && s > 0) { const j = base + i * 2; index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
  }
  const g = build(position, uv, index);
  g.setAttribute('arm', new THREE.Float32BufferAttribute(arm, 1));
  return g;
}
function build(position, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 牽引用的觸手：三條管子。uv.y 由手上 0 到末端 1，uv.x 繞管子一圈；位置全由著色器決定 */
function ropeGeometry() {
  const STEPS = 30, SIDES = 5;
  const position = [], uv = [], arm = [], index = [];
  for (let k = 0; k < ROPES; k++) {
    const base = position.length / 3;
    for (let i = 0; i <= STEPS; i++) for (let s = 0; s <= SIDES; s++) {
      position.push(0, 0, 0); uv.push(s / SIDES, i / STEPS); arm.push(k);
      if (i < STEPS && s < SIDES) { const j = base + i * (SIDES + 1) + s; index.push(j, j + 1, j + SIDES + 1, j + 1, j + SIDES + 2, j + SIDES + 1); }
    }
  }
  const g = build(position, uv, index);
  g.setAttribute('arm', new THREE.Float32BufferAttribute(arm, 1));
  return g;
}

/** 從地面捲到傘底的水龍捲：下面寬、中間細。uv.y 由地面 0 到傘底 1 */
function funnelGeometry() {
  const ROWS = 8, COLS = 26;
  const position = [], uv = [], index = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const v = r / ROWS, a = (c / COLS) * Math.PI * 2, wide = 0.82 + 0.85 * (1 - v) ** 2.4 + 0.2 * v ** 3;
    position.push(Math.sin(a) * wide, v, Math.cos(a) * wide); uv.push(c / COLS, v);
    if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; index.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1); }
  }
  return build(position, uv, index);
}

/**
 * 娜塔「深淵漩渦」：把深海裡的大水母叫到對手頭上。水母越轉越快，觸手甩開，把水捲成一道漩渦；
 * 每縮一次傘就再灌下一道水柱，也轉得更快；最後整隻水母旋轉著壓下來，濺起一圈水冠
 */
export class AbyssStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #m1 = new THREE.Vector3();
  #m2 = new THREE.Vector3();
  #home = new THREE.Vector3();
  #age = 0;
  #fade = 0;
  #squeeze = 0;
  #pool = 0;
  #spin = 0; // 現在轉多快（弧度／秒）
  #turn = 0; // 已經轉了多少
  #columns = [];
  #last = null;
  #heavy = null;
  #owed = 0;
  #called = true;
  #cast = null; // 這次「水壓牽引」
  #seen = null; // 已經演過的那一次，收起來後不再重演
  #held = 0;
  #wet = 0;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'nata_u', beat: 'nata_press', finale: 'nata_end' });
    const squeeze = { value: 0 }; // 0 張開、1 縮起來
    const spin = { value: 0 }; // 0 靜止、1 最快：觸手往外甩、末端落後
    this.bell = this.add(bellGeometry(), stageMaterial(`float rib=abs(fract(vUv.x*${ARMS}.)-.5)*2.; float edge=smoothstep(.86,.9,vUv.y);
      vec3 c=mix(mix(deep,color,smoothstep(.75,.1,vUv.y)),light,smoothstep(.34,.0,vUv.y)*.35); // 頂端透光
      c=mix(c,lamp,step(.93,rib)*step(.12,vUv.y)*.85);
      vec2 cell=vec2(vUv.x*27.+step(1.,mod(floor(vUv.y*9.),2.))*.5,vUv.y*9.); float one=hash(floor(cell)); float dots=step(length((fract(cell)-.5)*vec2(1.,.8)),.1+.1*one)*step(.35,one)*step(.2,vUv.y);
      c=mix(c,lamp,dots*(.55+.45*sin(time*3.+one*20.))); c=mix(c,light,edge*.9); c+=lamp*squeeze*.22;
      gl_FragColor=vec4(c,(gl_FrontFacing?.86:.5)*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), lamp: tint(LAMP), squeeze, spin }, {
      vertexShader: `uniform float squeeze; uniform float spin; uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float low=uv.y*uv.y;
        float a=spin*.55*low; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p.xz*=1.+spin*.14*low;
        p.xz*=1.-squeeze*.34*low+.03*sin(time*2.2)*low; p.y+=squeeze*(.16-.3*low)+.03*low*sin(time*2.+uv.x*12.566); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 3 });
    this.arms = this.add(armGeometry(), stageMaterial(`float d=abs(vUv.x*2.-1.); vec3 c=mix(mix(light,color,smoothstep(0.,.4,vUv.y)),deep,smoothstep(.55,1.,vUv.y)*.5); float q=fract(vUv.y*11.); c=mix(c,lamp,step(length(vec2(d*.5,(q-.5)*.9)),.26)); c=mix(c,deep,step(.78,d)*.7);
      gl_FragColor=vec4(c,.92*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), lamp: tint(LAMP), squeeze, spin }, {
      vertexShader: `attribute float arm; uniform float squeeze; uniform float spin; uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float v=uv.y;
        float a=spin*1.5*v; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p.xz*=1.+spin*(.18+1.05*v*(1.-.25*v)); p.y+=spin*.3*v;
        p.xz*=1.-squeeze*.3*(1.-v)+.12*v; p.x+=sin(time*2.6-v*4.5+arm*1.9)*.16*v; p.z+=cos(time*2.1-v*4.+arm*2.7)*.16*v; p.y+=squeeze*.22*v; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 2 });
    // 地上的漩渦：三條往中心捲的水帶，邊緣乾淨
    this.pool = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.y,p.x);
      float s=fract((a*3.+log(max(r,.03))*5.5+time*4.5)/6.28318); float wob=.05*sin(a*5.+time*3.); float w=.5*smoothstep(1.,.35,r)+.1;
      float band=step(s,w+wob), crest=step(abs(s-w-wob),.035+.03*r)*step(.08,r); float eye=step(r,.13+.02*sin(time*6.));
      float alpha=max(band*.55,max(crest*.9,eye*.8))*smoothstep(1.,.86,r); vec3 c=mix(mix(color,deep,smoothstep(.9,.1,r)),light,crest); c=mix(c,deep,eye);
      gl_FragColor=vec4(c,alpha*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE) }), { order: 1 });
    // 水母捲起來的水龍捲：離鏡頭較近的那一半只畫腳邊的浪，不會擋住裡面的人
    this.funnel = this.add(funnelGeometry(), stageMaterial(`float s=fract(vUv.x*3.+vUv.y*1.9+turn*.4775); float t=fract(vUv.x*5.+vUv.y*3.1+turn*.7958); float top=reveal+.06*sin(vUv.x*25.1+time*6.); if(vUv.y>top || (gl_FrontFacing && vUv.y>.15+.05*sin(vUv.x*18.8+turn*3.))) discard;
      float w=.34+.16*sin(vUv.y*9.+time*3.); float band=step(s,w), crest=step(s,w)*step(w-.09,s), thin=step(t,.1); float foam=step(vUv.y,.05+.035*sin(vUv.x*44.+turn*7.));
      vec3 c=mix(mix(color,deep,smoothstep(.0,.9,vUv.y)*.6),light,max(max(crest,thin*.7),foam)); float alpha=max(max(band*.85,crest),max(thin*.75,foam*.9));
      if(alpha<.05) alpha=gl_FrontFacing ? 0. : .36; gl_FragColor=vec4(c,alpha*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), turn: { value: 0 }, reveal: { value: 0 } }, { side: THREE.DoubleSide }), { order: 1 });
    // 灌下來的水柱：從傘底斜斜灌到對手身上，越往下越粗
    const tube = new THREE.CylinderGeometry(0.72, 1, 1, 14, 1, true).translate(0, 0.5, 0);
    this.flow = new THREE.InstancedBufferAttribute(new Float32Array((COLUMNS + 1) * 2), 2).setUsage(THREE.DynamicDrawUsage); // 落到哪裡（0～1）、透明度
    tube.setAttribute('state', this.flow);
    this.columns = this.add(tube, stageMaterial(`float front=1.-vState.x; if(vUv.y<front-.03*sin(vUv.x*37.7)) discard; float n=noise(vec2(vUv.x*14.,vUv.y*2.2+time*7.)); float streak=step(.6,n);
      vec3 c=mix(mix(color,deep,.25),light,streak); c=mix(c,light,step(vUv.y,front+.05)); gl_FragColor=vec4(c,(.5+.4*streak)*vState.y);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE) }, { state: true }), { order: 2, count: COLUMNS + 1 });
    // 技能「水壓牽引」：前段是互相纏繞的觸手，末段在抓到人之後繞著他轉一圈半
    this.ropes = this.add(ropeGeometry(), stageMaterial(`float side=abs(vUv.x*2.-1.); float q=fract(vUv.y*26.-time*2.); vec3 c=mix(color,deep,smoothstep(.45,.5,side)*.75); c=mix(c,light,step(side,.12)*.9);
      c=mix(c,lamp,step(length(vec2((side-.3)*2.2,(q-.5)*.9)),.24)); c=mix(c,light,step(.97,vUv.y)); gl_FragColor=vec4(c,.95*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), lamp: tint(LAMP), span: { value: 0 }, grab: { value: 0 } }, {
      vertexShader: `attribute float arm; uniform float time; uniform float span; uniform float grab; varying vec2 vUv; void main(){ vUv=uv; float v=uv.y, t=uv.x*6.28318, k=arm*2.0944;
        float w=mix(1.,.7,grab), s=min(1.,v/w), e=max(0.,v-w)/.3; float turn=k+s*7.-time*11., r=.26*sin(s*3.14159)+.05;
        vec3 mid=vec3(cos(turn)*r, sin(turn)*r+.1*sin(s*3.14159), s*span); float thick=.1*(1.-.62*v)*smoothstep(0.,.04,span);
        vec3 nx=vec3(1.,0.,0.), ny=vec3(0.,1.,0.);
        if(e>0.){ float a=k+e*9.; vec3 out_=vec3(sin(a),0.,-cos(a)); vec3 ring=vec3(0.,(arm-1.)*.24+e*.1,span)+out_*.42; mid=mix(mid,ring,smoothstep(0.,.18,e)); nx=out_; }
        vec3 p=mid+(nx*cos(t)+ny*sin(t))*thick; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 3 });
    this.wall = wallMesh(this, `float n=20.; h=0.; float up=sin(min(1.,phase*1.1+.08)*3.14159);
      for(int k=0;k<2;k++){ float q=x*(n+float(k)*7.)+float(k)*.37; float tent=1.-abs(fract(q)*2.-1.); float one=hash(vec2(floor(q),7.+float(k))); h=max(h,(.22+pow(tent,1.25)*(.3+.6*one))*(k==0?1.:.72)); } h*=up;`, SEA, PALE);
    this.glow = glowMesh(this, SEA, PALE);
  }

  onCast() { this.#age = 0; this.#called = false; this.#last = null; this.#columns = []; this.#pool = 0; this.#spin = 0; this.#turn = 0; }

  onFall(strike, index) {
    if (strike.def.id === this.ids.finale) this.#last = { strike, gone: 0 };
    else this.#columns[index % COLUMNS] = { strike, gone: 0, size: 0.42 + Math.min(index, 7) * 0.05 };
  }

  onLand(strike, index) {
    const { x, z } = strike.position;
    const last = strike.def.id === this.ids.finale;
    const fall = last ? this.#last : this.#columns[index % COLUMNS];
    if (fall?.strike === strike) fall.gone = 1e-6;
    this.mark(this.owner, this.#p.set(x, 0.06, z), { element: 'none', flat: true, size: last ? 4.8 : 1.6 + index * 0.13, life: last ? 0.65 : 0.4, color: SEA, light: PALE });
    if (last) this.wall.userData.burst(strike.position, strike.radius * 0.95, 3.2, 0.85);
    const n = last ? 36 : 9 + index;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, speed = (last ? 5.5 : 2.6) * (0.7 + Math.random() * 0.6);
      this.particles.spawn({ position: this.#p.set(x, 0.2, z), velocity: this.#v.set(Math.sin(a) * speed, 2.2 + Math.random() * (last ? 5.5 : 2.2), Math.cos(a) * speed), shape: SHAPE.DROP, color: i % 3 ? (i % 2 ? SEA : PALE) : LAMP, life: 0.4 + Math.random() * 0.3, size: last ? 0.17 : 0.12, gravity: 11, drag: 0.8, aspect: 0.3 });
    }
  }

  draw(dt, { attack, zone, camera }) {
    this.#drawBlade(dt, attack, camera);
    this.#drawRopes(dt);
    this.wall.userData.tick(dt);
    if (zone) {
      const away = this.#v.set(zone.position.x - camera.position.x, 0, zone.position.z - camera.position.z).normalize();
      this.#home.set(zone.position.x + away.x * BEHIND, HEIGHT, zone.position.z + away.z * BEHIND);
      this.#age += dt;
    }
    this.#whirl(dt, zone);
    this.#drawPool(dt, zone);
    this.#drawFunnel(dt, zone);
    this.#drawColumns(dt);
    this.#drawJelly(dt, zone);
  }

  /** 越轉越快；每灌一道水柱再催一把，收尾壓下來時最快 */
  #whirl(dt, zone) {
    const last = this.#last;
    const goal = last ? 15 : zone ? 5 + Math.min(this.beats, 7) * 1.1 + this.#squeeze * 2.5 : 3;
    this.#spin += (goal - this.#spin) * Math.min(1, dt * 3.2);
    this.#turn += this.#spin * dt;
  }

  #drawFunnel(dt, zone) {
    const { uniforms } = this.funnel.material;
    const last = this.#last;
    const on = this.owner.isAlive && zone && !last;
    uniforms.fade.value = clamp01(uniforms.fade.value + (on ? dt * 4 : -dt * 3.2));
    this.funnel.visible = uniforms.fade.value > 0;
    if (!this.funnel.visible) { uniforms.reveal.value = 0; return; }
    uniforms.reveal.value = Math.min(1.1, uniforms.reveal.value + dt * 1.7);
    uniforms.time.value = this.time;
    uniforms.turn.value = this.#turn;
    const at = this.funnel.position;
    if (zone) at.set(zone.position.x, 0.03, zone.position.z);
    // 從對手腳下斜斜接到水母的傘底：只把上半部推過去，底圈要平貼地面（整支轉斜的話底圈會翹到對手臉上）
    const wide = 1.02 + Math.min(this.beats, 8) * 0.035;
    this.funnel.matrixAutoUpdate = false;
    this.funnel.matrix.set(wide, this.#home.x - at.x, 0, at.x, 0, HEIGHT + 0.1, 0, at.y, 0, this.#home.z - at.z, wide, at.z, 0, 0, 0, 1);
    this.funnel.matrixWorldNeedsUpdate = true;
    if (!zone) return;
    this.#owed += dt * 55;
    for (; this.#owed >= 1; this.#owed -= 1) { // 被甩出來的水珠，沿著旋轉的方向飛
      const a = Math.random() * Math.PI * 2, r = 1.3 + Math.random() * 1.5, v = this.#spin * 0.5;
      this.particles.spawn({ position: this.#p.set(zone.position.x + Math.sin(a) * r, 0.1 + Math.random() * 0.5, zone.position.z + Math.cos(a) * r), velocity: this.#v.set(-Math.cos(a) * v, 1 + Math.random() * 1.6, Math.sin(a) * v), shape: SHAPE.DROP, color: Math.random() < 0.4 ? PALE : SEA, life: 0.3 + Math.random() * 0.2, size: 0.1, gravity: 5, drag: 1, aspect: 0.3 });
    }
  }

  #drawJelly(dt, zone) {
    const last = this.#last;
    if (last?.gone) last.gone += dt;
    const falling = last && !last.gone;
    const alive = this.owner.isAlive && (zone || falling);
    this.#fade = clamp01(this.#fade + (alive ? dt * 5 : -dt * (last?.gone ? 9 : 4)));
    const on = this.#fade > 0;
    this.bell.visible = this.arms.visible = on;
    if (!on) return;
    // 每一道水柱落下前先鼓起來，落下時用力一縮
    let want = 0;
    for (const c of this.#columns) if (c && !c.gone) { const u = 1 - c.strike.remaining / c.strike.delay; want = Math.max(want, u > 0.3 ? 1 - Math.abs(u - 0.6) * 2.4 : 0); }
    const u = last ? clamp01(1 - last.strike.remaining / last.strike.delay) : 0;
    const drop = last?.gone ? 1 : clamp01((u - 0.42) / 0.58) ** 2.2;
    if (falling) want = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) : -0.35;
    this.#squeeze += (want - this.#squeeze) * Math.min(1, dt * 16);
    const size = SIZE * pop(clamp01(this.#age * 2.6)) * (1 + Math.min(this.beats, 8) * 0.025) * (1 + drop * 0.25);
    const bob = Math.sin(this.time * 2.2) * 0.07;
    this.#p.copy(this.#home).setY(HEIGHT + bob + (1 - ease(clamp01(this.#age * 2.6))) * 1.6 + (falling && u < 0.42 ? Math.sin((u / 0.42) * Math.PI * 0.5) * 0.5 : last ? 0.5 : 0));
    if (last) this.#p.lerp(this.#v.set(last.strike.position.x, 0.25, last.strike.position.z), drop);
    for (const mesh of [this.bell, this.arms]) {
      mesh.position.copy(this.#p);
      mesh.rotation.set(0.1 * (1 - drop), -this.#turn, 0);
      const flat = last?.gone ? Math.max(0.15, 1 - last.gone * 7) : 1;
      mesh.scale.set(size * (1.3 - flat * 0.3), size * (mesh === this.arms ? flat * (1 - drop * 0.75) : flat), size * (1.3 - flat * 0.3));
      const { uniforms } = mesh.material;
      uniforms.time.value = this.time;
      uniforms.fade.value = this.#fade;
      uniforms.squeeze.value = this.#squeeze;
      uniforms.spin.value = clamp01((this.#spin - 2) / 11);
    }
  }

  #drawColumns(dt) {
    let on = false;
    for (let i = 0; i < COLUMNS; i++) {
      const c = this.#columns[i];
      if (c?.gone) c.gone += dt;
      let wide = 1e-4, reach = 0, alpha = 0;
      if (c && c.gone < 0.26 && this.owner.isAlive) {
        const u = clamp01(1 - c.strike.remaining / c.strike.delay);
        reach = c.gone ? 1 : clamp01((u - 0.5) / 0.5) ** 1.6;
        alpha = c.gone ? 1 - c.gone / 0.26 : 1;
        wide = c.size * (c.gone ? 1 - (c.gone / 0.26) * 0.7 : 0.8);
        if (reach > 0) on = true; else wide = 1e-4;
        this.#p.copy(c.strike.position).setY(0.02);
      }
      const long = this.#v.copy(this.#home).setY(HEIGHT + 0.2).sub(this.#p).length();
      this.#q.setFromUnitVectors(UP, this.#v.normalize());
      this.columns.setMatrixAt(i, this.#m.compose(this.#p, this.#q, this.#v.set(wide, long, wide)));
      this.flow.setXY(i, reach, alpha);
    }
    on = this.#drawHeavy(dt) || on;
    this.columns.visible = on;
    this.columns.material.uniforms.time.value = this.time;
    this.columns.instanceMatrix.needsUpdate = this.flow.needsUpdate = true;
  }

  /** 技能「水壓牽引」：觸手從左手射出去，抓到人就纏住、一起收回來；沒抓到就縮回 */
  #drawRopes(dt) {
    const { attack } = this.owner;
    const { uniforms } = this.ropes.material;
    if (attack?.def.id === 'nata_q' && attack !== this.#seen && attack.elapsed >= attack.def.windup * 0.85) {
      this.#cast = this.#seen = attack; this.#held = 0; this.#wet = 0; uniforms.grab.value = 0;
    }
    const cast = this.#cast;
    const foe = this.foeOf?.(this.owner);
    if (!cast || !foe || !this.owner.isAlive || cast.def.id !== 'nata_q') { this.#cast = null; this.ropes.visible = false; return; }
    const hand = this.view.model.bones.handL.getWorldPosition(this.#p);
    const { x: fx, z: fz } = this.owner.forward;
    const caught = cast.hitIds.size > 0;
    let fade = 1;
    if (caught) {
      if (!this.#held) this.#splash(foe.position, 1.5);
      this.#held += dt;
      this.#v.set(foe.position.x, foe.position.y + 0.95, foe.position.z);
      fade = clamp01((GRAB - this.#held) / 0.14);
      const before = this.#wet;
      this.#wet += Math.hypot(foe.velocity.x, foe.velocity.z) > 2 && foe.reelTo ? dt * 90 : 0;
      for (let i = Math.floor(before); i < Math.floor(this.#wet); i++) { // 被拖過的地方一路濺水
        const side = (Math.random() - 0.5) * 3;
        this.particles.spawn({ position: this.#m1.set(foe.position.x + (Math.random() - 0.5) * 0.5, 0.1, foe.position.z + (Math.random() - 0.5) * 0.5), velocity: this.#m2.set(fx * 2.5 + fz * side, 1.6 + Math.random() * 1.8, fz * 2.5 - fx * side), shape: SHAPE.DROP, color: i % 3 ? SEA : PALE, life: 0.35 + Math.random() * 0.2, size: 0.13, gravity: 9, drag: 1, aspect: 0.3 });
      }
    } else {
      const { def } = cast;
      const reach = def.strike.spacing * def.waves.count;
      const out = def.windup + def.strike.delay + def.waves.interval * (def.waves.count - 1);
      const late = cast.elapsed - out;
      const goal = this.owner.attack !== cast ? 0 : late > 0 ? reach * clamp01(1 - late / 0.22) : reach * clamp01((cast.elapsed - def.windup * 0.85) / (out - def.windup * 0.85));
      fade = goal > 0.1 ? 1 : 0;
      this.#v.set(this.owner.position.x + fx * goal, 0.9, this.owner.position.z + fz * goal);
    }
    uniforms.grab.value = caught ? clamp01(this.#held * 14) : 0;
    uniforms.fade.value = fade;
    uniforms.time.value = this.time;
    this.ropes.visible = fade > 0;
    if (!this.ropes.visible) { if (caught || cast !== this.owner.attack) this.#cast = null; return; }
    this.ropes.position.copy(hand);
    uniforms.span.value = hand.distanceTo(this.#v);
    this.ropes.lookAt(this.#v);
  }

  #splash({ x, z }, size) {
    this.mark(this.owner, this.#m1.set(x, 0.06, z), { element: 'none', flat: true, size, life: 0.4, color: SEA, light: PALE });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.particles.spawn({ position: this.#m1.set(x, 0.9, z), velocity: this.#m2.set(Math.sin(a) * 3, 1 + Math.random() * 2.5, Math.cos(a) * 3), shape: SHAPE.DROP, color: i % 2 ? PALE : LAMP, life: 0.35, size: 0.14, gravity: 8, drag: 1, aspect: 0.3 });
    }
  }

  /** 技能「深淵重壓」：一道粗水柱從天上慢慢壓下來，落地時往外炸開 */
  #drawHeavy(dt) {
    const strike = this.hazards.strikes.find((s) => s.owner === this.owner && s.def.id === 'nata_e');
    if (strike && strike !== this.#heavy?.strike) this.#heavy = { strike, gone: 0 };
    const h = this.#heavy;
    if (h && !strike) {
      if (!h.gone && this.owner.isAlive) this.wall.userData.burst(h.strike.position, h.strike.radius * 0.8, 2.1, 0.6);
      h.gone += dt;
    }
    const on = !!h && h.gone < 0.3 && this.owner.isAlive;
    const u = on ? clamp01(1 - h.strike.remaining / h.strike.delay) : 0;
    const wide = on ? h.strike.radius * 0.36 * (h.gone ? 1 + h.gone * 1.5 : 1) : 1e-4;
    if (on) this.#p.copy(h.strike.position).setY(0.02);
    this.columns.setMatrixAt(HEAVY, this.#m.compose(this.#p, this.#q.identity(), this.#v.set(wide, 7, wide)));
    this.flow.setXY(HEAVY, on ? (h.gone ? 1 : 0.3 + 0.7 * u ** 1.5) : 0, on ? (h.gone ? 1 - h.gone / 0.3 : clamp01(u * 6)) : 0);
    return on;
  }

  /** 地上的漩渦：跟著水母一起轉，由中心往外越捲越大 */
  #drawPool(dt, zone) {
    this.#pool = clamp01(this.#pool + (zone ? dt * 3 : -dt * 3));
    this.pool.visible = this.#pool > 0;
    if (!this.pool.visible) return;
    if (zone) this.pool.position.set(zone.position.x, 0.035, zone.position.z);
    this.pool.scale.setScalar(4.1 * (0.2 + 0.8 * ease(clamp01(this.#age * 1.1))));
    const { uniforms } = this.pool.material;
    uniforms.time.value = this.#turn / 1.5; // 水帶每單位時間轉 1.5 弧度
    uniforms.fade.value = this.#pool;
  }

  /** 劍拖過地面時濺起的水，以及舉劍時劍尖的光 */
  #drawBlade(dt, attack, camera) {
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    this.glow.userData.show(attack && t > 0.72 && t < 1.5 ? (t < 1 ? (t - 0.72) / 0.28 : (1.5 - t) * 2) : 0, camera, 0.5);
    if (!attack) return;
    this.view.model.bones.handR.localToWorld(this.#p.copy(TIP));
    this.glow.position.copy(this.#p);
    if (t > 0.3 && t < 0.78) {
      this.#owed += dt * 150;
      for (; this.#owed >= 1; this.#owed -= 1) {
        const pale = Math.random() < 0.4;
        this.particles.spawn({ position: this.#p, velocity: this.#v.set((Math.random() - 0.5) * 2, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 2), shape: SHAPE.DROP, color: pale ? PALE : SEA, life: 0.3 + Math.random() * 0.2, size: 0.13, gravity: 9, drag: 1, aspect: 0.3 });
      }
    }
    if (this.#called || t < 1) return;
    this.#called = true;
    for (let i = 0; i < 24; i++) { // 一道水往天上衝，把水母叫下來
      const q = this.#v.set((Math.random() - 0.5) * 0.8, 11, (Math.random() - 0.5) * 0.8);
      this.particles.spawn({ position: this.#p.setY(this.#p.y + 0.1), velocity: q, color: i % 4 ? (i % 2 ? SEA : PALE) : LAMP, life: 0.25 + i * 0.006, size: 0.15, drag: 1.5, stretch: 1.2 });
    }
    this.mark(this.owner, this.#p.set(this.owner.position.x, 0.06, this.owner.position.z), { element: 'none', flat: true, size: 2.4, life: 0.5, color: SEA, light: PALE });
  }
}
