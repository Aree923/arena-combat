import * as THREE from 'three';
import { NOISE } from './elementShaders.js';
import { createCrestTexture } from './crests.js';
import { getLook } from './skillLooks.js';

const FRAGMENT = `varying vec2 vUv; uniform sampler2D map; uniform float reveal; uniform float gone; uniform vec3 color; uniform vec3 light; ${NOISE}
  void main(){
    vec2 p=vUv*2.-1.; float a=texture2D(map,vUv).a; float shade=step(a,.3)*step(.3,texture2D(map,vUv+vec2(-.014,.014)).a); if(a<.3&&shade<.5) discard; // 右下的投影讓淺色徽記在淺色地面上也看得清楚
    float around=atan(p.x,p.y)/6.28318+.5; if(around>reveal) discard; // 沿圓周逐漸畫出來
    if(noise(vUv*14.)<gone*1.15) discard; // 消失時一塊塊碎掉，不是整片變淡
    gl_FragColor=vec4(mix(color,light,max(smoothstep(.75,.95,a)*.55,step(reveal-.06,around)*step(reveal,.999))),smoothstep(.3,.5,a)*.92);
    if(shade>.5) gl_FragColor=vec4(color*.32,.42);
    #include <colorspace_fragment>
  }`;

/** 每名角色兩張：腳下的徽記（起手到施放）與打在對手身上的烙印。外緣沒有實線，不會和判定範圍混淆。 */
export class CrestMarks {
  constructor(scene, views) {
    this.shape = new THREE.PlaneGeometry(2, 2);
    this.sets = views.map(({ character }) => {
      const { appearance, id } = character.config;
      const texture = createCrestTexture(getLook(id).crest);
      const make = (order) => {
        const material = new THREE.ShaderMaterial({
          uniforms: { map: { value: texture }, reveal: { value: 0 }, gone: { value: 0 }, color: { value: new THREE.Color(appearance.glow) }, light: { value: new THREE.Color(appearance.light) } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(this.shape, material);
        mesh.visible = false;
        mesh.renderOrder = order;
        scene.add(mesh);
        return mesh;
      };
      return { character, texture, ground: make(3), brand: make(4), fade: 1, brandLife: 0, size: 1, spin: 0 };
    });
  }

  #of(character) {
    return this.sets.find((s) => s.character === character);
  }

  /** 起手中每幀呼叫 */
  draw(character, position, progress, size) {
    const s = this.#of(character);
    s.fade = 0;
    s.size = size;
    s.ground.position.set(position.x, 0.045, position.z);
    s.ground.material.uniforms.reveal.value = Math.min(1, progress * 1.7);
  }

  /** 對手身上的烙印 */
  brand(character, target, size = 0.95, lift = 0) {
    const s = this.#of(character);
    s.brandLife = 0.34;
    s.brandSize = size;
    s.brand.position.set(target.position.x, 1.15 + lift, target.position.z);
  }

  update(dt, camera) {
    for (const s of this.sets) {
      s.ground.visible = s.fade < 1;
      if (s.ground.visible) {
        s.spin += dt * (0.8 + s.fade * 5);
        s.ground.rotation.set(-Math.PI / 2, 0, s.spin);
        s.ground.scale.setScalar(s.size * (1 + s.fade * 0.55)); // 施放後向外張開並碎掉
        s.ground.material.uniforms.gone.value = s.fade;
        s.fade = Math.min(1, s.fade + dt * 3.4);
      }
      s.brand.visible = s.brandLife > 0;
      if (s.brand.visible) {
        const t = 1 - s.brandLife / 0.34;
        s.brand.quaternion.copy(camera.quaternion);
        s.brand.scale.setScalar(s.brandSize * (1.5 - Math.min(1, t * 5) * 0.5)); // 由大縮小，像蓋章
        s.brand.material.uniforms.reveal.value = 1;
        s.brand.material.uniforms.gone.value = Math.max(0, t * 1.6 - 0.6);
        s.brandLife -= dt;
      }
    }
  }

  dispose() {
    for (const { ground, brand, texture } of this.sets) {
      for (const mesh of [ground, brand]) { mesh.removeFromParent(); mesh.material.dispose(); }
      texture.dispose();
    }
    this.shape.dispose();
  }
}
