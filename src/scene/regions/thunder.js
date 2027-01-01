import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { SceneKit, at, beam, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 雷之領域「雷雲台」：雷雲圍繞的玄武岩柱群、四座夾著電弧的音叉塔、天空的漩渦雲與遠方落雷 */
const ROCK = tiers(0x5d5a78, 0.055);
const DARK = tiers(0x3f3c58, 0.05);
const METAL = tiers(0x4b4a66, 0.06);
const GOLD = tiers(0xd9ab4a, 0.06);
const GLOW = 0xd9b8ff;
const HAZE = '.42,.32,.62';

/** 一道閃電的亮度：每幾秒在不同方位亮一次，慢慢暗掉；不會快速閃爍 */
const BOLT = `float bolt(vec2 p, float k){ float x=p.x+(noise(vec2(p.y*16.,k))-.5)*.16+(noise(vec2(p.y*48.,k+9.))-.5)*.05; return smoothstep(.014,.002,abs(x))+smoothstep(.16,.0,abs(x))*.28; }`;
const SKY = `${BOLT} ${skyCode({
  colors: ['.52,.36,.70', '.30,.20,.52', '.13,.10,.32', '.06,.05,.18'], haze: HAZE, lift: '1.5',
  // 頭頂緩慢轉動的漩渦雲
  back: `if(h>.02){ vec2 q=d.xz/(h+.30); float r=length(q), a=atan(q.x,q.y)+r*.9-time*.02; vec2 w=vec2(cos(a),sin(a))*r; float n=noise(w*1.5+3.)*.62+noise(w*3.9)*.38;
      col=mix(col,vec3(.10,.08,.24),smoothstep(.34,.52,n)*.8); col=mix(col,vec3(.46,.34,.70),smoothstep(.60,.78,n)*.7); }`,
  front: `float beat=time/3.4, k=floor(beat), f=fract(beat); float ang=(fract(k*.618)*2.-1.)*3.14159; float da=atan(d.x,d.z)-ang; da-=6.28318*floor(da/6.28318+.5); float flash=smoothstep(0.,.03,f)*exp(-f*5.5);
      col+=vec3(.50,.40,.85)*flash*exp(-da*da*5.)*.55*smoothstep(.6,0.,h); if(h<.42&&flash>.02) col=mix(col,vec3(1.,.95,1.),min(1.,bolt(vec2(da,d.y),k)*flash*1.5));`,
})}`;

const floorMap = () => floorTexture('#55514f', ({ ctx, rng, edge, disc, ring, poly, line, inlay, slab, crack }) => {
  const tone = ['#b3aea0', '#a7a296', '#bfbaab', '#9c978c'];
  const s = 1.18; // 六角柱的頂面
  const hex = (x, y, q) => Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * TAU) * q, y + Math.sin((i / 6) * TAU) * q]);
  for (let i = -10; i <= 10; i++) for (let j = -9; j <= 9; j++) {
    const [x, y] = [i * s * 1.5, (j + (i % 2 ? 0.5 : 0)) * s * Math.sqrt(3)];
    if (Math.hypot(x, y) > FLOOR_RADIUS + 1.2) continue;
    slab(hex(x, y, s - 0.035), tone[Math.floor(rng() * 4)]);
    line(hex(x, y, s * 0.62), 0.03, 'rgba(60,54,86,.28)', true);
    if (rng() < 0.14) crack(x, y, 1, rng() * 6, 'rgba(48,40,72,.55)');
  }
  // 導雷的金線：由中央沿折線走到界線
  for (let k = 0; k < 6; k++) {
    ctx.save();
    ctx.rotate((k / 6) * TAU + TAU / 12);
    const path = [[2.5, 0], [4.6, 0], [5.5, 1.1], [7.4, 1.1], [8.4, -0.5], [10.4, -0.5], [11.3, 0.4], [edge, 0.4]];
    line(path, 0.3, '#5b5474'); line(path, 0.15, '#dcb65c');
    for (const [x, y] of [path[2], path[4]]) { disc(x, y, 0.3, '#5b5474'); disc(x, y, 0.2, '#f0d89a'); }
    ctx.restore();
  }
  ring(edge, 0.66, '#3a3158'); ring(edge, 0.54, '#6a55a0'); inlay(edge - 0.3, 0.08, ['#e6c26a', '#6d5638']); inlay(edge + 0.3, 0.08, ['#e6c26a', '#6d5638']);
  for (let k = 0; k < 40; k++) { ctx.save(); ctx.rotate((k / 40) * TAU); line([[edge - 0.17, -0.3], [edge + 0.1, -0.06], [edge - 0.1, 0.06], [edge + 0.17, 0.3]], 0.07, '#f0d89a'); ctx.restore(); }
  poly(hex(0, 0, 2.75), '#3f3860'); poly(hex(0, 0, 2.6), '#c2bcae'); line(hex(0, 0, 2.66), 0.1, '#dcb65c', true); line(hex(0, 0, 2.15), 0.05, '#6a55a0', true);
  poly([[0.5, -1.75], [-0.95, 0.2], [-0.12, 0.2], [-0.5, 1.75], [0.95, -0.25], [0.12, -0.25]], '#5b4a90');
  line([[0.5, -1.75], [-0.95, 0.2], [-0.12, 0.2], [-0.5, 1.75], [0.95, -0.25], [0.12, -0.25]], 0.07, '#e6c26a', true);
});

