import * as THREE from 'three';
import { HIT_KIND } from '../skills/skillDefinitions.js';
import { SWING } from '../weapons/weaponDefinitions.js';

const FADE = 0.16;

/**
 * 刀光。形狀由攻擊定義的 range 與 arc 產生，
 * 因此玩家看到的刀光就是實際的判定範圍。
 */
export class SlashArc {
  /** 刀光上一點的區域座標；t 為揮砍進度，r 為半徑 */
  static point(def, t, r) {
    if (def.swing === SWING.OVERHEAD) {
      const angle = 1.7 - t * 2.7; // 由頭頂後方劈至前下方
      return [0, Math.sin(angle) * r * 0.85, Math.cos(angle) * r];
    }
    const side = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
    const angle = (t - 0.5) * def.arc * side;
    return [Math.sin(angle) * r, (0.5 - t) * (r / def.range), Math.cos(angle) * r];
  }

  /** 多段攻擊每段左右交替；旋轉攻擊畫成完整一圈 */
  static shape(def, round) {
    if (!def.multiHit) return def;
    if (def.kind === HIT_KIND.AREA) return { id: `${def.id}_ring`, arc: 6.1, range: def.radius };
    return { id: `${def.id}_${round % 2}`, arc: def.arc, range: def.range, swing: round % 2 ? SWING.LEFT_TO_RIGHT : SWING.RIGHT_TO_LEFT };
  }

  static progress(attack) {
    const { multiHit, windup } = attack.def;
    if (!multiHit) return attack.sweep;
    return Math.min(1, Math.max(0, (attack.elapsed - windup - attack.round * multiHit.interval) / (multiHit.interval * 0.75)));
  }

  constructor(scene, color) {
    this.uniforms = {
      head: { value: 0 },
      fade: { value: 0 },
      arc: { value: 1 },
      color: { value: new THREE.Color(color) },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vLocal; void main(){ vUv=uv; vLocal=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float head; uniform float fade; uniform vec3 color; varying vec2 vUv;
        void main(){
          float behind=head-vUv.x; if(behind<0.) discard;
          float tail=1.-smoothstep(0.,.85,behind);
          float inner=mix(.93,.35,pow(tail,.8)); // 新月形：越靠近刀鋒越寬
          float taper=sin(clamp(vUv.x,0.,1.)*3.14159);
          inner=mix(.97,inner,smoothstep(0.,.5,taper));
          float band=smoothstep(inner,inner+.22,vUv.y)*smoothstep(1.,.965,vUv.y);
          float edge=smoothstep(.86,.95,vUv.y);
          float a=band*tail*fade; if(a<.01) discard;
          gl_FragColor=vec4(mix(color,vec3(1.,.98,.92),max(edge,.25)),a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.geometries = new Map();
    this.attack = null;
    this.after = FADE;
    scene.add(this.mesh);
  }

  #geometry(def) {
    if (!this.geometries.has(def.id)) {
      const steps = 40;
      const position = [];
      const uv = [];
      const index = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        for (const [k, r] of [[0, 0.5], [1, def.range]]) {
          position.push(...SlashArc.point(def, t, r));
          uv.push(t, k);
        }
        if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      this.geometries.set(def.id, g);
    }
    return this.geometries.get(def.id);
  }

  /** 每幀由角色目前的攻擊狀態推導，不需額外計時同步 */
  update(dt, view) {
    const { attack } = view.character;
    const slashes = attack && (attack.def.multiHit || (attack.def.kind ?? HIT_KIND.MELEE) === HIT_KIND.MELEE);
    if (slashes && attack.elapsed >= attack.def.windup) {
      const round = attack.def.multiHit ? attack.round : 0;
      if (this.attack !== attack || this.round !== round) {
        this.attack = attack;
        this.round = round;
        this.mesh.geometry = this.#geometry(SlashArc.shape(attack.def, round));
        this.after = 0;
      }
      const sweep = SlashArc.progress(attack);
      this.uniforms.head.value = sweep * 1.02;
      if (sweep >= 1) this.after += dt;
    } else this.after += dt;
    this.uniforms.fade.value = Math.max(0, 1 - this.after / FADE);
    this.mesh.visible = this.uniforms.fade.value > 0;
    if (this.mesh.visible) {
      this.mesh.position.copy(view.position);
      this.mesh.position.y += 1.08;
      this.mesh.rotation.y = view.character.yaw;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    for (const g of this.geometries.values()) g.dispose();
    this.material.dispose();
  }
}
