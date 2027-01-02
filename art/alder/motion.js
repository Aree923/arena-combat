// 動作檢查用：真正的動畫控制器與防穿模程式，分別套在新舊兩個阿爾身上
import * as THREE from 'three';
import { Lighting } from '../../src/scene/Lighting.js';
import { AnimationController } from '../../src/animation/AnimationController.js';
import { BodyClearance } from '../../src/animation/BodyClearance.js';
import { Character } from '../../src/entities/Character.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { createInkClone } from '../../src/models/inkClone.js';
import { createArtModel, loadArt } from '../../src/models/artModel.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';

const WHO = new URLSearchParams(location.search).get('who') || 'fire_sword_male', [element, weapon, gender] = WHO.split('_'); // who=角色編號
export const config = createCharacterConfig({ element, weapon, gender });
const art = await loadArt(config.appearance.design, '/art_preview/');
const HITS = ['flinch', 'light', 'heavy', 'knockback'];

/** 一個只有外觀的角色：可以直接指定動作與時間 */
export class Puppet {
  constructor(kind) {
    this.character = new Character({ id: kind, config, spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
    this.model = kind === 'new' ? createArtModel(art) : kind.startsWith('clone') ? createInkClone(art, { rival: kind === 'cloneRival' }) : kind === 'rival' ? createArtModel(art, { rival: true }) : createCharacterModel(config.appearance, weapon);
    this.animation = new AnimationController(this.model, this.character);
    this.clearance = new BodyClearance(this.model, weapon);
    this.clips = Object.keys(this.animation.actions);
  }
  length(clip) { return (this.animation.actions[clip] ?? this.animation.actions.dodge).getClip().duration; }
  /** t：0～1。前面先跑 1.5 秒讓混合與布料穩定下來 */
  pose(move, t, { warm = true } = {}) {
    const [clip, way] = move.split('@'); // 「動作@角度」：邊往那個方向走邊出手（0 往前、90 往左），速度依招式的 moveScale
    const c = this.character, at = { current: C.IDLE, time: 0, is: (...s) => s.includes(at.current) }, len = this.length(clip); c.velocity = { x: 0, y: 0, z: 0 }; c.attack = null;
    const all = [...c.weapon.attacks, c.weapon.heavy, c.weapon.dash, ...c.skills.list], def = all.find((d) => d.id === clip);
    if (clip === 'walk' || clip === 'run') { at.current = C.MOVING; c.velocity.z = clip === 'run' ? 5.4 : 2.2; } else if (clip.startsWith('dodge')) { at.current = C.DODGING; const [x, z] = { dodge: [0, 1], dodge_back: [0, -1], dodge_left: [1, 0], dodge_right: [-1, 0] }[clip]; c.yaw = 0; c.dodgeDirection = { x, z }; c.velocity.x = x * 6; c.velocity.z = z * 6; } else if (clip.startsWith('hit_')) { at.current = C.HIT; c.reaction = clip.slice(4); } else if (clip === 'stunned') at.current = C.STUNNED; else if (clip === 'defeated') at.current = C.DEFEATED; else if (def) at.current = C.ATTACKING;
    if (clip === 'idle') at.current = C.IDLE;
    Object.defineProperty(c, 'state', { value: at, configurable: true, writable: true });
    const pace = way === undefined ? 0 : c.stats.moveSpeed * (def?.moveScale ?? 0), a0 = way * Math.PI / 180; if (pace) Object.assign(c.velocity, { x: Math.sin(a0) * pace, z: Math.cos(a0) * pace });
    const step = (time, dt) => { at.time = time; if (clip.startsWith('dodge')) { const v = 20 * (1 - time / len); c.velocity.x = c.dodgeDirection.x * v; c.velocity.z = c.dodgeDirection.z * v; } /* 與遊戲相同：一開始最快，線性減到零 */ if (def) c.attack = { def, elapsed: time }; const a = this.animation.actions[clip]; if (['idle', 'walk', 'run'].includes(clip)) a.time = time % len; this.animation.update(dt); if (['idle', 'walk', 'run'].includes(clip)) { a.time = time % len; this.animation.update(0); } this.clearance.update(at.current !== C.DEFEATED); };
    if (warm) for (let i = 0; i < 90; i++) step(0, 1 / 60);
    const n = Math.max(1, Math.round((t * len) * 60)); for (let i = warm ? 1 : n; i <= n; i++) step((i / n) * t * len, 1 / 60);
    this.model.group.updateMatrixWorld(true);
  }
}

const W = 420, H = 520, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); r.setPixelRatio(1); r.setSize(W, H); r.shadowMap.enabled = true; document.body.append(r.domElement);
const scene = new THREE.Scene(), light = new Lighting(scene); const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.ShadowMaterial({ opacity: 0.25 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 60); export const puppets = { new: new Puppet('new'), old: new Puppet('old'), rival: new Puppet('rival'), ...(art.geometry.clone && { clone: new Puppet('clone'), cloneRival: new Puppet('cloneRival') }) }; // rival：同角色對打時的對手配色；clone：水墨分身
window.clips = puppets.new.clips;
/** 骨架圖：把身體畫淡，骨骼畫成錐體疊在上面 */
function skeletonShot(p) {
  r.render(scene, cam); const body = r.domElement.toDataURL(); const over = new THREE.Scene(), V = THREE.Vector3; let count = 0;
  p.model.group.traverse((b) => { if (!b.isBone) return; count += 1; const from = b.getWorldPosition(new V()); over.add(new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })).translateX(from.x).translateY(from.y).translateZ(from.z));
    for (const k of b.children.filter((c) => c.isBone)) { const to = k.getWorldPosition(new V()), d = to.clone().sub(from), m = new THREE.Mesh(new THREE.ConeGeometry(0.02, 1, 4), new THREE.MeshBasicMaterial({ color: 0x1f7ae0 })); m.scale.y = d.length(); m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); over.add(m); } });
  r.render(over, cam); const lines = r.domElement.toDataURL(); return JSON.stringify({ body, lines, count });
}
window.info = () => ({ clips: puppets.new.clips.map((c) => [c, puppets.new.length(c)]), draws: r.info.render });
window.shot = (kind, clip, t, deg = 35, { up = 0.12, dist = 6.4, y = 0.95, flash = 0, x = 0, bones = false, at = null, reveal = 1 } = {}) => {
  const p = puppets[kind]; p.model.setReveal?.(reveal); for (const q of Object.values(puppets)) scene.remove(q.model.group); scene.add(p.model.group); p.model.setFlash(flash); p.pose(clip, t); const a = deg * Math.PI / 180;
  cam.position.set(Math.sin(a) * Math.cos(up) * dist, y + Math.sin(up) * dist, Math.cos(a) * Math.cos(up) * dist); cam.lookAt(0, y, 0); cam.translateX(x); if (at) { const c = at.split(',').map((n) => puppets[kind].model.bones[n].getWorldPosition(new THREE.Vector3())).reduce((u, v, i, l) => u.addScaledVector(v, 1 / l.length), new THREE.Vector3()); cam.position.set(Math.sin(a) * Math.cos(up) * dist, Math.sin(up) * dist, Math.cos(a) * Math.cos(up) * dist).add(c); cam.lookAt(c); } light.sun.position.set(Math.sin(a + 0.6) * 9, 13, Math.cos(a + 0.6) * 9); light.sun.target.position.set(0, 0, 0); if (bones) return skeletonShot(p); r.render(scene, cam); return r.domElement.toDataURL();
};
window.audit = async (...a) => (await import('./audit.js')).audit(...a); window.stretchMap = async (...a) => (await import('./audit.js')).stretchMap(...a); window.stretchEdges = async (...a) => (await import('./audit.js')).stretchEdges(...a); window.counts = async (k) => (await import('./audit.js')).counts(k);
window.ready = true;
