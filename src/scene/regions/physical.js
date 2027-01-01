import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { SceneKit, at, beam, box, tiers, turned } from '../sceneKit.js';
import { FLOOR_RADIUS, TAU, assemble, floorTexture, inkedMeshes, motes, polar, regionFloor, ribbons, skyCode, skyDome, steps, terrain, tintedClouds } from './common.js';

/** 物理領域「萬劍塚」：飄雪的古鬥技場遺跡，四把插在地上的巨劍，雪地上滿是歷代武者留下的兵器 */
const STEEL = tiers(0xb9c3cf, 0.07);
const IRON = tiers(0x5d6672, 0.055);
const STONE = tiers(0x9aa0a8, 0.05);
const DARK = tiers(0x6a707a, 0.05);
const SNOW = [0xc8d6e6, 0xe6eef6, 0xffffff].map((h) => new THREE.Color(h));
const LEATHER = tiers(0x6b3a30, 0.05);
const GOLD = tiers(0xc9a24e, 0.06);
const CRIMSON = 0xa82f33;
const HAZE = '.80,.86,.92';
const drift = (x, z, r) => -0.22 + Math.max(0, r - 20) * 0.022 * (1 + Math.sin(x * 0.16 + 2) * Math.cos(z * 0.13)) + (r > 46 ? (r - 46) * 0.07 : 0);

const SKY = skyCode({
  colors: ['.96,.86,.76', '.70,.78,.87', '.44,.57,.73', '.26,.38,.58'], haze: HAZE, lift: '1.5', cloud: 0.8,
  back: 'if(h>.05){ vec2 q=d.xz/(h+.3); float n=noise(q*1.6+time*.012)*.6+noise(q*4.1-time*.01)*.4; col=mix(col,vec3(.86,.90,.95),smoothstep(.44,.70,n)*.65); }',
});

const floorMap = () => floorTexture('#565b64', ({ ctx, rng, edge, disc, ring, poly, line, inlay, slab, crack }) => {
  const tone = ['#9a9da3', '#8e9198', '#a5a8ad', '#84878f'];
  // 鬥技場的長條石板：一圈一圈交錯，滿是刀痕
  const rings = [2.9, 4.5, 6.2, 7.9, 9.7, 11.4, 12.95, 15.2];
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    const n = Math.round((TAU * r0) / (i % 2 ? 2.9 : 2.0));
    for (let k = 0; k < n; k++) {
      const [a0, a1] = [((k + (i % 2) / 2) / n) * TAU + 0.035 / r0, ((k + 1 + (i % 2) / 2) / n) * TAU - 0.035 / r0];
      const arc = (r, f, t) => Array.from({ length: 4 }, (_, j) => { const a = f + ((t - f) * j) / 3; return [Math.cos(a) * r, Math.sin(a) * r]; });
      slab([...arc(r0 + 0.035, a0, a1), ...arc(r1 - 0.035, a1, a0)], tone[Math.floor(rng() * 4)]);
      if (rng() < 0.14) crack(Math.cos(a0) * (r0 + 0.5), Math.sin(a0) * (r0 + 0.5), 1.4, rng() * 6);
    }
  }
  for (let i = 0; i < 70; i++) { const a = rng() * TAU; const r = Math.sqrt(rng()) * 12.6; const [x, y, t, l] = [Math.cos(a) * r, Math.sin(a) * r, rng() * TAU, 0.4 + rng() * 1.1]; line([[x, y], [x + Math.cos(t) * l, y + Math.sin(t) * l]], 0.045, 'rgba(56,60,70,.55)'); line([[x + 0.03, y + 0.03], [x + Math.cos(t) * l + 0.03, y + Math.sin(t) * l + 0.03]], 0.02, 'rgba(240,244,250,.6)'); } // 刀痕
  ring(edge, 0.7, '#33363e'); ring(edge, 0.56, '#7d2f33'); inlay(edge - 0.3, 0.09, ['#c4ccd6', '#4a505a']); inlay(edge + 0.3, 0.09, ['#c4ccd6', '#4a505a']);
  for (let k = 0; k < 60; k++) { ctx.save(); ctx.rotate((k / 60) * TAU); ctx.translate(edge, 0); poly([[-0.15, -0.16], [0.02, -0.02], [-0.15, 0.12], [-0.02, 0.12], [0.16, -0.02], [-0.02, -0.16]], '#d9dfe6'); ctx.restore(); }
  // 外圈積雪
  for (let i = 0; i < 260; i++) { const a = rng() * TAU; const r = 14.9 - rng() ** 2 * 1.25; ctx.fillStyle = `rgba(232,240,248,${0.25 + rng() * 0.5})`; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 0.15 + rng() * 0.4, 0.3 + rng() * 0.8, a, 0, TAU); ctx.fill(); }
  // 中央：盾上交叉的雙劍
  disc(0, 0, 2.95, '#33363e'); disc(0, 0, 2.8, '#a9adb3'); inlay(2.85, 0.1, ['#c4ccd6', '#4a505a']); ring(2.3, 0.07, '#7d2f33');
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; disc(Math.cos(a) * 2.56, Math.sin(a) * 2.56, 0.09, '#5b616c'); }
  for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s * Math.PI / 4); poly([[-0.17, -1.35], [0, -1.95], [0.17, -1.35], [0.15, 0.95], [-0.15, 0.95]], '#4d535e'); poly([[0, -1.95], [0.17, -1.35], [0.15, 0.95], [0, 0.95]], '#737a86'); poly([[-0.55, 0.95], [0.55, 0.95], [0.48, 1.15], [-0.48, 1.15]], '#8a6a34'); poly([[-0.09, 1.15], [0.09, 1.15], [0.09, 1.75], [-0.09, 1.75]], '#5a342e'); disc(0, 1.85, 0.16, '#8a6a34'); ctx.restore(); }
});

