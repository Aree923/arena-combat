import * as THREE from 'three';

/**
 * 賽璐璐明暗。每階為 [到此為止的明暗座標, 顏色]；座標 0 = 完全背光、0.5 = 光線切過表面、1 = 正對光源。
 * 顏色直接乘在主光上，因此暗部可以偏紫，不會只是變灰。
 */
export const TOON_RAMPS = Object.freeze({
  body: Object.freeze([[0.5, [84, 80, 118]], [0.62, [186, 184, 206]], [1, [255, 255, 255]]]),
  // 臉：暗部只留在下顎內側，而且淺而偏暖，鼻子與臉頰不會變髒
  // 場景：明暗差較小，角色才會從背景跳出來
  scene: Object.freeze([[0.5, [118, 100, 138]], [0.62, [196, 180, 198]], [1, [255, 255, 255]]]),
  face: Object.freeze([[0.3, [206, 168, 166]], [0.38, [232, 208, 204]], [1, [255, 255, 255]]]),
});
const RAMP_WIDTH = 64;

/**
 * 在 Canvas 上畫出三階硬邊色帶，再轉成 DataTexture。
 * 沒有 DOM 的環境（單元測試）直接寫入同樣的數值。
 */
export function createToonRamp(steps) {
  const data = new Uint8Array(RAMP_WIDTH * 4);
  const stepAt = (x) => steps.find(([until]) => (x + 0.5) / RAMP_WIDTH <= until)[1];
  const context = globalThis.document?.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (context) {
    context.canvas.width = RAMP_WIDTH;
    context.canvas.height = 1;
    let from = 0;
    for (const [until, rgb] of steps) {
      const to = Math.round(until * RAMP_WIDTH);
      context.fillStyle = `rgb(${rgb.join(',')})`;
      context.fillRect(from, 0, to - from, 1);
      from = to;
    }
    data.set(context.getImageData(0, 0, RAMP_WIDTH, 1).data);
  }
  // 部分瀏覽器為了防追蹤會在讀回的像素加雜訊；一律對齊回定義的顏色，邊界才會乾淨
  const distance = (x, rgb) => rgb.reduce((s, v, c) => s + Math.abs(v - data[x * 4 + c]), 0);
  for (let x = 0; x < RAMP_WIDTH; x++) {
    const rgb = context ? steps.map((s) => s[1]).reduce((a, b) => (distance(x, b) < distance(x, a) ? b : a)) : stepAt(x);
    data.set([...rgb, 255], x * 4);
  }
  const texture = new THREE.DataTexture(data, RAMP_WIDTH, 1, THREE.RGBAFormat);
  texture.minFilter = texture.magFilter = THREE.NearestFilter; // 不內插，明暗交界才是硬邊
  texture.needsUpdate = true;
  return texture;
}

const ramps = new Map();
/** 所有材質共用同一張漸層，應用程式生命週期內只建立一次 */
function ramp(name) {
  if (!ramps.has(name)) ramps.set(name, createToonRamp(TOON_RAMPS[name]));
  return ramps.get(name);
}

// 內建的卡通材質只讀漸層的紅色，且半球光會沿著法線平滑變化，看起來像塑膠；這裡改成讀取全彩並攤平環境光
const RAMP_CHUNK = THREE.ShaderChunk.gradientmap_pars_fragment.replace('vec3( textureLod( gradientMap, coord, 0.0 ).r )', 'textureLod( gradientMap, coord, 0.0 ).rgb');
const LIGHT_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )', 'mix( hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, 0.6 )');
if (RAMP_CHUNK === THREE.ShaderChunk.gradientmap_pars_fragment || LIGHT_CHUNK === THREE.ShaderChunk.lights_fragment_begin) throw new Error('Three.js shader chunks changed: update toonMaterials.js');

/**
 * 賽璐璐材質：三階硬邊明暗、硬邊受光側亮線、受擊閃白。
 * mask 與 zones 是選用的：沒有給時，著色器文字與原本完全相同（tests/render/toonZones.test.js）。
 * @param {{shading?:'body'|'face', rim?:number, rimStrength?:number, mask?:THREE.Texture, zones?:boolean, rival?:boolean|string}} [options] 其餘欄位交給 MeshToonMaterial
 * @returns {THREE.MeshToonMaterial & {userData:{flash:{value:number}}}}
 */
