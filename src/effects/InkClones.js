import * as THREE from 'three';
import { clone as copyModel } from 'three/addons/utils/SkeletonUtils.js';
import { AnimationController } from '../animation/AnimationController.js';
import { drawsClones } from '../combat/CloneSystem.js';
import { CLONE } from '../config/balanceConfig.js';
import { damp, lerp, lerpAngle } from '../core/math.js';
import { NOISE } from './elementShaders.js';

const DRAW_TIME = 0.32; // 由腳往上畫完
const FADE_TIME = 0.34;
const CELL = 0.042; // 簡化時每一格的大小（公尺）
const CROWD = 6; // 全場分身超過這麼多個時收起描邊，面數才不會超過上限
const CLEAR = 3; // 離鏡頭多近（公尺）時變稀疏
const STROKES = 14;
const STROKE_LIFE = 0.36;
const INK = 0x12141b;
const WASH = 0x3d4454;
/** 分身的輪廓光：自己的是銀白，對手的偏紅，雙方都是艾莉絲時才分得出來 */
const RIM = { self: 0xe4ecfb, foe: 0xff6a5e };

/**
 * 分身用的簡化網格：把同一小格裡的頂點併成一點，去掉因此消失的面。
 * 水墨材質沒有貼圖，近看也只剩輪廓與濃淡，所以面數可以降到本體的兩成左右。
 */
export function coarsen(geometry, cell = CELL) {
  const { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const index = geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i);
  const groups = new Map();
  const merged = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v / cell)).join();
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { id: groups.size, first: i, n: 0, at: [0, 0, 0], up: [0, 0, 0] }));
    g.n += 1;
    for (const [k, axis] of ['getX', 'getY', 'getZ'].entries()) {
      g.at[k] += position[axis](i);
      g.up[k] += normal[axis](i);
    }
    return g.id;
  });
  const faces = [];
  const seen = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [merged[index[i]], merged[index[i + 1]], merged[index[i + 2]]];
    const key = [a, b, c].sort((x, y) => x - y).join();
    if (a === b || b === c || a === c || seen.has(key)) continue;
    seen.add(key);
    faces.push(a, b, c);
  }
  const list = [...groups.values()];
  const out = new THREE.BufferGeometry().setIndex(faces);
  out.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((g) => g.at.map((v) => v / g.n)), 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(list.flatMap((g) => { const l = Math.hypot(...g.up) || 1; return g.up.map((v) => v / l); }), 3));
  if (skinIndex) {
    const pick = (attribute) => list.flatMap(({ first: i }) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i), attribute.getW(i)]);
    out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(pick(skinIndex), 4));
    out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pick(skinWeight), 4));
  }
  return out;
}

