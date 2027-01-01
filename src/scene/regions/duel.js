import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { SceneKit, at, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, skyCode, skyDome, steps, tintedClouds } from './common.js';

/**
 * 真人對戰「天穹鬥技場」：夜裡坐滿觀眾的圓形鬥技場，十二面六元素旗、四座入場門。
 * 公平：所有造型轉半圈完全相同，雙方看到的背景一樣；地面與看台是中性色，不偏任何一種屬性。
 */
const STONE = tiers(0xc9c0ae, 0.045);
const SHADE = tiers(0x8b8479, 0.05);
const SEAT = tiers(0x5b5a60, 0.045);
const DARK = tiers(0x34353f, 0.04);
const GOLD = tiers(0xdca548, 0.07);
const LAMP = new THREE.Color(0xffe2a0);
/** 風、雷、水、火、土、物理 */
const ELEMENTS = [0x3fae86, 0x8a63cf, 0x3c86cf, 0xd6523a, 0xcf9436, 0xb9c0ca];
const HAZE = '.045,.060,.095';
const WALL = 18.9;
/** 看台第 i 階 */
const tier = (i) => ({ r: 20.2 + i * 1.5, y: 1.55 + i * 0.82 });
const TIERS = 8;

const SKY = skyCode({
  colors: ['.105,.125,.165', '.045,.070,.125', '.014,.028,.068', '.006,.012,.036'], haze: HAZE, lift: '1.7', cloud: 0.75,
  back: 'if(h>.05){ vec2 q=vec2(atan(d.x,d.z)*26.,d.y*48.); vec2 c=floor(q), f=fract(q)-.5; float k=fract(sin(dot(c,vec2(12.9,78.2)))*437.5); col+=vec3(1.,.94,.80)*smoothstep(.10,.02,length(f))*step(.86,k)*(.55+.45*sin(time*2.+k*60.)); }',
  // 對稱的探照燈光柱，慢慢左右掃
  front: 'float a=atan(d.x,d.z), beam=0.; for(int i=0;i<6;i++){ float s=(float(i)+.5)*1.0471976, e=a-s-sin(time*.35+float(i-(i/3)*3)*2.1)*d.y*.8; e=atan(sin(e),cos(e)); beam+=smoothstep(.035+d.y*.05,.0,abs(e)); } col+=vec3(.30,.26,.17)*beam*smoothstep(.95,.15,d.y)*smoothstep(0.,.1,d.y);',
});

const floorMap = () => floorTexture('#5a5754', ({ ctx, rng, edge, disc, ring, poly, line, inlay, slab, crack }) => {
  const tone = ['#beb59f', '#b2a995', '#c8bfa9', '#a89f8c'];
  const dark = ['#928b7b', '#8a8374', '#9b9484'];
  // 十二道光芒把地面分成等分，轉半圈完全相同
  const rings = [3.3, 5.0, 6.9, 8.8, 10.7, 12.9, 15.2];
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    const n = [12, 24, 24, 36, 36, 48][i];
    const pick = Array.from({ length: n / 2 }, () => Math.floor(rng() * 12));
    for (let k = 0; k < n; k++) {
      const [a0, a1] = [(k / n) * TAU + 0.035 / r0, ((k + 1) / n) * TAU - 0.035 / r0];
      const arc = (r, f, t) => Array.from({ length: 6 }, (_, j) => { const a = f + ((t - f) * j) / 5; return [Math.cos(a) * r, Math.sin(a) * r]; });
      const set = i === 2 ? dark : tone;
      slab([...arc(r0 + 0.035, a0, a1), ...arc(r1 - 0.035, a1, a0)], set[pick[k % (n / 2)] % set.length]);
      if (pick[k % (n / 2)] === 5) crack(Math.cos(a0 + 0.08) * (r0 + 0.5), Math.sin(a0 + 0.08) * (r0 + 0.5), 1.1, rng() * 6);
    }
  }
  for (const r of [6.9, 8.8]) inlay(r, 0.09, ['#cfa65a', '#6e5932']);
  for (let k = 0; k < 12; k++) {
    ctx.save();
    ctx.rotate((k / 12) * TAU);
    poly([[7.05, 0], [7.85, -0.34], [8.65, 0], [7.85, 0.34]], '#cfa65a'); poly([[7.3, 0], [7.85, -0.22], [8.4, 0], [7.85, 0.22]], '#5f5b57'); // 菱格
    line([[8.95, 0], [12.7, 0]], 0.1, '#6e5932'); line([[8.95, 0], [12.7, 0]], 0.05, '#cfa65a');
    ctx.restore();
  }
  ring(edge, 0.7, '#2c2c34'); ring(edge, 0.56, '#45444d'); inlay(edge - 0.31, 0.09, ['#d8b066', '#6e5932']); inlay(edge + 0.31, 0.09, ['#d8b066', '#6e5932']);
  for (let k = 0; k < 72; k++) { ctx.save(); ctx.rotate((k / 72) * TAU); poly([[edge - 0.14, 0], [edge, -0.2], [edge + 0.14, 0], [edge, 0.2]], k % 6 ? '#8f8a80' : '#d8b066'); ctx.restore(); }
  // 中央：十二芒星
  disc(0, 0, 3.3, '#2c2c34'); disc(0, 0, 3.14, '#c3baa4'); inlay(2.95, 0.09, ['#d8b066', '#6e5932']);
  for (const [count, reach, width, l, d] of [[12, 2.1, 0.2, '#8e887d', '#77726a'], [6, 2.75, 0.34, '#6a6660', '#4a474b']]) for (let k = 0; k < count; k++) { ctx.save(); ctx.rotate((k / count) * TAU + (count === 12 ? TAU / 24 : 0)); poly([[0, 0], [0.75, -width], [reach, 0]], l); poly([[0, 0], [0.75, width], [reach, 0]], d); ctx.restore(); }
  disc(0, 0, 0.62, '#2c2c34'); disc(0, 0, 0.52, '#d8b066'); disc(0, 0, 0.34, '#c3baa4');
});

