import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { NOISE } from '../Arena.js';
import { SceneKit, at, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, ribbons, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 風之領域「風暴之眼」：站在巨大龍捲風的正中央，四周是旋轉的雲牆，碎島與殘柱被捲在半空繞行，場邊的巨柱正被一節一節拆散 */
const STONE = tiers(0xece6d4, 0.045);
const SHADE = tiers(0xa9b3a8, 0.05);
const GOLD = tiers(0xe0aa48, 0.06);
const ROCK = tiers(0x3f6068, 0.05);
const HAZE = '.09,.25,.28';

/** 繞一圈不會有接縫的條紋：u 為圈數，n 為一圈幾格，m 為繞一圈上升幾格 */
const BAND = 'float band(float u,float y,float n,float m){ u=fract(u); return mix(noise(vec2(u*n,y-u*m)),noise(vec2((u-1.)*n,y-(u-1.)*m)),smoothstep(.8,1.,u)); }';
/** 雲牆的四階色：t 為 0–1 的濃淡，up 為高度 */
const TONES = 'vec3 tones(float t){ vec3 c=mix(vec3(.007,.032,.060),vec3(.018,.080,.118),smoothstep(.40,.43,t)); c=mix(c,vec3(.045,.18,.225),smoothstep(.49,.52,t)); c=mix(c,vec3(.17,.43,.43),smoothstep(.585,.61,t)); return mix(c,vec3(.74,.92,.76),smoothstep(.675,.70,t)); }';

const SKY = skyCode({ colors: ['.40,.62,.62', '.50,.76,.74', '.78,.94,.84', '1.,.98,.84'], haze: HAZE, lift: '2.3' });

const floorMap = () => floorTexture('#8f9a80', ({ ctx, rng, edge, disc, ring, line, inlay, slab, crack }) => {
  const stone = ['#c9ccc2', '#bcc0b6', '#d4d6cc', '#b0b5ab'];
  // 渦旋石板：每一圈都朝同一方向旋出去
  const twist = (r) => r * 0.17;
  for (let i = 0, r = 2.3; r < FLOOR_RADIUS + 0.5; i++) {
    const r1 = r + 1.35 + (i % 3) * 0.3;
    const n = Math.max(8, Math.round((TAU * r) / 2.3));
    for (let k = 0; k < n; k++) {
      const [a0, a1] = [(k / n) * TAU + i * 0.3, ((k + 1) / n) * TAU + i * 0.3];
      const g = 0.03 / r;
      const at2 = (a, q) => [Math.cos(a + twist(q)) * q, Math.sin(a + twist(q)) * q];
      const points = [];
      for (let j = 0; j <= 4; j++) points.push(at2(a0 + g + ((a1 - a0 - 2 * g) * j) / 4, r + 0.03));
      for (let j = 4; j >= 0; j--) points.push(at2(a0 + g + ((a1 - a0 - 2 * g) * j) / 4, r1 - 0.03));
      slab(points, stone[Math.floor(rng() * 4)]);
      if (rng() < 0.12) crack(...at2((a0 + a1) / 2, r + 0.3), 1.1, rng() * 6);
    }
    r = r1;
  }
  // 三道風紋由中央旋出
  for (let k = 0; k < 3; k++) for (const [w, color] of [[0.5, '#7d8070'], [0.38, '#a09c80'], [0.07, '#e9e4c8']]) line(Array.from({ length: 46 }, (_, i) => { const t = i / 45; const r = 2.4 + t * 8.6; const a = (k / 3) * TAU + t * 2.5; return [Math.cos(a) * r, Math.sin(a) * r]; }), w * 0.8, color);
  ring(edge, 0.62, '#2f6f68'); ring(edge, 0.5, '#479487'); inlay(edge - 0.28, 0.07, ['#eee6bd', '#8f8a5a']); inlay(edge + 0.28, 0.07, ['#eee6bd', '#8f8a5a']);
  for (let k = 0; k < 48; k++) { ctx.save(); ctx.rotate((k / 48) * TAU); ring(0.13, 0.045, '#eee6bd', edge, 0, -0.5, 3.8); ctx.restore(); }
  disc(0, 0, 2.35, '#7d8070'); disc(0, 0, 2.2, '#e3ddc4'); inlay(2.25, 0.08, ['#eee6bd', '#8f8a5a']);
  for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate((k / 6) * TAU); ctx.fillStyle = k % 2 ? '#a08a58' : '#77705a'; ctx.beginPath(); ctx.moveTo(0.3, 0); ctx.quadraticCurveTo(0.9, -0.75, 1.95, -0.25); ctx.quadraticCurveTo(1.2, -0.1, 0.3, 0.25); ctx.fill(); ctx.restore(); }
  disc(0, 0, 0.36, '#c49a4c');
});

