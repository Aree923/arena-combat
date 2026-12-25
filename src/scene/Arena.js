import * as THREE from 'three';
import { ARENA } from '../config/gameConfig.js';
import { createRng } from '../core/math.js';
import { loft } from '../models/geometryBuilder.js';
import { createFloorTexture } from './floorTexture.js';

const PLATFORM_RADIUS = 21;
const TAU = Math.PI * 2;

/** 黃昏浮空競技場。戰鬥範圍內沒有任何障礙物；裝飾都在圍界之外。 */
export class Arena {
  constructor(scene) {
    this.group = new THREE.Group();
    this.time = { value: 0 };
    this.#addFloor();
    this.#addBarrier();
    this.#addPillars();
    this.#addSky();
    this.#addIslands();
    this.#addPetals();
    scene.add(this.group);
  }

  #addFloor() {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(PLATFORM_RADIUS, 96),
      new THREE.MeshLambertMaterial({ map: createFloorTexture(PLATFORM_RADIUS, ARENA.radius) }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const rim = new THREE.Mesh(
      loft([[-9, 5, 5], [-5, 13, 13], [-2, 19, 19], [-0.7, 21.2, 21.2], [-0.02, 21.4, 21.4], [0.0, PLATFORM_RADIUS - 0.1, PLATFORM_RADIUS - 0.1]], 64),
      new THREE.MeshLambertMaterial({ color: 0x9a7f80, flatShading: true }),
    );
    this.group.add(floor, rim);
  }

