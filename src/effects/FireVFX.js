import * as THREE from 'three';

const BIRDS = 12; // 雙方的火鳥、鳳凰與火羽共用
const LINKS = 26;
const CORES = 3;
const HOT = new THREE.Color(0xffe0b0);
const FLYING = new Set(['bird', 'chain', 'plume']);
/** 這些投射物由本檔繪製，SkillVFX 不必再畫火浪 */
export const isFireStyle = (style) => FLYING.has(style);

/** 由三角形清單建立幾何；每個頂點為 [x, y, z, rim]，rim 決定由內到外的顏色 */
function strip(triangles) {
  const points = triangles.flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(0, 3)), 3));
  g.setAttribute('rim', new THREE.Float32BufferAttribute(points.map((p) => p[3]), 1));
  return g;
}

/** 一片翅膀：五枚漸長的飛羽。side 為 1 或 -1 */
function wing(side) {
  const list = [];
  for (let i = 0; i < 5; i++) {
    const [x0, x1] = [i * 0.2, i * 0.2 + 0.24];
    list.push([[x0 * side, 0, 0.22 - i * 0.03, 0.1], [x1 * side, 0.03, 0.2 - i * 0.05, 0.3], [(x1 + 0.12) * side, 0.02, -0.42 - i * 0.05, 1]]);
    list.push([[x0 * side, 0, 0.22 - i * 0.03, 0], [(x1 + 0.12) * side, 0.02, -0.42 - i * 0.05, 1], [x0 * side, 0, -0.26, 0.5]]);
  }
  list.push([[0, 0.02, 0.24, 0], [1.24 * side, 0.05, -0.02, 0.6], [0, 0, 0.02, 0]]);
  return strip(list);
}
function bodyShape() {
  const list = [];
  const ring = [[-0.11, 0, 0.12], [0, 0.11, 0.12], [0.11, 0, 0.12], [0, -0.09, 0.12]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % 4]];
    list.push([[...a, 0], [...b, 0], [0, 0.07, 0.62, 0.9]], [[...b, 0], [...a, 0], [0, 0.01, -0.4, 0.3]]);
  }
  for (const [x, l] of [[-0.16, 0.9], [0, 1.15], [0.16, 0.9]]) list.push([[-0.03 + x * 0.2, 0, -0.3, 0.2], [0.03 + x * 0.2, 0, -0.3, 0.2], [x + 0.09, 0.03, -l, 1]], [[-0.03 + x * 0.2, 0, -0.3, 0.2], [x + 0.09, 0.03, -l, 1], [x - 0.09, 0.03, -l + 0.06, 1]]);
  list.push([[0, 0.1, 0.42, 0.2], [0.02, 0.11, 0.3, 0.2], [0, 0.28, 0.24, 1]]);
  return strip(list);
}

