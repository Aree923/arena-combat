import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { SceneKit, at, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, skyCode, skyDome, steps, streams, terrain, tintedClouds } from './common.js';

/** 火之領域「熔心」：熔岩湖中央的黑石台、遠古巨獸的肋骨、噴發的火山與熔岩瀑布 */
const BASALT = tiers(0x5a4a4c, 0.055);
const DARK = tiers(0x3b3034, 0.045);
const BONE = tiers(0xd8c6a8, 0.05);
const BONE_SHADE = tiers(0xa58f7c, 0.05);
const HOT = [0xff6a1f, 0xffa233, 0xffdf7a].map((h) => new THREE.Color(h));
const LAVA = -0.95;
const HAZE = '.66,.27,.17';

const SKY = skyCode({
  colors: ['.92,.42,.18', '.56,.19,.16', '.24,.10,.14', '.10,.05,.09'], haze: HAZE, lift: '1.55',
  // 正前方火山的煙柱，底部被火光照亮
  back: `float side=atan(d.x,d.z)-.16; if(d.z>0.){ float y=h-.16; float w=.055+y*.42+.02*sin(y*30.-time*.5); float n=noise(vec2(side*13.+3.,y*13.-time*.35))*.6+noise(vec2(side*31.,y*29.-time*.6))*.4; float plume=smoothstep(w,w*.55,abs(side+y*.22)+(n-.5)*.11)*smoothstep(-.01,.03,y);
      vec3 smoke=mix(vec3(.17,.10,.12),vec3(.36,.20,.19),smoothstep(.42,.62,n)); smoke=mix(smoke,vec3(1.,.50,.18),exp(-y*15.)*(.35+.65*n)); col=mix(col,smoke,plume*.95); col+=vec3(1.,.38,.10)*exp(-length(vec2(side*1.4,h-.15))*11.)*.75; }`,
});

const floorMap = () => floorTexture('#3c3436', ({ ctx, rng, edge, disc, ring, poly, line, inlay, slab, crack }) => {
  const tone = ['#a39e9a', '#97928f', '#aea9a4', '#8c8885'];
  // 不規則的裂岩板：同心圈上錯開的多角形
  let r = 2.5;
  for (let i = 0; r < FLOOR_RADIUS + 0.4; i++) {
    const r1 = r + 1.5 + (i % 2) * 0.5;
    const n = Math.round((TAU * (r + r1)) / 2 / 2.15);
    const jitter = Array.from({ length: n }, () => [(rng() - 0.5) * 0.3, (rng() - 0.5) * 0.34, (rng() - 0.5) * 0.3]);
    for (let k = 0; k < n; k++) {
      const [j0, j1] = [jitter[k], jitter[(k + 1) % n]];
      const a = (q, j, rr) => [((k + q + j) / n) * TAU + i * 0.37, rr];
      const points = [a(0, j0[0], r), a(0.5, 0, r - 0.05), a(1, j1[0], r), a(1, j1[2], r1), a(0.5, 0, r1 + j0[1] * 0.5), a(0, j0[2], r1)].map(([t, q], m) => { const g = (m < 3 ? 0.045 : -0.045); const side = [1, 0, -1, -1, 0, 1][m] * 0.045; return [Math.cos(t + side / q) * (q + g), Math.sin(t + side / q) * (q + g)]; });
      slab(points, tone[Math.floor(rng() * 4)]);
      if (rng() < 0.3) crack((points[0][0] + points[3][0]) / 2, (points[0][1] + points[3][1]) / 2, 1.2, rng() * 6, 'rgba(50,34,36,.6)');
    }
    r = r1;
  }
  ring(edge, 0.7, '#2b2224'); ring(edge, 0.56, '#7c2f28'); inlay(edge - 0.3, 0.08, ['#d8a45a', '#5a3526']); inlay(edge + 0.3, 0.08, ['#d8a45a', '#5a3526']);
  for (let k = 0; k < 44; k++) { ctx.save(); ctx.rotate((k / 44) * TAU); ctx.translate(edge, 0); ctx.fillStyle = '#e0a85c'; ctx.beginPath(); ctx.moveTo(0.16, -0.24); ctx.quadraticCurveTo(-0.3, -0.14, -0.04, 0.3); ctx.quadraticCurveTo(0.02, 0.1, 0.16, 0.12); ctx.fill(); ctx.restore(); }
  // 中央：燒進石面的獸爪火環，只用暗色，火焰技能才看得清楚
  disc(0, 0, 2.7, '#2b2224'); disc(0, 0, 2.55, '#aaa09a'); inlay(2.6, 0.08, ['#c99450', '#5a3526']); ring(1.9, 0.06, '#6b3a34');
  for (let k = 0; k < 8; k++) { ctx.save(); ctx.rotate((k / 8) * TAU); ctx.fillStyle = k % 2 ? '#574442' : '#6c4641'; ctx.beginPath(); ctx.moveTo(0.35, -0.28); ctx.bezierCurveTo(1.0, -0.75, 1.5, -0.3, 2.3, -0.45); ctx.bezierCurveTo(1.7, 0.1, 1.1, 0.0, 0.5, 0.3); ctx.fill(); ctx.restore(); }
  disc(0, 0, 0.42, '#3a2c2e');
});

