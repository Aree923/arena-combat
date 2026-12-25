import * as THREE from 'three';

const CAPACITY = 1024;

/**
 * 固定容量的粒子池：單一 InstancedBufferGeometry、單一 Draw Call。
 * 池滿時覆寫最舊的粒子，因此數量永遠不會無限成長。
 */
export class ParticlePool {
  #cursor = 0;
  #particles = Array.from({ length: CAPACITY }, () => ({ life: 0, max: 1, size: 0, drag: 0, gravity: 0, stretch: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), color: new THREE.Color(), soft: 0 }));

  constructor(scene) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.offset = attribute('offset', 4); // xyz + 尺寸
    this.streak = attribute('streak', 4); // 速度方向 × 拉伸 + 柔邊
    this.tint = attribute('tint', 4);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 offset; attribute vec4 streak; attribute vec4 tint; varying vec2 vP; varying vec4 vTint; varying float vSoft;
        void main(){
          vP=position.xy*2.; vTint=tint; vSoft=streak.w;
          vec4 c=modelViewMatrix*vec4(offset.xyz,1.);
          vec2 d=(modelViewMatrix*vec4(streak.xyz,0.)).xy; float l=length(d);
          vec2 u=l>1e-4?d/l:vec2(0.,1.); vec2 r=vec2(u.y,-u.x);
          c.xy+=(r*position.x+u*position.y*(1.+l))*offset.w;
          gl_Position=projectionMatrix*c;
        }`,
      fragmentShader: `varying vec2 vP; varying vec4 vTint; varying float vSoft;
        void main(){ float d=mix(abs(vP.x)+abs(vP.y),length(vP),vSoft); float a=smoothstep(1.,mix(.75,.1,vSoft),d)*vTint.a;
          if(a<.01) discard; gl_FragColor=vec4(vTint.rgb,a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  /** @param {{position:object, velocity:object, color:number, life:number, size:number, drag?:number, gravity?:number, stretch?:number, soft?:number}} o */
  spawn({ position, velocity, color, life, size, drag = 3, gravity = 0, stretch = 0, soft = 0 }) {
    const q = this.#particles[this.#cursor];
    this.#cursor = (this.#cursor + 1) % CAPACITY;
    q.p.copy(position);
    q.v.copy(velocity);
    q.color.set(color);
    Object.assign(q, { life, max: life, size, drag, gravity, stretch, soft });
  }

  update(dt) {
    let n = 0;
    for (const q of this.#particles) {
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) continue;
      q.v.multiplyScalar(Math.exp(-q.drag * dt));
      q.v.y -= q.gravity * dt;
      q.p.addScaledVector(q.v, dt);
      const t = q.life / q.max;
      const size = q.soft ? q.size * (1.6 - t * 0.6) : q.size * Math.sqrt(t);
      this.offset.setXYZW(n, q.p.x, q.p.y, q.p.z, size);
      this.streak.setXYZW(n, q.v.x * q.stretch, q.v.y * q.stretch, q.v.z * q.stretch, q.soft);
      this.tint.setXYZW(n, q.color.r, q.color.g, q.color.b, q.soft ? Math.min(1, t * 1.6) * (1.3 - q.soft * 0.75) : Math.min(1, t * 2));
      n += 1;
    }
    this.active = n;
    this.mesh.geometry.instanceCount = n;
    if (n) this.offset.needsUpdate = this.streak.needsUpdate = this.tint.needsUpdate = true;
  }

  clear() {
    for (const q of this.#particles) q.life = 0;
    this.update(0);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
