import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { LeafCards } from '../leafCards.js';
import { SceneKit, at, beam, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 土之領域「守山谷」：高聳的層岩峽谷圍住四周，四座半埋在土裡的巨石守衛，琥珀晶簇與浮起的岩塊 */
const SAND = tiers(0xcfa671, 0.05);
const STONE = tiers(0x9a8a76, 0.06);
const DARK = tiers(0x6f6054, 0.05);
const MOSS = tiers(0x77884a, 0.05);
const AMBER = [0xb8621c, 0xe8932c, 0xffc95a, 0xfff0b4].map((h) => new THREE.Color(h));
const STRATA = [0xa5623f, 0xc98752, 0xb8734a, 0xdba46a, 0x93543c, 0xd0925c, 0xe8bd84].map((h) => new THREE.Color(h));
const BUSH = [0x566b2c, 0x7d9440, 0xaab85a, 0xdce08c].map((h) => new THREE.Color(h));
const HAZE = '.93,.80,.58';
const dune = (x, z, r) => -0.28 + Math.max(0, r - 24) * 0.03 * (1 + Math.sin(x * 0.12) * Math.cos(z * 0.1));

const SKY = skyCode({ colors: ['.97,.86,.62', '.56,.80,.76', '.18,.52,.68', '.07,.26,.50'], haze: HAZE, lift: '1.35', cloud: 0.85 });

const floorMap = () => floorTexture('#5f574d', ({ ctx, rng, edge, disc, ring, poly, line, inlay, slab, crack }) => {
  const tone = ['#aaa493', '#9e9888', '#b5af9e', '#938d7f'];
  // 方正的巨石板，轉 45 度排列
  ctx.save();
  ctx.rotate(Math.PI / 4);
  const s = 2.3;
  for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) {
    const [x, y] = [i * s, j * s];
    if (Math.hypot(x + s / 2, y + s / 2) > FLOOR_RADIUS + 1.8) continue;
    const split = rng();
    const parts = split < 0.25 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 1]] : split < 0.5 ? [[0, 0, 0.5, 1], [0.5, 0, 1, 1]] : [[0, 0, 1, 1]];
    for (const [x0, y0, x1, y1] of parts) {
      const g = 0.045;
      const [a, b, c, d] = [x + x0 * s + g, y + y0 * s + g, x + x1 * s - g, y + y1 * s - g];
      const cut = 0.14;
      slab([[a + cut, b], [c - cut, b], [c, b + cut], [c, d - cut], [c - cut, d], [a + cut, d], [a, d - cut], [a, b + cut]], tone[Math.floor(rng() * 4)]);
      if (split > 0.82) { const [mx, my] = [(a + c) / 2, (b + d) / 2]; for (const q of [0.72, 0.42]) line([[mx - q, my - q], [mx + q, my - q], [mx + q, my + q], [mx - q, my + q]], 0.07, 'rgba(84,74,62,.38)', true); }
      if (rng() < 0.2) crack(a + 0.5, b + 0.5, 1.5, rng() * 6, 'rgba(66,56,46,.6)');
    }
  }
  ctx.restore();
  for (let i = 0; i < 90; i++) { const a = rng() * TAU; const r = 10 + rng() * 5; ctx.fillStyle = 'rgba(214,182,128,.16)'; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 0.6 + rng() * 1.3, 0.3 + rng() * 0.5, a, 0, TAU); ctx.fill(); } // 吹進來的沙
  // 回紋帶
  ring(7.6, 1.15, '#5a5046'); ring(7.6, 1.02, '#857b6a');
  for (let k = 0; k < 28; k++) { ctx.save(); ctx.rotate((k / 28) * TAU); ctx.translate(7.6, 0); line([[0.34, -0.7], [-0.34, -0.7], [-0.34, 0.5], [0.3, 0.5], [0.3, -0.34], [-0.04, -0.34], [-0.04, 0.2]], 0.1, '#d8c294'); ctx.restore(); }
  inlay(7.05, 0.07, ['#cdb27a', '#5a4a34']); inlay(8.15, 0.07, ['#cdb27a', '#5a4a34']);
  ring(edge, 0.7, '#4a3d30'); ring(edge, 0.56, '#8a5a34'); inlay(edge - 0.3, 0.08, ['#e0b968', '#5a4326']); inlay(edge + 0.3, 0.08, ['#e0b968', '#5a4326']);
  for (let k = 0; k < 56; k++) { const a = (k / 56) * TAU; const at2 = (r, t) => [Math.cos(a + t) * r, Math.sin(a + t) * r]; poly([at2(edge - 0.17, 0), at2(edge, 0.022), at2(edge + 0.17, 0), at2(edge, -0.022)], '#f0d08a'); }
  // 中央：疊起的山形紋
  const square = (q, turn) => Array.from({ length: 4 }, (_, i) => [Math.cos((i / 4) * TAU + turn) * q, Math.sin((i / 4) * TAU + turn) * q]);
  disc(0, 0, 3.1, '#5a5046'); disc(0, 0, 2.95, '#b3ac9b'); inlay(3.0, 0.09, ['#cdb27a', '#5a4a34']);
  for (const [q, turn, c] of [[2.75, 0, '#857b6a'], [2.75, Math.PI / 4, '#857b6a'], [1.85, 0, '#6b6152'], [1.25, Math.PI / 4, '#b3ac9b'], [0.8, 0, '#a5713a']]) { poly(square(q, turn), c); line(square(q, turn), 0.06, '#d8c294', true); }
});

