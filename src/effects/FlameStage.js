import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';
import { UltimateStage, glowMesh, stageMaterial, tint, wallMesh } from './UltimateStage.js';

const SWORDS = 14;
const RING = 4.5; // 劍陣的半徑；在判定範圍（5.2 公尺）裡面一點
const LENGTH = 2.3;
const BEATS = 5; // 腳下引爆的次數；每引爆一次就多點燃幾把
const TALL = [1, 1.18, 0.9, 1.1]; // 高矮略有不同
const EMBER = 0xff5a1e;
const GOLD = 0xffd27a;

/** 火劍：劍尖在原點、劍柄朝上。菱形劍身、十字護手 */
function swordGeometry() {
  const position = [], uv = [], index = [];
  const loft = (rings) => {
    const base = position.length / 3;
    for (const [y, w, d] of rings) for (const [x, z, u] of [[w, 0, 1], [0, d, 0], [-w, 0, 1], [0, -d, 0]]) { position.push(x, y, z); uv.push(u, y); }
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < 4; k++) { const [a, b] = [base + r * 4 + k, base + r * 4 + ((k + 1) % 4)]; index.push(a, b, a + 4, b, b + 4, a + 4); }
  };
  loft([[0, 0.004, 0.004], [0.42, 0.15, 0.045], [1.62, 0.12, 0.04]]);
  loft([[1.6, 0.14, 0.07], [1.68, 0.44, 0.08], [1.76, 0.1, 0.07]]);
  loft([[1.74, 0.04, 0.04], [2.16, 0.045, 0.045], [2.22, 0.09, 0.08], [2.3, 0.01, 0.01]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const ease = (u) => 1 - (1 - u) ** 3;
const clamp01 = (u) => Math.min(1, Math.max(0, u));

/** 阿爾「烈焰領域」：插劍的瞬間外圈升起一圈黑劍，腳下每引爆一次就點燃幾把；最後全部拔起，一起刺向終焰的落點 */
export class FlameStage extends UltimateStage {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #turn = new THREE.Quaternion();
  #up = new THREE.Vector3(0, 1, 0);
  #hilt = new THREE.Vector3();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #rise = 0;
  #heat = new Float32Array(SWORDS);
  #center = new THREE.Vector3();
  #finale = null;
  #fade = 0;
  #flash = 0;
  #owed = 0;
  #planted = true;

  constructor(scene, view, hazards, tools) {
    super(scene, view, hazards, tools, { ultimate: 'blazing_domain', beat: 'domain_eruption', finale: 'domain_finale' });
    const colors = () => ({ color: tint(EMBER), light: tint(GOLD) });
    const heat = () => new THREE.InstancedBufferAttribute(new Float32Array(SWORDS * 2), 2).setUsage(THREE.DynamicDrawUsage); // 熱度、透明度
    const shared = heat();
    const blade = swordGeometry();
    blade.setAttribute('state', shared);
    this.swords = this.add(blade, stageMaterial(`float edge=smoothstep(.45,.95,vUv.x); float heat=vState.x; float wave=noise(vec2(vUv.x*3.,vUv.y*4.-time*3.));
      vec3 cold=mix(vec3(.13,.05,.06),vec3(.75,.2,.06),step(.9,vUv.x)); vec3 hot=mix(mix(color*vec3(.9,.55,.4),color*1.1,smoothstep(.35,.7,wave)),vec3(1.,.9,.6),step(.84,vUv.x));
      if(vUv.y>1.6){ cold=mix(vec3(.2,.08,.08),vec3(.85,.5,.2),edge*.7); hot=mix(color*.8,light,edge); }
      gl_FragColor=vec4(mix(cold,hot,smoothstep(0.,1.,heat*1.6-vUv.y*.25)),vState.y);`, colors(), { state: true, depthWrite: true }), { order: 1, count: SWORDS });
    const sheet = new THREE.PlaneGeometry(1.15, 2.9, 1, 1).translate(0, 1.4, 0);
    sheet.setAttribute('state', shared);
    this.flames = this.add(sheet, stageMaterial(`float x=abs(vUv.x*2.-1.), y=vUv.y; float n=noise(vec2(vUv.x*5.,y*4.-time*4.2))*.6+noise(vec2(vUv.x*11.,y*8.-time*7.))*.4;
      float w=(1.-y)*(.55+.75*n)*smoothstep(-.02,.1,y)*vState.x; float e=w-x; if(e<0.) discard;
      gl_FragColor=vec4(mix(color,light,step(.16,e)),(step(e,.24)*.8+.05)*vState.y);`, colors(), { state: true }), { order: 1, count: SWORDS });
    this.state = shared;
    // 地面的火紋：兩圈細線、一道道刻度，和劍的位置對齊
    this.sigil = this.add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.x,p.y);
      float turn=a+time*.25; float ring=step(abs(r-.95),.006)+step(abs(r-.88),.012); float rune=step(abs(r-.915),.02)*step(.35,fract(turn*9.549))*step(fract(turn*9.549+floor(turn*3.)*.37),.8);
      float ray=step(abs(fract((a/6.28318)*14.+.5)-.5)*r,.012)*step(.3,r)*step(r,.84); float inner=step(abs(r-.3),.007)+step(abs(abs(fract(turn*.9549)-.5)*2.-r*2.),.03)*step(r,.84)*step(.34,r)*.5;
      float l=max(max(ring,rune),max(ray*.8,inner)); if(l<.05||r>reveal) discard;
      gl_FragColor=vec4(mix(color,light,clamp(power+step(reveal-.05,r)*step(reveal,1.),0.,1.)),l*fade);`, { ...colors(), reveal: { value: 0 }, power: { value: 0 } }), { order: 2 });
    // 火舌：一根根尖的，前後兩層高低錯開
    this.wall = wallMesh(this, `h=0.; for(int k=0;k<2;k++){ float n=k==0?17.:29.; float q=x*n+float(k)*.4+sin(y*5.-time*9.+x*40.)*.16*y; float tent=1.-abs(fract(q)*2.-1.);
      h=max(h,pow(tent,.8)*(.45+.55*hash(vec2(floor(q),float(k))))*(k==0?1.:.62)); } h=(h*.8+.16)*smoothstep(0.,.16,phase)*(1.-phase*.7);`, EMBER, GOLD);
    this.glow = glowMesh(this, EMBER, GOLD);
  }

  onCast() { Object.assign(this.#center, this.owner.position); this.#rise = 0; this.#heat.fill(0); this.#finale = null; this.#planted = false; }

  onFall(strike) { if (strike.def.id === this.ids.finale) this.#finale = { strike, at: new THREE.Vector3(), landed: 0 }; }

  onLand(strike, index) {
    this.#flash = 1;
    if (strike.def.id !== this.ids.finale) { // 一次比一次大的爆燃，火往外竄，人站的中央留空
      const grow = 1 + index * 0.16;
      this.mark(this.owner, this.#p.set(strike.position.x, 0.07, strike.position.z), { flat: true, form: 'round', size: strike.radius * grow, life: 0.42 });
      for (let i = 0; i < 12 + index * 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = strike.radius * (0.55 + Math.random() * 0.4);
        this.particles.spawn({ position: this.#p.set(strike.position.x + Math.sin(a) * r, 0.1, strike.position.z + Math.cos(a) * r), velocity: this.#v.set(Math.sin(a) * 1.5, (3 + Math.random() * 3) * grow, Math.cos(a) * 1.5), shape: SHAPE.FLAME, color: i % 3 ? EMBER : GOLD, life: 0.35 + Math.random() * 0.2, size: 0.3 * grow, drag: 2, gravity: -2, sway: 6, aspect: 0.8 });
      }
      return;
    }
    this.#finale.landed = 1e-6;
    this.wall.userData.burst(strike.position, strike.radius * 1.05, 4.2, 0.75);
    for (const size of [2.4, 4.4]) this.mark(this.owner, this.#p.set(strike.position.x, 0.07, strike.position.z), { element: 'none', flat: true, size, life: 0.5, color: EMBER, light: EMBER });
  }

  draw(dt, { attack, zone, camera }) {
    this.#flash = Math.max(0, this.#flash - dt * 3);
    this.#drawBlade(dt, attack, camera);
    if (attack && !this.#planted && attack.elapsed >= attack.def.windup) { // 插劍的瞬間
      this.#planted = true;
      this.wall.userData.burst(this.owner.position, 1.5, 2.1, 0.5);
      for (const size of [5.2]) this.mark(this.owner, this.#p.set(this.owner.position.x, 0.07, this.owner.position.z), { element: 'none', flat: true, size, life: 0.3 + size * 0.08, color: EMBER, light: EMBER });
    }
    this.wall.userData.tick(dt);
    if (zone) this.#center.set(zone.position.x, 0, zone.position.z);
    const f = this.#finale;
    if (f?.landed) f.landed += dt;
    else if (f) f.at.set(f.strike.position.x, 0, f.strike.position.z);
    const on = zone || (f && f.landed < 0.28);
    this.#fade = clamp01(this.#fade + (on ? dt * 6 : -dt * 3.5));
    if (zone) this.#rise += dt;
    const show = this.#fade > 0;
    for (const m of [this.swords, this.flames]) m.visible = show;
    this.sigil.visible = show && !f?.landed;
    if (!show) return;
    for (const m of [this.swords, this.flames, this.sigil]) { m.material.uniforms.time.value = this.time; m.material.uniforms.fade.value = this.#fade; }
    this.sigil.position.set(this.#center.x, 0.04, this.#center.z);
    this.sigil.scale.setScalar(5.2);
    this.sigil.material.uniforms.reveal.value = Math.min(1.01, this.#rise * 2.6);
    this.sigil.material.uniforms.power.value = this.#flash * 0.8;
    this.#drawSwords(dt, camera);
  }

  #drawSwords(dt, camera) {
    const f = this.#finale;
    const lit = f ? SWORDS : Math.ceil((Math.min(this.beats, BEATS) / BEATS) * SWORDS);
    const u = f ? (f.landed ? 1 : 1 - f.strike.remaining / f.strike.delay) : 0;
    const face = Math.atan2(camera.position.x - this.#center.x, camera.position.z - this.#center.z);
    for (let i = 0; i < SWORDS; i++) {
      const a = (i / SWORDS) * Math.PI * 2;
      const order = (i * 5) % SWORDS;
      const near = clamp01((0.45 - Math.cos(a - face)) * 5); // 鏡頭這一側不立劍，才不會擋住人
      this.#heat[i] = Math.min(1, this.#heat[i] + (order < lit ? dt * 4 : 0));
      const up = ease(clamp01(this.#rise * 3.2 - order * 0.08));
      const lift = ease(clamp01(u / 0.45 - order * 0.02));
      const dive = clamp01((u - 0.5) / 0.5) ** 3;
      const tall = TALL[i % 4];
      const r = (RING + (i % 2) * 0.25) * (1 - lift * 0.22);
      const [s, c] = [Math.sin(a), Math.cos(a)];
      this.#p.set(this.#center.x + s * r, -0.25 - (1 - up) * LENGTH * tall + lift * 3, this.#center.z + c * r);
      if (f) this.#p.lerp(this.#v.set(f.at.x + s * 0.75, -0.2, f.at.z + c * 0.75), dive);
      const lean = 0.1 + Math.sin(i * 2.4) * 0.06 + lift * 0.75; // 起飛時劍尖轉向中央
      this.#hilt.set(s * Math.sin(lean), Math.cos(lean), c * Math.sin(lean));
      this.#q.setFromUnitVectors(this.#up, this.#hilt).multiply(this.#turn.setFromAxisAngle(this.#up, face + (i % 3) * 0.35 - 0.3));
      const size = near > 0 ? tall : 0;
      this.swords.setMatrixAt(i, this.#m.compose(this.#p, this.#q, this.#v.setScalar(size)));
      this.#q.setFromUnitVectors(this.#up, this.#hilt).multiply(this.#turn.setFromAxisAngle(this.#up, face));
      this.flames.setMatrixAt(i, this.#m.compose(this.#p, this.#q, this.#v.setScalar(size * (0.8 + this.#heat[i] * 0.25 + this.#flash * 0.12) * (1 - lift * 0.35))));
      this.state.setXY(i, this.#heat[i], this.#fade * near);
    }
    this.state.needsUpdate = this.swords.instanceMatrix.needsUpdate = this.flames.instanceMatrix.needsUpdate = true;
  }

  /** 起手：火沿著劍身燒起來，揮過的地方留下一道火弧 */
  #drawBlade(dt, attack, camera) {
    const t = attack ? attack.elapsed / attack.def.windup : 2;
    const sword = this.view.model.weapons.right;
    const on = attack && t > 0.16 && t < 1.25 && sword;
    this.glow.userData.show(on ? clamp01((t - 0.16) * 1.6) * (t > 1 ? (1.25 - t) * 4 : 0.75) : 0, camera);
    if (!on) return;
    sword.localToWorld(this.glow.position.set(0, 0, 0.72));
    if (t > 1) return;
    this.#owed = Math.min(6, this.#owed + dt * 300);
    for (; this.#owed >= 1; this.#owed -= 1) {
      sword.localToWorld(this.#p.set(0, 0, 0.25 + Math.random() * 0.85));
      this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, 0.5 + Math.random(), 0), shape: SHAPE.FLAME, color: Math.random() < 0.35 ? GOLD : EMBER, life: 0.16 + Math.random() * 0.14, size: 0.12 + Math.random() * 0.14, drag: 2, gravity: -2, aspect: 0.7 });
    }
  }
}
