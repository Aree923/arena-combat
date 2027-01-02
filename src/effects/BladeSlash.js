import * as THREE from 'three';
import { COMBAT_STATE } from '../combat/CombatState.js';
import { SWING } from '../weapons/weaponDefinitions.js';
import { SlashArc } from './SlashArc.js';

const FADE = 0.2;
const STEPS = 56;
const SKID_AT = 0.36; // 閃避落腳煞住的時刻（佔全長的比例），揚起塵土
const THICK = 0.2; // 刀鋒新月的半寬（公尺）
const LINGER = 0.05; // 判定結束後，劍還會多走一小段

/**
 * 沿著劍真正走過的路徑畫刀光。路徑由動作本身取樣（model.bladePath），外緣延伸到攻擊的判定距離，
 * 因此刀光、劍與判定三者一致。沒有路徑的招式（技能）維持原本的 SlashArc。
 */
export class BladeSlash {
  #slammed = null;
  #slamOwner = null;
  #dodgeTime = 1;

  /** @param {{glow:number, light:number}} look @param {(view:object, attack:object)=>void} onSlam 下劈落地的瞬間 */
  constructor(scene, view, look, onSlam, onSkid) {
    this.onSkid = onSkid;
    this.basic = new SlashArc(scene, look.glow, view.character.config.element);
    this.onSlam = onSlam;
    this.look = { glow: look.glow, light: look.light, ...view.model.slashPaint, tint: view.model.slashTint ?? [0.86, 0.42, 0.4], slim: view.model.slashSlim ?? [1, 1] };
    this.path = view.model.bladePath;
    this.beats = view.model.slashBeats; // 一招分成好幾記重劈時，每一記的時間與顏色
    this.geometries = new Map();
    this.uniforms = { time: { value: 0 }, head: { value: 0 }, fade: { value: 0 }, thrust: { value: 0 }, color: { value: new THREE.Color(this.look.glow) }, light: { value: new THREE.Color(this.look.light) }, tint: { value: new THREE.Vector3(...(view.model.slashTint ?? [0.86, 0.42, 0.4])) }, slim: { value: new THREE.Vector2(...(view.model.slashSlim ?? [1, 1])) } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, // 預乘：中心發亮、邊緣仍能壓過淺色地面
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; uniform float time; uniform float head; uniform float fade; uniform float thrust; uniform vec3 color; uniform vec3 light; uniform vec3 tint; uniform vec2 slim;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float age=head-vUv.x; if(age<0.) discard;
          float v=vUv.y, gone=1.-fade;
          float flow=noise(vec2(vUv.x*9.-time*3.,v*3.5))*.6+noise(vec2(vUv.x*24.-time*7.,v*8.))*.4;
          float a, core;
          if(thrust>.5){ // 直刺：一束向前收尖的火
            float w=abs(v-.5)*2./slim.x; float shape=(1.-vUv.x*.85)*(.35+.65*smoothstep(0.,.25,vUv.x))*(1.-gone*.8);
            a=1.-smoothstep(shape*.8,shape,w+(flow-.5)*.35); core=1.-smoothstep(0.,shape*.5,w);
          } else { // 弧（slim.x 由外緣往內收窄，外緣的位置不動）：外緣銳利，越早掃過的地方越窄，尾端燒成火舌
            if(v<=1.) v=1.-(1.-v)/slim.x;
            float tail=clamp(age*.95+gone*.55,0.,1.);
            float inner=mix(.20,.94,pow(tail,.75))+(flow-.5)*.42*(.35+tail);
            float outer=.97-gone*.05;
            a=smoothstep(inner,inner+.07,v)*(1.-smoothstep(outer,outer+.03,v));
            core=smoothstep(.72,.93,v+(1.-tail)*.14)*(1.-tail*.75);
            if(v>1.5){ // 刀鋒的厚度：垂直於刃面的新月，弧面側對鏡頭時也有份量
              float w=abs(v-2.5)*2./slim.x; float thick=(1.-pow(tail,.7))*smoothstep(0.,.2,age)*smoothstep(0.,.14,vUv.x)*(.8+.45*flow);
              a=1.-smoothstep(thick*.86,thick+.02,w); core=1.-smoothstep(0.,thick*.62,w); }
          }
          a*=smoothstep(gone*1.15-.25,gone*1.15,flow+.12); if(a<.02) discard;
          vec3 deep=color*tint; vec3 c=mix(deep,color*1.08,smoothstep(.25,.62,flow+core*.35)); c=mix(c,light,smoothstep(.35,.75,core)); c=mix(c,vec3(1.),smoothstep(.82,1.,core)*.8);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
          a*=slim.y; float body=a*mix(.72,.96,core); gl_FragColor=vec4(gl_FragColor.rgb*a,body);
        }`,
    });
    this.empty = new THREE.PlaneGeometry(0.01, 0.01).deleteAttribute('normal');
    this.mesh = new THREE.Mesh(this.empty, this.material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.attack = null;
    this.after = FADE;
    scene.add(this.mesh);
  }

  /** 同一招裡連續兩刀時，每一刀各有自己的路徑 */
  #geometry(def, round, beat) {
    const split = sweeps(def);
    const key = split || beat ? `${def.id}:${round}` : def.id;
    if (!this.geometries.has(key)) this.geometries.set(key, def.swing === SWING.THRUST && !beat?.sweep ? spear(def, this.path) : ribbon(def, this.path(def.id, round), beat ? [beat.from, beat.span] : split ? [def.windup + round * def.multiHit.interval, def.multiHit.interval] : [def.windup, def.active], beat));
    return this.geometries.get(key);
  }

  /** 這一記用自己的顏色；沒有指定時回到角色原本的顏色 */
  #paint(beat) {
    this.uniforms.color.value.set(beat?.color ?? this.look.glow);
    this.uniforms.light.value.set(beat?.light ?? this.look.light);
    this.uniforms.tint.value.set(...(beat?.tint ?? this.look.tint));
    this.uniforms.slim.value.set(...(beat?.slim ?? this.look.slim));
  }

  update(dt, view) {
    const { state, dodge } = view.character;
    const now = state.is(COMBAT_STATE.DODGING) ? state.time / dodge.duration : 1;
    if (now < 1 && this.#dodgeTime < SKID_AT && now >= SKID_AT) this.onSkid(view);
    this.#dodgeTime = now;
    const { attack } = view.character;
    const own = attack && this.path(attack.def.id);
    this.basic.update(dt, own ? { character: { attack: null, yaw: view.character.yaw }, position: view.position } : view);
    this.uniforms.time.value += dt;
    const beats = own && this.beats?.(attack.def);
    if (own && attack.elapsed >= (beats ? beats[0].from : attack.def.windup)) {
      const { def } = attack;
      const round = beats ? beats.findLastIndex((b) => attack.elapsed >= b.from) : def.multiHit ? attack.round : 0;
      const beat = beats?.[round]; // sweep：技能沒有指定揮法時會被當成直刺，這一記其實是橫斬
      const thrust = def.swing === SWING.THRUST && !beat?.sweep;
      if (this.attack !== attack || this.round !== round) {
        Object.assign(this, { attack, round, after: 0 });
        this.mesh.geometry = this.#geometry(def, round, beat);
        this.#paint(beat);
        this.uniforms.thrust.value = thrust ? 1 : 0;
      }
      const since = beat ? attack.elapsed - beat.from : attack.elapsed - def.windup - (def.multiHit ? round * def.multiHit.interval : 0);
      const progress = thrust ? since / 0.05 : since / ((beat?.span ?? (sweeps(def) ? def.multiHit.interval : def.active)) + LINGER);
      this.uniforms.head.value = Math.min(1, progress) * 1.02;
      if (progress >= 1) this.after += dt;
      const slam = beat ?? attack;
      if (!beat?.lift && (beat || def.swing === SWING.OVERHEAD || def.kind === 'area') && since >= (beat?.span ?? def.active * 0.8) && (this.#slammed !== slam || this.#slamOwner !== attack)) {
        this.#slammed = slam;
        this.#slamOwner = attack;
        this.onSlam(view, attack, beat && { ...beat, round });
      }
    } else this.after += dt;
    this.uniforms.fade.value = Math.max(0, 1 - this.after / FADE);
    this.mesh.visible = this.uniforms.fade.value > 0;
    if (this.mesh.visible) {
      this.mesh.position.copy(view.position);
      this.mesh.rotation.y = view.character.yaw;
    }
  }

  dispose() {
    this.basic.dispose();
    this.mesh.removeFromParent();
    for (const g of this.geometries.values()) g.dispose();
    this.empty.dispose();
    this.material.dispose();
  }
}

const build = (position, uv, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
};

/** 連續多刀的橫斬（多段突刺不算） */
const sweeps = (def) => Boolean(def.multiHit) && def.swing !== SWING.THRUST;

/** 劍身掃過的帶狀面；外緣的水平距離就是判定距離（範圍攻擊沒有 range，用半徑） */
export function ribbon(def, at, [from, span], { thick = 1, reach: fixed } = {}) {
  const [position, uv, index] = [[], [], []];
  const edge = [];
  const range = def.range ?? def.radius ?? def.strike.radius; // 震地的範圍攻擊只有半徑
  for (let i = 0; i <= STEPS; i++) {
    const { grip, blade } = at(from + (i / STEPS) * (span + LINGER));
    const flat = Math.hypot(blade.x, blade.z);
    // 由握把沿劍身延伸到水平距離等於 range；劍接近垂直時以劍長為準
    const along = grip.x * blade.x + grip.z * blade.z;
    const reach = fixed ?? (flat > 0.45 ? (-along + Math.sqrt(Math.max(0, along * along - flat * flat * (grip.x ** 2 + grip.z ** 2 - range ** 2)))) / (flat * flat) : 1.5);
    for (const [k, r] of [[0, 0.35], [1, Math.min(2.2, Math.max(1.2, reach))]]) {
      position.push(grip.x + blade.x * r, Math.max(0.05, grip.y + blade.y * r), grip.z + blade.z * r);
      uv.push(i / STEPS, k);
    }
    edge.push({ blade, tip: new THREE.Vector3(...position.slice(-3)) });
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const normal = new THREE.Vector3();
  edge.forEach(({ blade, tip }, i) => {
    normal.subVectors(edge[Math.min(STEPS, i + 1)].tip, edge[Math.max(0, i - 1)].tip).cross(blade).normalize();
    const base = position.length / 3;
    for (const [k, side] of [[2, -1], [3, 1]]) {
      position.push(tip.x - blade.x * 0.28 + normal.x * side * THICK * thick, Math.max(0.04, tip.y - blade.y * 0.28 + normal.y * side * THICK * thick), tip.z - blade.z * 0.28 + normal.z * side * THICK * thick);
      uv.push(i / STEPS, k);
    }
    if (i < STEPS) index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  });
  return build(position, uv, index);
}

/** 直刺：水平與垂直各一片，從任何角度都看得到 */
function spear(def, path) {
  const { grip } = path(def.id)(def.windup + 0.05);
  const [position, uv, index] = [[], [], []];
  const from = grip.z + 0.1;
  for (const [x, y] of [[0.3, 0], [0, 0.3], [0.2, 0.2], [0.2, -0.2]]) {
    const base = position.length / 3;
    for (const [t, s] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      position.push(grip.x * (1 - t) + (s * 2 - 1) * x, grip.y + (s * 2 - 1) * y, from + t * (def.range + 0.15 - from));
      uv.push(t, s);
    }
    index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  return build(position, uv, index);
}