const spin = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));
/** 菱形截面的劍身，尖端朝下 */
const blade = (w, h, d, tip = 0.14) => turned([[0, 0.001], [h * tip, 1], [h, 1]], 4).rotateY(0).scale(w / 2, 1, d / 2);

/** 插在地上的兵器：劍、斧、槍、巨劍輪流出現 */
function weapon(kit, m, kind) {
  const put = (g, color, x = 0, y = 0, z = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(x, y, z)) });
  const shine = (p, n) => (n.y > 0.7 ? SNOW[2] : STEEL[n.x - n.z > 0.1 ? 2 : 0]);
  if (kind === 2) { // 斧
    put(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 5).translate(0, 0.75, 0), LEATHER);
    for (const turn of [0, Math.PI]) kit.add(axeHead(), shine, { matrix: m.clone().multiply(at(0, 1.4, 0, turn)) });
  } else if (kind === 3) { // 槍
    put(new THREE.CylinderGeometry(0.045, 0.05, 2.5, 5).translate(0, 1.05, 0), LEATHER);
    put(new THREE.OctahedronGeometry(0.2).scale(0.8, 2.1, 0.35), shine, 0, 2.6, 0);
  } else { // 劍、巨劍
    const k = kind === 1 ? 1.5 : 1;
    put(blade(0.3 * k, 1.35 * k, 0.1, 0.1).translate(0, -0.35, 0), shine);
    put(box(0.72 * k, 0.11, 0.15), GOLD, 0, 1.03 * k - 0.05 * k, 0);
    put(new THREE.CylinderGeometry(0.05, 0.05, 0.42 * k, 5).translate(0, 0.2 * k, 0), LEATHER, 0, 1.05 * k, 0);
    put(new THREE.OctahedronGeometry(0.1), GOLD, 0, 1.55 * k, 0);
  }
}

/** 巨劍：高過城牆，像門柱一樣立在四方 */
function colossus(kit, yaw) {
  const [x, z] = polar(yaw, 21.6);
  const m = at(x, -0.5, z, yaw).multiply(spin(0.07, 0, yaw % 2 > 1 ? 0.07 : -0.05));
  const put = (g, color, px = 0, py = 0, pz = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(px, py, pz)) });
  put(blade(2.3, 6.6, 0.75, 0.05), (p, n) => STEEL[n.x * Math.cos(yaw) - n.z * Math.sin(yaw) > 0 ? 2 : 1]);
  put(box(0.34, 5.4, 0.5), IRON, 0, 3.7, 0); // 血槽
  put(box(4.6, 0.55, 0.95), IRON, 0, 6.75, 0);
  put(box(4.5, 0.14, 0.85), SNOW[2], 0, 7.08, 0);
  for (const s of [-1, 1]) { put(new THREE.OctahedronGeometry(0.62), GOLD, s * 2.45, 6.75, 0); put(new THREE.ConeGeometry(0.4, 1.3, 4), IRON, s * 1.75, 6.1, 0); }
  put(new THREE.OctahedronGeometry(0.6).scale(1, 1, 0.9), CRIMSON, 0, 6.75, 0.3);
  put(new THREE.CylinderGeometry(0.3, 0.34, 2.6, 8), LEATHER, 0, 8.4, 0);
  for (const y of [7.6, 8.4, 9.2]) put(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 8), GOLD, 0, y, 0);
  put(new THREE.OctahedronGeometry(0.68), GOLD, 0, 10.1, 0);
  put(new THREE.DodecahedronGeometry(1.7, 0).scale(1.3, 0.42, 1), SNOW[1], 0, 0.45, 0); // 劍腳的雪堆
}

