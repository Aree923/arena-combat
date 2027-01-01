import * as THREE from 'three';
import { createRng } from '../core/math.js';
import { INK, createOutlineMaterial, createToonMaterial } from '../models/toonMaterials.js';
import { bakeClouds } from './Arena.js';
import { LeafCards } from './leafCards.js';
import { setSceneLook } from './lookRegistry.js';
import { buildGarden, buildIslands } from './nature.js';
import { PostGlow } from './PostGlow.js';
import { RegionScenes } from './regions/RegionScenes.js';

/**
 * 新畫面（試用中）：光線對比、柔和的雲、葉叢、石材質感、腳下陰影、光暈與調色。
 * 只替換材質與裝飾，場地大小、邊界與任何碰撞都不變。
 */
/**
 * 三維雜訊只查一次貼圖：第二個通道存的是「往上一層」的值，兩層用線性過濾一次取完。
 * 原本每次要算 8 個三角函數，地面一個像素就要 48 個，內顯負擔很重。
 */
const NOISE = `uniform sampler2D rlMap;
  float rlNoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    vec2 t=textureLod(rlMap,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg; return mix(t.x,t.y,f.z); }`;
function noiseTexture(size = 256) {
  const rng = createRng(1739); // 挑過的一組：場中央的明暗最接近使用者看過的樣子
  const value = Uint8Array.from({ length: size * size }, () => Math.floor(rng() * 256));
  const data = new Uint8Array(size * size * 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    data[(y * size + x) * 2] = value[y * size + x];
    data[(y * size + x) * 2 + 1] = value[((y + 17) % size) * size + ((x + 37) % size)];
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
const noise = { value: null };

function patch(material, key, edit) {
  const [base, name] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.customProgramCacheKey = () => `${name}+${key}`;
  material.onBeforeCompile = (shader, renderer) => { base?.(shader, renderer); edit(shader); };
  material.needsUpdate = true;
}

/** 把世界座標交給片段著色器 */
function worldSpace(shader) {
  shader.uniforms.rlMap = noise;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;\n${NOISE}`);
}

/** 石、木、金屬：手繪感的深淺變化，越靠近地面越沉 */
export const paintSurface = (material, { low = -0.2, high = 3.2, depth = 0.3 } = {}) => patch(material, `surface${low}${high}`, (shader) => {
  worldSpace(shader);
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float rlBrush = rlNoise(vSpot * vec3(1.7, 3.4, 1.7)) * 0.6 + rlNoise(vSpot * vec3(6.0, 13.0, 6.0)) * 0.4;
    diffuseColor.rgb *= 0.86 + 0.28 * rlBrush;
    float rlLow = 1.0 - smoothstep(${low.toFixed(2)}, ${high.toFixed(2)}, vSpot.y);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.60, 0.82), rlLow * ${depth.toFixed(2)} * 1.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.86, 0.98), smoothstep(0.62, 0.75, rlBrush) * 0.35);`);
});

/** 地面：石板的細紋、飄過的雲影、逆光時的反光，以及角色腳下的接觸陰影 */
export function paintFloor(material, { time, barrier }, { sheen = 'vec3(1.0, 0.66, 0.40)', haze = 'vec3(0.93, 0.56, 0.50)', extra = '', head = '', uniforms = {}, key = 'floor' } = {}) {
  patch(material, key, (shader) => {
    worldSpace(shader);
    Object.assign(shader.uniforms, { rlTime: time, rlPlayer: barrier.player, rlEnemy: barrier.enemy }, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float rlTime; uniform vec3 rlPlayer; uniform vec3 rlEnemy;\n${head}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float rlGrain = rlNoise(vec3(vSpot.xz * 5.0, 0.0)) * 0.55 + rlNoise(vec3(vSpot.xz * 17.0, 3.0)) * 0.45;
        float rlStain = rlNoise(vec3(vSpot.xz * 0.55, 9.0)) * 0.6 + rlNoise(vec3(vSpot.xz * 1.6, 5.0)) * 0.4;
        diffuseColor.rgb *= (0.90 + 0.18 * rlGrain) * mix(vec3(0.74, 0.70, 0.86), vec3(1.05, 1.02, 0.97), smoothstep(0.28, 0.62, rlStain));
        float rlShade = smoothstep(0.50, 0.66, rlNoise(vec3(vSpot.xz * 0.16 + vec2(rlTime * 0.05, rlTime * 0.02), 1.0)) * 0.75 + rlNoise(vec3(vSpot.xz * 0.5 + rlTime * 0.06, 2.0)) * 0.25);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.70, 0.68, 0.88), rlShade * 0.75);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.55, 0.74), smoothstep(12.8, 16.4, length(vSpot.xz)) * 0.8);
        float rlContact = max(1.0 - smoothstep(0.05, 0.62, length(vSpot.xz - rlPlayer.xz)), 1.0 - smoothstep(0.05, 0.62, length(vSpot.xz - rlEnemy.xz)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.38, 0.52), rlContact * 0.7);`)
      .replace('#include <opaque_fragment>', `vec3 rlEye = normalize(cameraPosition - vSpot);
        vec3 rlSun = normalize(vec3(0.62, 0.30, -0.72));
        float rlSheen = pow(max(dot(normalize(rlEye + rlSun), vec3(0.0, 1.0, 0.0)), 0.0), 26.0) * (0.35 + 0.9 * rlGrain);
        outgoingLight += ${sheen} * rlSheen * 0.42 * (1.0 - rlShade * 0.6);
        outgoingLight = mix(outgoingLight, ${haze}, pow(1.0 - rlEye.y, 7.0) * 0.38);
        ${extra}
        #include <opaque_fragment>`);
    if (!shader.fragmentShader.includes('rlSheen') || !shader.fragmentShader.includes('rlGrain')) throw new Error('Rich look: floor shader changed');
  });
}

