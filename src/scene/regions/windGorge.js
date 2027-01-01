import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { SceneKit, at, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, ribbons, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 風之領域「裂風峽」：狂風往同一邊颳的峽谷。岩壁被削成一排排刀刃，破戰旗拉成直線，塵沙與風刃貼地飛過 */
const STONE = tiers(0xc4cbbd, 0.045);
const SHADE = tiers(0x7f8f88, 0.05);
const ROCK = [0x2b4c56, 0x42696f, 0x628b8c, 0x93b5ac, 0xd5dfc4].map((h) => new THREE.Color(h));
const WOOD = tiers(0x4e3b38, 0.05);
const GOLD = tiers(0xd9a440, 0.06);
const HAZE = '.14,.30,.30';
/** 風向固定為 +x；岩石、旗子、塵沙都順著它 */
const WIND = Math.PI / 2;
const ground = (x, z, r) => -0.45 + Math.max(0, r - 24) * 0.05 + Math.sin(z * 0.42 + Math.sin(x * 0.1)) * 0.3 * Math.min(1, Math.max(0, r - 17) / 5);

const SKY = skyCode({
  colors: ['.66,.74,.34', '.10,.27,.28', '.022,.085,.13', '.01,.035,.07'], haze: HAZE, lift: '2.0', cloud: 0.8,
  // 被撕成長條、快速飛過的烏雲
  front: 'if(h>.02){ vec2 q=d.xz/(h+.16); float s=noise(vec2(q.x*.34-time*.34,q.y*1.9+noise(q*.6-time*.2)*1.4)), t=noise(vec2(q.x*.9-time*.7,q.y*4.6)); float k=s*.7+t*.36; float show=smoothstep(.02,.12,h); col=mix(col,vec3(.010,.042,.070),smoothstep(.48,.54,k)*show*.9); col=mix(col,vec3(.40,.58,.42),smoothstep(.64,.67,k)*show*.7); }',
});

const floorMap = () => floorTexture('#5f6a68', ({ ctx, rng, edge, disc, ring, line, inlay, slab, crack }) => {
  const stone = ['#c3c5bb', '#b4b7ae', '#cfd0c5', '#a7aba3'];
  // 順著風向錯開的長石板
  for (let y = -15, row = 0; y < 15; row++) {
    const h = 1.5 + (row % 3) * 0.35;
    for (let x = -16 - rng() * 2; x < 16;) {
      const w = 2.6 + rng() * 2.4;
      const s = 0.55;
      slab([[x + 0.04 + s, y + 0.04], [x + w - 0.04 + s, y + 0.04], [x + w - 0.04, y + h - 0.04], [x + 0.04, y + h - 0.04]], stone[Math.floor(rng() * 4)]);
      if (rng() < 0.16) crack(x + w * 0.4, y + h * 0.3, 1.3, rng() * 6);
      x += w;
    }
    y += h;
  }
  // 風沙刮出的長痕
  for (let i = 0; i < 260; i++) { const [x, y, l] = [(rng() - 0.6) * 30, (rng() - 0.5) * 30, 0.8 + rng() * 3.4]; line([[x, y], [x + l * 0.5, y + 0.05], [x + l, y]], 0.03 + rng() * 0.05, ['rgba(74,84,84,.35)', 'rgba(240,238,222,.45)'][i % 2]); }
  ring(edge, 0.66, '#26444c'); ring(edge, 0.52, '#3d666c'); inlay(edge - 0.3, 0.07, ['#e6e2c6', '#7c7a5c']); inlay(edge + 0.3, 0.07, ['#e6e2c6', '#7c7a5c']);
  for (let k = 0; k < 40; k++) { ctx.save(); ctx.rotate((k / 40) * TAU); ctx.fillStyle = '#e6e2c6'; ctx.beginPath(); ctx.moveTo(edge - 0.2, -0.5); ctx.quadraticCurveTo(edge + 0.22, 0, edge - 0.02, 0.62); ctx.quadraticCurveTo(edge + 0.05, 0.05, edge - 0.2, -0.5); ctx.fill(); ctx.restore(); }
  // 中央：三道刀刃般的風痕
  disc(0, 0, 2.9, '#5a6664'); disc(0, 0, 2.74, '#d8d8ca'); inlay(2.45, 0.08, ['#c9a04c', '#77623a']);
  for (let k = 0; k < 3; k++) { ctx.save(); ctx.rotate((k / 3) * TAU); ctx.fillStyle = '#4f5f60'; ctx.beginPath(); ctx.moveTo(0.25, -0.2); ctx.bezierCurveTo(1.2, -1.5, 2.3, -0.9, 2.2, 0.5); ctx.bezierCurveTo(1.9, -0.5, 1.2, -0.7, 0.25, 0.25); ctx.fill(); ctx.restore(); }
  disc(0, 0, 0.3, '#c9a04c');
});

/** 風蝕刀岩：迎風面飽滿、背風面內凹，尖端往下風處彎 */
function blade(depth = 1.5) {
  const s = new THREE.Shape();
  s.moveTo(-1.9, -1);
  s.bezierCurveTo(-1.7, 2.4, -0.9, 5.2, 3.3, 7.4);
  s.bezierCurveTo(1.6, 5.4, 1.15, 4.4, 1.05, 3.5);
  s.lineTo(1.75, 3.35);
  s.bezierCurveTo(1.0, 2.4, 0.95, 1.6, 1.1, 0.95);
  s.lineTo(1.9, 0.75);
  s.lineTo(1.7, -1);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.42, bevelSize: 0.22, bevelOffset: -0.22, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -depth / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.15 - Math.max(0, p.getY(i)) * 0.115)); // 越高越薄
  return g;
}
const strata = (p, n) => {
  if (n.y > 0.55) return ROCK[4];
  const band = Math.sin(p.y * 1.5 - p.x * 0.35 + Math.sin(p.z * 0.3)) > 0.35 ? 1 : 0;
  return ROCK[(n.x < -0.35 ? 2 : Math.abs(n.z) > 0.55 ? 1 : 0) + band];
};