/** 旋轉的雲牆；strands 為靠內側、半透明的快速風絲 */
function wall(time, r, y0, y1, strands) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    side: THREE.BackSide,
    transparent: strands,
    depthWrite: !strands,
    vertexShader: 'varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time; varying vec3 vPos; ${NOISE} ${BAND} ${TONES}
      void main(){ float u=atan(vPos.x,vPos.z)/6.2831853, y=vPos.y; float up=smoothstep(4.,44.,y);
        ${strands ? `float s=band(u+time*.20,y*1.1,12.,16.), m=band(u+time*.12,y*.25,7.,5.); float a=smoothstep(.62,.68,s*.72+m*.34)*smoothstep(${y0.toFixed(1)},${(y0 + 4).toFixed(1)},y)*smoothstep(${y1.toFixed(1)},${(y1 - 10).toFixed(1)},y)*.72; if(a<.02) discard; gl_FragColor=vec4(.90,1.,.92,a);`
    : `float w=band(u+time*.03,y*.10,9.,4.)*2.6; float b=band(u+time*.055,y*.15+w,10.,34.), f=band(u+time*.085,y*.5+w*1.8,22.,80.), q=band(u+time*.045,y*.06,5.,5.);
        float t=b*.50+f*.22+q*.26+up*.16; gl_FragColor=vec4(mix(mix(tones(t),vec3(1.,.98,.82),up*.4),vec3(${HAZE}),.30*smoothstep(9.,-3.,y)),1.); if(y>40.+b*26.) discard;`}
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, y1 - y0, 64, 1, true).translate(0, (y0 + y1) / 2, 0), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = strands ? 4 : 3;
  return mesh;
}

/** 被風拆散的巨柱：一節一節鬆開、歪斜，越高越往旋轉方向飄走 */
function pillar(kit, rng, a, r, count, w) {
  for (let i = 0; i < count; i++) {
    const t = i / 6;
    const loose = Math.max(0, i - 1.5);
    const [x, z] = polar(a - 0.012 * loose ** 1.9, r + loose * 0.12);
    const m = at(x, i * 1.12 * (w + 0.1) + loose ** 1.5 * 0.13, z, a + rng() * 0.5).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rng() - 0.5) * 0.24 * loose, 0, 0.035 + loose * 0.1)));
    const put = (g, color, dy = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(0, dy, 0)) });
    const h = 1.1 * w;
    put(turned([[0, w * 0.9], [0.08, w], [h - 0.08, w * 0.98], [h, w * 0.88], [h + 0.01, 0.01]], 10), (p, n) => (n.y > 0.5 ? STONE[2] : Math.floor((Math.atan2(n.x, n.z) / TAU + 1) * 10 + 0.5) % 2 ? STONE[1] : SHADE[1]));
    if (i === 0) put(turned([[-1.2, w * 1.5], [0.25, w * 1.45], [0.3, w * 0.9]], 10), SHADE);
    if (i === 2) put(turned([[h * 0.3, w * 1.08], [h * 0.7, w * 1.08], [h * 0.72, w * 0.9]], 10), GOLD);
    if (i === count - 1 && t > 0.6) { put(box(w * 2.7, 0.4, w * 2.7), STONE, h + 0.35); put(box(w * 2.3, 0.3, w * 2.3), GOLD, h + 0.02); }
  }
}

/** 被捲上天的碎島：倒三角岩塊，上面長草、立著殘柱或樹 */
function island(kit, rng, a, r, y, s, kind) {
  const [x, z] = polar(a, r);
  const m = at(x, y, z, rng() * TAU, s);
  const put = (g, color, dx = 0, dy = 0, dz = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(dx, dy, dz)) });
  put(turned([[-3.2, 0.1], [-2, 0.8], [-1.1, 1.3], [-0.3, 2.1], [0, 2.2]], 7), (p, n) => ROCK[n.y > 0.1 ? 2 : n.x > 0 ? 1 : 0]);
  put(turned([[-0.25, 2.3], [0.1, 2.15], [0.2, 0.01]], 7), (p, n) => ROCK[2].clone().offsetHSL(0, 0, n.y > 0.4 ? 0.14 : 0.05));
  if (kind === 0) for (const [dx, h] of [[-0.9, 3], [0.7, 1.7]]) { put(turned([[0, 0.5], [0.3, 0.48], [0.32, 0.36], [h, 0.32], [h + 0.05, 0.01]], 8), STONE, dx, 0.1, 0); if (h > 2) put(box(1, 0.3, 1), STONE, dx, h + 0.1, 0); }
}

/** 整組繞著場地中心轉 */
function orbit(meshes, time, speed) {
  for (const m of meshes) {
    m.frustumCulled = false;
    m.onBeforeRender = () => m.matrixWorld.makeRotationY(time.value * speed);
  }
  return meshes;
}