/** 巨石守衛：只露出上半身，雙手按住地面，眼睛是發亮的琥珀 */
function guardian(kit, yaw) {
  const [x, z] = polar(yaw, 23.2);
  const m = at(x, -0.6, z, yaw + Math.PI); // 正面朝場內（+z）
  const put = (g, color, px, py, pz, ry = 0, rx = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(px, py, pz, ry)).multiply(new THREE.Matrix4().makeRotationX(rx)) });
  const block = (w, h, d, top = 0.86) => { const g = new THREE.CylinderGeometry(top * 0.7071, 0.7071, 1, 4, 1).rotateY(Math.PI / 4); return g.scale(w, h, d); };
  const mossy = (p, n) => (n.y > 0.6 ? MOSS[1] : n.x - n.z > 0.1 ? STONE[2] : STONE[1]);
  put(block(5.0, 3.4, 2.7, 1.12), mossy, 0, 1.5, 0);
  put(block(3.0, 0.5, 2.9, 1), DARK, 0, 2.3, 0.1);
  put(block(1.5, 1.5, 0.3, 0.5), AMBER[1], 0, 1.4, 1.32); // 胸口的晶石
  put(block(1.9, 0.7, 1.7, 0.9), DARK, 0, 3.5, 0.1);
  put(block(3.1, 2.6, 2.3, 0.88), mossy, 0, 4.95, 0.25);
  put(block(3.4, 0.6, 2.7, 0.94), STONE, 0, 5.75, 0.3); // 眉骨
  put(block(0.55, 1.5, 0.6, 0.6), STONE[2], 0, 4.9, 1.35);
  put(block(1.7, 0.75, 0.9, 0.8), DARK, 0, 3.95, 1.0); // 下顎
  for (const s of [-1, 1]) {
    put(box(0.82, 0.36, 0.3), AMBER[3], s * 0.78, 5.22, 1.3);
    put(block(0.7, 2.2, 0.9, 0.35), STONE, s * 1.4, 7.0, -0.1, 0, -0.2); // 角
    put(block(2.2, 1.7, 2.4, 0.8), mossy, s * 3.1, 3.3, 0);
    put(block(1.35, 2.5, 1.45, 1.1), STONE, s * 3.45, 1.6, 0.5, 0, 0.25);
    put(block(1.75, 1.5, 1.9, 0.85), mossy, s * 3.35, 0.45, 1.5);
    for (let k = 0; k < 3; k++) put(box(0.48, 0.55, 0.9), DARK, s * 3.35 + (k - 1) * 0.55, 0.45, 2.5);
  }
}

/** 琥珀晶簇 */
function crystals(kit, a, r, s, rng) {
  for (let i = 0; i < 6; i++) {
    const [x, z] = polar(a + (rng() - 0.5) * 0.11, r + (rng() - 0.5) * 1.4);
    const h = s * (i ? 1 + rng() * 1.5 : 3.1);
    const w = h * 0.17;
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rng() - 0.5) * (i ? 1 : 0.2), rng() * 6, (rng() - 0.5) * (i ? 1 : 0.2)));
    kit.add(turned([[-0.3, w * 0.8], [h * 0.68, w], [h, 0.001]], 6), (p, n) => AMBER[n.y > 0.35 ? 3 : n.x - n.z > 0.5 ? 2 : n.x - n.z > -0.5 ? 1 : 0], { matrix: at(x, -0.3, z).multiply(turn) });
  }
}

