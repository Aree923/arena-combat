/**
 * 技能編排：把元素粒子排成圖案。每招由起手、施放、命中三段組成，組合寫在 skillLooks.js。
 * 圖案與元素無關，元素決定粒子的形狀；因此「風的螺旋」與「雷的螺旋」是兩種東西。
 *
 * 起手的圖案一律避開角色胸口到頭部的正中央，動作才看得清楚。
 */
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

/** 角色自身座標（右、上、前）轉成世界座標後噴出一顆 */
function local({ emitter, owner, x, z, yaw }) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return (right, up, front, vr, vu, vf, o) =>
    emitter.mote(owner, x + front * s + right * c, up, z + front * c - right * s, vf * s + vr * c, vu, vf * c - vr * s, o);
}

/** 起手：持續呼叫，t 為 0..1 的進度，clock 為秒 */
export const CASTS = {
  gather: (put, t) => { const a = rnd(0, TAU); const r = rnd(1.5, 2.1) * (1.1 - t * 0.4); put(Math.sin(a) * r, rnd(0.2, 1.8), Math.cos(a) * r, -Math.sin(a) * 6, 0.3, -Math.cos(a) * 6, { life: 0.24, drag: 0.5 }); },
  rise: (put) => { const a = rnd(0, TAU); put(Math.sin(a) * 0.95, 0.1, Math.cos(a) * 0.95, 0, rnd(3, 5), 0, { life: 0.4, drag: 1.4 }); },
  helix: (put, t, clock) => { const h = (clock * 2.6) % 1; for (const o of [0, Math.PI]) { const a = clock * 13 + o; put(Math.sin(a) * 0.9, 0.1 + h * 2, Math.cos(a) * 0.9, Math.cos(a) * 3, 0.8, -Math.sin(a) * 3, { life: 0.26 }); } },
  orbit: (put, t, clock) => { for (let i = 0; i < 3; i++) { const a = clock * 9 + (i / 3) * TAU; put(Math.sin(a) * 1.05, 1.05 + Math.sin(a * 2) * 0.12, Math.cos(a) * 1.05, Math.cos(a) * 1.5, 0, -Math.sin(a) * 1.5, { life: 0.2, size: 0.24, bright: i === 0 }); } },
  blade: (put, t) => { const h = Math.random(); put(0.42 + h * 0.25, 1 + h * 1.5, 0.35 + h * 0.4, 0.4, rnd(0.6, 2.2), 0.3, { life: 0.22, size: 0.14 + t * 0.12, bright: h > 0.6 }); },
  pulse: (put, t, clock) => { const a = rnd(0, TAU); const k = (clock * 3.2) % 1; put(Math.sin(a) * (0.4 + k * 1.3), 0.08, Math.cos(a) * (0.4 + k * 1.3), Math.sin(a) * 2, 0.15, Math.cos(a) * 2, { life: 0.2, size: 0.2 }); },
  petals: (put) => { const a = rnd(0, TAU); const r = rnd(0.7, 1.5); put(Math.sin(a) * r, rnd(1.7, 2.4), Math.cos(a) * r, Math.cos(a) * 1.4, -1.3, -Math.sin(a) * 1.4, { life: 0.7, size: 0.17, drag: 0.6 }); },
  wings: (put) => { const side = Math.random() < 0.5 ? -1 : 1; const k = Math.random(); put(side * (0.35 + k * 1.15), 1.25 + k * 0.75 * Math.sin(k * 2.2), -0.35 - k * 0.2, side * (1.4 + k), rnd(0.4, 1.6), -0.4, { life: 0.26, size: 0.26 }); },
  halo: (put, t, clock) => { const a = clock * 11 + (Math.random() < 0.5 ? 0 : Math.PI); put(Math.sin(a) * 0.55, 2.2, Math.cos(a) * 0.55, Math.cos(a) * 2, 0, -Math.sin(a) * 2, { life: 0.24, size: 0.15, bright: true }); },
  corners: (put) => { const k = Math.floor(Math.random() * 4); const a = Math.PI / 4 + (k * Math.PI) / 2; put(Math.sin(a) * 1.35, 0.1, Math.cos(a) * 1.35, 0, rnd(4, 7), 0, { life: 0.3, size: 0.22, drag: 3 }); },
  rail: (put) => { const side = Math.random() < 0.5 ? -0.42 : 0.42; put(side, 0.1, rnd(-0.8, 1.6), 0, 0, 7, { life: 0.2, size: 0.17, drag: 1 }); },
  twinkle: (put, t, clock) => { const k = Math.floor(clock * 14); const a = k * 2.4; put(Math.sin(a) * 0.95, 0.4 + ((k * 0.37) % 1) * 1.6, Math.cos(a) * 0.95, 0, 0, 0, { life: 0.12, size: 0.24, bright: true }); },
  sink: (put) => { const a = rnd(0, TAU); const r = rnd(0.8, 1.3); put(Math.sin(a) * r, 2.6, Math.cos(a) * r, 0, -8, 0, { life: 0.26, size: 0.18, drag: 0.4 }); },
  fan: (put) => { const a = rnd(-1.15, 1.15); put(Math.sin(a) * 0.6, 0.9 + Math.cos(a) * 0.55, -0.5, Math.sin(a) * 5, Math.cos(a) * 4, -0.6, { life: 0.2, size: 0.22, drag: 4 }); },
  cross: (put, t) => { const k = Math.floor(Math.random() * 4); const a = (k * Math.PI) / 2; const r = rnd(0.5, 0.8 + t); put(Math.sin(a) * r, 0.08, Math.cos(a) * r, Math.sin(a) * 4, 0, Math.cos(a) * 4, { life: 0.24, size: 0.2 }); },
  focus: (put, t) => { const a = rnd(0, TAU); const r = 0.75 * (1.15 - t); put(Math.sin(a) * r, 1.25 + Math.cos(a) * r, rnd(1.4, 2), -Math.sin(a) * 2, -Math.cos(a) * 2, -4, { life: 0.2, size: 0.15, bright: t > 0.7 }); },
};

