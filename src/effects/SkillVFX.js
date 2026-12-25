import * as THREE from 'three';
import { HIT_KIND } from '../skills/skillDefinitions.js';

const POOL = 6; // 雙方各三波
const ZONE_POOL = 16; // 沿路留火的招式會同時存在多個區域
const SMALL_POOL = 16;
const STRIKE_POOL = 16;
/** 由 FireVFX、CharacterVFX、NatureVFX 自行繪製的投射物，這裡不再畫波浪 */
const SPECIAL_STYLES = new Set(['bird', 'chain', 'plume', 'axe', 'tornado', 'fissure', 'boulder']);
const SMALL_STYLES = new Set(['arrow', 'bullet', 'orb', 'bubble']);
const STATUS_COLORS = Object.freeze({ burn: 0xff7a2a, shock: 0xc39bff, soaked: 0x6fc0ff, thunder_mark: 0xb58cff, wind_shadow: 0x9ff5cf, haste: 0x9ff5cf, regen: 0x9fe9ff, rooted: 0xc98a2b, ember_edge: 0xff5a1e, cinder: 0xff4a2a, brand: 0xff2a12, cinder_form: 0xff5a30, fire_dance: 0xffa04a, rekindle: 0xffd27a, frost: 0xbfe9ff, frozen: 0xe6f8ff, mired: 0xd6b060, tailwind: 0xa8f5d8, vera_storm: 0x7fe6c4, mia_rush: 0xb0a4ff, silo_rush: 0xdfe4f2, mirei_rush: 0xe8ecfa, iris_hawk: 0xffffff, winnie_zone: 0xb8cce4, glen_rage: 0xff7a5a, carrie_dawn: 0xffc09a, marg_break: 0xe8a040, siro_sync: 0x8fe4f8, quinn_ring: 0xc8a860, elen_vow: 0xffd884, vik_vengeance: 0xb07aff, freya_surge: 0xb8b0ff, nor_lock: 0xff5a4a, vicky_petal: 0xffe09a, serin_rime: 0xe0f6ff, kain_mark: 0xc06bff, rinya_scar: 0xa66bff, wind_sync: 0x8ff0c8 });
const NOISE = `float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
const VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** 賽璐璐球體：深色外緣、本色、亮核與一點高光；箭與子彈只用亮色 */
const CEL_ORB_VERTEX = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.);
  vN=normalize(normalMatrix*position); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`;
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

  constructor(scene, views, hazards, particles) {
    Object.assign(this, { views, hazards, particles });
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
    return shaderMesh(geometry, `varying vec2 vUv; uniform float time; uniform float fade; uniform vec3 color; uniform vec3 light; ${NOISE}
      void main(){
        vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard;
        float n=noise(p*5.+vec2(0.,-time*1.6))*.6+noise(p*11.+vec2(time,-time*2.))*.4;
        float flame=smoothstep(.42,.72,n+smoothstep(.55,1.,r)*.22);
        float rim=smoothstep(.9,.97,r);
        vec3 c=mix(color,light,smoothstep(.62,.85,n));
        gl_FragColor=vec4(c,max(flame*.8,max(rim*.9,.16))*fade);
        #include <colorspace_fragment>
      }`, { time: this.#time, fade: { value: 1 }, color: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  #createWave() {
    return shaderMesh(waveGeometry(1, 2.3), `varying vec2 vUv; uniform float time; uniform vec3 color; uniform vec3 light; ${NOISE}
      void main(){
        float n=noise(vec2(vUv.x*9.,vUv.y*3.-time*7.))*.65+noise(vec2(vUv.x*20.,vUv.y*6.-time*11.))*.35;
        float body=smoothstep(1.02,.35,vUv.y+n*.45-.1);
        float a=body*smoothstep(0.,.1,vUv.x)*smoothstep(1.,.9,vUv.x);
        if(a<.02) discard;
        vec3 c=mix(color,mix(light,vec3(1.),.3),smoothstep(.75,.15,vUv.y+n*.5-.1));
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`, { time: this.#time, color: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  #createSmall() {
    const mesh = shaderMesh(new THREE.OctahedronGeometry(1, 3), CEL_ORB, { color: { value: new THREE.Color() }, light: { value: new THREE.Color() }, orb: { value: 0 }, core: { value: 1 } });
    mesh.material.vertexShader = CEL_ORB_VERTEX;
    mesh.material.side = THREE.FrontSide;
    return mesh;
  }

  #flame(position, color, spread, size = 0.3, light = 0xffe2a0) {
    this.#p.set(position.x + (Math.random() - 0.5) * spread, position.y + 0.1 + Math.random() * 0.5, position.z + (Math.random() - 0.5) * spread);
    this.#v.set((Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.8, (Math.random() - 0.5) * 0.8);
    this.particles.spawn({
      position: this.#p, velocity: this.#v, color: Math.random() < 0.3 ? light : color,
      life: 0.3 + Math.random() * 0.3, size: size * (0.6 + Math.random() * 0.6), drag: 1.5, stretch: 0.3, soft: 0.7,
    });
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
        if (STATUS_COLORS[id]) for (let k = 0; k < bursts; k += 2) this.#flame(view.position, STATUS_COLORS[id], 0.6, 0.18, 0xffffff);
      }
    }
    // 蓄力：越久粒子越密
    if (attack?.charging && attack.chargeTime > 0) {
      for (let k = 0; k < bursts * (1 + attack.chargeRatio * 3); k++) this.#flame(view.position, glow, 0.8, 0.16 + attack.chargeRatio * 0.12, light);
    }

    const warning = skill && attack.elapsed < skill.windup && (skill.kind === HIT_KIND.AREA || skill.kind === HIT_KIND.PROJECTILE);
    // 多段範圍技能：下一段落下前重新顯示預警
    const pulse = skill?.kind === HIT_KIND.AREA && skill.multiHit;
    const since = pulse ? (attack.elapsed - skill.windup) / pulse.interval : -1;
    const pulsing = since >= 0 && since < pulse.count - 1;
    mesh.visible = !!warning || pulsing;
    if (mesh.visible) this.#placeTelegraph(mesh, view, skill, warning ? attack.elapsed / skill.windup : since % 1, glow, attack.radiusAt(warning ? 0 : Math.floor(since) + 1));
    if (!skill || attack.elapsed > skill.windup + Math.min(skill.active, 0.3)) return;
    const { density = 1, color = glow, light: tint = light } = skill.fx ?? {};
    for (let k = 0; k < bursts * 3 * density; k++) this.#flame(view.position, color, skill.radius && !warning ? skill.radius * 1.6 : 0.9, 0.3, tint);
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
      if (zone.def.zone.pull) this.#swirl(zone, glow, light, bursts);
      mesh.position.set(zone.position.x, 0.025, zone.position.z);
      mesh.scale.setScalar(zone.radius);
      mesh.material.uniforms.color.value.set(glow);
      mesh.material.uniforms.light.value.set(light);
      mesh.material.uniforms.fade.value = Math.min(1, zone.remaining * 2) * (zone.radius > 4 ? 0.72 : 1); // 大範圍的地面淡一些，角色才看得清楚
      for (let k = 0; k < bursts; k += i < 4 ? 1 : 3) this.#flame({ ...zone.position, y: 0 }, glow, zone.radius * 1.35, 0.3, light);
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
      for (let k = 0; k < bursts * 4; k++) this.#flame(wave.position, glow, wave.def.projectile.halfWidth * 1.7, 0.36, light);
    });
  }

  /** 箭、子彈與水彈：拉長的實體加上尾跡 */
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
      mesh.scale.set(r, r, bubble ? r : orb ? 0.5 : style === 'arrow' ? 0.5 : 0.22);
      mesh.position.set(shot.position.x, shot.position.y + (orb ? 1.0 : 1.18), shot.position.z);
      mesh.rotation.y = shot.yaw;
      uniforms.color.value.set(glow);
      uniforms.light.value.set(light);
      for (let k = 0; k < bursts; k++) {
        this.#p.copy(mesh.position);
        this.#v.set(shot.direction.x * 2, 0, shot.direction.z * 2);
        this.particles.spawn({ position: this.#p, velocity: this.#v, color: glow, life: orb ? 0.3 : 0.16, size: orb ? 0.4 : 0.1 + halfWidth * 0.4, stretch: orb ? 0 : 1.2, soft: 0.7 });
      }
    });
  }

  #updateStrikes() {
    this.strikes.forEach((mesh, i) => {
      const strike = this.hazards.strikes[i];
      mesh.visible = !!strike;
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
    for (const mesh of this.#meshes()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
