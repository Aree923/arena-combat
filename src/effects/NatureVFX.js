import * as THREE from 'three';
import { NOISE } from './elementShaders.js';
import { MODE } from './elementStyles.js';

const FUNNELS = 6;
const SHARDS = 40;
const SHARD_LIFE = 0.55;

/** 漏斗：由細到寬的開口圓筒，螺旋條紋由著色器畫 */
function funnelShape() {
  const [rows, seg] = [10, 20];
  const [position, uv, index] = [[], [], []];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) {
    const [t, a] = [i / rows, (j / seg) * Math.PI * 2];
    const r = 0.2 + 0.8 * t ** 1.4;
    position.push(Math.cos(a) * r, t, Math.sin(a) * r);
    uv.push(j / seg, t);
    if (i < rows && j < seg) { const k = i * (seg + 1) + j; index.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 龍捲風與漩渦、貼地裂縫、飛岩、環繞的風。只為場上角色會用到的部分建立物件。 */
export class NatureVFX {
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #e = new THREE.Euler();
  #time = { value: 0 };
  #emit = 0;

  constructor(scene, views, hazards, particles, emitter) {
    Object.assign(this, { hazards, particles, emitter });
    this.staged = new Set(views.flatMap((v) => [...(v.model?.stageOwns ?? [])])); // 由專屬場景演出的招式
    const skills = views.flatMap((v) => v.character.skills.list);
    const uses = (style, zone) => skills.some((s) => s.projectile?.style === style || (zone && s.fx?.zone === zone));
    this.funnels = uses('tornado', 'tornado') ? this.#createFunnels() : [];
    this.boulders = uses('boulder') ? views.map(() => this.#createBoulder()) : [];
    this.shards = uses('fissure') ? this.#createShards() : null;
    this.trail = [];
    const objects = [...this.funnels, ...this.boulders, ...(this.shards ? [this.shards] : [])];
    if (objects.length) scene.add(...objects);
  }

  #createFunnels() {
    const shape = funnelShape();
    return Array.from({ length: FUNNELS }, () => {
      const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
        uniforms: { mode: { value: 2 }, time: this.#time, glow: { value: new THREE.Color() }, light: { value: new THREE.Color() }, alpha: { value: 1 } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float s=p.y*p.y*.16; p.x+=sin(p.y*4.+time*5.)*s; p.z+=cos(p.y*4.+time*5.)*s; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
        fragmentShader: `uniform float mode; uniform float time; uniform vec3 glow; uniform vec3 light; uniform float alpha; varying vec2 vUv; ${NOISE}
          void main(){ float a=fract(vUv.x*2.+vUv.y*2.2-time*1.7); float b=fract(vUv.x*3.-vUv.y*1.3-time*2.3); vec3 c; float al=1.;
            if(mode>3.5&&mode<4.5){ // 水龍捲：連續的水體，流線與頂端的白沫
              float n=noise(vec2(vUv.x*14.-time*5.,vUv.y*5.-time*3.)); float foam=step(.86-n*.2,vUv.y); al=mix(.6,1.,max(foam,step(.8,a))); c=mix(glow,light,max(step(.8,a),foam)); if(vUv.y<.08+n*.05) c=vec3(1.); }
            else if(mode>4.5&&mode<5.5){ // 沙暴：一粒一粒的砂，沒有連續的線
              float g=hash(floor(vec2(vUv.x*70.-time*26.,vUv.y*34.+vUv.x*9.))); float d=noise(vec2(vUv.x*6.-time*4.,vUv.y*4.)); if(g<.62-d*.35) discard; c=g>.9?light:mix(glow*.6,glow,g); }
            else { float band=step(.6,a); float thin=step(.86,b); if(band+thin<.5) discard; c=mix(glow,light,max(thin,step(.86,a))); }
            gl_FragColor=vec4(c,al*alpha*smoothstep(1.,.82,vUv.y));
            #include <colorspace_fragment>
          }`,
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      return mesh;
    });
  }

  #createBoulder() {
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), new THREE.MeshToonMaterial({ color: 0x9a8468 }));
    mesh.visible = false;
    mesh.castShadow = true;
    return mesh;
  }

  #createShards() {
    const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1, 5).translate(0, 0.5, 0), new THREE.MeshToonMaterial(), SHARDS);
    mesh.setColorAt(0, new THREE.Color());
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  update(dt) {
    this.#time.value += dt;
    this.#emit += dt * 60;
    const bursts = Math.floor(this.#emit);
    this.#emit -= bursts;
    if (this.funnels.length) this.#updateFunnels(bursts);
    if (this.boulders.length) this.#updateBoulders(dt, bursts);
    if (this.shards) this.#updateShards(dt);
    this.#updateWind(bursts);
  }

  #updateFunnels(bursts) {
    let n = 0;
    const put = (owner, { x, z }, radius, height, alpha) => {
      const mesh = this.funnels[n++];
      if (!mesh) return;
      const { glow, light } = owner.config.appearance;
      mesh.visible = true;
      mesh.position.set(x, 0, z);
      mesh.scale.set(radius, height, radius);
      mesh.material.uniforms.glow.value.set(glow);
      mesh.material.uniforms.light.value.set(light);
      mesh.material.uniforms.alpha.value = alpha;
      mesh.material.uniforms.mode.value = MODE[owner.config.element];
      this.emitter.ambient(owner, { x, y: 0, z }, radius * 2.4, bursts * 2, { hollow: 0.6 });
    };
    for (const p of this.hazards.projectiles) if (p.def.projectile.style === 'tornado') put(p.owner, p.position, p.def.projectile.halfWidth * 1.05, 2.9, 0.8);
    for (const z of this.hazards.zones) {
      if (z.def.fx?.zone !== 'tornado' || this.staged.has(z.def.id)) continue;
      const { duration, attach } = z.def.zone;
      const grow = Math.min(1, (duration - z.remaining) / 0.35, z.remaining / 0.25);
      // 以自身為風眼時把漏斗撐大、調淡，才看得到裡面的人
      put(z.owner, z.position, (attach ? 3 : Math.min(2.1, z.radius * 0.42)) * grow, 3.6 * grow, attach ? 0.4 : 0.55);
    }
    for (let i = n; i < this.funnels.length; i++) this.funnels[i].visible = false;
  }

  #updateBoulders(dt, bursts) {
    const list = this.hazards.projectiles.filter((p) => p.def.projectile.style === 'boulder');
    this.boulders.forEach((mesh, i) => {
      const rock = list[i];
      mesh.visible = !!rock;
      if (!rock) return;
      mesh.position.set(rock.position.x, 0.85, rock.position.z);
      mesh.rotation.y = rock.yaw;
      mesh.rotateX(rock.travelled * 1.3);
      for (let k = 0; k < bursts * 2; k++) {
        this.#p.set(rock.position.x + (Math.random() - 0.5), 0.15, rock.position.z + (Math.random() - 0.5));
        this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, 1.2, 0), color: 0xc8b494, life: 0.4, size: 0.4, drag: 3, soft: 1 });
      }
    });
  }

  /** 裂縫：沿路竄起的尖岩，稍後沉回地面 */
  #updateShards(dt) {
    for (const p of this.hazards.projectiles) {
      if (p.def.projectile.style !== 'fissure' || p.travelled < (p.nextShard ?? 0)) continue;
      p.nextShard = p.travelled + 0.42;
      const { glow } = p.owner.config.appearance;
      const side = Math.sin(p.travelled * 9) * p.def.projectile.halfWidth * 0.5;
      this.trail.push({ x: p.position.x + p.direction.z * side, z: p.position.z - p.direction.x * side, height: 0.55 + Math.abs(Math.sin(p.travelled * 5)) * 0.6, yaw: p.yaw, age: 0, color: this.trail.length % 3 ? 0x8a7258 : glow });
      if (this.trail.length > SHARDS) this.trail.shift();
    }
    this.trail.forEach((s, i) => {
      s.age += dt;
      const h = s.height * Math.min(1, s.age / 0.06, Math.max(0.01, (SHARD_LIFE - s.age) / 0.2));
      this.#q.setFromEuler(this.#e.set(0.35, s.yaw, (i % 2 ? 1 : -1) * 0.3, 'YXZ'));
      this.shards.setMatrixAt(i, this.#m.compose(this.#p.set(s.x, 0, s.z), this.#q, this.#v.set(1, h, 1)));
      this.shards.setColorAt(i, new THREE.Color(s.color));
    });
    this.trail = this.trail.filter((s) => s.age < SHARD_LIFE);
    this.shards.count = this.trail.length;
    this.shards.instanceMatrix.needsUpdate = true;
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
  }

  /** 風場：沿區域外圍奔流的風線 */
  #updateWind(bursts) {
    for (const zone of this.hazards.zones) {
      if (zone.def.fx?.zone !== 'wind') continue;
      const { glow, light } = zone.owner.config.appearance;
      for (let k = 0; k < bursts * 5; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = zone.radius * (0.86 + Math.random() * 0.16);
        this.#p.set(zone.position.x + Math.sin(a) * r, 0.2 + Math.random() * 2.4, zone.position.z + Math.cos(a) * r);
        this.particles.spawn({ position: this.#p, velocity: this.#v.set(Math.cos(a) * 11, 0.3, -Math.sin(a) * 11), color: k % 3 ? glow : light, life: 0.32, size: 0.09, drag: 0.6, stretch: 1.5 });
      }
    }
  }

  dispose() {
    for (const m of [...this.funnels, ...this.boulders, ...(this.shards ? [this.shards] : [])]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
      m.dispose?.();
    }
  }
}
