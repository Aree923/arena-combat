import * as THREE from 'three';

/**
 * 精緻模型的卡通材質。ilm 貼圖：R 遮蔽（讓凹處先進入暗部）、G 金屬、B 發光。
 * 明暗為兩階加一條帶色的交界線；金屬另有隨視角移動的硬邊反光。
 */
export function createForgedToon({ map, ilm }) {
  const material = new THREE.MeshToonMaterial({ map });
  const uniforms = { ilmMap: { value: ilm }, flash: { value: 0 } };
  material.userData.flash = uniforms.flash;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const swap = (from, to) => {
      if (!shader.fragmentShader.includes(from)) throw new Error(`Three.js shader changed: ${from}`);
      shader.fragmentShader = shader.fragmentShader.replace(from, to);
    };
    swap('#include <common>', `#include <common>
      uniform sampler2D ilmMap;
      uniform float flash;
      vec3 ilm;
      vec3 lightTone;`);
    swap('#include <map_fragment>', '#include <map_fragment>\n ilm = texture2D(ilmMap, vMapUv).rgb;');
    swap('#include <gradientmap_pars_fragment>', `
      vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {
        float skin = smoothstep(0.3, 0.4, ilm.b) * (1.0 - smoothstep(0.6, 0.7, ilm.b));
        float x = dot(normal, lightDirection) * 0.5 + 0.5 + skin * 0.13;
        x = x - (1.0 - ilm.r) * 0.55;
        float w = max(fwidth(x), 0.004) + 0.012;
        float lit = smoothstep(0.47 - w, 0.47 + w, x);
        float core = smoothstep(0.24 - w, 0.24 + w, x);
        vec3 shadow = mix(vec3(0.20, 0.17, 0.27), vec3(0.40, 0.33, 0.45), core);
        shadow = mix(shadow, mix(vec3(0.70, 0.50, 0.52), vec3(0.82, 0.64, 0.63), core), skin);
        vec3 tone = mix(shadow, vec3(0.94) + 0.1 * smoothstep(0.72, 0.98, x), lit);
        // 明暗交界帶一絲暖色，皮膚與布料才不會像塑膠
        float edge = smoothstep(0.47 - w - 0.055, 0.47 - w, x) * (1.0 - lit);
        tone += vec3(0.20, 0.045, 0.02) * edge;
        lightTone = tone;
        return tone;
      }`);
    swap('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )', 'mix( hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, 0.6 )'));
    swap('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      float facing = max(dot(eye, normal), 0.0);
      #if NUM_DIR_LIGHTS > 0
        vec3 sunDirection = directionalLights[0].direction;
      #else
        vec3 sunDirection = vec3(0.0, 1.0, 0.0);
      #endif
      float spec = dot(normal, normalize(eye + sunDirection));
      float metal = ilm.g;
      float sheen = normal.y * 0.5 + 0.5;
      // 金屬：天空亮、地平線暗、地面反光
      float band = smoothstep(0.30, 0.42, sheen) * 0.5 + smoothstep(0.62, 0.70, sheen) * 0.5;
      outgoingLight *= mix(1.0, 0.72 + 0.5 * band, metal);
      float glint = smoothstep(0.955, 0.965, spec) * metal + smoothstep(0.965, 0.975, spec) * step(0.05, metal) * 0.35;
      outgoingLight += diffuseColor.rgb * glint * 1.1 + vec3(1.0, 0.9, 0.7) * glint * 0.35 * metal;
      // 輪廓光：只在朝上、朝光的邊緣
      float rim = smoothstep(0.62, 0.70, 1.0 - facing) * smoothstep(-0.05, 0.55, normal.y + dot(normal, sunDirection) * 0.35);
      outgoingLight += (diffuseColor.rgb * 0.8 + 0.05) * rim * (0.55 - 0.35 * smoothstep(0.3, 0.4, ilm.b));
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.25, smoothstep(0.7, 0.98, ilm.b));
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.86), flash);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'forged-toon';
  return material;
}

/** 外框線：顏色取自貼圖再壓暗，因此頭髮是深紅、皮膚是深棕，不會全身都是黑線 */
export function createForgedInk({ map }) {
  const material = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 ink;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = ink.xyz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float inkDepth = projectionMatrix[3][3] == 1.0 ? 1.0 : max(0.05, -(modelViewMatrix * vec4(position, 1.0)).z);
        float inkWidth = clamp(0.0046 * inkDepth / projectionMatrix[1][1], 0.0016, 0.0072);
        transformed += normalize(ink.xyz) * inkWidth * ink.w;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 tone = diffuseColor.rgb;
      float level = max(max(tone.r, tone.g), tone.b);
      outgoingLight = tone * tone * 0.34 / max(level, 0.12) + vec3(0.012, 0.006, 0.012);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'forged-ink';
  return material;
}
