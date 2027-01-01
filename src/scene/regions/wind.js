import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { LeafCards } from '../leafCards.js';
import { tree } from '../nature.js';
import { SceneKit, at, beam, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, ribbons, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 風之領域「風車原」：被風吹成一道道波浪的大草原、會轉的風車、彎向同一邊的風蝕石、長長的風帶 */
const STONE = tiers(0xe6dfc8, 0.045);
const SHADE = tiers(0xb9b596, 0.05);
const WOOD = tiers(0x8a5a3c, 0.05);
const ROOF = tiers(0xd9793f, 0.05);
const TEAL = tiers(0x2f9c8c, 0.05);
const LEAF = [0x2f7d45, 0x5aa84a, 0x9ccf55, 0xe4ee8a].map((h) => new THREE.Color(h));
const HAZE = '.80,.93,.84';
const hill = (x, z, r) => -0.3 + Math.max(0, r - 27) * 0.05 * (1 + Math.sin(x * 0.055 + 1) * Math.cos(z * 0.06)) + Math.max(0, r - 24) * 0.045 * Math.sin(x * 0.09 + z * 0.04) ** 2;

const SKY = skyCode({
  colors: ['.74,.93,.84', '.36,.78,.82', '.12,.50,.76', '.05,.26,.58'], haze: HAZE, lift: '2.3',
  // 高空被風拉長的卷雲
  back: `if(h>.03){ vec2 q=d.xz/(h+.22); float s=noise(vec2(q.x*.7+q.y*.5+time*.03,(q.y-q.x*.7)*3.4+noise(q*1.3)*1.6)); float t=noise(vec2(q.x*1.6+time*.05,(q.y-q.x*.7)*8.)); col=mix(col,vec3(.97,1.,.95),smoothstep(.56,.74,s*.72+t*.34)*smoothstep(.03,.14,h)*.85); }`,
});

export const vortexFloor = (grassy = true) => floorTexture('#8f9a80', ({ ctx, rng, edge, disc, ring, line, inlay, slab, crack }) => {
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
  // 石縫長出的草，越外面越多
  if (grassy) for (let i = 0; i < 620; i++) { const a = rng() * TAU; const r = 3.6 + Math.sqrt(rng()) * (FLOOR_RADIUS - 3.4); if (rng() > (r / FLOOR_RADIUS) ** 2.2) continue; const [x, y] = [Math.cos(a) * r, Math.sin(a) * r]; for (let k = 0; k < 5; k++) line([[x, y], [x + (rng() - 0.2) * 0.3, y + (rng() - 0.5) * 0.3]], 0.05, ['#7f9f52', '#96b560', '#6b8c4b'][k % 3]); }
  // 三道風紋由中央旋出
  for (let k = 0; k < 3; k++) for (const [w, color] of [[0.5, '#7d8070'], [0.38, '#a09c80'], [0.07, '#e9e4c8']]) line(Array.from({ length: 46 }, (_, i) => { const t = i / 45; const r = 2.4 + t * 8.6; const a = (k / 3) * TAU + t * 2.5; return [Math.cos(a) * r, Math.sin(a) * r]; }), w * 0.8, color);
  ring(edge, 0.62, '#2f6f68'); ring(edge, 0.5, '#479487'); inlay(edge - 0.28, 0.07, ['#eee6bd', '#8f8a5a']); inlay(edge + 0.28, 0.07, ['#eee6bd', '#8f8a5a']);
  for (let k = 0; k < 48; k++) { ctx.save(); ctx.rotate((k / 48) * TAU); ring(0.13, 0.045, '#eee6bd', edge, 0, -0.5, 3.8); ctx.restore(); }
  disc(0, 0, 2.35, '#7d8070'); disc(0, 0, 2.2, '#e3ddc4'); inlay(2.25, 0.08, ['#eee6bd', '#8f8a5a']);
  for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate((k / 6) * TAU); ctx.fillStyle = k % 2 ? '#a08a58' : '#77705a'; ctx.beginPath(); ctx.moveTo(0.3, 0); ctx.quadraticCurveTo(0.9, -0.75, 1.95, -0.25); ctx.quadraticCurveTo(1.2, -0.1, 0.3, 0.25); ctx.fill(); ctx.restore(); }
  disc(0, 0, 0.36, '#c49a4c');
});