/** 入場門：厚牆、拱門、深色門洞、雙翼金徽 */
function gate(kit, a) {
  const [x, z] = polar(a, WALL + 0.9);
  const base = at(x, -0.7, z, a + Math.PI);
  const put = (g, color, dx = 0, dy = 0, dz = 0) => kit.add(g, color, { matrix: base.clone().multiply(at(dx, dy, dz)) });
  const wall = new THREE.Shape();
  wall.moveTo(-3.5, 0); wall.lineTo(-3.5, 6.1); wall.lineTo(-2.6, 6.9); wall.lineTo(2.6, 6.9); wall.lineTo(3.5, 6.1); wall.lineTo(3.5, 0); wall.lineTo(1.8, 0); wall.lineTo(1.8, 2.9);
  for (let i = 1; i < 10; i++) wall.lineTo(Math.cos((i / 10) * Math.PI) * 1.8, 2.9 + Math.sin((i / 10) * Math.PI) * 1.7);
  wall.lineTo(-1.8, 2.9); wall.lineTo(-1.8, 0);
  put(new THREE.ExtrudeGeometry(wall, { depth: 1.7, bevelEnabled: false }), (p, n) => (n.z > 0.5 || n.y > 0.5 ? STONE[1] : SHADE[0]));
  const trim = [];
  for (let i = 0; i <= 12; i++) trim.push([Math.cos((i / 12) * Math.PI), Math.sin((i / 12) * Math.PI)]);
  const arch = new THREE.Shape([...trim.map(([c, s]) => new THREE.Vector2(c * 2.12, 2.9 + s * 2.02)), ...trim.reverse().map(([c, s]) => new THREE.Vector2(c * 1.78, 2.9 + s * 1.68))]);
  put(new THREE.ExtrudeGeometry(arch, { depth: 0.22, bevelEnabled: false }), GOLD, 0, 0, 1.68);
  put(box(3.8, 5, 0.1), DARK[0], 0, 2.3, 0.1);
  for (let i = -2; i <= 2; i++) put(box(0.13, 4.6, 0.13), DARK[2], i * 0.66, 2.3, 0.5); // 柵門
  for (const s of [-1, 1]) {
    put(turned([[0, 0.62], [0.5, 0.58], [0.55, 0.42], [5.3, 0.36], [5.4, 0.56], [5.8, 0.6], [5.82, 0.01]], 8), STONE, s * 2.75, 0, 2.0);
    put(turned([[5.0, 0.44], [5.25, 0.44], [5.26, 0.3]], 8), GOLD, s * 2.75, 0, 2.0);
    for (let k = 0; k < 4; k++) put(new THREE.ConeGeometry(0.16, 1.5 - k * 0.24, 4).rotateZ(-s * (0.75 + k * 0.28)).translate(s * (0.72 + k * 0.02), 0.25 - k * 0.19, 0), GOLD, 0, 5.75, 1.85);
  }
  put(new THREE.OctahedronGeometry(0.46).scale(1, 1.25, 0.5), GOLD, 0, 5.75, 1.9);
  put(box(7.5, 0.32, 2.1), GOLD[0], 0, 6.95, 0.85);
}

