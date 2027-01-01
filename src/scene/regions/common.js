import * as THREE from 'three';
import { INK, createOutlineMaterial, createToonMaterial } from '../../models/toonMaterials.js';
import { createRng } from '../../core/math.js';
import { CLOUD_BASE, CLOUD_TOP, NOISE, bakeClouds } from '../Arena.js';
import { paintFloor, paintSurface, softClouds } from '../richLook.js';
import { ARENA } from '../../config/gameConfig.js';

/** 合併好的零件 → 有手繪質感的網格，加上描邊（可省略） */
export function inkedMeshes(kit, { ink = 0x2c3a52, outline = true, side = THREE.FrontSide, surface } = {}) {
  const { body, shell } = kit.build();
  const material = createToonMaterial({ shading: 'scene', rimStrength: 0, side });
  paintSurface(material, surface);
  const meshes = [new THREE.Mesh(body, material)];
  if (outline) meshes.push(new THREE.Mesh(shell, createOutlineMaterial(ink, INK.scene)));
  for (const m of meshes) m.matrixAutoUpdate = false;
  return meshes;
}

/** 換上這一區的光線、霧、界線與調色，leave 時還原成神殿的 */
export function createMood({ lighting: { sun, sky }, scene: { fog }, arena: { barrier } }, glow, mood) {
  const warm = glow.final.uniforms.warm.value;
  const read = () => ({ sun: [sun.color.getHex(), sun.intensity], sky: [sky.color.getHex(), sky.groundColor.getHex(), sky.intensity], fog: [fog.color.getHex(), fog.near, fog.far], barrier: [barrier.glowLow.value.toArray(), barrier.glowHigh.value.toArray()], warm: warm.toArray() });
  const apply = (m) => {
    sun.color.set(m.sun[0]);
    sun.intensity = m.sun[1];
    sky.color.set(m.sky[0]);
    sky.groundColor.set(m.sky[1]);
    sky.intensity = m.sky[2];
    fog.color.set(m.fog[0]);
    [, fog.near, fog.far] = m.fog;
    barrier.glowLow.value.fromArray(m.barrier[0]);
    barrier.glowHigh.value.fromArray(m.barrier[1]);
    warm.fromArray(m.warm);
  };
  let before = null;
  return { enter() { before = read(); apply(mood); }, leave() { if (before) apply(before); before = null; } };
}

/** 釋放整組物件的顯示卡資源 */
export function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (!o.material) return;
    o.material.map?.dispose();
    for (const { value } of Object.values(o.material.uniforms ?? {})) if (value?.isTexture) value.dispose();
    o.material.dispose();
  });
  group.removeFromParent();
}

export const TAU = Math.PI * 2;
/** 地面半徑：界線外再留一小圈 */
export const FLOOR_RADIUS = 14.7;
export const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];

/** 積雲換色：colors 為亮、中、暗三組，各有背光與向光兩色（GLSL 的 r,g,b） */
export function tintedClouds(renderer, [hi, mid, lo]) {
  return bakeClouds(renderer, (shader) => {
    let out = softClouds(shader);
    for (const [from, to] of [['mix(vec3(.93,.68,.68),vec3(1.,.86,.62),lit)', hi], ['mix(vec3(.66,.43,.56),vec3(.95,.56,.42),lit)', mid], ['mix(vec3(.40,.30,.54),vec3(.66,.36,.42),lit)', lo]]) {
      if (!out.includes(from)) throw new Error('Region scene: cloud colors changed');
      out = out.replace(from, `mix(vec3(${to[0]}),vec3(${to[1]}),lit)`);
    }
    return out;
  });
}

/**
 * 天空函式 skyAt(方向, 柔化)。colors 由地平線到天頂四色；back 畫在雲後面、front 畫在雲前面，可用的變數為 d、h、col。
 * lift 越大，雲壓得越低。
 */
export const skyCode = ({ colors: [low, mid, high, top], haze, lift = '1.7', cloud = 0.9, back = '', front = '' }) => `uniform sampler2D clouds; uniform float time;
  vec3 skyAt(vec3 d, float soft){
    float h=max(d.y,0.);
    vec3 col=mix(vec3(${low}),vec3(${mid}),smoothstep(0.,.18,h)); col=mix(col,vec3(${high}),smoothstep(.16,.55,h)); col=mix(col,vec3(${top}),smoothstep(.5,1.,h));
    ${back}
    float v=(d.y*(${lift})-(${CLOUD_BASE}))/(${CLOUD_TOP}-(${CLOUD_BASE}));
    if(v<1.){ vec4 c=textureLod(clouds,vec2(atan(d.x,d.z)/6.2831853+time*.00012,max(v,.16)),soft*8.); col=mix(col,c.rgb/max(c.a,.001),c.a*${cloud.toFixed(2)}); }
    ${front}
    return mix(col,vec3(${haze}),smoothstep(.05,-.01,d.y)*.6);
  }`;