/** 斷掉的戰旗：桿子被吹歪，旗面拉成直線 */
function banner(kit, strips, x, z, h, [color, stripe]) {
  const lean = (y) => x + (y / h) ** 2 * 1.1;
  for (let i = 0; i < 5; i++) {
    const [y0, y1] = [(h * i) / 5 - (i ? 0 : 0.8), (h * (i + 1)) / 5];
    const length = Math.hypot(lean(y1) - lean(Math.max(0, y0)), y1 - y0);
    kit.add(new THREE.CylinderGeometry(0.075, 0.09, length + 0.05, 5).rotateZ(-Math.atan2(lean(y1) - lean(Math.max(0, y0)), y1 - y0)), WOOD, { matrix: at((lean(Math.max(0, y0)) + lean(y1)) / 2, (y0 + y1) / 2 - 0.3, z) });
  }
  kit.add(new THREE.ConeGeometry(0.17, 0.75, 5).rotateZ(-0.4), GOLD, { matrix: at(lean(h) + 0.1, h, z) });
  strips.push({ x: lean(h * 0.93), y: h * 0.93 - 0.55, z, yaw: WIND, length: 5.6, width: 0.95, color, stripe }, { x: lean(h * 0.72), y: h * 0.72 - 0.6, z, yaw: WIND, length: 3.7, width: 0.55, color: 0xe9e4cb, stripe: 0xb9b79c });
}

/** 看得見的風：一道道細長的弧線高速掠過場外 */
export function gale(time, { count = 110, speed = 26, curl = 0 } = {}) {
  const rng = createRng(8);
  const g = new THREE.PlaneGeometry(1, 1, 16, 1).translate(0.5, 0, 0);
  const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `uniform float time; attribute vec4 seed; varying float vAlong; varying float vShow; void main(){ float l=6.+seed.w*11.; float x=mod(seed.x*110.+time*${speed.toFixed(1)}*(.7+seed.w*.6),110.)-55.; vec3 p=vec3(x+position.x*l,0.,(seed.z-.5)*84.); float t=position.x; p.y=.6+seed.y*seed.y*13.+sin(t*4.+seed.w*9.+time*1.5)*.45+${curl.toFixed(2)}*pow(t,3.)*2.; p.y+=position.y*(.07+.22*seed.w)*sin(t*3.14159); vAlong=t; float r=length(p.xz); vShow=smoothstep(17.5,22.,r)*smoothstep(55.,40.,abs(x)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying float vAlong; varying float vShow; void main(){ float a=vShow*smoothstep(0.,.4,vAlong)*.85; if(a<.03) discard; gl_FragColor=vec4(.95,1.,.90,a);
      #include <colorspace_fragment>
    }`,
  }), count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => rng()), 4));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

