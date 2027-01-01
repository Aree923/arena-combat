import * as THREE from 'three';
import { BladeSlash } from './BladeSlash.js';

const AMBER = 0xe2780f;
const PALE = 0xffe2a0;
const PEAKS = 12;
const RADIUS = 6.3; // 群山圍在外圈，不會站到兩人中間
const AHEAD = 1.4; // 圓心往對手的方向移一點
const REACH = [0, 2.2, 3.5, 4.7, 5.9, 7]; // 每拔起一根岩柱，地面的裂縫再往外裂多遠（公尺）
const LAND = 0.5; // 山崩從出現到落下的時間，與 dorn_quake 的定義相同
const SINK = 0.7;

/** 一招的時間表，全部由技能定義推算。pulses：劍往地裡壓的時刻；rip：拔劍上撩；fall：山崩落下 */
export function mountainTimes({ windup, active, recovery, waves, zone }) {
  const end = windup + active;
  return { pulses: Array.from({ length: waves.count }, (_, i) => windup + i * waves.interval), rip: [end + recovery * 0.2, recovery * 0.24], fall: windup + zone.duration + LAND };
}

/** 拔劍上撩的那一道刀光 */
export const mountainBeats = (def) => { const [from, span] = mountainTimes(def).rip; return [{ from, span, color: AMBER, light: PALE, tint: [0.62, 0.3, 0.16], slim: [1, 1], thick: 1.5, reach: 2, lift: true }]; };