const SHOW = `
      #include <colorspace_fragment>`;

export function skyDome(sky, uniforms) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vDir; ${NOISE} ${sky} void main(){ gl_FragColor=vec4(skyAt(normalize(vDir),0.),1.);${SHOW}
    }`,
  }));
  dome.renderOrder = 2;
  return dome;
}

/** 場地地面：貼圖加上手繪質感；paint 的欄位見 richLook 的 paintFloor */
export function regionFloor(arena, texture, paint) {
  const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_RADIUS, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: texture }));
  floor.receiveShadow = true;
  paintFloor(floor.material, arena, paint);
  return floor;
}

/** 在畫布上畫地面。draw 收到以公尺為單位的工具 */
export function floorTexture(base, draw, size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const u = size / 2 / FLOOR_RADIUS;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.scale(u, u);
  ctx.lineJoin = ctx.lineCap = 'round';
  const path = (points, close = true) => { ctx.beginPath(); points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); if (close) ctx.closePath(); };
  const tool = {
    ctx, rng: createRng(23), edge: ARENA.radius + 0.31,
    disc(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); },
    ring(r, w, color, x = 0, y = 0, a0 = 0, a1 = TAU) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); },
    poly(points, color) { ctx.fillStyle = color; path(points); ctx.fill(); },
    line(points, w, color, close = false) { ctx.strokeStyle = color; ctx.lineWidth = w; path(points, close); ctx.stroke(); },
    /** 有厚度的金屬線 */
    inlay(r, w, [light, dark]) { tool.ring(r, w + 0.06, dark); tool.ring(r, w, light); },
    /** 一塊石板：下緣暗、上緣亮 */
    slab(points, color) {
      tool.poly(points, color);
      const [cx, cy] = points.reduce(([a, b], [x, y]) => [a + x / points.length, b + y / points.length], [0, 0]);
      const inset = points.map(([x, y]) => [x + (cx - x) * 0.05, y + (cy - y) * 0.05]);
      tool.line(inset, 0.035, 'rgba(255,255,255,.20)', true);
    },
    crack(x, y, length, a, color = 'rgba(40,36,44,.45)') { const p = [[x, y]]; for (let i = 0; i < 5; i++) { a += (tool.rng() - 0.5) * 1.3; x += (Math.cos(a) * length) / 5; y += (Math.sin(a) * length) / 5; p.push([x, y]); } tool.line(p, 0.03, color); },
  };
  draw(tool);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 場地外的大地：height(x, z, r) 決定起伏，body 寫入 vec3 col；可用 vPos、r、far、up（朝上程度） */
export function terrain({ inner = 16.2, outer = 190, rings = 14, segments = 96, height, body, haze, fog = [60, 170], uniforms, code = '' }) {
  const g = new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (segments + 1)) / rings;
    const r = inner + (outer - inner) * t ** 2.1; // 近處密、遠處疏
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const [x, z] = polar(a, r);
    p.setXYZ(i, x, height(x, z, r), z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vPos; varying float vUp; void main(){ vPos=position; vUp=normal.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vPos; varying float vUp; uniform float time; ${NOISE} ${code}
      void main(){ float r=length(vPos.xz), far=distance(vPos,cameraPosition), up=vUp; vec3 col; ${body}
        gl_FragColor=vec4(mix(col,vec3(${haze}),smoothstep(${fog[0].toFixed(1)},${fog[1].toFixed(1)},far)),1.);${SHOW}
      }`,
  }));
}