export function buildGorge(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.13,.27,.29', '.55,.64,.36'], ['.045,.13,.16', '.12,.25,.25'], ['.012,.05,.08', '.03,.09,.12']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff3cc, 3.0], sky: [0xa4cccc, 0x7c8c84, 1.3], fog: [0x54807f, 40, 130],
    barrier: [[0.35, 1, 0.75], [0.85, 1, 0.85]], warm: [0.002, 0.008, 0.002],
  }, clouds, () => {
    const rng = createRng(53);
    const [kit, far, strips] = [new SceneKit(), new SceneKit(), []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.5, 0, -0.2], [15.45, 16.7, -0.16, -0.8]], [STONE[1], SHADE[0]]);
    // 近處的刀岩，三座一叢，全部往下風處彎
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.28;
      for (const [da, r, s] of [[0, 22.6, 1], [0.13, 21.2, 0.62], [-0.12, 23.6, 0.74]]) {
        const [x, z] = polar(a + da, r + (i % 2) * 0.8);
        kit.add(blade(1.9), strata, { matrix: at(x - 0.5, -0.4, z, (rng() - 0.5) * 0.5, s * (0.85 + ((i * 3) % 4) * 0.1)) });
      }
    }
    for (let i = 0; i < 40; i++) { const [x, z] = polar((i / 40) * TAU + rng() * 0.12, 18.4 + rng() * 5); const s = 0.3 + rng() * 0.6; kit.add(new THREE.IcosahedronGeometry(s, 0).scale(1.7, 0.7, 1), (p, n) => ROCK[n.y > 0.5 ? 3 : n.x < 0 ? 2 : 1], { matrix: at(x, -0.35, z, (rng() - 0.5) * 0.6) }); }
    const cloth = [[0x1f6f72, 0x2f9a8c], [0xe2dcc0, 0xb5b394], [0xb8852c, 0xe0b04a]];
    for (let i = 0; i < 10; i++) { const [x, z] = polar((i / 10) * TAU + 0.02, 19.3); banner(kit, strips, x, z, 5.4 + (i % 3) * 0.9, cloth[i % 3]); }
    // 倒塌的石柱
    for (let i = 0; i < 6; i++) { const [x, z] = polar((i / 6) * TAU + 0.5, 19.6); const h = 1.6 + (i % 3) * 1.3; kit.add(turned([[-0.5, 0.75], [0.2, 0.72], [0.25, 0.5], [h, 0.44], [h + 0.3, 0.2]], 8), STONE, { matrix: at(x, -0.1, z) }); if (i % 2) kit.add(new THREE.CylinderGeometry(0.46, 0.46, 2.3, 8).rotateZ(Math.PI / 2 - 0.1), STONE, { matrix: at(x + 1.9, 0, z + 0.4, 0.3) }); }
    // 遠處的峽壁：高低錯落的大刀岩，中間留出透光的風口
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + rng() * 0.16; const [x, z] = polar(a, 35 + ring * 20 + rng() * 9); far.add(blade(3.4), strata, { matrix: at(x - 3, -1, z, (rng() - 0.5) * 0.7, (1.3 + rng() * 1.1) * (1 + ring * 0.55)) }); }
    const land = terrain({
      height: ground, haze: HAZE, fog: [38, 120], uniforms,
      // 貼著地面飛過的塵沙
      body: 'float n=noise(vec2(vPos.x*.10,vPos.z*.8)), s=noise(vec2(vPos.x*.13-time*1.9,vPos.z*1.5+noise(vPos.xz*.2)*1.5)), q=noise(vec2(vPos.x*.3-time*3.6,vPos.z*3.4)); col=mix(vec3(.030,.085,.10),vec3(.085,.19,.19),smoothstep(.40,.56,n)); col=mix(col,vec3(.26,.42,.36),smoothstep(.52,.58,s)*.75); col=mix(col,vec3(.74,.84,.58),smoothstep(.62,.67,s*.6+q*.42)*.85);',
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-gorge', sheen: 'vec3(1.0, 0.95, 0.74)', haze: 'vec3(0.60, 0.74, 0.68)' }),
      land, ...inkedMeshes(kit, { ink: 0x16303a }), ...inkedMeshes(far, { outline: false, surface: { low: -2, high: 16, depth: 0.25 } }),
      gale(time), ribbons(strips, time, { lag: 2.6, droop: 0.1, wave: 0.3 }), skyDome(SKY, uniforms),
      motes({ count: 220, time, size: '60.', max: 20, move: 'p=vec3(mod(position.x*50.+time*(11.+position.z*9.),50.)-25.,.2+position.y*position.y*7.+sin(time*3.+position.x*40.)*.3,(position.z-.5)*46.);', look: 'float a=time*9.*(vSeed.x+.4)+vSeed.y*30.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y*=2.2+sin(a*.7); c=vec4(mix(vec3(.20,.42,.38),vec3(.95,1.,.86),step(.35,vSeed.y)),smoothstep(.40,.32,length(q))*.9);' }),
    ];
  });
}
