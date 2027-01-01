import * as THREE from 'three';
import { ARENA } from '../../config/gameConfig.js';
import { createRng } from '../../core/math.js';
import { CLOUD_BASE, CLOUD_TOP, NOISE, bakeClouds } from '../Arena.js';
import { LeafCards } from '../leafCards.js';
import { paintFloor, softClouds } from '../richLook.js';
import { SceneKit, at, box, tiers, turned } from '../sceneKit.js';
import { createMood, disposeGroup, inkedMeshes } from './common.js';
import { createWaterFloor } from './waterFloor.js';

/** 水之領域「鏡湖」：一望無際的鏡面湖、月洞門後的大月亮、湧泉石柱、荷花與有瀑布的石峰 */
const TAU = Math.PI * 2;
const FLOOR_RADIUS = 14.7;
const LAKE = -0.62;
const GATE_RADIUS = 20.6;
const STONE = tiers(0xdbe6ea, 0.045);
const SHADE = tiers(0x9fb6c6, 0.05);
const LAPIS = tiers(0x3b7fb4, 0.05);
const PEARL = 0xf4fbff;
const PINE = [0x1f5f62, 0x2f8a7c, 0x58b096, 0xa4dcb4].map((h) => new THREE.Color(h));
const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];

/** 天空的顏色只寫一次：天幕、湖面倒影、地面薄水都用它 */
const SKY = `uniform sampler2D clouds; uniform float time;
  vec3 skyAt(vec3 d, float soft){
    float h=max(d.y,0.);
    vec3 col=mix(vec3(.58,.84,.90),vec3(.24,.56,.82),smoothstep(0.,.18,h)); col=mix(col,vec3(.10,.32,.70),smoothstep(.16,.55,h)); col=mix(col,vec3(.03,.10,.40),smoothstep(.5,1.,h));
    vec3 moon=normalize(vec3(.0,.118,1.)); vec2 q=vec2(d.x,d.y-moon.y)/.098; float r=length(q), face=step(0.,d.z);
    col+=vec3(.55,.75,.72)*exp(-r*1.15)*.42*face;
    float mark=smoothstep(.34,.30,length(q-vec2(-.34,.22)))+smoothstep(.24,.20,length(q-vec2(.26,.44)))+smoothstep(.40,.36,length(q-vec2(.36,-.22)))+smoothstep(.20,.17,length(q-vec2(-.2,-.46)));
    col=mix(col,mix(vec3(1.,.985,.86),vec3(.80,.86,.80),min(mark,1.)*.7),(1.-smoothstep(1.,1.02+soft,r))*face);
    float v=(d.y*(1.7+2.6*smoothstep(.55,.14,abs(atan(d.x,d.z))))-(${CLOUD_BASE}))/(${CLOUD_TOP}-(${CLOUD_BASE}));
    if(v<1.){ vec4 c=textureLod(clouds,vec2(atan(d.x,d.z)/6.2831853+time*.00012,max(v,.16)),soft*8.); col=mix(col,c.rgb/max(c.a,.001),c.a*.9); }
    return mix(col,vec3(.68,.89,.93),smoothstep(.05,-.01,d.y)*.6);
  }`;

const coolClouds = (shader) => {
  let out = softClouds(shader);
  for (const [from, to] of [['mix(vec3(.93,.68,.68),vec3(1.,.86,.62),lit)', 'mix(vec3(.84,.94,.98),vec3(1.,1.,.96),lit)'], ['mix(vec3(.66,.43,.56),vec3(.95,.56,.42),lit)', 'mix(vec3(.46,.68,.84),vec3(.62,.82,.90),lit)'], ['mix(vec3(.40,.30,.54),vec3(.66,.36,.42),lit)', 'mix(vec3(.26,.46,.72),vec3(.36,.58,.78),lit)']]) {
    if (!out.includes(from)) throw new Error('Water scene: cloud colors changed');
    out = out.replace(from, to);
  }
  return out;
};