export function buildWind(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.92,.99,.95', '1.,1.,.92'], ['.62,.87,.86', '.80,.94,.86'], ['.34,.66,.72', '.50,.78,.78']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff4d8, 3.0], sky: [0xa8cfd4, 0x7c918e, 1.3], fog: [0x3c6c74, 40, 150],
    barrier: [[0.45, 1, 0.85], [0.9, 1, 0.95]], warm: [0.004, 0.006, 0.002],
  }, clouds, () => {
    const rng = createRng(29);
    const [kit, near, far, strips] = [new SceneKit(), new SceneKit(), new SceneKit(), []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.5, 0, -0.2], [15.45, 16.9, -0.16, -0.9]], [STONE[1], SHADE[0]]);
    // 平台下的懸空岩座，邊緣參差
    for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + rng() * 0.1; const [x, z] = polar(a, 17.6 + rng() * 2.2); kit.add(new THREE.IcosahedronGeometry(1.5 + rng() * 0.8, 0).scale(1.2, 0.8, 1), (p, n) => ROCK[n.y > 0.72 ? 2 : n.x - n.z > 0 ? 1 : 0], { matrix: at(x, -1.7 - rng() * 0.5, z, rng() * 6) }); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.1; const big = i % 2 === 0; pillar(kit, rng, a, big ? 21.6 : 20.6, big ? 6 : 2 + (i % 3), big ? 1.1 : 0.72); const [x, z] = polar(a, 21.4); if (big) kit.add(turned([[-4.5, 0.2], [-2.6, 1.9], [-0.9, 2.9], [-0.35, 2.7], [-0.3, 0.01]], 8), (p, n) => ROCK[n.y > 0.6 ? 2 : n.x > 0 ? 1 : 0], { matrix: at(x, 0, z) }); }
    for (let i = 0; i < 12; i++) {
      if (i % 2) continue;
      const a = (i / 12) * TAU + 0.42;
      const [x, z] = polar(a, 19.6);
      const h = 4.4 + (i % 3) * 0.7;
      kit.add(new THREE.CylinderGeometry(0.06, 0.11, h + 1.6, 6).translate(0, h / 2 - 0.8, 0), STONE, { matrix: at(x, 0, z) });
      kit.add(new THREE.OctahedronGeometry(0.22), GOLD, { matrix: at(x, h + 0.1, z) });
      strips.push({ x, y: h - 0.3, z, yaw: a + Math.PI / 2, length: 6.6, width: 0.85, color: 0x1f7f7c, stripe: 0x36ab9c }, { x, y: h - 1, z, yaw: a + Math.PI / 2, length: 4.4, width: 0.5, color: 0xe8b04a, stripe: 0xd98a38 });
    }
    for (let i = 0; i < 9; i++) island(near, rng, (i / 9) * TAU + rng() * 0.3, 29 + rng() * 5, 1.5 + ((i * 5) % 9) * 0.8, 0.5 + rng() * 0.4, i % 3 === 1 ? 2 : 0);
    for (let i = 0; i < 46; i++) { const [x, z] = polar(rng() * TAU, 25 + rng() * 14); near.add(new THREE.IcosahedronGeometry(0.25 + rng() * 0.6, 0).scale(1, 0.8, 1.3), ROCK, { matrix: at(x, -1 + rng() * 12, z, rng() * 6) }); }
    for (let i = 0; i < 9; i++) island(far, rng, (i / 9) * TAU + rng() * 0.3, 44 + rng() * 9, 2 + ((i * 4) % 9) * 1.4, 1.2 + rng() * 0.8, i % 2);
    const sea = terrain({
      inner: 15.5, outer: 62, rings: 10, height: (x, z, r) => -6 + Math.max(0, r - 24) * 0.11, haze: HAZE, fog: [45, 110], uniforms, code: BAND + TONES,
      body: 'float u=atan(vPos.x,vPos.z)/6.2831853; float w=band(u+time*.05,r*.10,8.,3.)*2.; float t=band(u+time*.09,r*.22+w,9.,9.)*.62+band(u+time*.14,r*.7+w,14.,22.)*.42; col=tones(t);',
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-wind', sheen: 'vec3(1.0, 0.96, 0.78)', haze: 'vec3(0.52, 0.68, 0.68)' }),
      sea, ...inkedMeshes(kit, { ink: 0x2c4a4c }), ...orbit(inkedMeshes(near, { ink: 0x2c4a4c, surface: { low: -4, high: 14, depth: 0.15 } }), time, -0.20),
      ...orbit(inkedMeshes(far, { outline: false, surface: { low: -4, high: 18, depth: 0.12 } }), time, -0.10),
      wall(time, 66, -14, 70, false), wall(time, 38, -5, 30, true), ribbons(strips, time, { lag: 2.6, droop: 0.1, wave: 0.36 }), skyDome(SKY, uniforms),
      motes({ count: 200, time, size: '64.', max: 20, move: 'float A=position.x*6.2831853-time*(.30+position.z*.5)*2.2, R=3.+position.z*19.; p=vec3(sin(A)*R,.5+position.y*8.+sin(time*1.2+position.x*40.)*.5,cos(A)*R);', look: 'float a=time*3.*(vSeed.x+.4)+vSeed.y*30.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y*=2.4+sin(a*.7); c=vec4(mix(vec3(.50,.80,.50),vec3(1.,1.,.94),step(.4,vSeed.y)),smoothstep(.42,.34,length(q))*.9);' }),
    ];
  });
}