/** 每 1/60 秒的粒子量；沒列出的為 1 */
const CAST_RATE = { orbit: 0.45, helix: 0.7, halo: 0.8, petals: 0.5, twinkle: 0.35, corners: 1.4 };

/** 施放：一次噴出。size 依技能範圍縮放 */
export const RELEASES = {
  cone: (put, s) => { for (let i = 0; i < 26; i++) { const a = rnd(-0.7, 0.7); const v = rnd(7, 14) * s; put(Math.sin(a) * 0.5, rnd(0.4, 1.4), 0.5, Math.sin(a) * v, rnd(-0.3, 1.2), Math.cos(a) * v, { life: 0.34, size: 0.26, drag: 4 }); } },
  ring: (put, s) => { for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; put(Math.sin(a) * 0.5, 0.3, Math.cos(a) * 0.5, Math.sin(a) * 11 * s, 0.4, Math.cos(a) * 11 * s, { life: 0.34, size: 0.24, drag: 4 }); } },
  cross: (put, s) => { for (let i = 0; i < 28; i++) { const d = i % 2 ? 1 : -1; const k = rnd(-1, 1); put(k * 1.5 * s, 1.1 + k * d * 1.1, 0.9, k * 3, k * d * 2, 2.5, { life: 0.26, size: 0.24, bright: i % 3 === 0 }); } },
  column: (put, s) => { for (let i = 0; i < 26; i++) { const a = rnd(0, TAU); const r = rnd(0, 0.5) * s; put(Math.sin(a) * r, 0.1, 0.5 + Math.cos(a) * r, 0, rnd(5, 13), 0, { life: 0.4, size: 0.28, drag: 2.4 }); } },
  nova: (put, s) => { for (let i = 0; i < 34; i++) { const a = rnd(0, TAU); const u = rnd(-0.4, 1); const f = Math.sqrt(1 - u * u); const v = rnd(8, 12) * s; put(0, 1.05, 0, Math.sin(a) * f * v, u * v, Math.cos(a) * f * v, { life: 0.32, size: 0.24, drag: 5 }); } },
  lance: (put, s) => { for (let i = 0; i < 24; i++) put(rnd(-0.14, 0.14), 1.05 + rnd(-0.14, 0.14), 0.5 + i * 0.05, rnd(-0.4, 0.4), 0, rnd(12, 26) * s, { life: 0.26, size: 0.22, drag: 5, bright: i % 3 === 0 }); },
  twin: (put, s) => { for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; const k = (i / 26) * 1.5; put(side * Math.sin(k) * 1.1, 1.05, Math.cos(k) * 1.1, side * Math.cos(k) * 9 * s, 0.2, 4 * s, { life: 0.28, size: 0.24, drag: 4 }); } },
  rays: (put, s) => { for (let r = 0; r < 8; r++) for (let i = 0; i < 4; i++) { const a = (r / 8) * TAU; const v = (6 + i * 4) * s; put(Math.sin(a) * 0.4, 0.15, Math.cos(a) * 0.4, Math.sin(a) * v, 0, Math.cos(a) * v, { life: 0.34, size: 0.24, drag: 3.4, bright: i === 3 }); } },
  vortex: (put, s) => { for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU * 2; const r = (0.5 + (i / 34) * 1.5) * s; put(Math.sin(a) * r, 0.2 + (i / 34) * 1.6, Math.cos(a) * r, Math.cos(a) * 8, 1, -Math.sin(a) * 8, { life: 0.38, size: 0.24, drag: 2 }); } },
  shatter: (put, s) => { for (let i = 0; i < 30; i++) { const a = rnd(0, TAU); const r = rnd(0.3, 1); put(Math.sin(a) * r, rnd(0.2, 1.9), Math.cos(a) * r, Math.sin(a) * rnd(1, 7) * s, rnd(-1, 4), Math.cos(a) * rnd(1, 7) * s, { life: 0.4, size: rnd(0.12, 0.32), drag: 3 }); } },
  float: (put, s) => { for (let i = 0; i < 24; i++) { const a = rnd(0, TAU); const r = rnd(0.4, 1.8) * s; put(Math.sin(a) * r, rnd(0.1, 0.9), Math.cos(a) * r, Math.cos(a) * 1.2, rnd(1.4, 2.8), -Math.sin(a) * 1.2, { life: 0.85, size: 0.22, drag: 0.8 }); } },
  sweep: (put, s) => { for (let i = 0; i < 28; i++) { const a = -1.3 + (i / 28) * 2.6; put(Math.sin(a) * 1.5 * s, 0.6, Math.cos(a) * 1.5 * s, Math.cos(a) * 7, 0.3, -Math.sin(a) * 7 + 2, { life: 0.3, size: 0.28, drag: 3 }); } },
  rain: (put, s) => { for (let i = 0; i < 24; i++) { const a = rnd(0, TAU); const r = rnd(0.2, 1.8) * s; put(Math.sin(a) * r, rnd(2.6, 4), 1 + Math.cos(a) * r, 0, -rnd(9, 14), 0, { life: 0.3, size: 0.2, drag: 0.2 }); } },
  crescent: (put, s) => { for (let i = 0; i < 28; i++) { const k = (i / 27) * 2 - 1; const thick = 1 - k * k; put(k * 1.3 * s, 1.05 + k * 0.5, 0.7 + thick * 0.6, k * 2, 0, 7 * s * (0.6 + thick * 0.6), { life: 0.3, size: 0.12 + thick * 0.22, drag: 4, bright: i % 4 === 0 }); } },
  pillars: (put, s) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const a = Math.PI / 4 + (k * Math.PI) / 2; put(Math.sin(a) * 1.5 * s, 0.1 + i * 0.1, Math.cos(a) * 1.5 * s, 0, 4 + i * 1.1, 0, { life: 0.42, size: 0.26, drag: 2.4 }); } },
  skyward: (put, s) => { for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU * 3; put(Math.sin(a) * 0.6 * s, 0.1 + i * 0.03, Math.cos(a) * 0.6 * s, -Math.sin(a) * 0.8, rnd(9, 16), -Math.cos(a) * 0.8, { life: 0.44, size: 0.26, drag: 1.8, bright: i % 4 === 0 }); } },
};