/** 平台外緣：兩階往下沒入湖裡，外圈一排珍珠石樁 */
function dais(kit) {
  const step = (r0, r1, top, bottom) => kit.add(turned([[bottom, r1 + 0.05], [top - 0.05, r1 + 0.05], [top, r1], [top, r0]], 72), (p, n) => (n.y > 0.5 ? STONE[1] : SHADE[1]));
  step(FLOOR_RADIUS - 0.05, 15.35, 0, -0.3);
  step(15.3, 16.5, -0.26, -1.1);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * TAU;
    const [x, z] = polar(a, 15.02);
    kit.add(turned([[0, 0.17], [0.3, 0.13], [0.34, 0.2], [0.4, 0.2], [0.42, 0.001]], 6), i % 3 ? STONE : LAPIS, { matrix: at(x, 0, z) });
    kit.add(new THREE.IcosahedronGeometry(0.15, 1), PEARL, { matrix: at(x, 0.52, z) });
  }
}

/** 一道捲浪的側影，有厚度；浪頭朝 +x */
function waveCrest(depth = 0.5) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.9, 0);
  shape.bezierCurveTo(-0.6, 1.5, 0.1, 2.9, 1.25, 2.75);
  shape.bezierCurveTo(1.95, 2.6, 2.0, 1.75, 1.45, 1.6);
  shape.bezierCurveTo(1.6, 2.0, 1.1, 2.15, 0.9, 1.75);
  shape.bezierCurveTo(0.65, 1.2, 0.95, 0.5, 1.7, 0);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -depth / 2);
}

/** 月洞門：立在湖裡的大圓環，四個方位各一座 */
function moonGate(kit, yaw) {
  const [x, z] = polar(yaw, GATE_RADIUS);
  const m = at(x, LAKE, z, yaw);
  const put = (g, color, matrix = new THREE.Matrix4()) => kit.add(g, color, { matrix: m.clone().multiply(matrix) });
  const y = 4.1;
  const hoop = (r, w, d, segments) => turned([[-d, r - w], [-d, r + w], [d, r + w], [d, r - w], [-d, r - w]], segments).rotateX(Math.PI / 2).translate(0, y, 0);
  put(hoop(3.75, 0.36, 0.42, 48), (p) => { const k = Math.floor((Math.atan2(p.y + LAKE * -1 - y, (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw)) / TAU + 0.5) * 24); return STONE[k % 2 ? 1 : 2]; });
  put(hoop(3.36, 0.07, 0.5, 48), LAPIS[1]);
  put(hoop(4.13, 0.06, 0.34, 48), LAPIS[2]);
  for (const s of [-1, 1]) {
    // 兩側的浪花翼：由大到小三道捲浪
    for (const [size, px] of [[1, 3.55], [0.7, 5.0], [0.46, 6.05]]) {
      const place = (k, z) => at(s * px, 0.1, z, s > 0 ? 0 : Math.PI, [size * k, size * k, size]);
      put(waveCrest(), (p, n) => (n.y > 0.3 ? STONE[2] : LAPIS[size > 0.9 ? 1 : 2]), place(1, size * 0.1));
      put(waveCrest(0.3), PEARL, place(1.09, size * 0.1)); // 白色浪沿
    }
    put(box(1.5, 1.3, 1.5), STONE, at(s * 1.9, 0.35, 0));
  }
  put(box(3.4, 0.9, 1.3), SHADE, at(0, 0.2, 0));
  // 頂端的月牙與明珠
  put(new THREE.TorusGeometry(0.62, 0.15, 5, 14, Math.PI * 1.1).rotateZ(Math.PI * 0.95), LAPIS[2], at(0, y + 5.0, 0));
  put(new THREE.IcosahedronGeometry(0.36, 1), PEARL, at(0, y + 5.0, 0));
}