/** 拱：上緣平、下緣半圓 */
function arch(w, h) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - 0.1, h);
  shape.lineTo(-w / 2 - 0.1, 0);
  for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI; shape.lineTo(-Math.cos(t) * (w / 2 - 0.05), Math.sin(t) * (h - 0.35)); }
  shape.lineTo(w / 2 + 0.1, 0);
  shape.lineTo(w / 2 + 0.1, h);
  return new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75);
}

/** 斧刃：單片弧刃 */
function axeHead() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.17);
  shape.lineTo(0.3, -0.24);
  shape.quadraticCurveTo(0.5, -0.42, 0.62, -0.5);
  shape.quadraticCurveTo(0.86, 0, 0.62, 0.5);
  shape.quadraticCurveTo(0.5, 0.42, 0.3, 0.24);
  shape.lineTo(0, 0.17);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.05);
}

/** 殘破的鬥技場拱廊：兩層，缺口高低不一 */
function arcade(kit, rng) {
  const n = 44;
  const R = 37;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const tall = Math.sin(a * 3 + 0.8) + Math.sin(a * 7 + 2) * 0.5;
    const floors = tall > 0.15 ? 2 : tall > -0.95 ? 1 : 0;
    const w = (TAU * R) / n;
    const put = (g, color, x, y, z = 0) => kit.add(g, color, { matrix: at(...((p) => [p[0], 0, p[1]])(polar(a, R)), a).multiply(at(x, y, z)) });
    put(box(1.5, floors ? 4.6 : 1 + rng() * 2.4, 2), STONE, 0, floors ? 1.8 : 0.3);
    for (let f = 0; f < floors; f++) {
      const y = f * 5.1;
      if (f) put(box(1.3, 4.2, 1.8), STONE, 0, y + 1.8);
      put(arch(w - 1.3, 2.1), (p, m2) => STONE[m2.y < -0.2 ? 0 : 1], w / 2, y + 2.5);
      put(box(w + 0.1, 0.55, 2.3), DARK, w / 2, y + 4.75);
      put(box(w, 0.2, 2.1), SNOW[2], w / 2, y + 5.1);
    }
  }
}