/** 一座小山：三根高低不同的尖岩，每一面都是平的 */
function peakShape() {
  const [position, normal, height] = [[], [], []];
  for (const [x, z, r, h, lean] of [[0, 0, 0.72, 2.9, 0], [0.62, 0.2, 0.46, 1.8, 0.2], [-0.58, 0.12, 0.5, 2.15, -0.16]]) {
    const g = new THREE.CylinderGeometry(0.04, r, h, 5, 3).translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [y, a] = [p.getY(i), Math.atan2(p.getZ(i), p.getX(i))];
      const k = y > h * 0.98 || y < 0.01 ? 1 : 1 + 0.26 * Math.sin(a * 3 + y * 5 + x * 9); // 稜線凹凸，不是平滑的圓錐
      p.setXYZ(i, p.getX(i) * k + x + lean * y, y, p.getZ(i) * k + z);
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
    for (let i = 0; i < flat.attributes.position.count; i++) height.push(flat.attributes.position.getY(i) / 2.9);
    g.dispose();
    flat.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('high', new THREE.Float32BufferAttribute(height, 1));
  return geometry;
}

/**
 * 多恩專用的刀光：普攻沿用共用的刀光；大招「擎天群岳」加上地面往外裂開的岩縫、外圈一座座拔起的山、
 * 劍上的琥珀光，以及拔劍上撩的刀光。只有畫面，不影響判定
 */
export class MountainSlash extends BladeSlash {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #e = new THREE.Euler();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #last = null;
  #clock = -1; // 距出招多久；放完之後還要繼續走，山崩才會在對的時刻落下
  #pulsed = 0;
  #fallen = false;
  #flash = 0;
  #spread = 0;
  #rise = 0;
  #owed = 0;
  #time = 0;

  constructor(scene, view, look, onSlam, onSkid, { mark, emitter, particles } = {}) {
    super(scene, view, look, onSlam, onSkid);
    Object.assign(this, { mark, emitter, particles });
    this.glow = this.#createGlow();
    this.cracks = this.#createCracks();
    this.peaks = this.#createPeaks();
    scene.add(this.glow, this.cracks, this.peaks, this.peaks.userData.outline);
  }

  #createGlow() {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { power: { value: 0 }, color: { value: new THREE.Color(AMBER) }, light: { value: new THREE.Color(PALE) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; uniform float power; uniform vec3 color; uniform vec3 light;
        void main(){ float w=abs(vUv.x)/max(.05,1.-vUv.y*vUv.y), a=pow(max(0.,1.-w),2.2)*(1.-vUv.y*vUv.y);
          gl_FragColor=vec4(mix(color,light,smoothstep(.35,.9,a))*a*power,1.); }`,
    }));
    mesh.visible = false;
    mesh.renderOrder = 4;
    return mesh;
  }

  /** 岩縫：由劍插下去的地方往外裂，縫裡透出琥珀色的光；貼著地面，不會遮住人 */
  #createCracks() {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { spread: { value: 0 }, fade: { value: 0 }, flash: { value: 0 }, color: { value: new THREE.Color(AMBER) }, light: { value: new THREE.Color(PALE) } },
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xz*7.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vP; uniform float spread; uniform float fade; uniform float flash; uniform vec3 color; uniform vec3 light;
        float hash(float n){ return fract(sin(n*91.7)*4375.85); }
        float zig(float r,float k){ float i=floor(r),f=r-i; return mix(hash(i+k*17.)-.5,hash(i+1.+k*17.)-.5,f); }
        void main(){
          float r=length(vP); if(r>spread||r<.05) discard;
          float a=atan(vP.x,vP.y), near=9.;
          for(int i=0;i<8;i++){ float k=float(i), len=(.62+.38*hash(k+3.))*spread; if(r>len) continue;
            float c=k/8.*6.28318+(hash(k)-.5)*.4+zig(r*1.9,k)*.62/(.6+r*.42);
            float d=abs(mod(a-c+3.14159,6.28318)-3.14159)*r/((1.-r/len)*.9+.12); near=min(near,d);
            if(r>len*.34){ float b=c+(hash(k+7.)>.5?1.:-1.)*(r-len*.34)*.16/(.4+r*.2)*2.2+zig(r*2.2,k+5.)*.14; float e=abs(mod(a-b+3.14159,6.28318)-3.14159)*r/((1.-r/len)*.6+.06); near=min(near,e); } }
          float w=.1+flash*.03, edge=1.-smoothstep(w*1.5,w*1.9,near), core=1.-smoothstep(w*.3,w*.9,near), hot=1.-smoothstep(0.,w*.4,near);
          float halo=(1.-smoothstep(0.,w*6.,near))*(.18+flash*.35);
          vec3 c=mix(vec3(.075,.04,.022),color*(1.+flash*.5),core); c=mix(c,light,hot*(.55+flash*.45)); float al=max(edge*.9,halo); c=mix(color,c,edge);
          gl_FragColor=vec4(c,al*fade);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.scale.setScalar(7.2);
    mesh.visible = false;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** 群山：實心的岩石加描邊，岩縫裡的光隨招式變亮 */
  #createPeaks() {
    const geometry = peakShape();
    const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { heat: { value: 0 }, color: { value: new THREE.Color(AMBER) }, light: { value: new THREE.Color(PALE) } },
      vertexShader: `attribute float high; varying float vH; varying vec3 vN; varying vec3 vP;
        void main(){ vH=high; vP=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying float vH; varying vec3 vN; varying vec3 vP; uniform float heat; uniform vec3 color; uniform vec3 light;
        void main(){ float l=dot(normalize(vN),normalize(vec3(.45,.75,.5)));
          vec3 c=mix(vec3(.05,.027,.02),vec3(.15,.085,.05),step(.12,l)); c=mix(c,vec3(.33,.19,.1),step(.52,l)); c*=mix(.62,1.12,smoothstep(0.,.8,vH));
          float vein=abs(sin(vP.x*4.6+sin(vP.y*3.1)*1.9+vP.z*3.4)); float k=(1.-smoothstep(.05,.12,vein))*smoothstep(1.1,.1,vH-heat*.75);
          c=mix(c,mix(color*1.3,light,heat*.5),k*min(1.,heat*1.6));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    }), PEAKS);
    const outline = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'void main(){ vec3 p=position; p.xz*=1.0; vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); w.xyz+=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal)*.035; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'void main(){ gl_FragColor=vec4(.028,.014,.01,1.);\n#include <colorspace_fragment>\n}',
    }), PEAKS);
    outline.instanceMatrix = mesh.instanceMatrix;
    for (const m of [mesh, outline]) { m.frustumCulled = false; m.visible = false; }
    mesh.userData.outline = outline;
    return mesh;
  }

  update(dt, view, camera) {
    super.update(dt, view, camera);
    const { character } = view;
    const { attack } = character;
    const def = attack && this.beats?.(attack.def) ? attack.def : null;
    this.#time += dt;
    if (def && this.#last !== attack) this.#begin(view, attack);
    if (def) this.#clock = attack.elapsed;
    else if (this.#clock >= 0) this.#clock = this.times && this.#clock >= this.times.pulses[0] && this.#clock < this.times.fall + SINK ? this.#clock + dt : -1; // 還沒插下去就被打斷：整招取消
    const t = this.#clock;
    this.#flash = Math.max(0, this.#flash - dt * 4);
    if (t >= 0) this.#play(t, view);
    const over = t < 0 ? 1 : Math.max(0, (t - this.times.fall - 0.12) / (SINK - 0.12));
    this.#rise = t < 0 ? Math.max(0, this.#rise - dt * 4) : this.#pulsed / 4;
    this.#drawGlow(view, def ? t : -1, camera);
    this.#drawCracks(dt, t < 0 ? 0 : 1 - over);
    this.#drawPeaks(dt, over, camera, t);
  }

  #begin({ position, character }, attack) {
    this.#last = attack;
    this.times = mountainTimes(attack.def);
    this.#pulsed = 0;
    this.#spread = 0;
    this.#fallen = false;
    this.up = new Float32Array(PEAKS);
    this.facing = character.yaw;
    const [x, z] = [Math.sin(character.yaw), Math.cos(character.yaw)];
    this.root = new THREE.Vector3(position.x + x * 0.42, 0, position.z + z * 0.42); // 劍插下去的地方
    this.center = new THREE.Vector3(position.x + x * AHEAD, 0, position.z + z * AHEAD);
  }

  #play(t, { character, position }) {
    const { pulses, fall } = this.times;
    while (this.#pulsed < pulses.length && t >= pulses[this.#pulsed]) {
      const i = this.#pulsed++;
      this.#flash = 1;
      this.mark?.(character, this.#v.copy(this.root).setY(0.07), { flat: true, form: i ? 'round' : 'quake', size: 2 + i * 0.9, life: 0.5, color: AMBER, light: PALE });
      this.emitter?.dust(this.root, 10 + i * 3, 3.2 + i * 0.8, 0.34);
    }
    if (!this.#fallen && t >= fall) {
      this.#fallen = true;
      this.#flash = 1.6;
      this.mark?.(character, this.#v.copy(this.center).setY(0.08), { flat: true, form: 'quake', size: RADIUS, life: 0.7, color: AMBER, light: PALE });
      this.up?.forEach((up, i) => { if (up > 0.5) this.emitter?.dust(this.#place(i), 4, 4.5, 0.5); });
    }
    if (t < pulses[0]) { // 起手：腳邊的碎石被吸起來
      for (this.#owed += 1; this.#owed >= 1; this.#owed -= 2) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.7 + Math.random() * 1.1;
        this.particles?.spawn({ position: this.#p.set(position.x + Math.sin(a) * r, 0.05, position.z + Math.cos(a) * r), velocity: this.#v.set(-Math.sin(a) * 0.5, 1.6 + Math.random() * 1.8, -Math.cos(a) * 0.5), color: Math.random() < 0.3 ? AMBER : 0x6e543c, life: 0.5, size: 0.05 + Math.random() * 0.06, drag: 0.6 });
      }
    }
  }

  #drawGlow(view, t, camera) {
    const { pulses, rip } = this.times ?? {};
    const charge = t < 0 ? 0 : Math.min(1, t / (pulses[0] * 0.7)) * (t < rip[0] + rip[1] ? 1 : Math.max(0, 1 - (t - rip[0] - rip[1]) * 6));
    const power = charge * (0.5 + 0.05 * Math.sin(this.#time * 24)) + (t < 0 ? 0 : this.#flash * 0.4);
    this.glow.visible = power > 0.01 && Boolean(camera);
    if (!this.glow.visible) return;
    const { grip, blade } = this.path(this.#last.def.id)(t);
    const spin = (v) => v.applyAxisAngle(this.#v.set(0, 1, 0), view.character.yaw);
    const axis = spin(blade.clone()).normalize();
    this.glow.position.copy(spin(grip.clone())).add(view.position).addScaledVector(axis, 0.95);
    const look = this.#p.copy(camera.position).sub(this.glow.position);
    const side = new THREE.Vector3().crossVectors(axis, look).normalize();
    this.glow.quaternion.setFromRotationMatrix(this.#m.makeBasis(side, axis, new THREE.Vector3().crossVectors(side, axis)));
    this.glow.scale.set(0.34 + power * 0.18, 1.15, 1);
    this.glow.material.uniforms.power.value = power;
  }

  #drawCracks(dt, fade) {
    const { uniforms } = this.cracks.material;
    const goal = REACH[this.#fallen ? 5 : this.#pulsed];
    this.#spread += (goal - this.#spread) * (1 - Math.exp(-dt * 16));
    uniforms.fade.value = Math.max(0, Math.min(1, fade));
    this.cracks.visible = uniforms.fade.value > 0.01 && this.#spread > 0.1;
    if (!this.cracks.visible) return;
    uniforms.spread.value = this.#spread;
    uniforms.flash.value = this.#flash;
    this.cracks.position.copy(this.root).setY(0.03);
    this.cracks.rotation.y = this.facing;
  }

  #place(i) {
    const a = this.facing + ((i + 0.5) / PEAKS) * Math.PI * 2;
    const r = RADIUS + (i % 3) * 0.55;
    return this.#p.set(this.center.x + Math.sin(a) * r, 0, this.center.z + Math.cos(a) * r);
  }

  #drawPeaks(dt, over, camera, t) {
    const { peaks } = this;
    peaks.visible = peaks.userData.outline.visible = this.#rise > 0 && Boolean(camera) && Boolean(this.up);
    if (!peaks.visible) return;
    peaks.material.uniforms.heat.value = Math.min(1, 0.25 + this.#rise * 0.3 + this.#flash * 0.6) * (1 - over);
    const face = Math.atan2(camera.position.x - this.center.x, camera.position.z - this.center.z);
    const shaking = t > this.times.fall - 0.35 && !this.#fallen ? 0.03 : 0;
    for (let i = 0; i < PEAKS; i++) {
      const p = this.#place(i);
      const a = Math.atan2(p.x - this.center.x, p.z - this.center.z);
      const open = Math.cos(a - face) > 0.25; // 鏡頭這一側不升山，才不會擋住人
      const turn = ((i * 5) % PEAKS) % 4; // 第幾次壓劍時升起
      const goal = !open && this.#pulsed > turn && t >= 0 ? 1 : 0;
      this.up[i] += (goal - this.up[i]) * (1 - Math.exp(-dt * (goal ? 13 : 8)));
      const s = (0.84 + ((i * 7) % 5) * 0.1) * (1 + this.#flash * 0.05);
      const h = this.up[i] * (1 - over ** 2);
      p.y = (h - 1) * 3 * s;
      if (shaking) p.x += Math.sin(this.#time * 70 + i) * shaking;
      this.#q.setFromEuler(this.#e.set(-0.14, a + Math.PI + Math.sin(i * 2.7) * 0.5, 0, 'YXZ'));
      peaks.setMatrixAt(i, h > 0.01 ? this.#m.compose(p, this.#q, this.#v.set(s * 1.15, s, s * 1.15)) : this.#m.makeScale(0, 0, 0));
    }
    peaks.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    super.dispose();
    const { outline } = this.peaks.userData;
    for (const mesh of [this.glow, this.cracks, this.peaks, outline]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    this.peaks.dispose();
    outline.dispose();
  }
}