  /** 半透明界線：角色靠近時才亮起，明確提示不可離開的位置 */
  #addBarrier() {
    const r = ARENA.radius + 0.42;
    this.barrier = {
      time: this.time,
      player: { value: new THREE.Vector3() },
      enemy: { value: new THREE.Vector3() },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.barrier,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vPos; varying vec2 vUv;
        void main(){ vUv=uv; vPos=position+vec3(0.,1.25,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float time; uniform vec3 player; uniform vec3 enemy; varying vec3 vPos; varying vec2 vUv;
        float near(vec3 p){ return smoothstep(3.6,.4,distance(p.xz,vPos.xz)); }
        void main(){
          float n=max(near(player),near(enemy)*.7);
          vec2 g=vec2(vUv.x*140.,vUv.y*4.+time*.25);
          vec2 d=abs(fract(g)-.5);
          float line=smoothstep(.44,.5,max(d.x,d.y));
          float base=smoothstep(.10,0.,vUv.y)*.35;
          float a=base+n*(line*.8+.12)*(1.-vUv.y);
          gl_FragColor=vec4(mix(vec3(1.,.62,.36),vec3(1.,.86,.62),line)*a,a);
        }`,
    });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.5, 96, 1, true), material);
    wall.position.y = 1.25;
    this.group.add(wall);
  }

  #addPillars() {
    const count = 16;
    const stone = loft([[0, 0.75, 0.75], [0.35, 0.75, 0.75], [0.4, 0.5, 0.5], [3.4, 0.4, 0.4], [3.45, 0.62, 0.62], [3.75, 0.62, 0.62], [3.76, 0.05, 0.05]], 8);
    const pillars = new THREE.InstancedMesh(stone, new THREE.MeshLambertMaterial({ color: 0xd9c4b2, flatShading: true }), count);
    const flames = new THREE.InstancedMesh(
      loft([[3.85, 0.02, 0.02], [4.05, 0.2, 0.2], [4.25, 0.16, 0.16], [4.65, 0.01, 0.01]], 8),
      new THREE.MeshBasicMaterial({ color: 0xffb066 }),
      count,
    );
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) / count) * TAU;
      m.makeRotationY(-a).setPosition(Math.sin(a) * 19.9, 0, Math.cos(a) * 19.9);
      pillars.setMatrixAt(i, m);
      flames.setMatrixAt(i, m);
    }
    this.group.add(pillars, flames);
  }

  #addSky() {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { time: this.time },
      vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vDir; uniform float time;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+17.; a*=.5; } return v; }
        void main(){
          vec3 d=normalize(vDir);
          vec3 top=vec3(.20,.33,.66), mid=vec3(.62,.62,.86), hor=vec3(1.,.77,.60), low=vec3(.86,.62,.66);
          float h=d.y;
          vec3 col=mix(hor,mid,smoothstep(0.,.28,h)); col=mix(col,top,smoothstep(.2,.8,h));
          col=mix(col,low,smoothstep(0.,-.35,h));
          vec3 sun=normalize(vec3(.62,.30,-.72));
          float s=max(dot(d,sun),0.);
          col+=vec3(1.,.72,.42)*pow(s,24.)*.4; col=mix(col,vec3(1.,.97,.86),smoothstep(.9975,.9982,s));
          vec2 q=d.xz/(abs(h)+.22);
          float c=fbm(q*1.5+time*.008);
          float body=smoothstep(.5,.56,c), lit=smoothstep(.57,.66,fbm(q*1.5+time*.008+sun.xz*.12));
          vec3 cloud=mix(vec3(1.,.93,.86),vec3(.88,.70,.76),lit);
          col=mix(col,cloud,body*smoothstep(.62,.12,h)*smoothstep(-.6,-.1,h)*.9);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), material);
    dome.renderOrder = -1;
    this.group.add(dome);
  }

  /** 遠方浮島，提供空間深度 */
  #addIslands() {
    const rng = createRng(21);
    const rock = new THREE.InstancedMesh(
      loft([[-1.5, 0.05, 0.05], [-0.9, 0.35, 0.3], [-0.3, 0.8, 0.7], [0, 1, 0.9], [0.05, 0.94, 0.84], [0.06, 0.02, 0.02]], 9),
      new THREE.MeshLambertMaterial({ color: 0x8f7f9c, flatShading: true }),
      14,
    );
    const grove = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshLambertMaterial({ color: 0xe58d86, flatShading: true }),
      14 * 3,
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + rng() * 0.3;
      const r = 48 + rng() * 45;
      const s = 4 + rng() * 8;
      const p = new THREE.Vector3(Math.sin(a) * r, -6 + rng() * 20, Math.cos(a) * r);
      rock.setMatrixAt(i, m.compose(p, q, new THREE.Vector3(s, s, s)));
      for (let k = 0; k < 3; k++) {
        const t = s * (0.45 + rng() * 0.55);
        const o = new THREE.Vector3((rng() - 0.5) * s, t * 0.35, (rng() - 0.5) * s).add(p);
        grove.setMatrixAt(i * 3 + k, m.compose(o, q, new THREE.Vector3(t, t * 0.85, t)));
      }
    }
    this.group.add(rock, grove);
  }

  /** 飄落花瓣：完全在 GPU 計算，無 CPU 成本 */
  #addPetals() {
    const count = 260;
    const rng = createRng(3);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const material = new THREE.ShaderMaterial({
      uniforms: { time: this.time },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time; varying float vSpin;
        void main(){
          vec3 p=vec3((position.x-.5)*44.,mod(position.y*11.-time*(.35+position.z*.35),11.),(position.z-.5)*44.);
          p.x+=sin(time*.7+position.y*40.)*.9; p.z+=cos(time*.5+position.x*40.)*.9;
          p.xz+=vec2(mod(time*.6,44.),0.); p.x=mod(p.x+22.,44.)-22.;
          vSpin=time*(1.+position.x*2.)+position.y*30.;
          vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(26.,75./-v.z);
        }`,
      fragmentShader: `varying float vSpin;
        void main(){ vec2 p=gl_PointCoord-.5; float c=cos(vSpin),s=sin(vSpin); p=mat2(c,-s,s,c)*p; p.y*=1.6+abs(sin(vSpin*.7))*1.6;
          float a=smoothstep(.42,.34,length(p)); if(a<.05) discard; gl_FragColor=vec4(1.,.66,.62,a*.85);
          #include <colorspace_fragment>
        }`,
    });
    const petals = new THREE.Points(geometry, material);
    petals.frustumCulled = false;
    this.group.add(petals);
  }

  update(dt) {
    this.time.value += dt;
  }

  /** 讓界線知道角色位置 */
  trackCharacters(player, enemy) {
    this.barrier.player.value.copy(player);
    this.barrier.enemy.value.copy(enemy);
  }
}
