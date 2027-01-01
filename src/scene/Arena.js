import * as THREE from 'three';
import { ARENA } from '../config/gameConfig.js';
import { createRng } from '../core/math.js';
import { INK, createOutlineMaterial, createToonMaterial } from '../models/toonMaterials.js';
import { createFloorTexture } from './floorTexture.js';
import { buildGarden, buildIslands } from './nature.js';
import { buildBanners, buildStructures } from './structures.js';

const PLATFORM_RADIUS = 21;
export const FLOOR_RADIUS = 16.4;
const TAU = Math.PI * 2;

export const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<3;i++){ v+=a*noise(p); p=p*2.03+17.; a*=.5; } return v*1.14; }`;

export const SUN = 'vec3(.62,.30,-.72)';
export const CLOUD_BASE = '-.06';
export const CLOUD_TOP = '.34';

/**
 * 地平線積雲：圓雲團由遠到近堆疊，每一團各自有受光面與背光面。
 * 逐像素疊 12 團很貴，所以只在開場畫一次，存成環狀貼圖。
 */
export function bakeClouds(renderer, paint = (shader) => shader) {
  const target = new THREE.WebGLRenderTarget(Math.min(4096, renderer.capabilities.maxTextureSize), 512, {
    depthBuffer: false,
    type: THREE.HalfFloatType,
    wrapS: THREE.RepeatWrapping,
  });
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: paint(`varying vec2 vUv; ${NOISE}
      void main(){
        float ang=vUv.x*6.2831853, h=mix(${CLOUD_BASE},${CLOUD_TOP},vUv.y); vec3 sun=normalize(${SUN});
        float side=ang-atan(sun.x,sun.z), lit=.5+.5*cos(side), toSun=-sin(side);
        vec3 hi=mix(vec3(.93,.68,.68),vec3(1.,.86,.62),lit), mid=mix(vec3(.66,.43,.56),vec3(.95,.56,.42),lit), lo=mix(vec3(.40,.30,.54),vec3(.66,.36,.42),lit);
        vec4 col=vec4(0.);
        for(int o=0;o<4;o++){
          float f=float(o), n=38.+f*20., x=ang/6.2831853*n, cell=floor(x), w=6.2831853/n;
          for(int j=-1;j<=1;j++){
            float id=mod(cell+float(j)+n,n), u=id/n*6.2831853;
            float r1=hash(vec2(id,f+1.)), r2=hash(vec2(id,f+7.)), r3=hash(vec2(id,f+13.));
            float tower=.052+.042*sin(u*2.+.6)+.04*sin(u*5.+2.1)+.026*sin(u*9.+4.);
            float r=w*(.62+.42*r1);
            vec2 q=vec2((x-cell-float(j)-.5-(r2-.5)*.7)*w,h-tower*(1.-f*.30)+f*.028-(r3-.5)*r*.7)/r;
            q.y*=1.08;
            float inside=step(dot(q,q)*(1.+.22*noise(q*2.6+id)),1.);
            float l=q.y*.86+q.x*toSun*.5;
            vec3 cloud=l>.46?hi:l>-.05?mid:lo;
            cloud=mix(cloud,mix(lo,mid,.55),step(1.5,f)*.4);
            col=mix(col,vec4(cloud,1.),inside);
          }
        }
        gl_FragColor=col;
      }`),
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene().add(quad);
  const camera = new THREE.Camera();
  const draw = () => {
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(previous);
  };
  draw();
  // 顯示卡重置後貼圖內容會消失，必須重畫
  const restore = () => setTimeout(draw);
  renderer.domElement.addEventListener('webglcontextrestored', restore);
  target.addEventListener('dispose', () => { renderer.domElement.removeEventListener('webglcontextrestored', restore); quad.geometry.dispose(); material.dispose(); });
  return target;
}

/** 讓卡通材質依頂點的 sway 權重隨風擺動 */
function addSway(material, time) {
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    base(shader);
    shader.uniforms.swayTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway; uniform float swayTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float gust = sin(swayTime * 1.9 + position.x * 0.7 + position.z * 0.5 - position.y * 1.6);
        transformed.xz += normalize(position.xz) * sway * sway * (gust * 0.2 - 0.14);
        transformed.x += sin(swayTime * 2.7 - position.y * 2.4 + position.z) * sway * 0.07;`);
  };
  material.customProgramCacheKey = () => 'toon-sway';
}

/** 雲海上的浮空神殿競技場。戰鬥範圍內沒有任何障礙物；裝飾都在圍界之外。 */
export class Arena {
  constructor(scene, renderer) {
    this.group = new THREE.Group();
    this.home = new THREE.Group(); // 雲上神殿本身；試煉各區的場景會整組取代它
    this.group.add(this.home);
    this.time = { value: 0 };
    this.#addFloor();
    this.#addBarrier();
    this.#addStructures();
    this.#addSky(renderer);
    this.#addDistance();
    this.#addPetals();
    scene.add(this.group);
  }

