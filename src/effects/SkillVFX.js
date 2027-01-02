import * as THREE from 'three';
import { HIT_KIND } from '../skills/skillDefinitions.js';
import { WAVE_FRAGMENT, ZONE_FRAGMENT } from './elementShaders.js';
import { ELEMENT_STYLES, MODE, STATUS_ELEMENTS } from './elementStyles.js';
import { orbShape, shotShape } from './projectileShapes.js';

const POOL = 6; // 雙方各三波
const ZONE_POOL = 16; // 沿路留火的招式會同時存在多個區域
const SMALL_POOL = 16;
const APART = new Set(['alice_burst']); // 同時落在不同地方的落點：每一個的預警圈都要畫，對手才知道往哪裡躲
const STRIKE_POOL = 16;
/** 由 FireVFX、CharacterVFX、NatureVFX 自行繪製的投射物，這裡不再畫波浪 */
const SPECIAL_STYLES = new Set(['bird', 'chain', 'plume', 'axe', 'tornado', 'fissure', 'boulder']);
const SMALL_STYLES = new Set(['arrow', 'bullet', 'orb', 'bubble']);
const STATUS_COLORS = Object.freeze({ burn: 0xff7a2a, shock: 0xc39bff, soaked: 0x6fc0ff, thunder_mark: 0xb58cff, wind_shadow: 0x9ff5cf, haste: 0x9ff5cf, regen: 0x9fe9ff, rooted: 0xc98a2b, ember_edge: 0xff5a1e, cinder: 0xff4a2a, brand: 0xff2a12, cinder_form: 0xff5a30, fire_dance: 0xffa04a, rekindle: 0xffd27a, frost: 0xbfe9ff, frozen: 0xe6f8ff, mired: 0xd6b060, tailwind: 0xa8f5d8, vera_storm: 0x7fe6c4, mia_rush: 0xb0a4ff, silo_rush: 0xdfe4f2, mirei_rush: 0xe8ecfa, iris_hawk: 0xffffff, winnie_zone: 0xb8cce4, glen_rage: 0xff7a5a, carrie_dawn: 0xffc09a, marg_break: 0xe8a040, siro_sync: 0x8fe4f8, quinn_ring: 0xc8a860, elen_vow: 0xffd884, vik_vengeance: 0xb07aff, freya_surge: 0xb8b0ff, nor_lock: 0xff5a4a, vicky_petal: 0xffe09a, serin_rime: 0xe0f6ff, kain_mark: 0xc06bff, rinya_scar: 0xa66bff, wind_sync: 0x8ff0c8 });
const VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** 賽璐璐球體：深色外緣、本色、亮核與一點高光；箭與子彈只用亮色 */
const CEL_ORB_VERTEX = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.);
  vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`;
const CEL_ORB = `varying vec3 vN; varying vec3 vV; uniform vec3 color; uniform vec3 light; uniform float orb; uniform float core;
  void main(){
    float f=dot(normalize(vN),normalize(vV));
    vec3 c=mix(color*.5,color,smoothstep(.34,.4,f));
    c=mix(c,mix(color,light,.65),smoothstep(.72,.77,f)*core);
    c=mix(c,vec3(1.),step(.93,dot(normalize(vN),normalize(vec3(-.35,.55,.76)))));
    float a=mix(mix(.95,.42,smoothstep(.36,.62,f)),1.,core);
    gl_FragColor=mix(vec4(light,1.),vec4(c,a),orb);
    #include <colorspace_fragment>
  }`;

function shaderMesh(geometry, fragmentShader, uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms, fragmentShader, vertexShader: VERTEX, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/** 弧形火浪的側面：沿寬度彎曲，兩端後掠 */
function waveGeometry(halfWidth, height) {
  const steps = 24;
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = t * 2 - 1;
    const h = height * Math.sqrt(Math.max(0.02, 1 - s * s * 0.85));
    for (const k of [0, 1]) {
      position.push(s * halfWidth, k * h, -s * s * 0.9 - k * 0.35);
      uv.push(t, k);
    }
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/**
 * 技能畫面：範圍預警、地面火焰、火浪與燃燒。
 * 每幀由模擬狀態直接推導位置與大小，看到的範圍就是判定範圍。
 */
export class SkillVFX {
  #time = { value: 0 };
  #emit = 0;
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  /** @param {(zone:object)=>void} onZone 新的持續區域第一次出現時呼叫（播放持續音效用） */
  constructor(scene, views, hazards, particles, emitter, onZone) {
    Object.assign(this, { views, hazards, particles, emitter, onZone });
    this.staged = new Set(views.flatMap((v) => [...(v.model.stageOwns ?? [])]));
    this.seen = new WeakSet();
    this.round = new THREE.IcosahedronGeometry(1, 3);
    const owners = Object.keys(ELEMENT_STYLES).filter((e) => views.some((v) => v.character.config.element === e));
    this.shapes = Object.fromEntries(owners.map((e) => [e, { orb: orbShape(e), shot: shotShape(e) }]));
    this.own = new Map(views.filter((v) => v.model.shot).map((v) => [v.character, { ...v.model.shot, shape: v.model.shot.shape() }])); // 正式模型自己的箭與子彈
    const disc = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.telegraphs = views.map(() => this.#createTelegraph(disc()));
    this.zones = Array.from({ length: ZONE_POOL }, () => this.#createZone(disc()));
    this.waves = Array.from({ length: POOL }, () => this.#createWave());
    this.strikes = Array.from({ length: STRIKE_POOL }, () => this.#createTelegraph(disc()));
    this.small = Array.from({ length: SMALL_POOL }, () => this.#createSmall());
    scene.add(...this.#meshes());
  }

  #meshes() {
    return [...this.telegraphs, ...this.zones, ...this.waves, ...this.strikes, ...this.small];
  }

  #createTelegraph(geometry) {
    return shaderMesh(geometry, `varying vec2 vUv; uniform float progress; uniform float line; uniform vec3 color;
      void main(){
        vec2 p=vUv*2.-1.; float a;
        if(line>.5){ float e=max(abs(p.x),0.); a=(smoothstep(.9,1.,e)*.8+step(vUv.y,progress)*.32)*step(e,1.)*smoothstep(0.,.12,vUv.y); }
        else { float r=length(p); if(r>1.) discard; a=smoothstep(.94,.975,r)*.95+step(r,progress)*.3+smoothstep(.05,.0,abs(r-progress))*.5; }
        gl_FragColor=vec4(color,a);
        #include <colorspace_fragment>
      }`, { progress: { value: 0 }, line: { value: 0 }, color: { value: new THREE.Color() } });
  }

  #createZone(geometry) {
    return shaderMesh(geometry, ZONE_FRAGMENT, { mode: { value: 1 }, time: this.#time, fade: { value: 1 }, size: { value: 1 }, color: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  #createWave() {
    return shaderMesh(waveGeometry(1, 2.3), WAVE_FRAGMENT, { mode: { value: 1 }, time: this.#time, color: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  #createSmall() {
    const mesh = shaderMesh(this.round, CEL_ORB, { color: { value: new THREE.Color() }, light: { value: new THREE.Color() }, orb: { value: 0 }, core: { value: 1 } });
    mesh.material.vertexShader = CEL_ORB_VERTEX;
    mesh.material.side = THREE.FrontSide;
    return mesh;
  }

  update(dt) {
    this.#time.value += dt;
    this.#emit += dt * 60;
    const bursts = Math.floor(this.#emit); // 粒子量與 FPS 無關
    this.#emit -= bursts;
    this.views.forEach((view, i) => this.#updateCaster(view, this.telegraphs[i], bursts));
    this.#updateZones(bursts);
    this.#updateWaves(bursts);
    this.#updateSmall(bursts);
    this.#updateStrikes();
  }

  #updateCaster(view, mesh, bursts) {
    const { character } = view;
    const { glow, light } = character.config.appearance;
    const { attack } = character;
    const skill = attack?.def.slot ? attack.def : null;
    if (character.isAlive) {
      for (const id of character.status.ids) {
        if (STATUS_COLORS[id]) this.emitter.ambient(character, view.position, 0.7, bursts / 2, { element: STATUS_ELEMENTS[id], color: STATUS_COLORS[id], light: 0xffffff, scale: 0.6, height: 1.1, hollow: 0.5 });
      }
    }
    // 蓄力：越久粒子越密
    if (attack?.charging && attack.chargeTime > 0) {
      this.emitter.ambient(character, view.position, 0.9, bursts * (0.7 + attack.chargeRatio * 1.6), { scale: 0.6 + attack.chargeRatio * 0.4, height: 0.5, hollow: 0.55 });
    }

    const warning = skill && attack.elapsed < skill.windup && (skill.kind === HIT_KIND.AREA || skill.kind === HIT_KIND.PROJECTILE);
    // 多段範圍技能：下一段落下前重新顯示預警
    const pulse = skill?.kind === HIT_KIND.AREA && skill.multiHit;
    const since = pulse ? (attack.elapsed - skill.windup) / pulse.interval : -1;
    const pulsing = since >= 0 && since < pulse.count - 1;
    mesh.visible = !!warning || pulsing;
    if (mesh.visible) this.#placeTelegraph(mesh, view, skill, warning ? attack.elapsed / skill.windup : since % 1, glow, attack.radiusAt(warning ? 0 : Math.floor(since) + 1));
    if (!skill || attack.elapsed < skill.windup * 0.35 || attack.elapsed > skill.windup + Math.min(skill.active, 0.3)) return; // 起手的前段由 SkillSignature 演出
    const { density = 1, color = glow, light: tint = light } = skill.fx ?? {};
    this.emitter.ambient(character, view.position, skill.radius && !warning ? skill.radius * 1.6 : 1.7, bursts * (attack.elapsed < skill.windup ? 0.5 : 1.3) * density, { color, light: tint, height: 0.35, hollow: 0.7, scale: 0.85 });
  }

  #placeTelegraph(mesh, view, skill, progress, glow, radius) {
    const { uniforms } = mesh.material;
    uniforms.progress.value = progress;
    uniforms.color.value.set(glow);
    uniforms.line.value = skill.projectile ? 1 : 0;
    mesh.position.copy(view.position).setY(0.03);
    mesh.rotation.y = view.character.yaw;
    if (!skill.projectile) {
      mesh.scale.setScalar(radius);
      return;
    }
    // 直線技能：從施放者往前延伸的寬帶
    const half = 6;
    const { x, z } = view.character.forward;
    mesh.scale.set(skill.projectile.halfWidth, 1, half);
    mesh.position.x += x * half;
    mesh.position.z += z * half;
    mesh.rotation.y += Math.PI; // 讓填滿方向由近到遠
  }

  #updateZones(bursts) {
    const shown = this.hazards.zones.filter((z) => !z.def.zone.hidden);
    this.zones.forEach((mesh, i) => {
      const zone = shown[i];
      mesh.visible = !!zone;
      if (!mesh.visible) return;
      const { glow, light } = zone.owner.config.appearance;
      if (!this.seen.has(zone)) {
        this.seen.add(zone);
        this.onZone?.(zone);
      }
      const staged = this.staged.has(zone.def.id); // 有專屬場景：零星的粒子少一點、小一點
      mesh.material.uniforms.mode.value = MODE[zone.owner.config.element];
      mesh.material.uniforms.size.value = zone.radius;
      if (zone.def.zone.pull && !staged) this.#swirl(zone, glow, light, bursts);
      mesh.position.set(zone.position.x, 0.025, zone.position.z);
      mesh.scale.setScalar(zone.radius);
      mesh.material.uniforms.color.value.set(glow);
      mesh.material.uniforms.light.value.set(light);
      mesh.material.uniforms.fade.value = Math.min(1, zone.remaining * 2) * (zone.radius > 4 ? 0.72 : 1) * (staged && zone.def.fx?.zone === 'tornado' ? 0.45 : 1); // 大範圍的地面淡一些，角色才看得清楚
      if (staged && shown.some((z, k) => k > i && z.owner === zone.owner && z.def === zone.def && Math.hypot(z.position.x - zone.position.x, z.position.z - zone.position.z) < zone.radius * 0.4)) { mesh.visible = false; return; } // 連續留在同一處的餘燼只畫最新的一個
      this.emitter.ambient(zone.owner, { x: zone.position.x, y: 0, z: zone.position.z }, zone.radius * 1.6, bursts * (i < 4 ? 1 : 0.34) * (staged ? 0.5 : 1), { scale: staged ? 0.65 : 1 });
    });
  }

  #updateWaves(bursts) {
    const large = this.hazards.projectiles.filter((p) => !SMALL_STYLES.has(p.def.projectile.style) && !SPECIAL_STYLES.has(p.def.projectile.style));
    this.waves.forEach((mesh, i) => {
      const wave = large[i];
      mesh.visible = !!wave;
      if (!wave) return;
      const { glow, light } = wave.owner.config.appearance;
      mesh.position.copy(wave.position);
      mesh.rotation.y = wave.yaw;
      const { halfWidth, style } = wave.def.projectile;
      mesh.scale.set(halfWidth, style === 'blade' ? 0.55 : 1, 1);
      mesh.position.y = style === 'blade' ? 0.45 : 0;
      mesh.material.uniforms.color.value.set(glow);
      mesh.material.uniforms.light.value.set(light);
      mesh.material.uniforms.mode.value = MODE[wave.owner.config.element];
      this.emitter.ambient(wave.owner, wave.position, wave.def.projectile.halfWidth * 1.7, bursts * 2.2);
    });
  }

  /** 箭、子彈與光彈：拉長的實體，尾跡依元素不同 */
  #updateSmall(bursts) {
    const list = this.hazards.projectiles.filter((p) => SMALL_STYLES.has(p.def.projectile.style));
    this.small.forEach((mesh, i) => {
      const shot = list[i];
      mesh.visible = !!shot;
      if (!shot) return;
      const { glow, light } = shot.owner.config.appearance;
      const { style, halfWidth } = shot.def.projectile;
      const bubble = style === 'bubble';
      const orb = style === 'orb' || bubble;
      const r = bubble ? halfWidth * (0.94 + Math.sin(this.#time.value * 9) * 0.05) : orb ? 0.42 : halfWidth * 0.3 + (style === 'bullet' ? 0.02 : 0);
      const { uniforms } = mesh.material;
      uniforms.orb.value = orb ? 1 : 0;
      uniforms.core.value = bubble ? 0 : 1;
      mesh.scale.set(r, r, bubble ? r : orb ? 0.46 : style === 'arrow' ? 0.5 : 0.22);
      if (!orb) mesh.scale.x = mesh.scale.y = r * 1.5; // 彈體有自己的輪廓，放大一點才看得出來
      mesh.position.set(shot.position.x, shot.position.y + (orb ? 1.0 : 1.18), shot.position.z);
      const { orb: ball, shot: dart } = this.shapes[shot.owner.config.element];
      mesh.geometry = bubble ? this.round : orb ? ball : dart;
      mesh.rotation.set(0, shot.yaw, orb && !bubble ? this.#time.value * 7 : 0);
      const own = this.own.get(shot.owner);
      if (own?.style === style) {
        mesh.geometry = own.shape;
        mesh.scale.setScalar(0.85 + halfWidth * 1.6);
        mesh.rotation.z = shot.travelled * 2.2; // 箭身自旋
      }
      if (own) mesh.position.y += (own.height - (orb ? 1.0 : 1.18)) * Math.max(0, 1 - shot.travelled / 3.5); // 由弓或槍口的高度飛出，平順地落到判定的高度
      uniforms.color.value.set(glow);
      uniforms.light.value.set(light);
      this.particles.spawn({ position: mesh.position, velocity: this.#v.set(shot.direction.x * 2, 0, shot.direction.z * 2), color: glow, life: orb ? 0.2 : 0.14, size: orb ? 0.34 : 0.1 + halfWidth * 0.4, stretch: orb ? 0 : 1.2, soft: 0.7 });
      this.emitter.ambient(shot.owner, { x: mesh.position.x, y: mesh.position.y - 0.25, z: mesh.position.z }, orb ? 0.5 : 0.2, bursts * (orb ? 1.2 : 0.9), { scale: orb ? 0.8 : 0.55, height: 0.3 });
    });
  }

  #updateStrikes() {
    this.strikes.forEach((mesh, i) => {
      const strike = this.hazards.strikes[i];
      const stacked = strike && !APART.has(strike.def.id) && this.staged.has(strike.def.id) && this.hazards.strikes.findIndex((s) => s.owner === strike.owner && s.def.id === strike.def.id) !== i; // 連續落在同一處時只畫最快落下的那一個
      mesh.visible = !!strike && !stacked;
      if (!strike) return;
      const { uniforms } = mesh.material;
      uniforms.progress.value = 1 - strike.remaining / strike.delay;
      uniforms.line.value = 0;
      uniforms.color.value.set(strike.owner.config.appearance.glow);
      mesh.position.set(strike.position.x, 0.035, strike.position.z);
      mesh.scale.setScalar(strike.radius);
    });
  }

  /** 颶風：粒子繞中心旋轉上升 */
  #swirl(zone, glow, light, bursts) {
    for (let k = 0; k < bursts * 4; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = zone.radius * (0.25 + Math.random() * 0.75);
      this.#p.set(zone.position.x + Math.sin(a) * r, 0.2 + Math.random() * 2.2, zone.position.z + Math.cos(a) * r);
      this.#v.set(Math.cos(a) * 9 - Math.sin(a) * 3, 1.5, -Math.sin(a) * 9 - Math.cos(a) * 3);
      this.particles.spawn({ position: this.#p, velocity: this.#v, color: k % 3 ? glow : light, life: 0.4, size: 0.1, drag: 1, stretch: 0.9 });
    }
  }

  dispose() {
    for (const { orb, shot } of Object.values(this.shapes)) { orb.dispose(); shot.dispose(); }
    for (const { shape } of this.own.values()) shape.dispose();
    this.round.dispose();
    for (const mesh of this.#meshes()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
