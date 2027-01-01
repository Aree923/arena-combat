import * as THREE from 'three';

const VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

/**
 * 畫完之後的光暈與調色。直接讀取畫布已經畫好的內容，因此原本的著色器、抗鋸齒與混色都不受影響。
 * 光暈在四分之一解析度計算；只有「又亮又鮮豔」的地方會發光（火焰、刀光、元素特效），淺色的石地與天空不會。
 */
export class PostGlow {
  #size = new THREE.Vector2();
  #copy = null;
  #targets = [];
  #camera = new THREE.Camera();
  #scene = new THREE.Scene();

  constructor(renderer) {
    this.renderer = renderer;
    this.pick = pass(`varying vec2 vUv; uniform sampler2D source; uniform vec2 texel;
      vec3 glow(vec2 o){ vec3 c=texture2D(source,vUv+o*texel).rgb; float hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b));
        return c*smoothstep(.30,.62,(hi-lo)*smoothstep(.80,.97,hi)); }
      void main(){ gl_FragColor=vec4((glow(vec2(-1.))+glow(vec2(1.,-1.))+glow(vec2(-1.,1.))+glow(vec2(1.)))*.25,1.); }`, { source: { value: null }, texel: { value: new THREE.Vector2() } });
    this.blur = pass(`varying vec2 vUv; uniform sampler2D source; uniform vec2 texel;
      void main(){ vec3 c=texture2D(source,vUv).rgb*.227;
        c+=(texture2D(source,vUv+texel*1.385).rgb+texture2D(source,vUv-texel*1.385).rgb)*.316;
        c+=(texture2D(source,vUv+texel*3.231).rgb+texture2D(source,vUv-texel*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`, { source: { value: null }, texel: { value: new THREE.Vector2() } });
    this.final = pass(`varying vec2 vUv; uniform sampler2D source; uniform sampler2D near_; uniform sampler2D wide; uniform vec3 warm;
      void main(){
        vec3 c=texture2D(source,vUv).rgb; float l=dot(c,vec3(.30,.59,.11));
        c=mix(vec3(l),c,1.16);                                                   // 飽和度
        c=mix(c,c*c*(3.-2.*c),.34);                                              // 對比：暗部更沉、亮部更亮
        c+=mix(vec3(.004,.002,.038),warm,smoothstep(.15,.80,l)); // 暗部偏藍紫、亮部偏暖
        vec3 g=texture2D(near_,vUv).rgb*.8+texture2D(wide,vUv).rgb*1.3; c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(g,0.,1.)*.85);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.42;
        gl_FragColor=vec4(c,1.); }`, { source: { value: null }, near_: { value: null }, wide: { value: null }, warm: { value: new THREE.Vector3(0.022, 0.006, -0.022) } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.#scene.add(this.quad);
  }

  #resize() {
    const { width, height } = this.renderer.getDrawingBufferSize(this.#size);
    if (this.#copy && this.#copy.image.width === width && this.#copy.image.height === height) return;
    this.release();
    this.#copy = new THREE.FramebufferTexture(width, height);
    this.#copy.minFilter = this.#copy.magFilter = THREE.LinearFilter;
    this.#targets = [4, 4, 12, 12].map((k) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(width / k)), Math.max(1, Math.round(height / k)), { depthBuffer: false }));
  }

  #draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.#scene, this.#camera);
  }

  #soften(from, to, back) {
    const { source, texel } = this.blur.uniforms;
    for (const [a, b, x, y] of [[from, to, 1, 0], [to, back, 0, 1]]) {
      source.value = a.texture;
      texel.value.set(x / a.width, y / a.height);
      this.#draw(this.blur, b);
    }
  }

  render() {
    this.#resize();
    const { renderer } = this;
    const [near, spare, wide, wideSpare] = this.#targets;
    const { autoReset } = renderer.info;
    renderer.info.autoReset = false; // 效能數字仍以場景本身為準
    renderer.copyFramebufferToTexture(this.#copy);
    this.pick.uniforms.source.value = this.#copy;
    this.pick.uniforms.texel.value.set(1 / this.#copy.image.width, 1 / this.#copy.image.height);
    this.#draw(this.pick, near);
    this.#soften(near, spare, near);
    this.#soften(near, wideSpare, wide);
    const u = this.final.uniforms;
    u.source.value = this.#copy;
    u.near_.value = near.texture;
    u.wide.value = wide.texture;
    this.#draw(this.final, null);
    renderer.info.autoReset = autoReset;
  }

  release() {
    this.#copy?.dispose();
    this.#targets.forEach((t) => t.dispose());
    this.#copy = null;
    this.#targets = [];
  }
}