  #addFloor() {
    // 地面只有戰鬥範圍與外側步道；外圈石階由 structures 建立
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(FLOOR_RADIUS, 96),
      new THREE.MeshLambertMaterial({ map: createFloorTexture(FLOOR_RADIUS, ARENA.radius) }),
    );
    floor.name = 'floor';
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.home.add(floor);
  }

  /** 半透明界線：角色靠近時才亮起，明確提示不可離開的位置 */
  #addBarrier() {
    const r = ARENA.radius + 0.42;
    this.barrier = {
      time: this.time,
      player: { value: new THREE.Vector3() },
      enemy: { value: new THREE.Vector3() },
      glowLow: { value: new THREE.Vector3(1, 0.62, 0.36) },
      glowHigh: { value: new THREE.Vector3(1, 0.86, 0.62) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.barrier,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vPos; varying vec2 vUv;
        void main(){ vUv=uv; vPos=position+vec3(0.,1.25,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float time; uniform vec3 player; uniform vec3 enemy; uniform vec3 glowLow; uniform vec3 glowHigh; varying vec3 vPos; varying vec2 vUv;
        float near(vec3 p){ return smoothstep(3.6,.4,distance(p.xz,vPos.xz)); }
        void main(){
          float n=max(near(player),near(enemy)*.7);
          vec2 g=vec2(vUv.x*140.,vUv.y*4.+time*.25);
          vec2 d=abs(fract(g)-.5);
          float line=smoothstep(.44,.5,max(d.x,d.y));
          float base=smoothstep(.10,0.,vUv.y)*.35;
          float a=base+n*(line*.8+.12)*(1.-vUv.y);
          gl_FragColor=vec4(mix(glowLow,glowHigh,line)*a,a);
        }`,
    });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.5, 96, 1, true), material);
    wall.position.y = 1.25;
    this.group.add(wall);
  }

  /** 門樓、旗柱、欄杆、岩座與樹。合併成一個網格，連描邊共兩次繪製 */
  #addStructures() {
    const { kit, flames, banners } = buildStructures(PLATFORM_RADIUS);
    this.#addInked(kit, { name: 'structures' });
    this.#addInked(buildGarden(), { name: 'garden', ink: 0x4a2a38 });
    this.#addInked(buildBanners(banners), { sway: this.time, side: THREE.DoubleSide });
    this.#addFlames(flames);
  }

  #addInked(kit, { ink = 0x3d2c38, sway = null, side = THREE.FrontSide, outline = true, name = '' } = {}) {
    const { body, shell } = kit.build();
    const material = createToonMaterial({ shading: 'scene', rimStrength: 0, side });
    if (sway) addSway(material, sway);
    const mesh = new THREE.Mesh(body, material);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    this.home.add(mesh);
    if (!outline || side === THREE.DoubleSide) return;
    const line = new THREE.Mesh(shell, createOutlineMaterial(ink, INK.scene));
    line.name = `${name}-line`;
    line.matrixAutoUpdate = false;
    this.home.add(line);
  }

  /** 火盆的火焰：兩層硬邊火舌，擺動在 GPU 計算 */
  #addFlames(positions) {
    const shape = new THREE.PlaneGeometry(1.15, 1.6).translate(0, 0.62, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: { time: this.time },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying float vSeed;
        void main(){ vUv=uv; vSeed=instanceMatrix[3].x*3.1+instanceMatrix[3].z;
          vec4 c=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform float time; varying vec2 vUv; varying float vSeed;
        void main(){
          vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float t=time*5.+vSeed*7.;
          p.x+=sin(p.y*7.-t)*.13*p.y+sin(p.y*13.-t*1.6)*.06*p.y;
          float w=(1.-p.y)*(.35+1.5*p.y)*.95; float d=abs(p.x)/max(w,.001);
          if(d>1.||p.y<.02) discard;
          float inner=abs(p.x)/max((.72-p.y)*(.35+1.7*p.y)*.85,.001);
          vec3 c=d>.72?vec3(.93,.36,.16):inner<1.&&p.y<.72?vec3(1.,.95,.66):vec3(1.,.66,.25);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    const flames = new THREE.InstancedMesh(shape, material, positions.length);
    positions.forEach((p, i) => flames.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p)));
    flames.name = 'flames';
    flames.frustumCulled = false;
    this.home.add(flames);
  }

  /** 天空：平塗漸層、烘好的積雲與高空薄雲。最後才畫，被地面與建築擋住的像素不必計算 */
  #addSky(renderer) {
    this.clouds = bakeClouds(renderer);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { time: this.time, clouds: { value: this.clouds.texture } },
      vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vDir; uniform float time; uniform sampler2D clouds; ${NOISE}
        void main(){
          vec3 d=normalize(vDir); float h=d.y;
          vec3 col=mix(vec3(1.,.60,.34),vec3(.86,.47,.50),smoothstep(0.,.17,h));
          col=mix(col,vec3(.34,.36,.68),smoothstep(.13,.44,h)); col=mix(col,vec3(.07,.14,.42),smoothstep(.38,.95,h));
          vec3 sun=normalize(${SUN}); float s=max(dot(d,sun),0.);
          col+=vec3(1.,.66,.36)*(pow(s,18.)*.34);
          col=mix(col,vec3(1.,.90,.66),smoothstep(.9928,.9934,s)*.55); col=mix(col,vec3(1.,.98,.90),smoothstep(.9966,.9971,s));
          if(h>.24){ // 高空薄雲：細長、只有兩階
            vec2 q=d.xz/(h+.25); float c=fbm(vec2(q.x*1.1+time*.006,q.y*3.2));
            col=mix(col,vec3(1.,.74,.72),smoothstep(.60,.62,c)*smoothstep(.24,.44,h)*.5);
          }
          if(h<${CLOUD_TOP}){
            // 固定取 LOD 0：角度在正後方跳回 0，自動選擇的層級會在那裡產生一條縫
            vec4 cloud=textureLod(clouds,vec2(atan(d.x,d.z)/6.2831853+time*.00012,(h-(${CLOUD_BASE}))/(${CLOUD_TOP}-(${CLOUD_BASE}))),0.);
            col=mix(col,cloud.rgb/max(cloud.a,.001),cloud.a);
          }
          float lit=.5+.5*dot(normalize(d.xz+1e-5),normalize(sun.xz));
          col=mix(col,mix(vec3(.86,.52,.50),vec3(1.,.66,.46),lit),smoothstep(.02,-.10,h));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), material);
    dome.name = 'sky';
    dome.renderOrder = 2;
    this.home.add(dome);
  }

  /** 雲海與浮島，提供空間深度 */
  #addDistance() {
    const { kit, falls } = buildIslands();
    this.#addInked(kit, { name: 'islands', outline: false });

    const sea = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 185, 72, 8).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { time: this.time },
        vertexShader: `varying vec3 vPos; void main(){ vPos=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.); }`,
        fragmentShader: `uniform float time; varying vec3 vPos; ${NOISE}
          void main(){
            vec2 p=vPos.xz*.045; float n=fbm(p+vec2(time*.012,0.)+fbm(p*1.7-time*.01)*.9);
            vec3 c=n<.40?vec3(.44,.31,.52):n<.52?vec3(.70,.45,.55):n<.66?vec3(.95,.66,.60):vec3(1.,.85,.74);
            c=mix(c,vec3(.97,.62,.50),smoothstep(60.,165.,length(vPos.xz)));
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sea.position.y = -13;
    sea.name = 'sea';
    sea.renderOrder = 1;
    this.home.add(sea);

    // 平台與浮島腳下的雲團
    const rng = createRng(5);
    const count = 54;
    const puff = new THREE.IcosahedronGeometry(1, 2);
    const puffs = new THREE.InstancedMesh(puff, new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vN; varying float vFar;
        void main(){ vN=normalize(mat3(instanceMatrix)*normal); vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.); vFar=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying vec3 vN; varying float vFar;
        void main(){ float l=vN.y*.8+vN.x*.3-vN.z*.3; vec3 c=l>.42?vec3(1.,.88,.78):l>-.05?vec3(.90,.60,.60):vec3(.55,.37,.56);
          gl_FragColor=vec4(mix(c,vec3(.97,.62,.50),smoothstep(50.,150.,vFar)*.7),1.);
          #include <colorspace_fragment>
        }`,
    }), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const near = i < 26;
      const a = rng() * TAU;
      const r = near ? 24 + rng() * 9 : 42 + rng() * 70;
      const s = near ? 1.6 + rng() * 2.4 : 4 + rng() * 6;
      m.compose(new THREE.Vector3(Math.sin(a) * r, near ? -6.5 - rng() * 4 : -12.5 + rng() * 2.5, Math.cos(a) * r), new THREE.Quaternion(), new THREE.Vector3(s * (1.3 + rng() * 0.7), s * 0.62, s * (1.1 + rng() * 0.6)));
      puffs.setMatrixAt(i, m);
    }
    puffs.name = 'puffs';
    puffs.frustumCulled = false;
    this.home.add(puffs);

    // 瀑布：往下流動的硬邊水紋，末端散入雲中
    const water = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      uniforms: { time: this.time },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.x*=1.+(1.-uv.y)*.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float time; varying vec2 vUv; ${NOISE}
        void main(){ float n=noise(vec2(vUv.x*9.,vUv.y*5.+time*1.4)); float edge=abs(vUv.x-.5)*2.+noise(vec2(vUv.y*14.+time*2.,3.))*.22;
          float a=(1.-smoothstep(.93,.95,edge))*smoothstep(0.,.45,vUv.y); if(a<.02) discard;
          gl_FragColor=vec4(n>.62?vec3(1.):n>.35?vec3(.86,.93,.98):vec3(.70,.82,.94),a*.92);
          #include <colorspace_fragment>
        }`,
    }), falls.length);
    falls.forEach((f, i) => water.setMatrixAt(i, f));
    water.frustumCulled = false;
    this.home.add(water);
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
    this.home.add(petals);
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