/** 命中：y 軸朝上、z 軸為攻擊方向，原點在對手身上 */
export const HITS = {
  slash: (put) => { for (let i = 0; i < 16; i++) { const k = rnd(-1, 1); const d = i % 2 ? 1 : -1; put(k * 0.8, 1.1 + k * d * 0.8, -0.35, k * 7, k * d * 7, 0, { life: 0.18, size: 0.2, drag: 5, bright: true }); } },
  pierce: (put) => { for (let i = 0; i < 16; i++) put(rnd(-0.1, 0.1), 1.1 + rnd(-0.1, 0.1), -0.6 + i * 0.08, 0, 0, rnd(9, 20), { life: 0.2, size: 0.18, drag: 5, bright: i % 2 === 0 }); },
  uplift: (put) => { for (let i = 0; i < 16; i++) { const a = rnd(0, TAU); put(Math.sin(a) * 0.4, 0.2, Math.cos(a) * 0.4, 0, rnd(5, 9), 0, { life: 0.34, size: 0.22, drag: 2.6 }); } },
  implode: (put) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; put(Math.sin(a) * 1.7, 1.1, Math.cos(a) * 1.7, -Math.sin(a) * 9, 0, -Math.cos(a) * 9, { life: 0.2, size: 0.2, drag: 0.5 }); } },
  bloom: (put) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; const v = i % 4 < 2 ? 6.5 : 3.6; put(0, 1.1, -0.3, Math.sin(a) * v, Math.cos(a) * v, 0, { life: 0.36, size: 0.24, drag: 5 }); } },
  crown: (put) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; put(Math.sin(a) * 0.5, 0.2, Math.cos(a) * 0.5, Math.sin(a) * 3.4, i % 3 === 0 ? 7 : 4, Math.cos(a) * 3.4, { life: 0.34, size: 0.22, drag: 3 }); } },
  crescent: (put) => { for (let i = 0; i < 18; i++) { const a = -1.4 + (i / 17) * 2.8; put(Math.sin(a) * 0.9, 1.1 + Math.cos(a) * 0.9 - 0.3, -0.35, Math.cos(a) * 5, -Math.sin(a) * 5, 0, { life: 0.22, size: 0.2, drag: 4, bright: true }); } },
  star: (put) => { for (let i = 0; i < 20; i++) { const a = (Math.floor(i / 4) / 5) * TAU; const v = 3 + (i % 4) * 3.2; put(0, 1.1, -0.35, Math.sin(a) * v, Math.cos(a) * v, 0, { life: 0.26, size: 0.18, drag: 4, bright: true }); } },
  stamp: (put) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; put(Math.sin(a) * 0.95, 1.1 + Math.cos(a) * 0.95, -0.3, Math.cos(a) * 2.4, -Math.sin(a) * 2.4, 0, { life: 0.26, size: 0.16, drag: 2 }); } },
  quake: (put) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; put(Math.sin(a) * 0.4, 0.1, Math.cos(a) * 0.4, Math.sin(a) * 9, rnd(0, 1.2), Math.cos(a) * 9, { life: 0.3, size: 0.24, drag: 4.5 }); } },
  link: (put) => { for (let i = 0; i < 18; i++) put(rnd(-0.12, 0.12), 1.1 + rnd(-0.12, 0.12), -0.4 - i * 0.16, 0, 0, -3, { life: 0.2, size: 0.18, drag: 2, bright: i % 3 === 0 }); },
  drip: (put) => { for (let i = 0; i < 16; i++) { const a = rnd(0, TAU); put(Math.sin(a) * rnd(0.1, 0.6), rnd(1.6, 2.2), Math.cos(a) * rnd(0.1, 0.6), 0, -rnd(3, 6), 0, { life: 0.34, size: 0.18, drag: 0.4 }); } },
};

export class Choreography {
  #owed = new Map();
  #clock = 0;

  constructor(emitter) {
    this.emitter = emitter;
  }

  tick(dt) {
    this.#clock += dt;
  }

  /** @param {number} bursts 距上次經過幾個 1/60 秒 */
  cast(name, owner, position, progress, bursts, power = 1) {
    const put = local({ emitter: this.emitter, owner, x: position.x, z: position.z, yaw: owner.yaw });
    const owed = (this.#owed.get(owner) ?? 0) + bursts * (CAST_RATE[name] ?? 1) * power;
    const n = Math.min(6, Math.floor(owed));
    this.#owed.set(owner, owed - Math.floor(owed));
    for (let i = 0; i < n; i++) CASTS[name](put, progress, this.#clock + i * 0.004);
  }

  release(name, owner, position, size = 1) {
    RELEASES[name](local({ emitter: this.emitter, owner, x: position.x, z: position.z, yaw: owner.yaw }), size);
  }

  hit(name, owner, target, direction) {
    HITS[name](local({ emitter: this.emitter, owner, x: target.position.x, z: target.position.z, yaw: Math.atan2(direction.x, direction.z) }));
  }
}