/** 旗塔：看台間的石塔，掛一面元素旗，頂端一盞燈 */
function pylon(kit, a, hue) {
  const [x, z] = polar(a, WALL + 0.5);
  const base = at(x, -0.7, z, a + Math.PI);
  const put = (g, color, dx = 0, dy = 0, dz = 0) => kit.add(g, color, { matrix: base.clone().multiply(at(dx, dy, dz)) });
  put(box(1.9, 0.7, 1.5), SHADE, 0, 0.35, 0);
  put(box(1.5, 6.2, 1.1), (p, n) => (n.z > 0.5 ? STONE[1] : SHADE[1]), 0, 3.3, 0);
  put(box(1.8, 0.24, 1.4), GOLD, 0, 6.45, 0);
  put(turned([[6.55, 0.34], [6.8, 0.5], [7.1, 0.56], [7.15, 0.3]], 8), GOLD);
  put(new THREE.OctahedronGeometry(0.46).scale(1, 1.3, 1), LAMP, 0, 7.5, 0);
  const cloth = new THREE.Shape([[-0.56, 0], [0.56, 0], [0.56, -3.6], [0, -4.25], [-0.56, -3.6]].map(([u, v]) => new THREE.Vector2(u, v)));
  const color = new THREE.Color(hue).multiplyScalar(0.72);
  put(new THREE.ExtrudeGeometry(cloth, { depth: 0.06, bevelEnabled: false }), color, 0, 5.95, 0.6);
  put(new THREE.OctahedronGeometry(0.3).scale(1, 1.5, 0.15), GOLD, 0, 4.4, 0.68);
  put(box(1.36, 0.1, 0.14), GOLD, 0, 5.95, 0.63);
}

/** 觀眾：頭與身體，坐姿高低不同，輪流起身歡呼。色調壓暗，不和場上角色搶眼 */
function crowd(time, rng, gates) {
  const kit = new SceneKit();
  kit.add(new THREE.CylinderGeometry(0.3, 0.2, 0.72, 5, 1, true).translate(0, 0.36, 0), new THREE.Color(1, 1, 1));
  for (const s of [-1, 1]) kit.add(new THREE.ConeGeometry(0.1, 0.62, 3, 1, true).rotateZ(-s * 0.5).translate(s * 0.42, 0.9, 0), new THREE.Color(1, 1, 1)); // 舉起的手
  kit.add(new THREE.OctahedronGeometry(0.25).translate(0, 0.96, 0), new THREE.Color(0, 0, 0));
  const { body } = kit.build();
  const half = [];
  for (let i = 0; i < TIERS; i++) {
    const { r, y } = tier(i);
    const n = Math.round((Math.PI * r) / 0.92);
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5 + (i % 2) * 0.5) / n) * Math.PI;
      if (rng() < 0.16 || gates.some(([g, w]) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < w / r)) continue;
      half.push([a, r + 0.15, y, 0.85 + rng() * 0.3, rng(), rng()]);
    }
  }
  const all = [...half, ...half.map(([a, ...rest]) => [a + Math.PI, ...rest])];
  const mesh = new THREE.InstancedMesh(body, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexColors: true,
    vertexShader: `uniform float time; attribute vec2 seed; varying vec3 vTone; void main(){ vec3 o=instanceMatrix[3].xyz; float wave=sin(atan(o.x,o.z)*4.-time*1.6)*.5+.5; float hop=abs(sin(time*(3.+seed.x*2.)+seed.y*6.3))*(.05+.24*smoothstep(.72,1.,wave)); vec3 p=position; if(abs(p.x)>.3&&seed.x>.45) p=vec3(p.x*.7,p.y*.45,p.z); vec4 w=instanceMatrix*vec4(p,1.); w.y+=hop;
      vec3 cloth=mix(vec3(.050,.055,.085),vec3(.170,.120,.085),seed.x); cloth=mix(cloth,vec3(.24,.19,.11),step(.86,seed.y)); cloth=mix(cloth,vec3(.17,.06,.055),step(seed.y,.10)); vec3 skin=mix(vec3(.34,.22,.14),vec3(.065,.045,.04),step(.0,position.y-.97)); float lit=.68+.42*step(.0,normal.y*.5-dot(normalize(o.xz),(mat3(instanceMatrix)*normal).xz)); vTone=mix(skin,cloth,color.r)*lit*(1.15-.06*(length(o.xz)-20.)); gl_Position=projectionMatrix*viewMatrix*modelMatrix*w; }`,
    fragmentShader: `varying vec3 vTone; void main(){ gl_FragColor=vec4(vTone,1.);
      #include <colorspace_fragment>
    }`,
  }), all.length);
  all.forEach(([a, r, y, s], i) => { const [x, z] = polar(a, r); mesh.setMatrixAt(i, at(x, y, z, a, s)); });
  body.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap(([, , , , u, v]) => [u, v])), 2));
  mesh.frustumCulled = false;
  return mesh;
}