/** 湧泉石柱：水從頂端的石盤溢出，落回湖面。高低錯落 */
function fountain(kit, falls, a, r, h) {
  const [x, z] = polar(a, r);
  const m = at(x, LAKE, z, a);
  kit.add(turned([[-0.3, 0.95], [0.25, 0.95], [0.4, 0.62], [0.7, 0.46], [h * 0.55, 0.36], [h - 0.7, 0.42], [h - 0.5, 0.6]], 8), STONE, { matrix: m });
  kit.add(turned([[h * 0.5, 0.42], [h * 0.5 + 0.06, 0.5], [h * 0.5 + 0.3, 0.5], [h * 0.5 + 0.36, 0.42]], 8), LAPIS[1], { matrix: m });
  kit.add(turned([[h - 0.5, 0.5], [h - 0.3, 0.95], [h, 1.22], [h + 0.1, 1.2], [h + 0.02, 1.05], [h + 0.02, 0.001]], 12), (p, n) => (n.y > 0.8 ? LAPIS[2] : STONE[1]), { matrix: m });
  kit.add(new THREE.IcosahedronGeometry(0.34, 1), PEARL, { matrix: at(x, LAKE + h + 0.45, z) });
  falls.push(at(x, LAKE + h + 0.07, z, a, [1.24, h + 0.07, 1.24]));
}

/** 荷葉、荷花與花苞；近處的貼著水面，高的都在鏡頭到不了的地方 */
function lotus(kit, rng) {
  const green = [0x1f6f6a, 0x2f9482, 0x63bf9a].map((h) => new THREE.Color(h));
  const pink = [0xd9638f, 0xf291b0, 0xffc9d6, 0xfff1ee].map((h) => new THREE.Color(h));
  const leaf = (x, y, z, s, yaw, tilt) => {
    const [position, index, n] = [[0, 0.02, 0], [], 12];
    for (const [r, h] of [[0.6, 0.0], [1, 0.1]]) for (let i = 0; i <= n; i++) { const a = 0.16 + (i / n) * (TAU - 0.32); const k = r * (1 + (r === 1 ? 0.05 * Math.sin(i * 2.4) : 0)); position.push(Math.sin(a) * k, h + (r === 1 ? 0.04 * Math.sin(i * 1.9) : 0), Math.cos(a) * k); }
    for (let i = 0; i < n; i++) index.push(0, 1 + i, 2 + i, 1 + i, n + 2 + i, 2 + i, 2 + i, n + 2 + i, n + 3 + i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    let i = 0;
    kit.add(g, () => { const k = i++; return k % 3 === 0 ? green[1] : green[(k + Math.floor(k / 6)) % 2 ? 1 : 2]; }, { matrix: at(x, y, z, yaw, s).multiply(new THREE.Matrix4().makeRotationX(tilt)) });
  };
  const flower = (x, y, z, s, open = 1) => {
    for (const [count, length, lift, twist] of [[8, 1, 0.35, 0], [7, 0.86, 0.8, 0.4], [5, 0.66, 1.15, 0.2]]) {
      for (let i = 0; i < count; i++) {
        const up = lift + (1 - open) * 0.5;
        const g = new THREE.BufferGeometry();
        const [c, d] = [Math.cos(up), Math.sin(up)];
        const at2 = (t, w, bend) => [w, t * d + bend * c, t * c * open - bend * d];
        g.setAttribute('position', new THREE.Float32BufferAttribute([...at2(0.06, 0, 0), ...at2(0.5, -0.24, 0.07), ...at2(0.5, 0.24, 0.07), ...at2(0.5, 0, -0.06), ...at2(1, 0, 0.14)].map((v) => v * length), 3));
        g.setIndex([0, 3, 1, 0, 2, 3, 1, 3, 4, 3, 2, 4]);
        g.computeVertexNormals();
        let f = 0;
        kit.add(g, () => pink[[3, 2, 1, 0][f++] + 0], { matrix: at(x, y, z, twist + (i / count) * TAU, s) });
      }
    }
    kit.add(turned([[0, 0.1], [0.34, 0.2], [0.36, 0.001]], 7), 0xf2cf62, { matrix: at(x, y, z, 0, s) });
  };
  const clusters = [0.42, 1.12, 2.02, 2.72, 3.56, 4.28, 5.1, 5.86];
  clusters.forEach((a, c) => {
    for (let i = 0; i < 9; i++) {
      const r = 17.7 + rng() * 7.5;
      const [x, z] = polar(a + (rng() - 0.5) * 0.5, r);
      leaf(x, LAKE + 0.04 + i * 0.006, z, 0.7 + rng() * 0.95, rng() * TAU, 0);
    }
    for (let i = 0; i < 3; i++) { // 挺出水面的高荷葉
      const [x, z] = polar(a + (i - 1) * 0.085, 21.6 + rng() * 2);
      const h = 1.0 + rng() * 1.3;
      kit.add(new THREE.CylinderGeometry(0.045, 0.06, h, 4, 1, true).translate(0, h / 2, 0), green[0], { matrix: at(x, LAKE, z) });
      leaf(x, LAKE + h, z, 0.95 + rng() * 0.45, rng() * TAU, 0.22);
    }
    const [x, z] = polar(a + 0.03, 18.6);
    flower(x, LAKE + 0.12, z, 0.85 + (c % 3) * 0.12);
    const [x2, z2] = polar(a - 0.14, 22.4);
    kit.add(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 4, 1, true).translate(0, 0.95, 0), green[0], { matrix: at(x2, LAKE, z2) });
    flower(x2, LAKE + 1.85, z2, 1.35, 0.85);
  });
}

