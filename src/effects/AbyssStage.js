import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const DEEP = 0x12307e;
const SEA = 0x2f86ec;
const PALE = 0xc4f0ff;
const LAMP = 0x63f2ff;
const HEIGHT = 2.7; // 傘緣離地多高，不會蓋住人
const SIZE = 1.45;
const BEHIND = 3.3; // 水母在對手的後方（離鏡頭較遠的一側）
const ARMS = 9;
const COLUMNS = 3;
const HEAVY = COLUMNS; // 第四道：技能「深淵重壓」的大水柱
const TIP = new THREE.Vector3(0, -0.045, 1.5); // 劍尖，手骨座標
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
    const a = ((k + 0.5) / ARMS) * Math.PI * 2, base = position.length / 3, long = 1.25 + 0.55 * Math.abs(Math.sin(k * 2.4));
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

/**
 * 娜塔「深淵漩渦」：劍攪出漩渦，深海裡的大水母浮到對手頭上。每縮一次傘就灌下一道水柱，一道比一道粗；
 * 最後整隻水母直直壓下來，濺起一圈水冠
 */
export class AbyssStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #home = new THREE.Vector3();
  #age = 0;
  #fade = 0;
  #squeeze = 0;
  #pool = 0;
  #columns = [];
  #last = null;
  #heavy = null;
  #owed = 0;
  #called = true;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'nata_u', beat: 'nata_press', finale: 'nata_end' });
    const squeeze = { value: 0 }; // 0 張開、1 縮起來
    this.bell = this.add(bellGeometry(), stageMaterial(`float rib=abs(fract(vUv.x*${ARMS}.)-.5)*2.; float edge=smoothstep(.86,.9,vUv.y);
      vec3 c=mix(mix(deep,color,smoothstep(.75,.1,vUv.y)),light,smoothstep(.34,.0,vUv.y)*.35); // 頂端透光
      c=mix(c,lamp,step(.93,rib)*step(.12,vUv.y)*.85);
      vec2 cell=vec2(vUv.x*27.+step(1.,mod(floor(vUv.y*9.),2.))*.5,vUv.y*9.); float one=hash(floor(cell)); float dots=step(length((fract(cell)-.5)*vec2(1.,.8)),.1+.1*one)*step(.35,one)*step(.2,vUv.y);
      c=mix(c,lamp,dots*(.55+.45*sin(time*3.+one*20.))); c=mix(c,light,edge*.9); c+=lamp*squeeze*.22;
      gl_FragColor=vec4(c,(gl_FrontFacing?.86:.5)*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), lamp: tint(LAMP), squeeze }, {
      vertexShader: `uniform float squeeze; uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float low=uv.y*uv.y;
        p.xz*=1.-squeeze*.34*low+.03*sin(time*2.2)*low; p.y+=squeeze*(.16-.3*low)+.03*low*sin(time*2.+uv.x*12.566); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 3 });
    this.arms = this.add(armGeometry(), stageMaterial(`float d=abs(vUv.x*2.-1.); vec3 c=mix(mix(light,color,smoothstep(0.,.4,vUv.y)),deep,smoothstep(.55,1.,vUv.y)*.5); float q=fract(vUv.y*11.); c=mix(c,lamp,step(length(vec2(d*.5,(q-.5)*.9)),.26)); c=mix(c,deep,step(.78,d)*.7);
      gl_FragColor=vec4(c,.92*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE), lamp: tint(LAMP), squeeze }, {
      vertexShader: `attribute float arm; uniform float squeeze; uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float v=uv.y;
        p.xz*=1.-squeeze*.3*(1.-v)+.12*v; p.x+=sin(time*2.6-v*4.5+arm*1.9)*.16*v; p.z+=cos(time*2.1-v*4.+arm*2.7)*.16*v; p.y+=squeeze*.22*v; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    }), { order: 2 });
    // 地上的漩渦：三條往中心捲的水帶，邊緣乾淨
    this.pool = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.y,p.x);
      float s=fract((a*3.+log(max(r,.03))*5.5+time*4.5)/6.28318); float wob=.05*sin(a*5.+time*3.); float w=.5*smoothstep(1.,.35,r)+.1;
      float band=step(s,w+wob), crest=step(abs(s-w-wob),.035+.03*r)*step(.08,r); float eye=step(r,.13+.02*sin(time*6.));
      float alpha=max(band*.55,max(crest*.9,eye*.8))*smoothstep(1.,.86,r); vec3 c=mix(mix(color,deep,smoothstep(.9,.1,r)),light,crest); c=mix(c,deep,eye);
      gl_FragColor=vec4(c,alpha*fade);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE) }), { order: 1 });
    // 灌下來的水柱：從傘底斜斜灌到對手身上，越往下越粗
    const tube = new THREE.CylinderGeometry(0.72, 1, 1, 14, 1, true).translate(0, 0.5, 0);
    this.flow = new THREE.InstancedBufferAttribute(new Float32Array((COLUMNS + 1) * 2), 2).setUsage(THREE.DynamicDrawUsage); // 落到哪裡（0～1）、透明度
    tube.setAttribute('state', this.flow);
    this.columns = this.add(tube, stageMaterial(`float front=1.-vState.x; if(vUv.y<front-.03*sin(vUv.x*37.7)) discard; float n=noise(vec2(vUv.x*14.,vUv.y*2.2+time*7.)); float streak=step(.6,n);
      vec3 c=mix(mix(color,deep,.25),light,streak); c=mix(c,light,step(vUv.y,front+.05)); gl_FragColor=vec4(c,(.5+.4*streak)*vState.y);`, { deep: tint(DEEP), color: tint(SEA), light: tint(PALE) }, { state: true }), { order: 2, count: COLUMNS + 1 });
    this.wall = wallMesh(this, `float n=20.; h=0.; float up=sin(min(1.,phase*1.1+.08)*3.14159);
      for(int k=0;k<2;k++){ float q=x*(n+float(k)*7.)+float(k)*.37; float tent=1.-abs(fract(q)*2.-1.); float one=hash(vec2(floor(q),7.+float(k))); h=max(h,(.22+pow(tent,1.25)*(.3+.6*one))*(k==0?1.:.72)); } h*=up;`, SEA, PALE);
    this.glow = glowMesh(this, SEA, PALE);
  }

  onCast() { this.#age = 0; this.#called = false; this.#last = null; this.#columns = []; this.#pool = 0; }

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
    this.wall.userData.tick(dt);
    if (zone) {
      const away = this.#v.set(zone.position.x - camera.position.x, 0, zone.position.z - camera.position.z).normalize();
      this.#home.set(zone.position.x + away.x * BEHIND, HEIGHT, zone.position.z + away.z * BEHIND);
      this.#age += dt;
    }
    this.#drawPool(dt, attack, zone);
    this.#drawColumns(dt);
    this.#drawJelly(dt, zone);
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
      mesh.rotation.set(0.1 * (1 - drop), this.time * 0.35, 0);
      const flat = last?.gone ? Math.max(0.15, 1 - last.gone * 7) : 1;
      mesh.scale.set(size * (1.3 - flat * 0.3), size * (mesh === this.arms ? flat * (1 - drop * 0.75) : flat), size * (1.3 - flat * 0.3));
      const { uniforms } = mesh.material;
      uniforms.time.value = this.time;
      uniforms.fade.value = this.#fade;
      uniforms.squeeze.value = this.#squeeze;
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

  /** 漩渦：起手時在她腳邊，放出去之後到對手腳下 */
  #drawPool(dt, attack, zone) {
    const t = attack ? attack.elapsed / attack.def.windup : 0;
    const mine = !zone && attack && t > 0.34 && t < 1;
    if (mine) this.pool.position.set(this.owner.position.x, 0.035, this.owner.position.z);
    if (zone) { if (this.#pool < 1 && this.#age < 0.05) this.#pool = 0; this.pool.position.set(zone.position.x, 0.035, zone.position.z); }
    this.#pool = clamp01(this.#pool + (mine ? dt * 5 : zone ? dt * 3.5 : -dt * 3));
    this.pool.visible = this.#pool > 0;
    this.pool.scale.setScalar(mine || !zone && this.#age === 0 ? 2.1 * ease(this.#pool) : 3.5 * (0.35 + 0.65 * ease(clamp01(this.#age * 2.5))));
    const { uniforms } = this.pool.material;
    uniforms.time.value = this.time;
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
