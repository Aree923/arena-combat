import * as THREE from 'three';

let gradient = null;
/** 三階明暗，所有卡通材質共用（應用程式生命週期內只建立一次） */
function gradientMap() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([150, 150, 205, 255, 255, 255]), 6, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

/**
 * 賽璐璐材質，加上受光側邊緣光與受擊閃白。
 * @returns {THREE.MeshToonMaterial & {userData:{flash:{value:number}}}}
 */
export function createToonMaterial({ rim = 0xffffff, rimStrength = 0.35, ...params } = {}) {
  const material = new THREE.MeshToonMaterial({ gradientMap: gradientMap(), vertexColors: true, ...params });
  const uniforms = {
    flash: { value: 0 },
    rimColor: { value: new THREE.Color(rim) },
    rimStrength: { value: rimStrength },
  };
  material.userData.flash = uniforms.flash;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float flash;
        uniform vec3 rimColor;
        uniform float rimStrength;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rimAmount = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += rimColor * smoothstep(0.62, 0.74, rimAmount) * rimStrength * smoothstep(-0.1, 0.5, normal.y);
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.86), flash);
        #include <opaque_fragment>`,
      );
  };
  return material;
}

/** 反向外殼描邊。沿法線外推，支援骨架蒙皮。 */
export function createOutlineMaterial(color = 0x2a1720, thickness = 0.006) {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed += normalize(normal) * ${thickness.toFixed(4)};`,
    );
  };
  material.customProgramCacheKey = () => `outline-${thickness}`;
  return material;
}