/** 水墨畫成的身體：濃墨、淡墨兩階，輪廓發亮；受傷越重缺口越多 */
function inkMaterial(rim) {
  const uniforms = { rim: { value: new THREE.Color(rim) }, wash: { value: new THREE.Color(WASH) }, drawn: { value: 0 }, worn: { value: 0 }, flash: { value: 0 }, seed: { value: 3.1 } };
  const material = new THREE.MeshBasicMaterial({ color: INK });
  material.customProgramCacheKey = () => 'ink-clone';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vFace; varying vec3 vAt;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_SKINNING
        vFace = transformedNormal;
      #else
        vFace = normalMatrix * normal;
      #endif
      vAt = ( modelMatrix * vec4( transformed, 1. ) ).xyz;`);
    shader.fragmentShader = `varying vec3 vFace; varying vec3 vAt; uniform vec3 rim; uniform vec3 wash; uniform float drawn; uniform float worn; uniform float flash; uniform float seed;
      ${NOISE}\n${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      float h = vAt.y;
      float grain = noise( vec2( ( vAt.x + vAt.z ) * 7. + seed, h * 5. - seed ) );
      float front = drawn * 2.5 - .25 - h; // 畫到哪裡
      if ( front + ( grain - .5 ) * .5 < 0. || grain < worn ) discard;
      vec3 n = normalize( vFace );
      float edge = 1. - abs( n.z );
      diffuseColor.rgb = mix( diffuseColor.rgb, wash, step( .55, n.y * .5 + n.x * .35 + .35 + ( grain - .5 ) * .35 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, rim, max( smoothstep( .66, .86, edge ), smoothstep( .22, .0, front ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1. ), flash );`);
  };
  return { material, uniforms };
}

const BAR_VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const BAR_FRAGMENT = 'varying vec2 vUv; uniform float ratio; uniform vec3 color; void main(){ float in_=step(.03,vUv.x)*step(vUv.x,.97)*step(.2,vUv.y)*step(vUv.y,.8); gl_FragColor=vec4(mix(vec3(.05,.06,.09),color,in_*step(vUv.x,ratio)),.88); }';
const STROKE_VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
/** 一筆飛白：中段濃、兩端乾，收筆時由起筆處開始淡去 */
const STROKE_FRAGMENT = `varying vec2 vUv; uniform float t; uniform float seed; uniform vec3 rim; ${NOISE}
  void main(){ float y=abs(vUv.y-.5)*2.; float body=sin(vUv.x*3.14159); float fibre=noise(vec2(vUv.x*5.+seed,vUv.y*26.));
    if(y>body*.95||fibre<.12+y*.35+t*.5||vUv.x<t*t*.9) discard;
    gl_FragColor=vec4(mix(vec3(.05,.055,.08),rim,smoothstep(.16,.02,y)*.9+smoothstep(.7,.95,y/max(body,.01))*.55),(1.-t)*.95); }`;

/**
 * 分身的畫面，以及大招連刺的筆畫。只讀取模擬狀態。
 * 身體沿用本體的幾何與動作，整個人只用一種水墨材質；正式模型改用簡化網格，兩名艾莉絲對打也不會超過面數預算。
 */
export class InkClones {
  #p = new THREE.Vector3();
  #shown = new Map();

  /** @param {import('../entities/CharacterView.js').CharacterView[]} views 第一個是自己 */
  constructor(scene, { events, clones }, views) {
    this.clones = clones;
    this.scene = scene;
    this.shapes = new Map();
    this.pools = new Map(views.filter((v) => drawsClones(v.character)).map((v) => [v.character, Array.from({ length: CLONE.limit + 2 }, () => this.#createBody(v, v === views[0] ? RIM.self : RIM.foe))]));
    this.strokes = [];
    if (this.pools.size === 0) return;
    this.barShape = new THREE.PlaneGeometry(0.62, 0.07);
    for (const [, pool] of this.pools) for (const b of pool) this.#addBar(b);
    this.strokeShape = new THREE.PlaneGeometry(1, 1);
    this.strokes = Array.from({ length: STROKES }, (_, i) => this.#createStroke(i));
    this.next = 0;
    events.on('cloneHurt', ({ clone }) => { const b = this.#shown.get(clone); if (b) b.flash = 1; });
    events.on('cloneErased', ({ clone, reason }) => this.#release(clone, reason === 'burst' ? 1e-3 : FADE_TIME)); // 引爆時直接收掉，墨水由專屬場景噴出
    events.on('cloneMoved', ({ clone, from }) => {
      this.#stroke(from, clone.position, clone.owner, 0.16);
      const b = this.#shown.get(clone);
      if (b) b.drawn = 0; // 在新的位置重新畫出來
    });
    const staged = new Set(views.filter((v) => v.model.stageOwns?.has('alice_u')).map((v) => v.character)); // 大招由專屬場景演出
    events.on('rushed', ({ character, from, to, stab }) => !staged.has(character) && this.#stroke(from, to, character, stab ? 0.36 : 0.1)); // 刺是濃墨一筆，隱入墨中只留一絲
  }

  get active() {
    return this.pools.size > 0;
  }

  /** 正式模型有自己的水墨分身；沒有（還沒下載好，或用舊模型）時，由本體的網格簡化而來 */
  #createBody(view, rim) {
    const made = view.model.createClone?.({ rival: rim === RIM.foe });
    const body = made || this.#simplified(view, rim);
    body.group.visible = false;
    this.scene.add(body.group);
    return { view, rim, body, group: body.group, clone: null, animation: null, drawn: 0, fade: 0, flash: 0, height: view.height };
  }

  #simplified(view, rim) {
    const { model } = view;
    const group = copyModel(model.group);
    const { material, uniforms } = inkMaterial(rim);
    const shapes = this.#shapesOf(view);
    const drop = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      if ([o.material].flat()[0].side === THREE.BackSide || (model.ghost && o.name !== 'shadow')) drop.push(o);
      else Object.assign(o, { material, castShadow: false, receiveShadow: false, frustumCulled: false, visible: true }, { geometry: model.ghost ?? shapes.get(o.geometry) });
    });
    drop.forEach((o) => o.removeFromParent());
    const bones = Object.fromEntries(Object.keys(model.bones).map((name) => [name, group.getObjectByName(model.bones[name].name)]));
    return {
      group, bones, flow: model.flow ?? [], createClips: model.createClips,
      setReveal: (value) => { uniforms.drawn.value = value; },
      setWorn: (value) => { uniforms.worn.value = value; },
      setFlash: (value) => { uniforms.flash.value = value; },
      setOutline() {}, // 沒有描邊
      dispose() {
        group.removeFromParent();
        group.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
        material.dispose();
      },
    };
  }

  /** 同一名艾莉絲的分身共用一份簡化網格 */
  #shapesOf({ model }) {
    if (!this.shapes.has(model)) {
      const shapes = new Map();
      if (!model.ghost) model.group.traverse((o) => o.isMesh && [o.material].flat()[0].side !== THREE.BackSide && !shapes.has(o.geometry) && shapes.set(o.geometry, coarsen(o.geometry)));
      this.shapes.set(model, shapes);
    }
    return this.shapes.get(model);
  }

  #addBar(b) {
    b.bar = new THREE.Mesh(this.barShape, new THREE.ShaderMaterial({ uniforms: { ratio: { value: 1 }, color: { value: new THREE.Color(b.rim) } }, vertexShader: BAR_VERTEX, fragmentShader: BAR_FRAGMENT, transparent: true, depthWrite: false }));
    b.bar.visible = false;
    this.scene.add(b.bar);
  }

  #createStroke(i) {
    const mesh = new THREE.Mesh(this.strokeShape, new THREE.ShaderMaterial({ uniforms: { t: { value: 1 }, seed: { value: i * 3.7 }, rim: { value: new THREE.Color() } }, vertexShader: STROKE_VERTEX, fragmentShader: STROKE_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return { mesh, life: 0 };
  }

  #stroke(from, to, owner, width) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.3) return;
    const s = this.strokes[this.next];
    this.next = (this.next + 1) % STROKES;
    s.life = STROKE_LIFE;
    s.mesh.position.set((from.x + to.x) / 2, 1.08 + (this.next % 3) * 0.1, (from.z + to.z) / 2);
    s.mesh.scale.set(length + 1.8, width * 2.4, 1);
    s.mesh.rotation.set(0, Math.atan2(-dz, dx), 0);
    s.tilt = ((this.next % 4) - 1.5) * 0.06;
    s.mesh.material.uniforms.rim.value.setHex(this.pools.get(owner)?.[0].rim ?? RIM.self);
  }

  #take(clone) {
    const pool = this.pools.get(clone.owner);
    const b = pool.find((x) => !x.clone) ?? pool.reduce((a, x) => (x.fade > 0 && (a.fade === 0 || x.fade < a.fade) ? x : a));
    if (b.clone) this.#shown.delete(b.clone);
    if (b.animation) b.animation.character = clone;
    else b.animation = new AnimationController(b.body, clone);
    Object.assign(b, { clone, drawn: 0, fade: 0, flash: 0 });
    this.#shown.set(clone, b);
    return b;
  }

  #release(clone, time) {
    const b = this.#shown.get(clone);
    if (b) b.fade = time;
  }

  update(dt, alpha, camera) {
    if (!this.active) return;
    for (const clone of this.clones.list) if (!this.#shown.has(clone)) this.#take(clone);
    const crowded = this.#shown.size > CROWD;
    for (const [clone, b] of [...this.#shown]) {
      if (b.fade > 0) {
        b.fade -= dt;
        if (b.fade <= 0) {
          this.#shown.delete(clone);
          b.clone = null;
          b.group.visible = b.bar.visible = false;
          continue;
        }
      }
      const { previousPosition: p, position: q } = clone;
      b.group.position.set(lerp(p.x, q.x, alpha), lerp(p.y, q.y, alpha), lerp(p.z, q.z, alpha));
      b.group.rotation.set(0, lerpAngle(clone.previousYaw, clone.yaw, alpha), 0);
      b.group.visible = true;
      b.drawn = Math.min(1, b.drawn + dt / DRAW_TIME);
      b.flash *= 1 - damp(20, dt);
      const health = Math.max(0, clone.hp / clone.stats.maxHp);
      const near = camera ? camera.position.distanceTo(this.#p.copy(b.group.position).setY(b.group.position.y + 1)) : 9;
      const gone = b.fade > 0 ? 1 - b.fade / FADE_TIME : 0;
      b.body.setReveal(b.drawn);
      b.body.setOutline(!crowded);
      b.body.setWorn(Math.max((1 - health) * 0.3, gone, near < CLEAR ? 0.62 : 0)); // 擋在鏡頭前面時變得稀疏，看得到後面
      const lit = clone.fuse ? 1 - clone.fuse.remaining / clone.fuse.delay : 0; // 引信越短閃得越快、越亮
      b.body.setFlash(Math.max(b.flash * 0.8, lit * (0.35 + 0.35 * Math.sin(lit * lit * 34))));
      if (b.fade === 0) b.animation.update(dt);
      b.bar.visible = b.fade === 0 && b.drawn === 1;
      if (!b.bar.visible) continue;
      b.bar.position.copy(b.group.position).setY(b.group.position.y + b.height + 0.16);
      b.bar.scale.setScalar(Math.min(1, near / 6)); // 靠近鏡頭時不跟著變大
      if (camera) b.bar.quaternion.copy(camera.quaternion);
      b.bar.material.uniforms.ratio.value = health;
    }
    for (const s of this.strokes) {
      s.mesh.visible = s.life > 0;
      if (!s.mesh.visible) continue;
      s.mesh.material.uniforms.t.value = 1 - s.life / STROKE_LIFE;
      if (camera) { // 筆畫沿著路徑，寬的那一面轉向鏡頭
        const { rotation, position } = s.mesh;
        const side = this.#p.copy(camera.position).sub(position);
        const along = -rotation.y;
        const depth = Math.hypot(side.x * -Math.sin(along) + side.z * Math.cos(along), 0);
        rotation.order = 'YXZ';
        rotation.x = -Math.atan2(side.y, Math.max(0.5, depth)) * Math.sign(side.x * -Math.sin(along) + side.z * Math.cos(along) || 1);
        rotation.z = s.tilt;
      }
      s.life -= dt;
    }
  }

  dispose() {
    for (const pool of this.pools.values()) {
      for (const b of pool) {
        b.animation?.dispose();
        b.body.dispose();
        b.bar.removeFromParent();
        b.bar.material.dispose();
      }
    }
    for (const shapes of this.shapes.values()) for (const g of shapes.values()) g.dispose();
    for (const { mesh } of this.strokes) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    this.barShape?.dispose();
    this.strokeShape?.dispose();
  }
}
