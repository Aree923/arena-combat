import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ARENA } from '../config/gameConfig.js';
import { CLIP_SPEED, createClips } from '../animation/animationClips.js';
import { SKILLS } from '../skills/skillDefinitions.js';

const PHANTOMS = 3; // 同時可見的殘影；每個都是完整身體，數量直接影響面數
const ROCKS = 60;
const CAGE_PILLARS = 11;
const PHANTOM_FADE = 0.22; // 揮擊落下後殘影消散的時間

const [STONE, SANDSTONE, BASALT, LAVA, GRANITE] = [0xa89272, 0xc4a878, 0x4a3431, 0xff7a2a, 0x7a5c42].map((c) => new THREE.Color(c));

const usesStyle = (character, style) => character.skills.list.some((s) => s.projectile?.style === style);
/** 該角色的技能或衍生打擊是否會用到殘影 */
const PHANTOM_USERS = new Set(Object.values(SKILLS).filter((s) => s.strike?.phantom).map((s) => s.id.split('_')[0]));
const usesPhantom = (character) => character.skills.list.some((s) => PHANTOM_USERS.has(s.id.split('_')[0]));
/** 晶體系的土屬性角色：岩柱改成發光晶柱 */
const CRYSTAL = new Set(['aisa', 'vicky', 'elen', 'rico']);
/** 地面升起物的樣子：石柱、熔岩尖刺、冰柱或晶柱 */
function pillarStyle(character) {
  const { appearance: look, element } = character.config;
  if (element === 'fire') return { sharp: true, colors: [BASALT, LAVA] };
  if (look.design === 'dorn') return { sharp: true, slim: 0.9, tall: 0.72, colors: [GRANITE, SANDSTONE] }; // 大招外圈已有群山，近處的岩柱收細、變矮，才看得到人
  if (element === 'earth' && !CRYSTAL.has(look.design)) return { sharp: false, colors: [STONE, SANDSTONE] };
  return { sharp: true, colors: [new THREE.Color(look.glow).lerp(new THREE.Color(look.light), 0.35), new THREE.Color(look.light)] };
}

