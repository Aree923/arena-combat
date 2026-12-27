import * as THREE from 'three';
import { NOISE } from './elementShaders.js';
import { MODE } from './elementStyles.js';

const COLS = 4;
const ROWS = 3;
const COUNT = COLS * ROWS;
const CELL = 192;
const SPAN = 3.4; // 一格涵蓋的公尺數，要裝得下舉高的大劍
const LIFE = 0.3;

const VERTEX = 'varying vec2 vUv; varying vec2 vCell; uniform vec4 cell; void main(){ vCell=uv; vUv=uv*cell.zw+cell.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
/** 各元素的殘影以不同方式散開：火往上燒、風被扯長、雷錯位、水搖晃、土碎成塊、物理切成片 */
const FRAGMENT = `varying vec2 vUv; varying vec2 vCell; uniform sampler2D map; uniform vec4 cell; uniform float mode; uniform float t; uniform vec3 color; uniform vec3 light; ${NOISE}
  void main(){
    vec2 q=vCell; float cut=0.;
    if(mode<1.5){ q.y-=t*.05; cut=noise(vec2(q.x*14.,q.y*10.-t*5.))-(1.-q.y)*.25; }
    else if(mode<2.5){ q.x+=(noise(vec2(q.y*26.,2.))-.5)*t*.22; cut=step(.55,fract(q.y*22.))*t; }
    else if(mode<3.5){ q.x+=(hash(vec2(floor(q.y*16.),floor(t*8.)))-.5)*t*.2; cut=step(.75,hash(vec2(floor(q.y*30.),floor(t*9.)))); }
    else if(mode<4.5){ q.x+=sin(q.y*26.+t*9.)*.025*t; cut=noise(q*11.)*.9; }
    else if(mode<5.5){ vec2 b=floor(q*15.); q.y+=t*t*.12*hash(b); cut=hash(b+3.); }
    else { float s=floor(q.y*9.+q.x*3.); q.x+=(mod(s,2.)-.5)*t*.14; cut=0.; }
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) discard;
    float a=texture2D(map,q*cell.zw+cell.xy).a; if(a<.4||cut>1.02-t*.95) discard;
    gl_FragColor=vec4(mix(light,color,smoothstep(0.,.5,t)),(1.-t)*.64);
    #include <colorspace_fragment>
  }`;

/**
 * 輕量殘影：把角色當下的剪影拍進一張小圖，再以一張方片留在原地。
 * 每道殘影只在產生的那一幀多畫一次角色，之後只有兩個三角形，所以 72 名角色都能使用。
 * （12 名角色的「分身」是會出招的完整身體，仍由 CharacterVFX 處理。）
 */
export class Afterimages {
  #next = 0;
  #camera = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 12);
  #dir = new THREE.Vector3();
  #clear = new THREE.Color();
  #queue = [];
  #cold = true;

  constructor(scene, views) {
    this.views = views;
    this.target = new THREE.WebGLRenderTarget(COLS * CELL, ROWS * CELL, { depthBuffer: true, generateMipmaps: false });
    this.ink = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.shape = new THREE.PlaneGeometry(SPAN, SPAN);
    this.items = Array.from({ length: COUNT }, (_, i) => {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          map: { value: this.target.texture }, cell: { value: new THREE.Vector4((i % COLS) / COLS, Math.floor(i / COLS) / ROWS, 1 / COLS, 1 / ROWS) },
          mode: { value: 1 }, t: { value: 0 }, color: { value: new THREE.Color() }, light: { value: new THREE.Color() },
        },
        vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.shape, material);
      mesh.visible = false;
      mesh.renderOrder = 1;
      mesh.userData = { life: 0, col: i % COLS, row: Math.floor(i / COLS) };
      scene.add(mesh);
      return mesh;
    });
  }

  /** 要求在目前位置留下一道殘影；真正的拍攝在 update，那時才拿得到繪圖器 */
  leave(view, position = view.position) {
    this.#queue.push({ view, x: position.x, z: position.z });
  }

  #shoot({ view, x, z }, camera, renderer) {
    const mesh = this.items[this.#next];
    this.#next = (this.#next + 1) % COUNT;
    const { group } = view.model;
    const { col, row } = mesh.userData;
    // 從鏡頭的方向平視拍攝，方片再以同樣的方向放回場景
    this.#dir.copy(camera.position).sub(group.position).normalize();
    this.#camera.position.copy(group.position).addScaledVector(this.#dir, 6);
    this.#camera.position.y += SPAN * 0.42;
    this.#camera.lookAt(group.position.x, group.position.y + SPAN * 0.42, group.position.z);
    this.#camera.updateMatrixWorld();

    // 暫時換成純色材質並略過描邊，只需要剪影；同時避免為每個角色多編譯一組著色器
    const swapped = [];
    group.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      swapped.push([o, o.material]);
      if ([o.material].flat()[0].side === THREE.BackSide) o.visible = false;
      else o.material = this.ink;
    });
    const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
    renderer.getClearColor(this.#clear);
    this.target.viewport.set(col * CELL, row * CELL, CELL, CELL);
    this.target.scissor.copy(this.target.viewport);
    this.target.scissorTest = true;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.autoClear = true;
    renderer.render(group, this.#camera);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(this.#clear, before.alpha);
    renderer.autoClear = before.auto;
    for (const [o, material] of swapped) { o.material = material; o.visible = true; }

    const { uniforms } = mesh.material;
    const { element, appearance } = view.character.config;
    uniforms.mode.value = MODE[element];
    uniforms.color.value.set(appearance.glow);
    uniforms.light.value.set(appearance.light);
    mesh.position.set(x, group.position.y + SPAN * 0.42, z);
    mesh.quaternion.copy(this.#camera.quaternion);
    mesh.userData.life = LIFE;
  }

  update(dt, camera, renderer) {
    if (renderer && this.#cold) {
      this.#cold = false;
      for (const view of this.views) this.#shoot({ view, x: 0, z: 0 }, camera, renderer); // 進場時先拍一次，剪影的著色器才不會到戰鬥中第一次閃避時才編譯
      for (const mesh of this.items) mesh.userData.life = 0;
    }
    if (renderer) for (const shot of this.#queue.slice(0, 2)) this.#shoot(shot, camera, renderer);
    this.#queue.length = 0;
    for (const mesh of this.items) {
      mesh.visible = mesh.userData.life > 0;
      if (!mesh.visible) continue;
      mesh.material.uniforms.t.value = 1 - mesh.userData.life / LIFE;
      mesh.userData.life -= dt;
    }
  }

  dispose() {
    for (const mesh of this.items) { mesh.removeFromParent(); mesh.material.dispose(); }
    this.shape.dispose();
    this.ink.dispose();
    this.target.dispose();
  }
}