export function buildPhysical(manager, glow) {
  const { arena, renderer } = manager;
  const { time } = arena;
  const clouds = tintedClouds(renderer, [['.90,.93,.97', '1.,.95,.90'], ['.66,.73,.82', '.84,.82,.84'], ['.46,.55,.68', '.60,.64,.74']]);
  const uniforms = { time, clouds: { value: clouds.texture } };
  return assemble(manager, glow, {
    sun: [0xfff0e0, 2.9], sky: [0xbccbe8, 0xa4aabc, 1.35], fog: [0xc3d0de, 36, 150],
    barrier: [[0.95, 0.36, 0.32], [1, 0.92, 0.9]], warm: [0.004, 0.004, 0.006],
  }, clouds, () => {
    const rng = createRng(131);
    const [kit, far, strips] = [new SceneKit(), new SceneKit(), []];
    steps(kit, [[FLOOR_RADIUS - 0.05, 15.4, 0, -0.35], [15.35, 16.5, -0.12, -0.6]], [SNOW[1], DARK[1]], 48);
    for (let i = 0; i < 4; i++) colossus(kit, (i / 4) * TAU);
    // 劍塚：近處矮、遠處密，全部略為歪斜
    for (let i = 0; i < 96; i++) {
      const r = i < 30 ? 17.2 + rng() * 2 : 19.5 + rng() * 13;
      const [x, z] = polar(i < 30 ? ((i + rng() * 0.6) / 30) * TAU : rng() * TAU, r);
      const s = r < 19.3 ? 0.72 + rng() * 0.2 : 1.1 + rng() * 0.9;
      weapon(kit, at(x, drift(x, z, r) + 0.05, z, rng() * TAU, s).multiply(spin((rng() - 0.5) * 0.55, 0, (rng() - 0.5) * 0.55)), i % 7 === 3 ? 2 : i % 7 === 5 ? 3 : i % 3 === 1 ? 1 : 0);
    }
    // 戰旗
    for (let i = 0; i < 8; i++) {
      const a = ((Math.floor(i / 2) + (i % 2 ? 0.68 : 0.32)) / 4) * TAU;
      const [x, z] = polar(a, 20.4);
      const h = 5.6 + (i % 2) * 0.9;
      kit.add(new THREE.CylinderGeometry(0.07, 0.11, h + 0.6, 6).translate(0, h / 2 - 0.3, 0), LEATHER, { matrix: at(x, 0, z) });
      kit.add(new THREE.OctahedronGeometry(0.24).scale(0.8, 1.9, 0.8), STEEL, { matrix: at(x, h + 0.3, z) });
      strips.push({ x, y: h - 0.75, z, yaw: a + Math.PI / 2 + (i % 2 ? 0.25 : -0.25), length: 3.1, width: 1.35, color: CRIMSON, stripe: 0x7c2029 });
    }
    for (let i = 0; i < 26; i++) { const [x, z] = polar(rng() * TAU, 19 + rng() * 14); kit.add(new THREE.IcosahedronGeometry(0.7 + rng() * 0.9, 1).scale(1.5, 0.4, 1.1), (p, n) => SNOW[n.y > 0.5 ? 2 : n.x > 0 ? 1 : 0], { matrix: at(x, drift(x, z, 20) - 0.05, z, rng() * 6) }); }
    arcade(far, rng);
    // 雪山
    for (const [a, r, h, w] of [[0.25, 100, 30, 34], [0.8, 112, 38, 40], [1.5, 98, 27, 32], [2.15, 110, 36, 40], [2.8, 100, 29, 34], [3.5, 112, 40, 42], [4.2, 98, 28, 34], [4.85, 110, 35, 38], [5.55, 100, 31, 36]]) {
      const [x, z] = polar(a, r);
      const g = turned([[0, 1], [h * 0.3, 0.66], [h * 0.62, 0.33], [h * 0.84, 0.13], [h, 0.001]], 11);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const q = Math.atan2(p.getX(i), p.getZ(i)); const k = w * (1 + 0.2 * Math.sin(q * 3 + a * 5) + 0.14 * Math.sin(q * 5 + p.getY(i) * 0.16)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      far.add(g, (c, n) => (c.y > h * (0.42 + 0.14 * Math.sin(c.x * 0.5)) ? SNOW[n.x - n.z > 0 ? 2 : 0] : IRON[n.x - n.z > 0 ? 2 : 1]), { matrix: at(x, -2, z) });
    }
    const ground = terrain({
      height: drift, haze: HAZE, fog: [45, 150], uniforms,
      body: `float n=noise(vPos.xz*.22)*.65+noise(vPos.xz*.8)*.35; col=mix(vec3(.66,.76,.88),vec3(.93,.96,1.),smoothstep(.36,.60,n)); col=mix(col,vec3(1.),smoothstep(.62,.72,n)); float w=noise(vec2(vPos.x*.5-time*1.1,vPos.z*2.4)); col=mix(col,vec3(1.),smoothstep(.68,.8,w)*.5); col*=mix(.88,1.,smoothstep(.88,1.,up)); col=mix(col,vec3(.50,.60,.76),smoothstep(3.4,.6,abs(r-36.6))*.7);`,
    });
    return [
      regionFloor(arena, floorMap(), { key: 'floor-physical', sheen: 'vec3(0.95, 0.93, 0.92)', haze: 'vec3(0.74, 0.79, 0.85)' }),
      ground, ...inkedMeshes(kit, { ink: 0x262b36 }), ...inkedMeshes(far, { outline: false, surface: { low: -2, high: 10, depth: 0.2 } }), ribbons(strips, time, { lag: 0.9, droop: 1.1, wave: 0.3 }), skyDome(SKY, uniforms),
      motes({ count: 420, time, size: '48.', max: 11, move: 'p=vec3(mod(position.x*46.+time*(.9+position.z*.6),46.)-23.,10.-mod(position.y*11.+time*(.9+position.x*.7),11.)-.5,(position.z-.5)*46.); p.x+=sin(time*.9+position.y*40.)*.5; p.z+=cos(time*.7+position.x*40.)*.5;', look: 'c=vec4(1.,1.,1.,smoothstep(.48,.20,length(q))*.85);' }),
    ];
  });
}