/** 殘影的另一種畫法：身體偏暗、輪廓發亮，看得出是同一個人而不是一片色塊 */
function outlined(material, light) {
  material.customProgramCacheKey = () => 'phantom-outlined';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.edge = { value: new THREE.Color(light) };
    shader.vertexShader = `varying vec3 vFace;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_SKINNING\n vFace = transformedNormal;\n#else\n vFace = normalMatrix * normal;\n#endif');
    shader.fragmentShader = `varying vec3 vFace; uniform vec3 edge;\n${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      float rim = 1. - abs( normalize( vFace ).z ); diffuseColor.rgb = mix( diffuseColor.rgb, edge, smoothstep( .35, .75, rim ) ); diffuseColor.a *= .7 + .6 * smoothstep( .3, .8, rim );`);
  };
}

/**
 * 專屬角色的畫面：殘影分身、石柱、飛斧、雨雲。
 * 與 SkillVFX 相同，只讀取模擬狀態；只為場上角色真正會用到的部分建立物件。
 */
export class CharacterVFX {
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #e = new THREE.Euler();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #emit = 0;
  #next = 0;
  #shown = new WeakSet();

  constructor(scene, events, views, hazards, particles) {
    Object.assign(this, { scene, hazards, particles });
    this.staged = new Set(views.flatMap((v) => [...(v.model.stageOwns ?? [])])); // 由專屬場景演出的招式
    this.phantoms = views.filter((v) => usesPhantom(v.character)).flatMap((v) => Array.from({ length: PHANTOMS }, () => this.#createPhantom(v)));
    this.axes = views.filter((v) => usesStyle(v.character, 'axe')).map((v) => this.#createAxe(v));
    /** 自地面升起後沉沒的石柱 */
    this.columns = [];
    this.styles = new Map(views.map((v) => [v.character, pillarStyle(v.character)]));
    /** 平頂的石柱與收尖的冰、晶、熔岩各一批（本體加描邊）；只建立場上會用到的 */
    this.rocks = [false, true].filter((sharp) => [...this.styles.values()].some((s) => s.sharp === sharp)).map((sharp) => this.#createRocks(sharp));
    scene.add(...this.rocks.flatMap((m) => [m, m.userData.outline]));
    events.on('strikeLanded', ({ strike }) => {
      const power = strike.def.fx?.pillar;
      if (!power) return;
      const style = this.styles.get(strike.owner);
      // 沿外圈向外斜竄，中間留空：升起的東西再大也不會擋住站在裡面的人
      const height = Math.min(1.5, 0.45 + strike.radius * 0.32 * Math.sqrt(power));
      const n = strike.radius < 1.5 ? 5 : strike.radius < 2.6 ? 7 : 9;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + strike.id;
        const r = strike.radius * (0.62 + (k % 2) * 0.24);
        this.#raise(strike.position.x + Math.sin(a) * r, strike.position.z + Math.cos(a) * r, ((style.sharp ? 0.17 : 0.24) + (k % 3) * 0.05) * (style.slim ?? 1), height * (style.tall ?? 1) * (1 - (k % 3) * 0.24), 0.6, style, k, a);
      }
    });
  }

  /** 稜角分明的柱體：底暗頂亮的三階漸層，加上反向外殼描邊 */
  #createRocks(sharp) {
    const geometry = new THREE.CylinderGeometry(sharp ? 0.08 : 0.6, 1, 1, sharp ? 5 : 6, 3).translate(0, 0.5, 0).toNonIndexed();
    const { position } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 3) {
      const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
      const side = Math.floor(i / 6) % 2 ? 1 : 0.86; // 相鄰的面略有明暗差，遠看才讀得出稜線
      colors.fill((y < 0.3 ? 0.62 : y < 0.66 ? 0.84 : 1.08) * side, i * 3, i * 3 + 9);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshToonMaterial({ vertexColors: true }), ROCKS);
    const shell = new THREE.CylinderGeometry(sharp ? 0.2 : 0.7, 1.13, 1.035, sharp ? 5 : 6).translate(0, 0.51, 0);
    const outline = new THREE.InstancedMesh(shell, new THREE.MeshBasicMaterial({ color: 0x2b2233, side: THREE.BackSide }), ROCKS);
    outline.instanceMatrix = mesh.instanceMatrix;
    for (const m of [mesh, outline]) {
      m.frustumCulled = false;
      m.count = 0;
    }
    mesh.setColorAt(0, new THREE.Color()); // 先建立逐個顏色的欄位，著色器才能在開戰前就編譯好
    mesh.castShadow = true;
    Object.assign(mesh.userData, { sharp, outline });
    return mesh;
  }

  #raise(x, z, radius, height, life, { sharp, colors }, k, angle) {
    if (this.columns.length < ROCKS) this.columns.push({ x, z, radius, height, life, sharp, color: colors[k % colors.length], age: 0, angle, lean: 0.24 + (k % 2) * 0.12 });
  }

  /** 沿用角色的幾何與動作片段，只換成半透明的發光材質 */
  #createPhantom(view) {
    const { group, weapons } = view.model;
    const { glow } = view.character.config.appearance;
    const look = view.model.phantomLook;
    const material = new THREE.MeshBasicMaterial({ color: look?.color ?? glow, transparent: true, opacity: 0, depthWrite: Boolean(look) });
    if (look) outlined(material, look.light);
    const copy = clone(group);
    const drop = [];
    copy.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.side === THREE.BackSide) drop.push(o); // 描邊不需要出現在殘影上
      else if (view.model.ghost && o.name !== 'shadow') drop.push(o); // 正式模型：分身只用簡化網格，面數才不會超過預算
      else Object.assign(o, { material, castShadow: false, frustumCulled: false }, view.model.ghost ? { geometry: view.model.ghost } : {});
    });
    drop.forEach((o) => o.removeFromParent());
    copy.visible = false;
    this.scene.add(copy);
    const mixer = new THREE.AnimationMixer(copy);
    const { attacks } = view.character.weapon;
    const own = new Map(view.model.createClips?.(view.character, CLIP_SPEED).map((clip) => [clip.name, clip]));
    const actions = createClips(attacks, view.character.dodge).slice(-attacks.length).map((clip) => mixer.clipAction(own.get(clip.name) ?? clip));
    return { owner: view.character, copy, material, mixer, actions, attacks, strike: null, fade: 0, weapons };
  }

  #createAxe(view) {
    const mesh = view.model.weapons.right.clone();
    const { glow } = view.character.config.appearance;
    mesh.traverse((o) => {
      if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: o === mesh ? glow : 0xb3242c, side: o === mesh ? THREE.FrontSide : THREE.BackSide });
    });
    mesh.castShadow = false;
    mesh.visible = false;
    mesh.position.set(0, 0, -0.5); // 以斧柄中段為旋轉中心
    const spin = new THREE.Group();
    spin.add(mesh);
    this.scene.add(spin);
    return { owner: view.character, spin, mesh, angle: 0, stow: view.model.stowWeapon };
  }

  update(dt) {
    this.#emit += dt * 60;
    const bursts = Math.floor(this.#emit);
    this.#emit -= bursts;
    this.#updatePhantoms(dt);
    this.#updateAxes(dt, bursts);
    this.#updateRocks(dt);
    this.#updateWeather(bursts);
  }

  #updatePhantoms(dt) {
    if (this.phantoms.length === 0) return;
    for (const strike of this.hazards.strikes) {
      if (!strike.def.strike.phantom || this.#shown.has(strike)) continue;
      const free = this.phantoms.find((g) => g.owner === strike.owner && !g.strike && g.fade <= 0);
      this.#shown.add(strike);
      if (!free) continue;
      free.strike = strike;
      free.fade = PHANTOM_FADE;
      free.angle = this.#next * 2.4;
      free.index = this.#next % free.actions.length;
      this.#next += 1;
      free.mixer.stopAllAction();
      free.actions[free.index].reset().play();
    }
    for (const g of this.phantoms) {
      g.copy.visible = !!g.strike;
      if (!g.strike) continue;
      const { position, remaining, delay } = g.strike;
      const progress = Math.min(1, 1 - remaining / delay);
      if (remaining <= 1e-6 || !this.hazards.strikes.includes(g.strike)) g.fade -= dt;
      if (g.fade <= 0) {
        g.strike = null;
        g.copy.visible = false;
        continue;
      }
      // 從外圍衝入，揮擊的瞬間恰好是打擊落下的時刻
      const reach = 2.3 - 1.4 * progress ** 2;
      g.copy.position.set(position.x + Math.sin(g.angle) * reach, 0, position.z + Math.cos(g.angle) * reach);
      g.copy.rotation.set(0, g.angle + Math.PI, 0);
      const { windup, active } = g.attacks[g.index];
      g.mixer.setTime((windup + active * 0.5) * progress + (PHANTOM_FADE - g.fade) * 0.4);
      g.material.opacity = 0.62 * Math.min(1, progress * 3) * (g.fade / PHANTOM_FADE);
    }
  }

  #updateAxes(dt, bursts) {
    for (const a of this.axes) {
      const flying = this.hazards.projectiles.find((p) => p.owner === a.owner && p.def.projectile.style === 'axe');
      a.mesh.visible = !!flying;
      const { attack } = a.owner;
      a.stow?.(!!flying && (!attack || attack.def.projectile?.style === 'axe')); // 斧頭還沒飛回來就出別的招時，手上要有武器
      if (!flying) continue;
      a.angle += dt * 22;
      a.spin.position.set(flying.position.x, 1.05, flying.position.z);
      a.spin.rotation.set(0, a.angle, 0);
      const { glow, light } = a.owner.config.appearance;
      for (let k = 0; k < bursts * 3; k++) {
        const r = a.angle + (k % 2) * Math.PI;
        this.#p.set(flying.position.x + Math.sin(r) * 0.75, 1.05, flying.position.z + Math.cos(r) * 0.75);
        this.particles.spawn({ position: this.#p, velocity: this.#v.set(Math.cos(r) * 3, 0.2, -Math.sin(r) * 3), color: k % 2 ? glow : light, life: 0.22, size: 0.16, drag: 3, stretch: 0.8 });
      }
    }
  }

  #updateRocks(dt) {
    for (const mesh of this.rocks) mesh.count = 0;
    const put = (x, z, radius, height, angle, lean, color, sharp) => {
      const mesh = this.rocks.find((m) => m.userData.sharp === sharp);
      if (!mesh || mesh.count >= ROCKS || height <= 0.01) return;
      this.#q.setFromEuler(this.#e.set(lean, angle, 0, 'YXZ'));
      mesh.setColorAt(mesh.count, color);
      mesh.setMatrixAt(mesh.count++, this.#m.compose(this.#p.set(x, 0, z), this.#q, this.#v.set(radius, height, radius)));
    };
    for (const zone of this.hazards.zones) {
      if (!zone.def.zone.cage) continue;
      const { duration } = zone.def.zone;
      const { sharp, colors } = this.styles.get(zone.owner);
      const grow = Math.min(1, (duration - zone.remaining) / 0.14, zone.remaining / 0.2);
      for (let k = 0; k < CAGE_PILLARS; k++) {
        const a = (k / CAGE_PILLARS) * Math.PI * 2;
        put(zone.position.x + Math.sin(a) * (zone.radius + 0.25), zone.position.z + Math.cos(a) * (zone.radius + 0.25), 0.3, (0.95 + (k % 3) * 0.25) * grow, a, 0.14, colors[k % colors.length], sharp);
      }
    }
    for (const c of this.columns) {
      c.age += dt;
      put(c.x, c.z, c.radius, c.height * Math.min(1, c.age / 0.08, (c.life - c.age) / 0.25), c.angle, c.lean, c.color, c.sharp);
    }
    this.columns = this.columns.filter((c) => c.age < c.life);
    for (const mesh of this.rocks) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.userData.outline.count = mesh.count;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** 雷雲與暴雨：雲層飄在區域上空，雨絲落向地面 */
  #updateWeather(bursts) {
    for (const zone of this.hazards.zones) {
      const weather = zone.def.fx?.zone;
      if (weather !== 'cloud' && weather !== 'rain') continue;
      if (this.staged.has(zone.def.id)) continue;
      const { glow, light } = zone.owner.config.appearance;
      const cloud = weather === 'cloud' ? 0x4a4468 : 0x9db9d6;
      const at = () => {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * Math.min(zone.radius, ARENA.radius);
        return this.#p.set(zone.position.x + Math.sin(a) * r, 0, zone.position.z + Math.cos(a) * r);
      };
      for (let k = 0; k < bursts * 2; k++) {
        at().y = 4.1 + Math.random() * 0.5;
        this.particles.spawn({ position: this.#p, velocity: this.#v.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6), color: k % 5 ? cloud : glow, life: 0.75, size: 1.1, drag: 0.5, soft: 1 });
      }
      for (let k = 0; k < bursts * (weather === 'rain' ? 5 : 1); k++) {
        at().y = 4;
        this.particles.spawn({ position: this.#p, velocity: this.#v.set(0.4, -13, 0), color: k % 3 ? glow : light, life: 0.3, size: 0.07, drag: 0, stretch: 1.4 });
      }
    }
  }

  dispose() {
    for (const g of this.phantoms) {
      g.mixer.stopAllAction();
      g.copy.removeFromParent();
      g.copy.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
      g.material.dispose(); // 幾何由原角色模型負責釋放
    }
    for (const a of this.axes) {
      a.spin.removeFromParent();
      a.spin.traverse((o) => o.isMesh && o.material.dispose());
    }
    for (const mesh of this.rocks.flatMap((m) => [m, m.userData.outline])) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