/** 雲：同樣的雲團，改成柔和的立體明暗，頂端有一道亮邊，暗部偏藍紫 */
export const softClouds = (shader) => {
  const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`Rich look: cloud shader changed near "${from.slice(0, 30)}"`); return text.replace(from, to); };
  let out = swap(shader, 'vec3 cloud=l>.46?hi:l>-.05?mid:lo;', `l+=(fbm(q*2.3+id*3.7)-.55)*1.05; // 用雲團自己的座標，繞一圈才不會有接縫
            vec3 cloud=mix(lo*vec3(.72,.80,1.12),mid*vec3(.94,.90,1.10),smoothstep(-.55,.10,l)); cloud=mix(cloud,hi*vec3(1.04,1.02,1.),smoothstep(.06,.62,l)); cloud+=vec3(.16,.12,.06)*smoothstep(.72,1.02,l);`);
  out = swap(out, 'float inside=step(dot(q,q)*(1.+.22*noise(q*2.6+id)),1.);', 'float edge=dot(q,q)*(1.+.55*(fbm(q*3.1+id*7.)-.3)); float inside=1.-smoothstep(.90,1.02,edge);');
  return out;
};

/**
 * 換角色或開新的一場時，引擎會先丟掉舊角色的著色器，再把一模一樣的重新編譯，畫面因此停頓。
 * 這裡替每一支多登記一個使用者，編譯過就留著。ShaderMaterial 每次的識別碼都不同，留著只會累積，所以不留。
 */
export function keepPrograms(renderer) {
  const kept = new WeakSet();
  return () => {
    for (const program of renderer.info.programs) {
      if (kept.has(program) || program.type === 'ShaderMaterial') continue;
      program.usedTimes += 1;
      kept.add(program);
    }
  };
}

function dress(manager) {
  const { arena, lighting, renderer, scene } = manager;
  noise.value ??= noiseTexture();
  const find = (name) => arena.group.getObjectByName(name);

  // 光線：主光更強更暖，環境光更暗更藍，明暗才拉得開
  lighting.sun.color.set(0xffe2b8);
  lighting.sun.intensity = 3.05;
  lighting.sky.color.set(0xa9b8f2);
  lighting.sky.groundColor.set(0xb98a96);
  lighting.sky.intensity = 1.28;
  scene.fog.color.set(0xd79a98);
  scene.fog.near = 30;

  paintFloor(find('floor').material, arena);
  paintSurface(find('structures').material);

  // 樹：低多邊形的樹冠換成一叢一叢的葉片
  for (const name of ['garden', 'garden-line', 'islands']) {
    const old = find(name);
    old.removeFromParent();
    old.geometry.dispose();
    old.material.dispose();
  }
  const leaves = new LeafCards();
  const { body, shell } = buildGarden(leaves.add).build();
  const far = createToonMaterial({ shading: 'scene', rimStrength: 0 });
  paintSurface(far, { low: -14, high: 14, depth: 0.42 });
  arena.home.add(new THREE.Mesh(buildIslands(leaves.addFar).kit.build().body, far));
  const trunk = createToonMaterial({ shading: 'scene', rimStrength: 0 });
  paintSurface(trunk);
  arena.home.add(new THREE.Mesh(body, trunk), new THREE.Mesh(shell, createOutlineMaterial(0x4a2a38, INK.scene)), leaves.build(arena.time, scene.fog));

  // 天空與雲海
  const sky = find('sky').material;
  arena.clouds.dispose();
  arena.clouds = bakeClouds(renderer, softClouds);
  sky.uniforms.clouds.value = arena.clouds.texture;
  sky.fragmentShader = sky.fragmentShader
    .replace('vec3(1.,.60,.34),vec3(.86,.47,.50)', 'vec3(1.,.55,.28),vec3(.80,.40,.50)')
    .replace('vec3(.34,.36,.68)', 'vec3(.20,.28,.66)')
    .replace('pow(s,18.)*.34', 'pow(s,14.)*.42+pow(s,3.)*.10');
  const puffs = find('puffs').material;
  puffs.fragmentShader = puffs.fragmentShader.replace('vec3 c=l>.42?vec3(1.,.88,.78):l>-.05?vec3(.90,.60,.60):vec3(.55,.37,.56);', 'vec3 c=mix(vec3(.40,.30,.58),vec3(.86,.54,.60),smoothstep(-.5,.15,l)); c=mix(c,vec3(1.,.86,.74),smoothstep(.15,.75,l));');

  const glow = new PostGlow(renderer);
  const keep = keepPrograms(renderer);
  const regions = new RegionScenes(manager, glow);
  return { glow, setRegion: (id) => regions.show(id), finish: () => { keep(); if (manager.quality !== 'smooth') glow.render(); } };
}

export const enableRichLook = () => setSceneLook(dress);