/** 峽谷岩壁：一層層不同顏色的岩層，上面是平台 */
function canyon(kit, base, height, seed, segments = 72) {
  const levels = [0, 0.16, 0.2, 0.42, 0.46, 0.68, 0.72, 0.92, 1, 1.02];
  const back = [0, 0.3, 1.5, 1.8, 3.4, 3.8, 5.2, 5.4, 5.8, 26];
  const [position, index] = [[], []];
  for (let j = 0; j < levels.length; j++) for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const wall = Math.sin(a * 5 + seed) * 3.5 + Math.sin(a * 11 + seed * 2) * 1.8 + Math.sin(a * 23 + seed * 3 + j * 0.2) * 0.9;
    const h = height * (0.72 + 0.28 * Math.sin(a * 3 + seed * 1.7) + 0.12 * (Math.sin(a * 9 + seed) > 0.2 ? 1 : -1));
    const [x, z] = polar(a, base + wall + back[j]);
    position.push(x, -1 + levels[j] * h, z);
  }
  for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < segments; i++) { const q = j * (segments + 1) + i; index.push(q, q + segments + 1, q + 1, q + 1, q + segments + 1, q + segments + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  kit.add(g, (p, n) => (n.y > 0.62 ? STRATA[6] : STRATA[Math.floor(Math.max(0, p.y + 2 + Math.sin(Math.atan2(p.x, p.z) * 7) * 0.5) * 0.62) % 6]));
}

export function buildEarth(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.98,.93,.80', '1.,.97,.84'], ['.82,.78,.66', '.96,.84,.62'], ['.58,.66,.64', '.78,.72,.58']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xffeac2, 3.1], sky: [0xbcd6dc, 0xc09a72, 1.28], fog: [0xe8c894, 44, 175],
    barrier: [[1, 0.68, 0.25], [1, 0.92, 0.65]], warm: [0.012, 0.005, -0.016],
  }, clouds, () => {
    const rng = createRng(97);
    const [kit, far, float] = [new SceneKit(), new SceneKit(), new SceneKit()];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.6, 0, -0.5], [15.5, 16.6, -0.2, -0.8]], [STONE[2], DARK[1]], 24);
    for (let i = 0; i < 4; i++) guardian(kit, (i / 4) * TAU);
    for (let i = 0; i < 12; i++) crystals(kit, ((Math.floor(i / 3) + 0.24 + (i % 3) * 0.26) / 4) * TAU, 20 + (i % 3) * 1.1, 0.85 + ((i * 5) % 3) * 0.32, rng);
    // 斷裂的方尖石柱，刻著回紋
    for (let i = 0; i < 8; i++) {
      const a = ((Math.floor(i / 2) + (i % 2 ? 0.63 : 0.37)) / 4) * TAU;
      const [x, z] = polar(a, 21.4);
      const h = 2.6 + ((i * 3) % 4) * 1.05;
      const put = (g, color, y) => kit.add(g, color, { matrix: at(x, y - 0.4, z, a + 0.2) });
      put(box(1.9, 0.6, 1.9), DARK, 0.3); put(new THREE.CylinderGeometry(0.72, 0.9, h, 4, 1).rotateY(Math.PI / 4), STONE, 0.5 + h / 2); put(box(1.2, 0.2, 1.2), SAND, h * 0.55); put(box(1.3, 0.3, 1.3), SAND, 0.62 + h);
      if (i % 2) put(new THREE.OctahedronGeometry(0.5).scale(1, 1.4, 1), AMBER[2], h + 1.6);
    }
    for (let i = 0; i < 46; i++) { const [x, z] = polar(rng() * TAU, 17.6 + rng() * 18); const s = 0.25 + rng() * 0.7; kit.add(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.75, 1), (p, n) => STONE[n.y > 0.4 ? 2 : n.x > 0 ? 1 : 0], { matrix: at(x, dune(x, z, Math.hypot(x, z)) + s * 0.2, z, rng() * 6) }); }
    canyon(far, 52, 13, 1.3);
    canyon(far, 84, 27, 4.1);
    for (const [a, r, h, w] of [[0.55, 40, 9, 3], [1.9, 42, 13, 3.4], [2.5, 38, 7, 2.6], [3.75, 42, 11, 3.2], [5.3, 40, 12, 3], [5.9, 44, 8, 3.4]]) { const [x, z] = polar(a, r); const g = turned([[-1, 1.5], [h * 0.18, 1.2], [h * 0.22, 0.95], [h * 0.6, 0.82], [h * 0.64, 1.02], [h * 0.86, 0.98], [h * 0.9, 1.14], [h, 1.05], [h + 0.2, 0.001]], 9); g.scale(w, 1, w * 0.85); far.add(g, (p, n) => (n.y > 0.6 ? STRATA[6] : STRATA[Math.floor((p.y + 2) * 0.62) % 6]), { matrix: at(x, 0, z, a) }); }
    const leaves = new LeafCards();
    for (let i = 0; i < 24; i++) { const a = rng() * TAU; const r = 25 + rng() * 20; const [x, z] = polar(a, r); leaves.addFar(null, [x, dune(x, z, r) + 0.3, z], 0.9 + rng() * 0.9, BUSH, rng); }
    for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; const [x, z] = polar(a, 25.5); far.add(beam([[x, -0.5, z], [x + 0.4, 2.2, z], [x - 0.3, 4.2, z + 0.5]], 0.8, 0.8, { steps: 5, profile: (t) => 1.2 - t * 0.6 }), DARK); for (const [dx, dy, dz, s] of [[0, 4.8, 0.5, 1.9], [1.6, 4.2, 0, 1.3], [-1.7, 4.4, 0.8, 1.4]]) leaves.add(null, [x + dx, dy, z + dz], s, BUSH, rng); }
    // 浮起的岩塊：緩慢上下
    for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * TAU; const [x, z] = polar(a, 26 + (i % 3) * 4); const s = 0.8 + rng() * 1.1; const phase = rng() * 6; float.add(new THREE.IcosahedronGeometry(s, 0).scale(1.15, 0.8, 1), (p, n) => (n.y > 0.5 ? MOSS[1] : STONE[n.x - n.z > 0 ? 2 : 0]), { matrix: at(x, 6 + rng() * 4, z, rng() * 6), extra: () => phase }); }
    const [boulders] = inkedMeshes(float, { outline: false });
    const base = boulders.material.onBeforeCompile;
    const name = boulders.material.customProgramCacheKey();
    boulders.material.customProgramCacheKey = () => `${name}+float`;
    boulders.material.onBeforeCompile = (shader, r) => { base(shader, r); shader.uniforms.floatTime = time; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float floatTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(floatTime * 0.6 + sway * 3.0) * 0.45;'); };
    const ground = terrain({
      height: dune, haze: HAZE, fog: [60, 170], uniforms, outer: 80,
      body: `float n=noise(vPos.xz*.2), w=sin((vPos.x*.8+vPos.z*1.5)+n*7.)*.5+.5; col=mix(vec3(.66,.44,.25),vec3(.86,.64,.38),smoothstep(.30,.62,n)); col=mix(col,vec3(.97,.80,.52),smoothstep(.66,.86,w)*.42); col=mix(col,vec3(.50,.52,.24),smoothstep(.64,.70,noise(vPos.xz*.13+11.))*.55); col*=mix(.84,1.04,smoothstep(.85,1.,up));`,
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-earth', sheen: 'vec3(1.0, 0.86, 0.55)', haze: 'vec3(0.84, 0.70, 0.50)' }),
      ground, ...inkedMeshes(kit, { ink: 0x3d2c22 }), ...inkedMeshes(far, { outline: false, surface: { low: -2, high: 14, depth: 0.22 } }), boulders, leaves.build(time, manager.scene.fog), skyDome(SKY, uniforms),
      motes({ count: 170, time, size: '46.', max: 12, move: 'p=vec3(mod(position.x*48.+time*(.7+position.z*.7),48.)-24.,.2+position.y*position.y*6.+sin(time*.6+position.x*40.)*.3,(position.z-.5)*46.);', look: 'float r=length(q); float glint=step(.72,vSeed.y); c=vec4(mix(vec3(.98,.84,.58),vec3(1.,.72,.24),glint),smoothstep(.5,.1,r)*mix(.34,.5+.5*sin(time*2.5+vSeed.x*60.),glint));' }),
    ];
  });
}
