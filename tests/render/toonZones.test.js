import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createToonMaterial } from '../../src/models/toonMaterials.js';

const compile = (options) => {
  const material = createToonMaterial(options);
  const { vertexShader, fragmentShader } = THREE.ShaderLib.toon;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  return { material, shader };
};
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

describe('卡通材質的選用分區', () => {
  it('沒有遮罩時，著色器文字與改動前（0.23.0）完全相同', () => {
    for (const options of [{}, { shading: 'face', rimStrength: 0 }, { shading: 'scene' }]) {
      const { shader, material } = compile(options);
      expect([hash(shader.vertexShader), hash(shader.fragmentShader)]).toEqual(['3008bfc9cb31b5d6', 'c25296a21615dc3b']);
      expect(Object.keys(shader.uniforms).sort()).toEqual(['flash', 'rimColor', 'rimStrength']);
      expect(Object.hasOwn(material, 'customProgramCacheKey')).toBe(false);
    }
  });

  it.each([['只有遮罩', { mask: new THREE.Texture() }], ['只有頂點標記', { zones: true }], ['兩者都有', { mask: new THREE.Texture(), zones: true }]])('%s：用另一個著色器，受擊閃白放在最後', (_, options) => {
    const { shader, material } = compile(options);
    const f = shader.fragmentShader;
    expect(material.customProgramCacheKey()).toMatch(/^toon-zones:/);
    expect(f.includes('toonMask')).toBe(!!options.mask);
    expect(f.includes('skinRamp')).toBe(!!options.zones);
    expect(shader.vertexShader.includes('attribute float shade')).toBe(!!options.zones);
    const flash = f.indexOf('vec3(1.0, 0.93, 0.86), flash');
    for (const earlier of ['toonGlow )', 'toonMetal *', 'toonHair *', 'rimColor * smoothstep']) expect(f.indexOf(earlier)).toBeLessThan(flash);
    expect(flash).toBeLessThan(f.indexOf('#include <opaque_fragment>'));
  });
});