/** 巨獸肋骨：由岩漿裡升起，先往外彎再往內收；尖端都在鏡頭上方 */
function rib(kit, a, side, h) {
  const r = 20.2;
  const curve = new THREE.CatmullRomCurve3([[0, r - 0.3, -1.8], [0.005, r + 1.2, h * 0.3], [0.03, r + 1.35, h * 0.62], [0.085, r + 0.1, h * 0.9], [0.17, r - 1.9, h]].map(([da, q, y]) => { const [x, z] = polar(a + da * side, q); return new THREE.Vector3(x, y, z); }));
  const [n, m] = [14, 7];
  const g = new THREE.TubeGeometry(curve, n, 1, m);
  const p = g.getAttribute('position');
  const c = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { // 收細成尖端，關節處略粗
    curve.getPointAt(i / n, c);
    const k = (0.66 * (1 - (i / n) ** 2.2) + 0.03) * (i % 4 === 1 ? 1.16 : 1);
    for (let j = 0; j <= m; j++) { const v = i * (m + 1) + j; q.fromBufferAttribute(p, v).sub(c).multiplyScalar(k).add(c); p.setXYZ(v, q.x, q.y, q.z); }
  }
  kit.add(g, (f, d) => (f.y < 0 ? HOT[1] : f.y < 0.55 ? BONE_SHADE[0] : d.y > 0.25 || d.x - d.z > 0.5 ? BONE[2] : d.x - d.z > -0.5 ? BONE[1] : BONE_SHADE[1]));
}

/** 尖銳的黑曜岩叢，根部燒得通紅 */
function spikes(kit, a, r, s, rng) {
  for (let i = 0; i < 6; i++) {
    const [x, z] = polar(a + (rng() - 0.5) * 0.17, r + (rng() - 0.3) * 2.2);
    const h = s * (1.6 + rng() * 3.2);
    const g = new THREE.ConeGeometry(0.55 * s ** 0.5 * (0.7 + rng() * 0.6), h, 5, 3).translate(0, h / 2 - 0.3, 0);
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rng() - 0.5) * 0.6, rng() * 6, (rng() - 0.5) * 0.6));
    kit.add(g, (p, n) => { const y = p.y - LAVA; return y < h * 0.13 ? HOT[1] : y < h * 0.24 ? HOT[0] : (n.x - n.z > 0.2 ? BASALT : DARK)[n.y > 0.3 ? 2 : 1]; }, { matrix: at(x, LAVA, z).multiply(turn) });
  }
}