/** 遠方石灰岩山峰：陡直、圓頂，青苔在上、岩壁在下，有些掛著瀑布 */
function peaks(kit, falls, leaves, rng) {
  const rock = [0x56799c, 0x7799b6, 0xa3bfd0].map((h) => new THREE.Color(h));
  const moss = [0x2f7f80, 0x4fa593, 0x86c9a4].map((h) => new THREE.Color(h));
  // [方位, 距離, 高, 半徑]
  const list = [[0.3, 74, 19, 7], [0.42, 62, 11, 5], [0.62, 92, 27, 9], [0.98, 68, 15, 6], [1.16, 84, 24, 8], [1.86, 72, 20, 7], [2.0, 60, 10, 5], [2.3, 96, 31, 10], [2.75, 70, 17, 6.5], [3.5, 80, 25, 8], [3.64, 62, 12, 5], [4.05, 90, 29, 9], [4.4, 66, 14, 6], [5.0, 78, 23, 8], [5.16, 60, 11, 4.5], [5.56, 94, 28, 10], [5.98, 66, 17, 6.5]];
  list.forEach(([a, r, h, w], n) => {
    const [x, z] = polar(a, r);
    const seed = rng() * 9;
    const g = turned([[-0.5, 1.16], [0.5, 1.12], [h * 0.14, 0.94], [h * 0.34, 0.86], [h * 0.52, 0.8], [h * 0.7, 0.66], [h * 0.84, 0.5], [h * 0.94, 0.3], [h, 0.001]], 13);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const q = Math.atan2(p.getX(i), p.getZ(i));
      const y = p.getY(i);
      const k = w * (1 + 0.16 * Math.sin(q * 2 + seed) + 0.1 * Math.sin(q * 5 + y * 0.35 + seed * 2));
      p.setXYZ(i, p.getX(i) * k + Math.sin(seed + y * 0.13) * w * 0.14, y, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    kit.add(g, (c, f) => { const t = c.y / h; const green = f.y > 0.34 + (1 - t) * 0.35 || t > 0.9; const lit = f.x * 0.6 - f.z * 0.5 + f.y * 0.5 > 0.1 ? 1 : 0; return green ? moss[1 + lit] : rock[(t < 0.2 ? 0 : 1) + lit]; }, { matrix: at(x, LAKE, z) });
    for (let i = 0; i < 2; i++) { const q = seed + i * 2.6; leaves.addFar(null, [x + Math.sin(q) * w * 0.34, h * (0.94 - i * 0.12), z + Math.cos(q) * w * 0.34], w * (0.42 - i * 0.06), PINE, rng); }
    if (n % 2 === 0) falls.push(at(x - Math.sin(a) * w * 0.72, h * 0.72, z - Math.cos(a) * w * 0.72, a, [w * 0.17, h * 0.72 - LAKE, w * 0.17]));
  });
}

/** 流水：圓筒狀水幕，石柱與山壁共用一次繪製 */
function waterfalls(list, time) {
  const geometry = new THREE.CylinderGeometry(1, 1.12, 1, 14, 3, true).translate(0, -0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; varying vec2 vRun; varying float vFar; varying float vBand; void main(){ vUv=uv; vBand=length(instanceMatrix[0].xyz)*6.+3.; float tall=length(instanceMatrix[1].xyz); vRun=vec2(instanceMatrix[3].x,tall); vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.); vFar=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec2 vRun; varying float vFar; varying float vBand; ${NOISE}
      void main(){ float down=(1.-vUv.y)*vRun.y; float x=vUv.x*vBand+vRun.x*3.; // 一束一束的水，越往下越散
        float strand=noise(vec2(x+noise(vec2(down*.8-time*1.5,x))*.35,down*.05+time*.12)), n=noise(vec2(x*2.6,down*.6-time*2.8));
        float foam=smoothstep(.10,.0,vUv.y); float core=smoothstep(.50,.56,strand); float a=max(core*(.72+.25*step(.5,n)),foam*.75*step(.42,n)); if(a<.02) discard;
        vec3 c=mix(vec3(.50,.80,.93),vec3(1.),max(step(.5,n),foam)); gl_FragColor=vec4(mix(c,vec3(.80,.93,.96),smoothstep(40.,110.,vFar)*.5),a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** 湖面：半透明，底下是上下翻轉的山，所以看起來像倒影；再疊上天空倒影、波紋與亮線 */
function lake(uniforms) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(16.3, 190, 72, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: 'varying vec3 vPos; void main(){ vPos=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.); }',
    fragmentShader: `varying vec3 vPos; ${NOISE} ${SKY}
      void main(){
        vec3 eye=vPos-cameraPosition; float far=length(eye); eye/=far; float r=length(vPos.xz);
        vec2 p=vPos.xz; float calm=1./(1.+far*.035);
        float a=noise(vec2(p.x*.55+time*.35,p.y*.55-time*.22)), b=noise(vec2(p.x*1.5-time*.5,p.y*1.5+time*.4));
        vec3 n=normalize(vec3((a-.5)*.09*calm,1.,(b-.5)*.11*calm));
        vec3 d=reflect(eye,n); d.y=abs(d.y);
        vec3 col=skyAt(d,.06); float fresnel=pow(1.-max(-eye.y,0.),3.);
        col=mix(vec3(.06,.34,.52),col,.26+.70*fresnel);
        float line=noise(vec2(p.x*.9+p.y*.25+time*.3,p.y*3.4-p.x*.6))*.65+a*.35;                       // 細長的亮線
        col=mix(col,vec3(.93,1.,1.),smoothstep(.735,.76,line)*.62*smoothstep(70.,20.,far));
        float shore=r-16.5-(a-.5)*.5, wave=fract(shore*.9-time*.16);                                       // 岸邊一圈圈漣漪
        col=mix(col,vec3(.95,1.,1.),smoothstep(3.2,0.,shore)*smoothstep(.10,.06,abs(wave-.5))*.6+smoothstep(.22,.12,shore)*.85);
        gl_FragColor=vec4(mix(col,vec3(.66,.88,.93),smoothstep(70.,175.,r)*.8),mix(.66,.97,smoothstep(75.,150.,r))+smoothstep(.22,.12,shore)*.3);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.y = LAKE;
  mesh.renderOrder = 3;
  return mesh;
}

/** 緩緩上升的水珠，偶爾一閃 */
function droplets(time) {
  const rng = createRng(3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 170 * 3 }, () => rng()), 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time; varying float vGlow;
      void main(){ vec3 p=vec3((position.x-.5)*46.,mod(position.y*8.+time*(.16+position.z*.3),8.)-.4,(position.z-.5)*46.); p.x+=sin(time*.5+position.y*40.)*.5; p.z+=cos(time*.4+position.x*40.)*.5;
        vGlow=.45+.55*sin(time*2.+position.x*60.); vGlow*=smoothstep(7.6,5.,p.y); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(13.,(26.+40.*position.x)/-v.z); }`,
    fragmentShader: `varying float vGlow; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p); float a=smoothstep(.5,.42,r)*(.30+.5*smoothstep(.26,.44,r))+smoothstep(.16,.08,length(p+vec2(.14,.14))); if(a<.04) discard; gl_FragColor=vec4(.86,.98,1.,a*.75*max(vGlow,.15));
      #include <colorspace_fragment>
    }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

export function buildWater(manager, glow) {
  const { arena, renderer } = manager;
  const group = new THREE.Group();
  const rng = createRng(41);
  const clouds = bakeClouds(renderer, coolClouds);
  const uniforms = { time: arena.time, clouds: { value: clouds.texture } };

  const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_RADIUS, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: createWaterFloor(FLOOR_RADIUS, ARENA.radius) }));
  floor.receiveShadow = true;
  // 石面上的一層薄水：越遠越像鏡子；兩名角色腳下有淡淡的漣漪
  paintFloor(floor.material, arena, {
    key: 'floor-water', sheen: 'vec3(0.75, 0.92, 1.0)', haze: 'vec3(0.62, 0.84, 0.90)',
    head: SKY,
    uniforms,
    extra: `float wet = smoothstep(0.34, 0.60, rlStain);
      float foot = 0.0;
      for (int i = 0; i < 2; i++) { float q = length(vSpot.xz - (i == 0 ? rlPlayer.xz : rlEnemy.xz)); foot += smoothstep(0.80, 0.98, sin(q * 9.0 - rlTime * 4.2)) * smoothstep(2.1, 0.5, q) * smoothstep(0.3, 0.5, q); }
      vec3 mirror = reflect(-rlEye, normalize(vec3((rlGrain - 0.5) * 0.05, 1.0, (rlStain - 0.5) * 0.05)));
      outgoingLight = mix(outgoingLight, skyAt(mirror, 0.10), (0.04 + 0.62 * pow(1.0 - rlEye.y, 3.0)) * (0.35 + 0.65 * wet));
      outgoingLight += vec3(0.5, 0.72, 0.78) * foot * 0.20;`,
  });

  const falls = [];
  const stone = new SceneKit();
  const ground = new SceneKit();
  dais(ground);
  for (let i = 0; i < 4; i++) moonGate(stone, (i / 4) * TAU);
  for (const [a, r, h] of [[0.44, 20.2, 4.4], [0.8, 23.4, 6.4], [1.16, 20.2, 3.6]]) for (let i = 0; i < 4; i++) fountain(stone, falls, a + (i / 4) * TAU, r, h + (i % 2) * 0.5);
  const leaves = new LeafCards();
  const mountain = new SceneKit();
  peaks(mountain, falls, leaves, rng);
  const plants = new SceneKit();
  lotus(plants, rng);

  const [gates, gateLines] = inkedMeshes(stone);
  const [ridge] = inkedMeshes(mountain, { outline: false, surface: { low: -2, high: 16, depth: 0.25 } });
  // 倒影：同一座山上下翻轉，隔著半透明的湖面看
  const reflection = new THREE.Mesh(ridge.geometry, ridge.material);
  reflection.scale.y = -1;
  reflection.position.y = LAKE * 2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vDir; ${SKY} void main(){ gl_FragColor=vec4(skyAt(normalize(vDir),0.),1.);
      #include <colorspace_fragment>
    }`,
  }));
  dome.renderOrder = 2;
  const mood = createMood(manager, glow, {
    sun: [0xfff3dc, 2.95], sky: [0xb4d4ff, 0x8fb2c4, 1.3], fog: [0xb9dfe8, 34, 150],
    barrier: [[0.3, 0.75, 1], [0.8, 0.97, 1]], warm: [0.0, 0.010, 0.014],
  });
  mood.enter(); // 葉叢的霧色在建立時複製
  group.add(floor, ...inkedMeshes(ground), gates, gateLines, ridge, reflection, ...inkedMeshes(plants, { outline: false, side: THREE.DoubleSide }), leaves.build(arena.time, manager.scene.fog), dome, lake(uniforms), waterfalls(falls, arena.time), droplets(arena.time));
  mood.leave();
  return { group, ...mood, dispose: () => { disposeGroup(group); clouds.dispose(); } };
}