export function createToonMaterial({ shading = 'body', rim = 0xffffff, rimStrength = 0.2, mask = null, zones = false, rival = false, ...params } = {}) {
  const material = new THREE.MeshToonMaterial({ gradientMap: ramp(shading), vertexColors: true, ...params });
  const uniforms = {
    flash: { value: 0 },
    rimColor: { value: new THREE.Color(rim) },
    rimStrength: { value: rimStrength },
  };
  material.userData.flash = uniforms.flash;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <gradientmap_pars_fragment>', RAMP_CHUNK)
      .replace('#include <lights_fragment_begin>', LIGHT_CHUNK)
      .replace(
        '#include <common>',
        `#include <common>
        uniform float flash;
        uniform vec3 rimColor;
        uniform float rimStrength;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rimAmount = (1.0 - max(dot(normalize(vViewPosition), normal), 0.0)) * smoothstep(-0.1, 0.5, normal.y);
        float rimEdge = fwidth(rimAmount) * 0.5 + 0.001;
        outgoingLight += rimColor * smoothstep(0.7 - rimEdge, 0.7 + rimEdge, rimAmount) * rimStrength;
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.86), flash);
        #include <opaque_fragment>`,
      );
  };
  if (mask || zones) addZones(material, mask, zones, rival);
  return material;
}

/** 線性色彩。火屬性的貼圖 → 對手配色 */
const RIVAL_COLORS = `
        vec3 rivalColor( vec3 c ) {
          float luma = dot( c, vec3( 0.30, 0.60, 0.10 ) );
          float red = smoothstep( 2.5, 5.0, c.r / max( c.g, 0.002 ) );
          vec3 cloth = mix( c * vec3( 0.68, 1.55, 3.0 ), c, red );
          vec3 silver = vec3( 0.55, 0.62, 0.79 ) * luma / 0.42;
          vec3 ember = mix( vec3( 1.0, 0.05, 0.27 ), vec3( 1.0, 0.68, 0.84 ), smoothstep( 0.3, 0.8, c.g ) );
          vec3 hair = mix( vec3( 0.13, 0.16, 0.32 ), vec3( 0.74, 0.79, 0.93 ), smoothstep( 0.06, 0.66, c.r ) ) + toonShine * 0.2;
          vec3 skin = mix( c, vec3( 0.36, 0.40, 0.56 ), red * smoothstep( 0.12, 0.2, c.r ) );
          vec3 body = mix( mix( cloth, silver, smoothstep( 0.3, 0.7, toonMetal ) ), ember, smoothstep( 0.3, 0.7, toonGlow ) );
          return mix( mix( body, hair, toonHair ), skin, toonSkin );
        }`;

/** 頂點屬性 shade 的值：同一個網格裡區分皮膚與頭髮，其餘為 0 */
export const SHADE = Object.freeze({ cloth: 0, hair: 0.5, skin: 1 });

/**
 * 材質分區。遮罩貼圖：R 陰影偏移（0.5 不調整、越小越早變暗）、G 發光（維持原色，不吃明暗）、B 金屬（硬邊反光）。
 * rival：同一名角色對打時的對手配色（銀髮、深藍衣、銀色金屬、洋紅發光），由原貼圖換算，不需要第二張貼圖。
 * rival 也可以是一段 GLSL，由角色提供自己的換色函式 rivalColor。
 * 頂點屬性 shade：皮膚改用臉部明暗；頭髮上畫好的光澤隨光線增減。受擊閃白永遠最後套用，發光處也會閃。
 */