export function buildDuel(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.075,.095,.14', '.15,.15,.17'], ['.035,.05,.085', '.07,.08,.11'], ['.014,.022,.05', '.03,.04,.07']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff3e0, 2.95], sky: [0xbcc4d6, 0x8a8078, 1.25], fog: [0x3a404e, 45, 150],
    barrier: [[0.95, 0.72, 0.3], [1, 0.95, 0.75]], warm: [0.005, 0.002, 0],
  }, clouds, () => {
    const rng = createRng(71);
    const [kit, back] = [new SceneKit(), new SceneKit()];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.5, 0, -0.2], [15.45, 16.7, -0.16, -0.72]], [STONE[1], SHADE[0]]);
    const gates = [0, 1, 2, 3].map((i) => (i / 4) * TAU);
    for (const a of gates) gate(kit, a);
    // 每兩座門之間三座旗塔；六種元素各兩面，正對面是同一種
    for (let i = 0; i < 12; i++) pylon(kit, (Math.floor(i / 3) / 4) * TAU + [0.42, 0.785, 1.15][i % 3], ELEMENTS[i % 6]);
    // 環形走道與看台：同一個旋轉體
    const profile = [[16.3, -0.7], [WALL, -0.7], [WALL, 1.25], [WALL - 0.12, 1.3], [WALL - 0.12, 1.55], [tier(0).r - 0.75, 1.55]];
    for (let i = 0; i < TIERS; i++) { const { r, y } = tier(i); if (i) profile.push([r - 0.75, y]); profile.push([r + 0.75, y]); }
    const top = tier(TIERS - 1);
    profile.push([top.r + 0.75, top.y + 1.2], [top.r + 2.6, top.y + 1.2]);
    const bowl = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 60);
    back.add(bowl, (p, n) => { const r = Math.hypot(p.x, p.z); if (r < WALL - 0.3) return DARK[2]; if (r < WALL + 0.05) return p.y > 1.25 ? GOLD[1] : SHADE[1]; return n.y > 0.5 ? SEAT[1] : SEAT[0]; });
    // 最上層的列柱與簷口，柱間透出暖光
    for (let i = 0; i < 36; i++) { const a = ((i + 0.5) / 36) * TAU; const [x, z] = polar(a, top.r + 1.9); back.add(new THREE.CylinderGeometry(0.36, 0.42, 4.2, 6, 1, true), STONE, { matrix: at(x, top.y + 3.3, z) }); back.add(new THREE.OctahedronGeometry(0.34), LAMP, { matrix: at(...((([u, v]) => [u, top.y + 4.5, v])(polar(a + TAU / 72, top.r + 1.9)))) }); }
    back.add(new THREE.LatheGeometry([[top.r + 3, 5.4], [top.r + 0.9, 5.4], [top.r + 0.7, 6.1], [top.r + 3.2, 6.9]].map(([r, y]) => new THREE.Vector2(r, top.y + y)).reverse(), 60), (p, n) => (n.y < -0.5 ? SHADE[0] : STONE[0]));
    return [
      regionFloor(arena, floorMap(), { key: 'floor-duel', sheen: 'vec3(1.0, 0.92, 0.76)', haze: 'vec3(0.42, 0.42, 0.46)' }),
      ...inkedMeshes(kit, { ink: 0x1c1c26, surface: { low: -1, high: 8, depth: 0.25 } }), ...inkedMeshes(back, { outline: false, side: THREE.DoubleSide, surface: { low: -2, high: 16, depth: 0.2 } }),
      crowd(time, rng, gates.map((a) => [a, 4.1])), skyDome(SKY, uniforms),
      motes({ count: 120, time, size: '54.', max: 18, move: 'p=vec3((position.x-.5)*44.+sin(time*.7+position.y*40.)*.8,mod(position.y*11.-time*(.45+position.z*.4),11.),(position.z-.5)*44.);', look: 'float a=time*3.*(vSeed.x+.4)+vSeed.y*30.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y*=2.+sin(a*.7)*1.2; c=vec4(mix(vec3(.95,.70,.28),vec3(1.,.97,.88),step(.5,vSeed.x)),step(max(abs(q.x),abs(q.y)),.30)*.85);' }),
    ];
  });
}