export function buildFire(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.52,.26,.22', '.86,.42,.22'], ['.28,.14,.16', '.44,.19,.16'], ['.13,.07,.10', '.20,.09,.11']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xffe6cc, 2.95], sky: [0xc8b4b8, 0xa88274, 1.3], fog: [0x8f3f2c, 36, 150],
    barrier: [[1, 0.42, 0.16], [1, 0.85, 0.5]], warm: [0.010, 0.002, -0.006],
  }, clouds, () => {
    const rng = createRng(83);
    const [kit, far, falls] = [new SceneKit(), new SceneKit(), []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.5, 0, -0.45], [15.4, 16.6, -0.4, -1.6]], [BASALT[1], DARK[1]], 36);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; const [x, z] = polar(a, 16.5 + rng() * 0.8); kit.add(new THREE.DodecahedronGeometry(0.55 + rng() * 0.45, 0).scale(1.2, 0.7, 1), (p, n) => (p.y < LAVA + 0.12 ? HOT[1] : n.y > 0.4 ? BASALT[1] : DARK[1]), { matrix: at(x, LAVA + 0.1, z, rng() * 6) }); }
    // 肋骨左右成對，像走進巨獸的胸腔；正前與正後留空
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) rib(kit, side * (0.42 + i * 0.44), side, 6.6 + Math.sin((i / 5) * Math.PI) * 1.3);
    for (let i = 0; i < 12; i++) { const a = (i % 2 ? -1 : 1) * (0.2 + Math.floor(i / 2) * 0.52); spikes(kit, a, 23.5, 0.9 + (i % 3) * 0.35, rng); }
    // 火山：山口發亮，熔岩沿著山溝流下
    const cone = (a, r, h, w, hot) => {
      const g = new THREE.LatheGeometry([[w, 0], [w * 0.74, h * 0.2], [w * 0.5, h * 0.46], [w * 0.3, h * 0.76], [w * 0.2, h], [w * 0.13, h * 0.93], [0.001, h * 0.9]].map(([q, y]) => new THREE.Vector2(q, y)), 26);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const q = Math.atan2(p.getX(i), p.getZ(i)); const k = 1 + 0.1 * Math.sin(q * 5 + r) + 0.06 * Math.sin(q * 11 + p.getY(i) * 0.3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      const [x, z] = polar(a, r);
      const gully = (c) => { const q = Math.atan2(c.x - x, c.z - z); return hot && Math.sin(q * 6 + c.y * 0.12) > 0.72; };
      far.add(g, (c, n) => (hot && c.y > h * 0.91 - 2 && n.y > 0.2 && Math.hypot(c.x - x, c.z - z) < w * 0.17 ? HOT[2] : gully(c) ? HOT[c.y > h * 0.5 ? 1 : 0] : (n.x - n.z > 0.2 ? BASALT : DARK)[n.y > 0.55 ? 2 : 1]), { matrix: at(x, -3, z) });
    };
    cone(0.16, 118, 33, 46, true);
    for (const [a, r, h, w] of [[0.95, 110, 19, 32], [-0.75, 104, 17, 30], [2.1, 112, 25, 36], [3.3, 104, 20, 34], [4.2, 112, 23, 34]]) cone(a, r, h, w, false);
    // 近處斷崖：平頂，掛著熔岩瀑布
    for (let i = 0; i < 9; i++) {
      const a = 0.62 + i * 0.63 + rng() * 0.12;
      const [r, h, w] = [46 + rng() * 16, 8 + rng() * 9, 5 + rng() * 4];
      const [x, z] = polar(a, r);
      const g = turned([[-4, 1.25], [LAVA + 0.7, 1.2], [LAVA + 0.75, 1.14], [h * 0.3, 1.02], [h * 0.34, 0.92], [h * 0.75, 0.86], [h * 0.8, 0.98], [h, 0.93], [h + 0.3, 0.001]], 9);
      g.scale(w, 1, w * 0.8);
      far.add(g, (p, n) => (n.y > 0.6 ? BASALT[2] : p.y < LAVA + 0.6 ? HOT[1] : (n.x - n.z > 0 ? BASALT : DARK)[1]), { matrix: at(x, 0, z, rng() * 6) });
      if (i % 2 === 0) falls.push(at(x - Math.sin(a) * w * 0.62, h * 0.98, z - Math.cos(a) * w * 0.62, a, [w * 0.2, h + 1.2, w * 0.2]));
    }
    // 熔岩湖：漂移的黑色硬殼，裂縫發亮
    const lake = terrain({
      inner: 16.1, height: () => LAVA, haze: HAZE, fog: [70, 175], uniforms, rings: 6,
      code: 'vec2 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(hash(i+g),hash(i+g+31.7)); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }',
      body: `vec2 p=vPos.xz*.15+vec2(time*.018,-time*.012); p+=(noise(p*1.7+time*.05)-.5)*.5; vec2 k=cell(p); float gap=k.y-k.x, pulse=noise(vPos.xz*.10+time*.09);
        float hot=smoothstep(.10+pulse*.20,.01,gap)*mix(1.,.55,smoothstep(28.,75.,far)); col=mix(vec3(.13,.07,.08),vec3(.26,.12,.11),smoothstep(.15,.6,k.x)); col=mix(col,vec3(.86,.20,.05),smoothstep(0.,.45,hot)); col=mix(col,vec3(1.,.55,.12),smoothstep(.4,.75,hot)); col=mix(col,vec3(1.,.88,.45),smoothstep(.82,1.,hot));
        col=mix(col,vec3(.80,.26,.08),smoothstep(.5,.8,pulse)*.55); col=mix(col,vec3(1.,.62,.18),smoothstep(17.8,16.6,r)*.85);`,
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-fire', sheen: 'vec3(1.0, 0.55, 0.28)', haze: 'vec3(0.52, 0.33, 0.29)' }),
      ...inkedMeshes(kit, { ink: 0x22141a }), ...inkedMeshes(far, { outline: false, surface: { low: -4, high: 12, depth: 0.12 } }), lake, skyDome(SKY, uniforms),
      streams(falls, time, { colors: ['1.,.38,.08', '1.,.80,.34', HAZE], speed: 0.45 }),
      motes({ count: 220, time, size: '44.', max: 12, additive: true, move: 'p=vec3((position.x-.5)*46.,mod(position.y*10.+time*(.7+position.z*1.2),10.)-.8,(position.z-.5)*46.); p.x+=sin(time*1.1+position.y*40.+p.y*.8)*.7; p.z+=cos(time*.9+position.x*40.+p.y*.7)*.7;', look: 'float r=length(q); c=vec4(mix(vec3(1.,.34,.08),vec3(1.,.80,.36),smoothstep(.3,.05,r)),smoothstep(.45,.12,r)*smoothstep(9.,4.,vHigh)*(.55+.45*sin(time*5.+vSeed.x*50.)));' }),
    ];
  });
}