function addZones(material, mask, zones, rival) {
  const base = material.onBeforeCompile;
  material.customProgramCacheKey = () => `toon-zones:${mask ? 1 : 0}${zones ? 1 : 0}${rival ? (typeof rival === 'string' ? rival.length : 1) : 0}`; // 與一般材質分開編譯
  material.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    const swap = (stage, from, to) => {
      if (!shader[stage].includes(from)) throw new Error(`Toon zones: shader changed near "${from.slice(0, 40)}"`);
      shader[stage] = shader[stage].replace(from, () => to);
    };
    if (mask) shader.uniforms.toonMask = { value: mask };
    if (zones) {
      shader.uniforms.skinRamp = { value: ramp('face') };
      swap('vertexShader', '#include <common>', '#include <common>\nattribute float shade;\nvarying float vShade;');
      swap('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;');
    }
    swap('fragmentShader', 'uniform float flash;', `uniform float flash;
        ${mask ? 'uniform sampler2D toonMask;' : ''}
        ${zones ? 'uniform sampler2D skinRamp; varying float vShade;' : ''}
        float toonShift = 0.0; float toonGlow = 0.0; float toonMetal = 0.0; float toonSkin = 0.0; float toonHair = 0.0; float toonShine = 0.0;
        ${rival ? (typeof rival === 'string' ? rival : RIVAL_COLORS) : ''}`);
    swap('fragmentShader', 'dotNL * 0.5 + 0.5, 0.0', 'dotNL * 0.5 + 0.5 + toonShift, 0.0');
    if (zones) swap('fragmentShader', 'textureLod( gradientMap, coord, 0.0 ).rgb', 'mix( textureLod( gradientMap, coord, 0.0 ).rgb, textureLod( skinRamp, coord, 0.0 ).rgb, toonSkin )');
    swap('fragmentShader', '#include <lights_toon_fragment>', `
        ${mask ? 'vec3 zone = texture2D( toonMask, vMapUv ).rgb; toonShift = ( zone.r - 0.5 ) * 0.45; toonGlow = zone.g; toonMetal = zone.b;' : ''}
        ${zones ? 'toonSkin = step( 0.75, vShade ); toonHair = step( 0.25, vShade ) - toonSkin;' : ''}
        toonShine = smoothstep( 0.08, 0.20, diffuseColor.g );
        ${rival ? 'diffuseColor.rgb = rivalColor( diffuseColor.rgb );' : ''}
        #include <lights_toon_fragment>`);
    swap('fragmentShader', 'float rimAmount', `#if NUM_DIR_LIGHTS > 0
          float gloss = dot( normal, normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ) );
          float glossEdge = fwidth( gloss ) * 0.6 + 0.004;
          float shineBand = smoothstep( 0.93 - glossEdge, 0.93 + glossEdge, gloss ) + 0.45 * ( smoothstep( 0.74 - glossEdge, 0.74 + glossEdge, gloss ) - smoothstep( 0.82 - glossEdge, 0.82 + glossEdge, gloss ) );
          float shade3 = 1.0 - smoothstep( 0.30 - glossEdge, 0.30 + glossEdge, gloss );
          outgoingLight *= 1.0 + toonMetal * ( 0.35 * shineBand - 0.16 * shade3 );
          outgoingLight *= 1.0 + toonHair * toonShine * mix( -0.30, 0.30, smoothstep( 0.45, 0.60, gloss ) );
        #endif
        outgoingLight = mix( outgoingLight, diffuseColor.rgb * 1.12, toonGlow );
        float rimAmount`);
  };
}

/**
 * 描邊粗細。scale 為畫面高度一半的倍率，因此遠近都維持相近的像素粗細；
 * min 與 max（公尺）避免特寫時太粗、遠景時蓋掉手指。
 */
export const INK = Object.freeze({
  body: Object.freeze({ scale: 0.0088, min: 0.0042, max: 0.0115 }),
  face: Object.freeze({ scale: 0.0072, min: 0.0036, max: 0.0092 }),
  scene: Object.freeze({ scale: 0.0034, min: 0.012, max: 0.055 }),
  weapon: Object.freeze({ scale: 0.0062, min: 0.003, max: 0.0076 }),
});

/** 反向外殼描邊，帶有下筆輕重：下緣較粗、上緣較細，並沿輪廓緩慢變化。支援骨架蒙皮與表情變形。 */
export function createOutlineMaterial(color = 0x2a1720, ink = INK.body) {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  const uniforms = { ink: { value: new THREE.Vector3(ink.scale, ink.min, ink.max) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 ink;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 inkNormal = normalize(normal);
        float inkDepth = projectionMatrix[3][3] == 1.0 ? 1.0 : max(0.05, -(modelViewMatrix * vec4(position, 1.0)).z);
        float inkWidth = clamp(ink.x * inkDepth / projectionMatrix[1][1], ink.y, ink.z);
        float inkStroke = sin(position.y * 43.0 + abs(position.x) * 21.0) * sin(position.y * 17.0 - position.z * 26.0);
        transformed += inkNormal * inkWidth * (1.0 + 0.3 * inkStroke - 0.28 * inkNormal.y);`,
      );
  };
  return material;
}
