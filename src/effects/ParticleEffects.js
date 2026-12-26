import * as THREE from 'three';
import { SHAPE } from './elementStyles.js';

const CAPACITY = 1024;

/**
 * 固定容量的粒子池：單一 InstancedBufferGeometry、單一 Draw Call。
 * 池滿時覆寫最舊的粒子，因此數量永遠不會無限成長。
 */
export class ParticlePool {
  #cursor = 0;
  #particles = Array.from({ length: CAPACITY }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), color: new THREE.Color() }));

  constructor(scene) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.offset = attribute('offset', 4); // xyz + 尺寸
    this.streak = attribute('streak', 4); // 速度方向 × 拉伸 + 柔邊
    this.tint = attribute('tint', 4);
    this.form = attribute('form', 4); // 圖形、亂數種子、角度、長寬比
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 offset; attribute vec4 streak; attribute vec4 tint; attribute vec4 form; varying vec2 vP; varying vec4 vTint; varying float vSoft; varying vec2 vForm;
        void main(){
          vP=position.xy*2.; vTint=tint; vSoft=streak.w; vForm=form.xy;
          vec4 c=modelViewMatrix*vec4(offset.xyz,1.);
          vec2 d=(modelViewMatrix*vec4(streak.xyz,0.)).xy; float l=length(d);
          vec2 u=l>1e-4&&form.z==0.?d/l:vec2(sin(form.z),cos(form.z)); vec2 r=vec2(u.y,-u.x);
          float along=1.+form.w+l;
          c.xy+=(r*position.x+u*position.y*along)*offset.w;
          gl_Position=projectionMatrix*c;
        }`,
      fragmentShader: `varying vec2 vP; varying vec4 vTint; varying float vSoft; varying vec2 vForm;
        float h1(float n){ return fract(sin(n*91.7)*43758.5); }
        void main(){ float x=vP.x, y=vP.y, k=vForm.x, s=vForm.y; vec3 c=vTint.rgb; float a;
          if(k<.5){ float d=mix(abs(x)+abs(y),length(vP),vSoft); a=smoothstep(1.,mix(.75,.1,vSoft),d); }
          else if(k<1.5){ // 火舌：底部圓、頂端尖，內芯較亮
            x+=sin(y*3.6+s*40.)*.2*(y+1.)*.5; float w=.62*sqrt(max(0.,1.-pow(min(y+.35,0.)/.62,2.)))*(y>-.35?pow(max(0.,(1.-y)/1.35),.85):1.); float d=abs(x)/max(w,.001); a=step(d,1.)*step(-.97,y); c=mix(c,vec3(1.,.95,.72),step(d+max(0.,y+.35)*1.5,.42)*.7); }
          else if(k<2.5){ // 流線：兩端尖的弧線，旁邊再帶一條細的
            float b=s>.5?1.:-1.; float arc=x*b-.55*(1.-y*y)+.3; float e=1.-y*y; a=max(step(abs(arc),.2*e),step(abs(arc+.42),.07*e)*.7); }
          else if(k<3.5){ // 電弧：折線加一條分叉
            float q=(y*.5+.5)*5.; float i=floor(q); float p0=i<.5?0.:h1(i+s*53.)-.5; float p1=i>3.5?0.:h1(i+1.+s*53.)-.5; float px=mix(p0,p1,fract(q))*1.1; float d=abs(x-px); float f=abs(x-px-(y-.05)*.7*(s>.5?1.:-1.));
            float core=step(d,.13*(1.1-abs(y)*.6)); float fork=step(f,.07)*step(.05,y)*step(y,.75); a=max(max(core,fork),smoothstep(.5,.1,d)*.35*(1.-abs(y))); c=mix(c,vec3(1.),max(core,fork)*.7); }
          else if(k<4.5){ // 水滴：前圓後尖，有高光與深色邊
            float w=.56*(y>.3?sqrt(max(0.,1.-pow((y-.3)/.7,2.))):pow(max(0.,(y+1.)/1.3),1.2)); float d=abs(x)/max(w,.001); a=step(d,1.); c=mix(c*.78,mix(c,vec3(1.),.3),step(d,.72)); c=mix(c,vec3(1.),step(length(vec2(x+.16,(y-.42)*.8)),.15)); }
          else if(k<5.5){ // 碎石：直邊的多角形，三個明暗面
            float g=6.28318/6.; float an=atan(y,x); float i=floor(an/g+.5); float lim=.6+.28*h1(mod(i+6.,6.)+s*31.); a=step(cos(i*g-an)*length(vP),lim); float f=dot(vP,vec2(-.55,.8)); c*=f>.16?1.28:f<-.26?.6:.92; }
          else { // 斬痕：極細的梭形，中間全白
            float w=.2*pow(max(0.,1.-abs(y)),.7); a=step(abs(x),w); c=mix(c,vec3(1.),step(abs(x),w*.6)); }
          a*=vTint.a; if(a<.01) discard; gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  /**
   * shape 見 elementStyles 的 SHAPE；turn、sway、jitter、bounce、spin 為各元素的運動方式，aspect 為長寬比。
   * angle 為固定角度（0 表示朝行進方向）。
   */
  spawn({ position, velocity, color, life, size, drag = 3, gravity = 0, shape = 0, stretch = shape ? 0.01 : 0, soft = 0, turn = 0, sway = 0, jitter = 0, bounce = 0, spin = 0, angle = 0, aspect = 0 }) {
    const q = this.#particles[this.#cursor];
    this.#cursor = (this.#cursor + 1) % CAPACITY;
    q.p.copy(position);
    q.v.copy(velocity);
    q.color.set(color);
    Object.assign(q, { life, max: life, size, drag, gravity, stretch, soft, shape, turn, sway, jitter, bounce, spin, angle, aspect, seed: Math.random() });
  }

  update(dt) {
    let n = 0;
    for (const q of this.#particles) {
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) continue;
      q.v.multiplyScalar(Math.exp(-q.drag * dt));
      q.v.y -= q.gravity * dt;
      if (q.turn) {
        const [c, s] = [Math.cos(q.turn * dt), Math.sin(q.turn * dt)];
        const { x } = q.v;
        q.v.x = x * c + q.v.z * s;
        q.v.z = q.v.z * c - x * s;
      }
      if (q.sway) q.v.x += Math.sin(q.life * 14 + q.seed * 40) * q.sway * dt;
      q.p.addScaledVector(q.v, dt);
      if (q.bounce && q.p.y < 0.06 && q.v.y < 0) { // 碎石落地：彈一下就停
        q.p.y = 0.06;
        q.v.set(q.v.x * 0.5, -q.v.y * q.bounce, q.v.z * 0.5);
        q.spin *= 0.5;
      }
      if (q.spin) q.angle += q.spin * dt;
      const t = q.life / q.max;
      // 煙塵越散越大；石塊與電弧維持大小到最後；其餘逐漸縮小
      const size = q.soft ? q.size * (1.6 - t * 0.6) : q.shape === SHAPE.ROCK ? q.size * Math.min(1, t * 4) : q.shape === SHAPE.BOLT ? q.size : q.size * Math.sqrt(t);
      const leap = q.jitter; // 電弧每幀換位置與形狀
      if (leap) q.seed = Math.random();
      this.offset.setXYZW(n, q.p.x + (leap && (Math.random() - 0.5) * leap), q.p.y + (leap && (Math.random() - 0.5) * leap), q.p.z + (leap && (Math.random() - 0.5) * leap), size);
      this.form.setXYZW(n, q.shape, q.seed, q.angle, q.aspect);
      this.streak.setXYZW(n, q.v.x * q.stretch, q.v.y * q.stretch, q.v.z * q.stretch, q.soft);
      this.tint.setXYZW(n, q.color.r, q.color.g, q.color.b, q.soft ? Math.min(1, t * 1.6) * (1.3 - q.soft * 0.75) : Math.min(1, t * 2));
      n += 1;
    }
    this.active = n;
    this.mesh.geometry.instanceCount = n;
    if (n) this.offset.needsUpdate = this.streak.needsUpdate = this.tint.needsUpdate = this.form.needsUpdate = true;
  }

  clear() {
    for (const q of this.#particles) q.life = 0;
    this.update(0);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