/** 飄浮的點：move 修改 vec3 p（position 為 0–1 的亂數），look 寫入 vec4 c；可用 q（點內座標 -0.5–0.5）、vSeed */
export function motes({ count, time, move, look, size = '26.', max = 14, additive = false }) {
  const rng = createRng(3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, () => rng()), 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `uniform float time; varying vec3 vSeed; varying float vHigh; void main(){ vSeed=position; vec3 p; ${move} vHigh=p.y; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(${max.toFixed(1)},(${size})/-v.z); }`,
    fragmentShader: `uniform float time; varying vec3 vSeed; varying float vHigh; void main(){ vec2 q=gl_PointCoord-.5; vec4 c; ${look} if(c.a<.03) discard; gl_FragColor=c;${SHOW}
    }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

/** 一束一束往下流的水或熔岩；colors 為暗、亮、遠處霧色 */
export function streams(list, time, { colors: [dim, bright, haze], speed = 1 }) {
  const geometry = new THREE.CylinderGeometry(1, 1.12, 1, 14, 3, true).translate(0, -0.5, 0);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec2 vRun; varying float vFar; varying float vBand; void main(){ vUv=uv; vBand=length(instanceMatrix[0].xyz)*6.+3.; float tall=length(instanceMatrix[1].xyz); vRun=vec2(instanceMatrix[3].x,tall); vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.); vFar=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec2 vRun; varying float vFar; varying float vBand; ${NOISE}
      void main(){ float t=time*${speed.toFixed(2)}; float down=(1.-vUv.y)*vRun.y; float x=vUv.x*vBand+vRun.x*3.; // 越往下越散
        float strand=noise(vec2(x+noise(vec2(down*.8-t*1.5,x))*.35,down*.05+t*.12)), n=noise(vec2(x*2.6,down*.6-t*2.8));
        float foam=smoothstep(.10,.0,vUv.y); float core=smoothstep(.50,.56,strand); float a=max(core*(.72+.25*step(.5,n)),foam*.75*step(.42,n)); if(a<.02) discard;
        vec3 c=mix(vec3(${dim}),vec3(${bright}),max(step(.5,n),foam)); gl_FragColor=vec4(mix(c,vec3(${haze}),smoothstep(40.,110.,vFar)*.5),a);${SHOW}
      }`,
  }), list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** 隨風飄的長布條：旗桿頂端固定，越遠擺動越大。items 為 { x, y, z, yaw, length, width, color } */
export function ribbons(items, time, { lag = 1, droop = 0.25, wave = 0.35 } = {}) {
  const [position, color, info, index] = [[], [], [], []];
  const tone = new THREE.Color();
  for (const { x, y, z, yaw, length, width, color: c, stripe = c } of items) {
    const [n, base] = [12, position.length / 3];
    for (let i = 0; i <= n; i++) for (const v of [0, 0.5, 0.5, 1]) {
      const t = i / n;
      const taper = 1 - t * 0.35;
      position.push(x + Math.sin(yaw) * length * t, y - (v - 0.5) * width * taper, z + Math.cos(yaw) * length * t);
      tone.set(v === 0.5 && color.length % 2 ? c : v > 0.5 ? stripe : c).toArray(color, color.length);
      info.push(t, x * 1.7 + z);
    }
    for (let i = 0; i < n; i++) for (const k of [0, 2]) { const q = base + i * 4 + k; index.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['color', color, 3], ['info', info, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: `uniform float time; attribute vec2 info; varying vec3 vTone; varying float vWave; void main(){ vec3 p=position; float t=info.x; float w=sin(t*9.-time*${(5 * lag).toFixed(2)}+info.y); vWave=cos(t*9.-time*${(5 * lag).toFixed(2)}+info.y);
      p.y+=w*${wave.toFixed(2)}*t-t*t*${droop.toFixed(2)}; p.x+=cos(t*7.-time*${(4 * lag).toFixed(2)}+info.y)*${wave.toFixed(2)}*t*.8; p.z+=sin(t*7.-time*${(4 * lag).toFixed(2)}+info.y)*${wave.toFixed(2)}*t*.8; vTone=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vTone; varying float vWave; void main(){ gl_FragColor=vec4(vTone*(vWave>.25?1.08:vWave>-.45?.90:.70),1.);${SHOW}
    }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** 平台外緣的台階；levels 為 [內半徑, 外半徑, 頂, 底] */
export function steps(kit, levels, [top, side], segments = 72) {
  for (const [r0, r1, y1, y0] of levels) {
    const g = new THREE.LatheGeometry([[r1 + 0.05, y0], [r1 + 0.05, y1 - 0.05], [r1, y1], [r0, y1]].map(([r, y]) => new THREE.Vector2(r, y)), segments);
    kit.add(g, (_, n) => (n.y > 0.5 ? top : side));
  }
}

/** 組裝一區：建立時先換上該區的霧色（葉叢會複製），完成後還原 */
export function assemble(manager, glow, mood, clouds, create) {
  const group = new THREE.Group();
  const switcher = createMood(manager, glow, mood);
  switcher.enter();
  group.add(...create().filter(Boolean));
  switcher.leave();
  return { group, ...switcher, dispose: () => { disposeGroup(group); clouds?.dispose(); } };
}