const flameMaterial = () => new THREE.ShaderMaterial({
  uniforms: { glow: { value: new THREE.Color() }, light: { value: new THREE.Color() }, alpha: { value: 1 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'attribute float rim; varying float vRim; void main(){ vRim=rim; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 glow; uniform vec3 light; uniform float alpha; varying float vRim;
    void main(){ vec3 c=vRim<.16?mix(light,vec3(1.),.4):vRim<.42?mix(light,glow,.45):glow; gl_FragColor=vec4(c,alpha*.96);
      #include <colorspace_fragment>
    }`,
});

/** 火屬性專屬畫面：火鳥與鳳凰、小太陽、熾鏈、浮游光核。只為場上角色會用到的部分建立物件。 */
export class FireVFX {
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #e = new THREE.Euler();
  #time = 0;
  #emit = 0;

  constructor(scene, views, hazards, particles) {
    Object.assign(this, { scene, hazards, particles });
    const skills = views.flatMap((v) => v.character.skills.list);
    const style = (name) => skills.some((s) => s.projectile?.style === name);
    const zone = (name) => skills.some((s) => s.fx?.zone === name);
    this.birds = style('bird') || style('plume') || zone('phoenix') ? this.#createBirds() : [];
    this.suns = zone('sun') ? views.map(() => this.#createSun()) : [];
    this.cores = zone('orbit') ? views.map(() => this.#createCores()) : [];
    this.chain = style('chain') ? this.#createChain() : null;
    this.pulls = [];
    this.foeOf = (owner) => views.find((v) => v.character !== owner).character;
    const objects = [...this.birds.map((b) => b.group), ...this.suns.map((s) => s.group), ...this.cores.map((c) => c.mesh), ...(this.chain ? [this.chain] : [])];
    if (objects.length) scene.add(...objects);
  }

  #createBirds() {
    this.shapes = [bodyShape(), wing(1), wing(-1)];
    return Array.from({ length: BIRDS }, () => {
      const material = flameMaterial();
      const group = new THREE.Group();
      const [body, left, right] = this.shapes.map((g) => new THREE.Mesh(g, material));
      for (const m of [body, left, right]) { m.frustumCulled = false; m.renderOrder = 2; group.add(m); }
      left.position.x = 0.07;
      right.position.x = -0.07;
      group.visible = false;
      return { group, left, right, material };
    });
  }

  #createSun() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial());
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.32, 40), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const rays = new THREE.Mesh(this.#rayShape(), halo.material);
    group.add(core, halo, rays);
    group.visible = false;
    return { group, core, halo, rays };
  }

  /** 八道長短交錯的日芒 */
  #rayShape() {
    const list = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const far = i % 2 ? 1.72 : 2.05;
      const at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r, 0, 0];
      list.push([at(1.42, -0.12), at(1.42, 0.12), at(far, 0)]);
    }
    return strip(list);
  }

  #createCores() {
    const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial(), CORES);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return { mesh };
  }

  #createChain() {
    const mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.085, 0.024, 5, 8).scale(0.72, 1.25, 1), new THREE.MeshBasicMaterial(), LINKS * 2);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  update(dt) {
    this.#time += dt;
    this.#emit += dt * 60;
    const bursts = Math.floor(this.#emit);
    this.#emit -= bursts;
    if (this.birds.length) this.#updateBirds(bursts);
    if (this.suns.length) this.#updateSuns(bursts);
    if (this.cores.length) this.#updateCores(bursts);
    if (this.chain) this.#updateChain(dt, bursts);
  }

  #trail(owner, spread, size, bursts, speed = 1) {
    const { glow, light } = owner.config.appearance;
    for (let k = 0; k < bursts; k++) {
      const at = this.#p.clone();
      at.x += (Math.random() - 0.5) * spread; at.y += (Math.random() - 0.5) * 0.3; at.z += (Math.random() - 0.5) * spread;
      this.particles.spawn({ position: at, velocity: this.#v.set((Math.random() - 0.5) * speed, 0.8 + Math.random(), (Math.random() - 0.5) * speed), color: Math.random() < 0.35 ? light : glow, life: 0.35 + Math.random() * 0.25, size, drag: 1.5, soft: 0.6 });
    }
  }

  #placeBird(owner, { x, y, z }, yaw, pitch, bank, scale, bursts) {
    const bird = this.birds[this.used++];
    if (!bird) return;
    const { glow, light } = owner.config.appearance;
    const flap = Math.sin(this.#time * 13 + this.used * 1.7);
    bird.group.visible = true;
    bird.group.position.set(x, y, z);
    bird.group.rotation.set(pitch, yaw, bank, 'YXZ');
    bird.group.scale.setScalar(scale);
    bird.left.rotation.z = 0.18 + flap * 0.5;
    bird.right.rotation.z = -0.18 - flap * 0.5;
    bird.material.uniforms.glow.value.set(glow);
    bird.material.uniforms.light.value.set(light);
    this.#p.set(x - Math.sin(yaw) * scale * 0.8, y, z - Math.cos(yaw) * scale * 0.8);
    this.#trail(owner, scale * 0.9, 0.2 * scale, bursts * 3);
  }

  #updateBirds(bursts) {
    this.used = 0;
    for (const p of this.hazards.projectiles) {
      if (p.def.projectile.style === 'plume') this.#placeBird(p.owner, { x: p.position.x, y: 1.25, z: p.position.z }, p.yaw, 0, 0, 0.55, bursts);
      if (p.def.projectile.style !== 'bird') continue;
      this.#placeBird(p.owner, { x: p.position.x, y: 1.15 + Math.sin(this.#time * 5 + p.id) * 0.12, z: p.position.z }, p.yaw, 0, Math.sin(this.#time * 4 + p.id) * 0.2, 1.45, bursts);
    }
    for (const zone of this.hazards.zones) {
      if (zone.def.fx?.zone !== 'phoenix') continue;
      const a = this.#time * 2.6;
      const at = { x: zone.position.x + Math.sin(a) * 2.6, y: 3.5, z: zone.position.z + Math.cos(a) * 2.6 };
      let yaw = a + Math.PI / 2;
      let pitch = 0;
      // 俯衝：打擊落下前朝落點衝去
      const dive = this.hazards.strikes.filter((s) => s.owner === zone.owner && s.def.id === 'phil_dive').sort((x, y) => x.remaining - y.remaining)[0];
      if (dive) {
        const t = Math.min(1, 1 - dive.remaining / dive.delay) ** 2;
        yaw = Math.atan2(dive.position.x - at.x, dive.position.z - at.z);
        pitch = 0.75 * t;
        at.x += (dive.position.x - at.x) * t; at.y += (0.7 - at.y) * t; at.z += (dive.position.z - at.z) * t;
      }
      this.#placeBird(zone.owner, at, yaw, pitch, dive ? 0 : 0.35, 2.2, bursts);
    }
    for (let i = this.used; i < this.birds.length; i++) this.birds[i].group.visible = false;
  }

  #updateSuns(bursts) {
    const zones = this.hazards.zones.filter((z) => z.def.fx?.zone === 'sun');
    this.suns.forEach((sun, i) => {
      const zone = zones[i];
      sun.group.visible = !!zone;
      if (!zone) return;
      const { glow, light } = zone.owner.config.appearance;
      const { duration, pull } = zone.def.zone;
      const t = 1 - zone.remaining / duration;
      // 薇恩的核心懸在頭頂且越長越大；雷恩的太陽高掛在場中
      const size = (pull ? 0.26 + 0.44 * t : 0.72) * Math.min(1, t * 8 + 0.1) * (1 + Math.sin(this.#time * 11) * 0.03);
      sun.group.position.set(zone.position.x, pull ? 3.1 : 4.1, zone.position.z);
      sun.group.scale.setScalar(size);
      sun.core.material.color.set(light);
      sun.halo.material.color.set(glow);
      sun.halo.rotation.set(this.#time * 0.6, this.#time, 0);
      sun.rays.rotation.set(0, this.#time * 0.9, this.#time * 1.4);
      this.#p.copy(sun.group.position);
      this.#trail(zone.owner, size * 1.8, 0.26 * size + 0.08, bursts * 2, 3);
    });
  }

  #updateCores(bursts) {
    const zones = this.hazards.zones.filter((z) => z.def.fx?.zone === 'orbit');
    this.cores.forEach(({ mesh }, i) => {
      const zone = zones[i];
      mesh.visible = !!zone;
      if (!zone) return;
      const { glow, light } = zone.owner.config.appearance;
      mesh.material.color.set(light);
      for (let k = 0; k < CORES; k++) {
        const a = this.#time * 2.4 + (k / CORES) * Math.PI * 2;
        this.#p.set(zone.position.x + Math.sin(a) * 0.95, 1.5 + Math.sin(a * 2 + k) * 0.16, zone.position.z + Math.cos(a) * 0.95);
        mesh.setMatrixAt(k, this.#m.compose(this.#p, this.#q.setFromEuler(this.#e.set(a, a * 1.3, 0)), this.#v.set(1, 1, 1)));
        if (bursts) this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, 0.2, 0), color: glow, life: 0.22, size: 0.2, soft: 0.6 });
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** 鎖鏈由施放者的手連到鏈頭；命中後隨對手一起收回 */
  #updateChain(dt, bursts) {
    let n = 0;
    const draw = (owner, end) => {
      const { glow } = owner.config.appearance;
      this.chain.material.color.set(glow).lerp(HOT, 0.35);
      const [x, z] = [owner.position.x + owner.forward.x * 0.4, owner.position.z + owner.forward.z * 0.4];
      const [dx, dz] = [end.x - x, end.z - z];
      const length = Math.hypot(dx, dz);
      const count = Math.min(LINKS, Math.ceil(length / 0.19));
      const yaw = Math.atan2(dx, dz);
      for (let k = 0; k < count && n < LINKS * 2; k++) {
        const t = (k + 0.5) / count;
        this.#p.set(x + dx * t, 1.12 - Math.sin(t * Math.PI) * 0.1, z + dz * t);
        this.#q.setFromEuler(this.#e.set(Math.PI / 2, yaw, k % 2 ? Math.PI / 2 : 0, 'YXZ'));
        this.chain.setMatrixAt(n++, this.#m.compose(this.#p, this.#q, this.#v.set(1, Math.max(1, length / count / 0.19), 1)));
      }
      this.#p.set(end.x, 1.1, end.z);
      this.#trail(owner, 0.3, 0.2, bursts * 2);
    };
    for (const p of this.hazards.projectiles) if (p.def.projectile.style === 'chain') { draw(p.owner, p.position); this.pulls = this.pulls.filter((q) => q.owner !== p.owner); this.pulls.push({ owner: p.owner, projectile: p, life: 0.42 }); }
    for (const q of this.pulls) {
      if (this.hazards.projectiles.includes(q.projectile)) continue;
      q.life -= dt;
      const [target] = q.projectile.hitIds.size ? [this.foeOf(q.owner)] : [null];
      if (target && q.life > 0) draw(q.owner, target.position);
    }
    this.pulls = this.pulls.filter((q) => q.life > 0 && (q.projectile.hitIds.size || this.hazards.projectiles.includes(q.projectile)));
    this.chain.count = n;
    this.chain.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const b of this.birds) { b.group.removeFromParent(); b.material.dispose(); }
    for (const g of this.shapes ?? []) g.dispose();
    for (const { group } of this.suns) { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
    for (const mesh of [...this.cores.map((c) => c.mesh), ...(this.chain ? [this.chain] : [])]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
  }
}