/** 風車：塔身合併到石造物，葉片另外旋轉 */
function mill(kit, sails, x, y, z, yaw, s, speed) {
  const put = (g, color, dx = 0, dy = 0, dz = 0) => kit.add(g, color, { matrix: at(x, y, z, yaw, s).multiply(at(dx, dy, dz)) });
  put(turned([[-0.4, 1.75], [0.5, 1.7], [0.55, 1.5], [3.2, 1.2], [5.0, 1.0]], 8), STONE);
  put(turned([[0.48, 1.78], [0.72, 1.72], [0.74, 1.4]], 8), SHADE);
  put(turned([[3.1, 1.28], [3.35, 1.26], [3.36, 1.1]], 8), WOOD);
  put(turned([[4.9, 1.3], [5.1, 1.34], [6.5, 0.12], [6.9, 0.001]], 8), ROOF);
  put(box(0.7, 1.3, 0.2), WOOD, 0, 1.2, -1.45);
  put(box(0.5, 0.6, 0.2), TEAL, 0, 3.9, -1.08);
  put(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 6).rotateX(Math.PI / 2), WOOD, 0, 5.3, -1.2);
  sails.push({ m: at(x, y, z, yaw, s).multiply(at(0, 5.3, -1.75)), speed });
}

function sailMesh(list, time) {
  const kit = new SceneKit();
  for (let k = 0; k < 4; k++) {
    const turn = new THREE.Matrix4().makeRotationZ((k / 4) * TAU);
    const put = (g, color) => kit.add(g, color, { matrix: turn });
    put(box(0.13, 3.9, 0.1).translate(0, 1.95, 0), WOOD[0]);
    put(box(0.95, 2.9, 0.03).translate(0.55, 2.35, 0), (p) => (Math.floor(Math.hypot(p.x, p.y) * 1.1) % 3 === 0 ? TEAL[1] : new THREE.Color(0xfff6dc)));
    for (const y of [0.9, 1.87, 2.84, 3.8]) put(box(1.02, 0.07, 0.07).translate(0.55, y, 0), WOOD[1]);
    put(box(0.07, 2.95, 0.07).translate(1.04, 2.35, 0), WOOD[1]);
  }
  kit.add(new THREE.OctahedronGeometry(0.36), ROOF);
  const { body } = kit.build();
  const mesh = new THREE.InstancedMesh(body, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexColors: true,
    vertexShader: 'uniform float time; attribute vec2 spin; varying vec3 vTone; varying float vFar; void main(){ float a=time*spin.x+spin.y, c=cos(a), s=sin(a); vec3 p=vec3(c*position.x-s*position.y,s*position.x+c*position.y,position.z); vTone=color*(abs(normal.z)>.5?1.:.72); vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.); vFar=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 vTone; varying float vFar; void main(){ gl_FragColor=vec4(mix(vTone*.95,vec3(${HAZE}),smoothstep(40.,150.,vFar)*.8),1.);
      #include <colorspace_fragment>
    }`,
  }), list.length);
  list.forEach(({ m }, i) => mesh.setMatrixAt(i, m));
  body.setAttribute('spin', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(({ speed }, i) => [speed, i * 0.7])), 2));
  mesh.frustumCulled = false;
  return mesh;
}

/** 風蝕石的側影：粗底座，往上收細，頂端捲成一圈風 */
function windHorn() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.1, 0);
  shape.bezierCurveTo(-1.3, 2.2, -0.9, 4.6, 0.9, 5.2);
  shape.bezierCurveTo(2.3, 5.5, 3.0, 4.2, 2.2, 3.4);
  shape.bezierCurveTo(1.6, 2.9, 0.8, 3.4, 1.15, 4.05);
  shape.bezierCurveTo(1.5, 3.75, 1.9, 4.0, 1.6, 4.4);
  shape.bezierCurveTo(1.1, 4.8, 0.3, 4.2, 0.3, 3.2);
  shape.bezierCurveTo(0.2, 2.0, 0.7, 1.0, 1.2, 0);
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.5);
}

/** 草叢：五片葉子一叢，整片朝同一方向起伏 */
function grass(time, rng, count = 2000) {
  const [position, tip, index] = [[], [], []];
  for (let k = 0; k < 5; k++) { const a = k * 1.3; const [x, z] = [Math.cos(a) * 0.16, Math.sin(a) * 0.16]; const h = 0.55 + (k % 3) * 0.2; position.push(x - 0.055, 0, z, x + 0.055, 0, z, x + 0.1 * Math.cos(a), h, z + 0.1 * Math.sin(a)); tip.push(0, 0, 1); index.push(k * 3, k * 3 + 1, k * 3 + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(index);
  const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: { time },
    side: THREE.DoubleSide,
    vertexShader: 'uniform float time; attribute float tip; varying float vTip; varying float vGust; varying float vKind; void main(){ vec3 o=instanceMatrix[3].xyz; float gust=sin(o.x*.32+o.z*.18-time*2.1)*.5+.5; vec4 p=instanceMatrix*vec4(position,1.); p.x+=tip*(.22+gust*.5); p.y-=tip*gust*.14; vTip=tip; vGust=gust; vKind=fract(sin(o.x*12.9+o.z*78.2)*437.5); gl_Position=projectionMatrix*modelViewMatrix*p; }',
    fragmentShader: `varying float vTip; varying float vGust; varying float vKind; void main(){ vec3 c=mix(vec3(.16,.40,.16),mix(vec3(.46,.68,.22),vec3(.84,.92,.46),smoothstep(.5,.9,vGust)),vTip); if(vKind>.84&&vTip>.72) c=vKind>.95?vec3(1.,.62,.45):vKind>.90?vec3(1.,.86,.30):vec3(1.,1.,.94); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }), count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const r = 16.3 + rng() ** 1.6 * 20;
    const [x, z] = polar(rng() * TAU, r);
    mesh.setMatrixAt(i, m.copy(at(x, hill(x, z, r) - 0.05, z, rng() * TAU, 0.75 + rng() * 0.8)));
  }
  mesh.frustumCulled = false;
  return mesh;
}