/** 音叉塔：兩根往外張再往內收的巨大金屬叉，中間夾著電弧 */
function fork(kit, arcs, yaw) {
  const [x, z] = polar(yaw, 20.8);
  const m = at(x, -0.5, z, yaw);
  const put = (g, color, matrix = new THREE.Matrix4()) => kit.add(g, color, { matrix: m.clone().multiply(matrix) });
  put(turned([[0, 2.3], [0.7, 2.1], [0.75, 1.7], [1.5, 1.3], [1.55, 0.001]], 6), ROCK);
  put(turned([[1.4, 1.36], [1.5, 1.42], [1.72, 1.36], [1.74, 0.9]], 6), GOLD);
  for (const s of [-1, 1]) {
    const path = [[s * 0.5, 1.5, 0], [s * 2.1, 2.5, 0], [s * 2.65, 4.9, 0], [s * 2.05, 7.3, 0], [s * 1.35, 8.9, 0]];
    put(beam(path, 0.95, 0.8, { steps: 9, profile: (t) => 1.1 - t * 0.8 }), METAL);
    for (const [y, px, w] of [[3.4, 2.5, 0.98], [5.6, 2.58, 0.82]]) put(box(w, 0.26, w), GOLD, at(s * px, y, 0));
    put(new THREE.OctahedronGeometry(0.42).scale(0.8, 1.5, 0.8), GLOW, at(s * 1.3, 9.2, 0));
    put(new THREE.ConeGeometry(0.3, 1.9, 4), METAL, at(s * 3.25, 4.6, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * 0.9)));
  }
  const world = (px, y) => new THREE.Vector3(px, y, 0).applyMatrix4(m);
  arcs.push([world(-2.3, 5.1), world(2.3, 5.1), 0.55], [world(-1.75, 7.6), world(1.75, 7.6), 0.35], [world(-2.2, 3.5), world(2.2, 3.5), 0.4]);
}

