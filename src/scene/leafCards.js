import * as THREE from 'three';
import { createRng } from '../core/math.js';

/** 一小叢葉子的剪影。白色為葉片，明暗由著色器決定 */
function leafTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(19);
  for (let i = 0; i < 58; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * size * 0.35;
    const tone = 150 + Math.floor(rng() * 105);
    ctx.save();
    ctx.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
    ctx.rotate(a + (rng() - 0.5) * 1.6);
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    const [l, w] = [size * (0.085 + rng() * 0.045), size * (0.036 + rng() * 0.018)];
    ctx.beginPath();
    ctx.moveTo(-l, 0);
    ctx.quadraticCurveTo(0, -w * 2, l, 0);
    ctx.quadraticCurveTo(0, w * 2, -l, 0);
    ctx.fill();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

/** 收集葉叢的位置，最後合成一個 InstancedMesh；所有樹只需要一次繪製 */
export class LeafCards {
  #cards = [];

  /** 與 nature.js 的 foliage 相同的參數，可以直接替換 */
  add = (_, center, radius, palette, rng) => this.#clump(center, radius, palette, rng, Math.round(46 * Math.min(1.6, radius)), 1);
  /** 遠方浮島的樹：葉片大一點、少一點 */
  addFar = (_, center, radius, palette, rng) => this.#clump(center, radius, palette, rng, 18, 1.5);

  #clump(center, radius, palette, rng, count, scale) {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const a = i * 2.39996 + rng();
      const r = Math.sqrt(1 - y * y);
      const n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const depth = 0.62 + rng() * 0.38;
      this.#cards.push({ p: new THREE.Vector3(...center).add(new THREE.Vector3(n.x, n.y * 0.76, n.z).multiplyScalar(radius * depth)), n, depth, size: scale * radius * (0.62 + rng() * 0.34), roll: rng() * 6.28, palette });
    }
  }

  build(time, fog) {
    const n = this.#cards.length;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const [normal, dark, light] = [3, 3, 3].map((k) => new Float32Array(n * k));
    const info = new Float32Array(n * 2);
    const material = new THREE.ShaderMaterial({
      uniforms: { time, fogColor: { value: fog.color }, fogRange: { value: new THREE.Vector2(fog.near, fog.far) }, leaf: { value: leafTexture() } },
      side: THREE.DoubleSide,
      vertexShader: `attribute vec3 facing; attribute vec3 dark; attribute vec3 light; attribute vec2 info; uniform float time;
        varying vec2 vUv; varying vec3 vN; varying vec3 vDark; varying vec3 vLight; varying float vDepth; varying float vFar;
        void main(){ vUv=uv; vN=facing; vDark=dark; vLight=light; vDepth=info.y;
          vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vFar=-c.z; float s=length(instanceMatrix[0].xyz);
          float a=info.x+sin(time*1.3+info.x*5.)*.09; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s;
          c.xy+=q; c.x+=sin(time*1.6+instanceMatrix[3].x*.8+instanceMatrix[3].y*1.1)*.045*s; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D leaf; uniform vec3 fogColor; uniform vec2 fogRange; varying vec2 vUv; varying vec3 vN; varying vec3 vDark; varying vec3 vLight; varying float vDepth; varying float vFar;
        void main(){ vec4 t=texture2D(leaf,vUv); if(t.a<.5) discard;
          float lit=dot(normalize(vN),normalize(vec3(.50,.76,-.40)))*.5+.5; lit=lit*mix(.55,1.,(vDepth-.62)/.38)+(t.r-.8)*.34+(vUv.y-.5)*.10;
          vec3 c=mix(vDark*.62,vDark,smoothstep(.10,.34,lit)); c=mix(c,mix(vDark,vLight,.62),smoothstep(.36,.54,lit)); c=mix(c,vLight,smoothstep(.62,.80,lit)); c+=vLight*.18*smoothstep(.86,.99,lit);
          gl_FragColor=vec4(mix(c,fogColor,smoothstep(fogRange.x,fogRange.y,vFar)),1.);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    const m = new THREE.Matrix4();
    this.#cards.forEach((c, i) => {
      mesh.setMatrixAt(i, m.compose(c.p, new THREE.Quaternion(), new THREE.Vector3(c.size, c.size, c.size)));
      c.n.toArray(normal, i * 3);
      c.palette[1].toArray(dark, i * 3);
      c.palette[3].toArray(light, i * 3);
      info.set([c.roll, c.depth], i * 2);
    });
    for (const [name, data, size] of [['facing', normal, 3], ['dark', dark, 3], ['light', light, 3], ['info', info, 2]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
    mesh.frustumCulled = false;
    return mesh;
  }
}