export function buildWind(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.90,.98,.94', '1.,1.,.93'], ['.60,.84,.84', '.78,.92,.84'], ['.36,.66,.74', '.50,.76,.76']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff2cf, 3.05], sky: [0xbfe4f0, 0xa9b98a, 1.3], fog: [0xc9ecd6, 42, 165],
    barrier: [[0.45, 1, 0.75], [0.9, 1, 0.9]], warm: [0.004, 0.008, 0],
  }, clouds, () => {
    const rng = createRng(17);
    const [kit, sails, strips] = [new SceneKit(), [], []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.5, 0, -0.2], [15.45, 16.7, -0.16, -0.7]], [STONE[1], SHADE[0]]);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.12; const [x, z] = polar(a, 23.6); mill(kit, sails, x, -0.3, z, a, 1, 0.75 + i * 0.07); }
    // 風蝕石：彎向同一邊，八座高低不同
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.42 + (i % 2) * 0.1;
      const [r, h] = [20.3 + (i % 3) * 0.9, 3.6 + ((i * 3) % 5) * 0.65];
      const [x, z] = polar(a, r);
      kit.add(windHorn(), (p, n) => (n.y > 0.5 ? LEAF[2] : Math.abs(n.x * Math.sin(a) + n.z * Math.cos(a)) > 0.7 ? STONE[Math.floor(p.y * 1.3) % 2 ? 1 : 2] : SHADE[1]), { matrix: at(x, -0.5, z, a + Math.PI, [h / 5, h / 5, 1]) });
      kit.add(new THREE.IcosahedronGeometry(0.8, 0).scale(1.3, 0.6, 1), SHADE, { matrix: at(...[...polar(a - 0.06, r - 0.4)].flatMap((v, k) => (k ? [-0.35, v] : [v])), a) });
    }
    // 風帶旗桿
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * TAU + (i % 2) * 0.05;
      const [x, z] = polar(a, 19.7);
      const h = 4.2 + (i % 3) * 0.8;
      kit.add(new THREE.CylinderGeometry(0.05, 0.085, h + 0.4, 5).translate(0, h / 2 - 0.2, 0), WOOD, { matrix: at(x, -0.3, z) });
      kit.add(new THREE.OctahedronGeometry(0.17), 0xe9b64c, { matrix: at(x, h - 0.1, z) });
      for (const [dy, c, stripe, length] of [[0.35, 0xf6f1d6, 0x3aa594, 4.4], [0.95, 0xf0b04a, 0xe88a3c, 3.3]]) strips.push({ x, y: h - dy, z, yaw: Math.PI / 2, length, width: 0.52, color: c, stripe });
    }
    const leaves = new LeafCards();
    const far = new SceneKit();
    for (const [a, r, s] of [[0.5, 62, 2.2], [1.35, 54, 1.9], [2.2, 70, 2.6], [3.0, 58, 2], [3.9, 66, 2.3], [4.9, 56, 2], [5.7, 72, 2.6]]) { const [x, z] = polar(a, r); mill(far, sails, x, hill(x, z, r) - 0.5, z, a, s, 0.5); }
    for (let i = 0; i < 26; i++) { const [a, r] = [rng() * TAU, 34 + rng() * 48]; const [x, z] = polar(a, r); tree(far, [x, hill(x, z, r) - 0.2, z], 2 + rng() * 1.8, LEAF, rng, 0, leaves.addFar); }
    const ground = terrain({
      height: hill, haze: HAZE, fog: [70, 185], uniforms,
      // 風吹過草原的亮帶
      body: `float gust=sin(vPos.x*.32+vPos.z*.18-time*2.1)*.5+.5, n=noise(vPos.xz*.16), m=noise(vec2(vPos.x*.5-time*.9,vPos.z*1.7));
        col=mix(vec3(.20,.46,.18),vec3(.42,.66,.22),smoothstep(.35,.62,n)); col=mix(col,vec3(.66,.82,.34),smoothstep(.55,.95,gust*.6+m*.5)*.75);
        col=mix(col,vec3(.92,.84,.42),smoothstep(.66,.70,noise(vPos.xz*.09+7.))*.45); col*=mix(.82,1.06,smoothstep(.80,1.,up));`,
    });
    return [
      regionFloor(arena, vortexFloor(), { key: 'floor-wind', sheen: 'vec3(1.0, 0.95, 0.70)', haze: 'vec3(0.74, 0.86, 0.72)' }),
      ground, ...inkedMeshes(kit, { ink: 0x3b4636 }), ...inkedMeshes(far, { outline: false, surface: { low: 0, high: 9, depth: 0.15 } }),
      sailMesh(sails, time), grass(time, rng), ribbons(strips, time, { lag: 1.3, droop: 0.5 }), leaves.build(time, manager.scene.fog), skyDome(SKY, uniforms),
      motes({ count: 190, time, size: '60.', max: 20, move: 'p=vec3(mod(position.x*48.+time*(3.2+position.z*2.6),48.)-24.,.4+position.y*6.5+sin(time*1.3+position.x*40.)*.5,(position.z-.5)*46.);', look: 'float a=time*3.*(vSeed.x+.4)+vSeed.y*30.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y*=2.4+sin(a*.7); c=vec4(mix(vec3(.62,.82,.30),vec3(1.,1.,.90),step(.5,vSeed.y)),smoothstep(.42,.34,length(q))*.9);' }),
    ];
  });
}