/** 電弧：兩點之間抖動的亮線，形狀每 0.14 秒換一次，亮度緩慢起伏 */
function arcMesh(list, time) {
  const n = 18;
  const [position, next, info, index] = [[], [], [], []];
  for (const [a, b, wide] of list) {
    const base = position.length / 3;
    const dir = b.clone().sub(a);
    for (let i = 0; i <= n; i++) for (const side of [-1, 1]) { const p = a.clone().addScaledVector(dir, i / n); position.push(p.x, p.y, p.z); next.push(dir.x, dir.y, dir.z); info.push(i / n, side, wide); }
    for (let i = 0; i < n; i++) { const q = base + i * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['along', next], ['info', info]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time; attribute vec3 along; attribute vec3 info; varying float vSide; varying float vPower;
      float h(float n){ return fract(sin(n*91.7)*4375.5)*2.-1.; }
      void main(){ float t=info.x, seed=dot(floor(position.xz*.5),vec2(3.1,7.7))+info.z*50.; float beat=floor(time*7.+seed*.37); float k=sin(t*3.14159);
        vec3 p=position; p.y+=(h(floor(t*18.+.5)+beat*13.+seed)*.75+h(floor(t*6.+.5)+beat*5.+seed)*.6)*info.z*k; vPower=.62+.38*sin(time*1.7+seed*2.);
        vec4 v=modelViewMatrix*vec4(p,1.); vec3 q=normalize((modelViewMatrix*vec4(along,0.)).xyz); v.xy+=normalize(vec2(-q.y,q.x)+1e-4)*info.y*.34; vSide=info.y; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying float vSide; varying float vPower; void main(){ float d=abs(vSide); gl_FragColor=vec4((vec3(1.,.96,1.)*smoothstep(.22,.10,d)+vec3(.58,.34,1.)*pow(1.-d,2.)*.75)*vPower,1.); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export function buildThunder(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.62,.50,.84', '.78,.64,.90'], ['.36,.28,.58', '.46,.36,.68'], ['.16,.13,.32', '.22,.17,.42']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff0e2, 2.75], sky: [0xb9b2dc, 0x8c8290, 1.35], fog: [0x6c559c, 34, 150],
    barrier: [[0.72, 0.5, 1], [1, 0.9, 0.6]], warm: [0.008, 0.002, 0.004],
  }, clouds, () => {
    const rng = createRng(61);
    const [kit, far, arcs] = [new SceneKit(), new SceneKit(), []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.3, 0, -0.9]], [ROCK[2], DARK[1]], 6 * 12);
    // 六角玄武岩柱：緊貼平台的都比地面低，鏡頭到不了的地方才高起來
    const s = 1.02;
    for (let i = -26; i <= 26; i++) for (let j = -24; j <= 24; j++) {
      const [x, z] = [i * s * 1.5, (j + (i % 2 ? 0.5 : 0)) * s * Math.sqrt(3)];
      const r = Math.hypot(x, z);
      if (r < 15.6 || r > 31 || rng() < (r - 17) * 0.045) continue;
      const a = Math.atan2(x, z);
      const ridge = Math.sin(a * 4 + Math.PI / 2 + 2.2) * 0.5 + 0.5;
      const top = r < 19.2 ? -0.35 - rng() * 0.75 : -0.9 + ridge * (r - 18.5) * 0.62 * rng() + rng() * 0.5;
      const bottom = r < 19.2 ? -3 : Math.max(-9, top - 7);
      const tone = rng() < 0.3 ? DARK : ROCK;
      kit.add(new THREE.CylinderGeometry(s * 0.97, s * 0.97, top - bottom, 6, 1, true).rotateY(TAU / 12).translate(0, (top + bottom) / 2, 0), (p, n) => tone[n.x * 0.6 - n.z * 0.6 > 0.1 ? 1 : 0], { matrix: at(x, 0, z) });
      kit.add(new THREE.CircleGeometry(s * 0.97, 6).rotateX(-Math.PI / 2).rotateY(TAU / 12), tone[2], { matrix: at(x, top, z) });
    }
    for (let i = 0; i < 4; i++) fork(kit, arcs, (i / 4) * TAU);
    // 塔與塔之間的避雷尖塔，頂端互相放電
    const tips = [];
    for (let i = 0; i < 8; i++) {
      const a = ((Math.floor(i / 2) + (i % 2 ? 0.66 : 0.34)) / 4) * TAU;
      const [x, z] = polar(a, 22.2);
      const h = 5.6 + (i % 2) * 1.5;
      kit.add(turned([[-1, 0.8], [0.4, 0.62], [0.6, 0.34], [h - 1, 0.2], [h - 0.9, 0.44], [h - 0.72, 0.44], [h - 0.6, 0.18], [h, 0.1]], 6), METAL, { matrix: at(x, 0, z, a) });
      for (const y of [h * 0.45, h * 0.62]) kit.add(turned([[y, 0.3], [y + 0.03, 0.52], [y + 0.14, 0.52], [y + 0.17, 0.28]], 6), GOLD, { matrix: at(x, 0, z, a) });
      kit.add(new THREE.OctahedronGeometry(0.34).scale(1, 1.5, 1), GLOW, { matrix: at(x, h + 0.35, z) });
      tips.push(new THREE.Vector3(x, h + 0.35, z));
    }
    for (let i = 0; i < 8; i += 2) arcs.push([tips[i], tips[i + 1], 0.8]);
    // 遠方：雲海裡冒出的斷柱與飄浮的碎岩
    for (let i = 0; i < 22; i++) {
      const [a, r] = [(i / 22) * TAU + rng() * 0.2, 48 + rng() * 45];
      const [x, z] = polar(a, r);
      const size = 3 + rng() * 4;
      const float = i % 3 === 0;
      for (let k = 0; k < 7; k++) {
        const q = k ? (k / 6) * TAU : 0;
        const [px, pz] = k ? [Math.cos(q) * size * 0.88, Math.sin(q) * size * 0.88] : [0, 0];
        const top = (float ? 12 + size : 5 + rng() * 10) + (k ? -rng() * size : size * 0.5);
        const bottom = float ? 9 + rng() * 3 - (k ? 0 : size) : -12;
        far.add(new THREE.CylinderGeometry(size * 0.5, size * (float ? 0.3 : 0.55), top - bottom, 6, 1), (p, n) => (n.y > 0.5 ? ROCK[2] : DARK[n.x > 0 ? 2 : 1]), { matrix: at(x + px, (top + bottom) / 2, z + pz) });
      }
    }
    // 翻滾的雷雲海，雲隙透出紫光
    const sea = terrain({
      inner: 1, height: () => -7.5, haze: HAZE, fog: [45, 150], uniforms,
      body: `vec2 p=vPos.xz*.06; float n=noise(p+time*.03+noise(p*2.1-time*.02)*1.2)*.65+noise(p*3.7+time*.04)*.35; col=n<.36?vec3(.52,.36,.86):n<.44?vec3(.34,.25,.60):n<.60?vec3(.20,.16,.40):vec3(.30,.24,.52);`,
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-thunder', sheen: 'vec3(0.78, 0.66, 1.0)', haze: 'vec3(0.44, 0.38, 0.58)' }),
      ...inkedMeshes(kit, { ink: 0x1b1730 }), ...inkedMeshes(far, { outline: false, surface: { low: -10, high: 14, depth: 0.3 } }), sea, arcMesh(arcs, time), skyDome(SKY, uniforms),
      motes({ count: 150, time, size: '52.', max: 16, additive: true, move: 'p=vec3((position.x-.5)*46.,mod(position.y*9.+time*(.5+position.z),9.)-.5,(position.z-.5)*46.); p.x+=sin(time*2.+position.y*50.)*.25;', look: 'float a=smoothstep(.16,.02,abs(q.x))*smoothstep(.5,.1,abs(q.y)); a*=.4+.6*sin(time*3.+vSeed.x*60.); c=vec4(mix(vec3(.72,.45,1.),vec3(1.,.88,.45),step(.6,vSeed.z)),max(a,0.)*.9);' }),
    ];
  });
}
