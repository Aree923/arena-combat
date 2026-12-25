/**
 * 姿勢資料。骨骼旋轉為 [x, y, z] 弧度，套用順序 YXZ：
 *   x 負值 = 手臂/大腿向前抬；y 正值 = 向角色左側轉；z 負值 = 右臂向外張。
 * at 為 hips 相對綁定位置的位移。
 */
export const STANCE = {
  at: [0, -0.045, 0],
  hips: [0.04, -0.32, 0],
  spine: [0.05, 0.1, 0],
  chest: [0.04, 0.08, 0],
  neck: [0, 0.08, 0],
  head: [0.02, 0.08, 0],
  armR: [-0.12, 0, -0.34],
  foreR: [-0.62, 0, 0],
  handR: [0.95, 0.25, 0],
  armL: [0.12, 0, 0.3],
  foreL: [-0.75, 0, -0.25],
  handL: [0, 0, 0],
  thighL: [-0.42, 0.1, 0.1],
  shinL: [0.42, 0, 0],
  footL: [-0.04, 0, 0],
  thighR: [0.2, -0.2, -0.14],
  shinR: [0.34, 0, 0],
  footR: [-0.52, 0, 0],
};

/** 以 STANCE 為底覆寫部分骨骼 */
const pose = (overrides) => ({ ...STANCE, ...overrides });

const LAND_POSE_BASE = {
  at: [0, -0.25, 0],
  hips: [0.3, 0, 0],
  spine: [0.2, 0, 0],
  thighL: [-1.25, 0.1, 0.12],
  shinL: [1.45, 0, 0],
  footL: [-0.45, 0, 0],
  thighR: [-0.75, -0.1, -0.12],
  shinR: [1.35, 0, 0],
  footR: [-0.9, 0, 0],
  handR: [0.35, 0.25, 0],
};

export const ATTACK1 = {
  windup: pose({
    at: [0, -0.08, -0.06],
    hips: [0.02, -0.7, 0],
    spine: [0.02, -0.25, 0],
    chest: [-0.05, -0.4, 0],
    neck: [0, 0.5, 0],
    head: [0, 0.6, 0],
    armR: [-1.75, -0.95, -0.1],
    foreR: [-1.05, 0, 0],
    handR: [0.35, 0, 0],
    armL: [-0.7, 0.2, 0.25],
    foreL: [-0.9, 0, 0],
    thighL: [-0.55, 0.2, 0.08],
    shinL: [0.75, 0, 0],
    thighR: [0.12, -0.2, -0.15],
    shinR: [0.5, 0, 0],
  }),
  contact: pose({
    at: [0, -0.12, 0.1],
    hips: [0.14, -0.1, 0],
    spine: [0.12, 0.1, 0],
    chest: [0.08, 0.15, 0],
    neck: [-0.1, -0.05, 0],
    head: [-0.1, -0.05, 0],
    armR: [-1.42, -0.1, 0],
    foreR: [-0.12, 0, 0],
    handR: [1.45, 0, 0],
    armL: [0.4, 0, 0.55],
    foreL: [-0.7, 0, 0],
    thighL: [-0.95, 0.05, 0.05],
    shinL: [0.85, 0, 0],
    footL: [-0.05, 0, 0],
    thighR: [0.55, -0.1, -0.1],
    shinR: [0.35, 0, 0],
    footR: [-0.45, 0, 0],
  }),
  finish: pose({
    at: [0, -0.15, 0.12],
    hips: [0.16, 0.4, 0],
    spine: [0.14, 0.3, 0],
    chest: [0.12, 0.42, 0],
    neck: [-0.1, -0.45, 0],
    head: [-0.1, -0.5, 0],
    armR: [-1.05, 1.0, 0],
    foreR: [-0.45, 0, 0],
    handR: [1.5, 0.35, 0],
    armL: [0.75, 0, 0.5],
    foreL: [-0.5, 0, 0],
    thighL: [-1.0, -0.2, 0.05],
    shinL: [0.95, 0, 0],
    footL: [-0.1, 0, 0],
    thighR: [0.6, -0.25, -0.1],
    shinR: [0.4, 0, 0],
    footR: [-0.5, 0, 0],
  }),
};

/** 第二段：由左向右反手橫斬 */
export const ATTACK2 = {
  windup: pose({
    ...ATTACK1.finish,
    at: [0, -0.13, 0.04],
    hips: [0.12, 0.55, 0],
    chest: [0.1, 0.6, 0],
    armR: [-1.35, 1.35, 0],
    foreR: [-1.0, 0, 0],
    handR: [0.9, 0.2, 0],
  }),
  contact: pose({
    ...ATTACK1.contact,
    hips: [0.14, 0.1, 0],
    chest: [0.08, 0, 0],
    armL: [0.5, 0, 0.7],
  }),
  finish: pose({
    ...ATTACK1.contact,
    at: [0, -0.14, 0.12],
    hips: [0.12, -0.45, 0],
    spine: [0.1, -0.25, 0],
    chest: [0.02, -0.4, 0],
    neck: [-0.05, 0.45, 0],
    head: [-0.05, 0.5, 0],
    armR: [-1.3, -1.35, 0],
    foreR: [-0.15, 0, 0],
    handR: [1.35, 0, 0],
    armL: [-0.5, 0, 0.75],
    foreL: [-0.6, 0, 0],
  }),
};

/** 第三段：舉劍過頭後下劈 */
export const ATTACK3 = {
  windup: pose({
    at: [0, 0.01, -0.08],
    hips: [-0.1, -0.25, 0],
    spine: [-0.18, -0.05, 0],
    chest: [-0.22, -0.05, 0],
    neck: [0.2, 0.15, 0],
    head: [0.15, 0.15, 0],
    armR: [-2.75, 0.1, 0.12],
    foreR: [-0.75, 0, 0],
    handR: [0.1, 0, 0],
    armL: [-2.6, -0.1, -0.12],
    foreL: [-0.9, 0, 0],
    thighL: [-0.85, 0, 0.05],
    shinL: [1.0, 0, 0],
    thighR: [0.12, 0, -0.08],
    shinR: [0.1, 0, 0],
    footR: [-0.1, 0, 0],
  }),
  contact: pose({
    ...ATTACK1.contact,
    hips: [0.25, 0, 0],
    chest: [0.18, 0.05, 0],
    armR: [-1.5, 0.15, 0.05],
    foreR: [-0.1, 0, 0],
    handR: [1.3, 0, 0],
    armL: [-1.4, -0.1, -0.15],
    foreL: [-0.4, 0, 0],
  }),
  finish: pose({
    ...ATTACK1.finish,
    at: [0, -0.27, 0.18],
    hips: [0.42, 0, 0],
    spine: [0.28, 0, 0],
    chest: [0.22, 0.05, 0],
    neck: [-0.35, 0, 0],
    head: [-0.35, 0, 0],
    armR: [-1.0, 0.2, 0.1],
    foreR: [-0.15, 0, 0],
    handR: [0.75, 0, 0],
    armL: [-0.75, 0, 0.1],
    foreL: [-0.5, 0, 0],
    thighL: [-1.6, 0, 0.05],
    shinL: [1.25, 0, 0],
    footL: [-0.1, 0, 0],
    thighR: [0.35, 0, -0.08],
    shinR: [0.65, 0, 0],
    footR: [-0.3, 0, 0],
  }),
};

/** Q 焰突：壓低身形蓄力，持劍直刺滑行 */
const THRUST = pose({
  at: [0, -0.24, 0.15],
  hips: [0.5, 0.35, 0],
  spine: [0.15, 0.1, 0],
  chest: [0.05, 0.2, 0],
  neck: [-0.35, -0.3, 0],
  head: [-0.3, -0.3, 0],
  armR: [-1.95, -0.55, 0],
  foreR: [-0.05, 0, 0],
  handR: [1.45, 0, 0],
  armL: [0.9, 0, 0.5],
  foreL: [-0.3, 0, 0],
  thighL: [-1.75, -0.3, 0.05],
  shinL: [1.1, 0, 0],
  footL: [0.1, 0, 0],
  thighR: [0.4, -0.3, -0.05],
  shinR: [0.35, 0, 0],
  footR: [0.2, 0, 0],
});
export const SKILL1 = {
  windup: pose({
    ...ATTACK1.windup,
    at: [0, -0.24, -0.12],
    armR: [0.55, -0.4, -0.35],
    foreR: [-1.6, 0, 0],
    handR: [1.0, 0, 0],
    thighL: [-1.2, 0.2, 0.1],
    shinL: [1.35, 0, 0],
    thighR: [-0.1, -0.2, -0.15],
    shinR: [1.0, 0, 0],
    footR: [-0.6, 0, 0],
  }),
  contact: THRUST,
  finish: THRUST,
};

/** E 熾環：雙手舉劍，跪地插入地面 */
const PLANTED = pose({
  at: [0, -0.42, 0.05],
  hips: [0.35, 0, 0],
  spine: [0.3, 0, 0],
  chest: [0.15, 0, 0],
  neck: [-0.2, 0, 0],
  head: [-0.2, 0, 0],
  armR: [-0.95, 0.35, 0],
  foreR: [-0.45, 0, 0],
  handR: [2.3, 0, 0],
  armL: [-0.95, -0.35, 0],
  foreL: [-0.5, 0, 0],
  thighL: [-1.6, 0, 0.12],
  shinL: [1.55, 0, 0],
  footL: [-0.3, 0, 0],
  thighR: [-0.05, 0, -0.12],
  shinR: [1.6, 0, 0],
  footR: [0.5, 0, 0],
});
export const SKILL2 = {
  windup: pose({
    ...ATTACK3.windup,
    at: [0, 0.03, 0],
    armR: [-2.6, 0.3, 0],
    foreR: [-0.7, 0, 0],
    handR: [2.9, 0, 0],
    armL: [-2.6, -0.3, 0],
    foreL: [-0.8, 0, 0],
  }),
  contact: PLANTED,
  finish: PLANTED,
};

/** R 緋焰天墜：緩緩舉劍聚火，再全力劈下 */
export const ULTIMATE = {
  windup: pose({
    ...ATTACK3.windup,
    hips: [0, -0.2, 0],
    spine: [-0.08, 0, 0],
    chest: [-0.1, 0, 0],
    armR: [-3.0, 0.05, 0.1],
    foreR: [-0.1, 0, 0],
    handR: [1.35, 0, 0],
    armL: [0.2, 0, 0.6],
    foreL: [-0.4, 0, 0],
    thighL: [-0.4, 0.1, 0.12],
    shinL: [0.45, 0, 0],
    thighR: [0.15, -0.2, -0.16],
  }),
  charged: ATTACK3.windup,
  contact: ATTACK3.contact,
  finish: ATTACK3.finish,
};

export const DODGE_POSE = pose({
  at: [0, -0.26, 0],
  hips: [0.55, 0, 0],
  spine: [0.25, 0, 0],
  chest: [0.1, 0, 0],
  neck: [-0.35, 0, 0],
  head: [-0.3, 0, 0],
  armR: [0.75, 0, -0.35],
  foreR: [-0.3, 0, 0],
  handR: [2.4, 0, 0],
  armL: [0.6, 0, 0.45],
  foreL: [-0.7, 0, 0],
  thighL: [-1.75, 0, 0.1],
  shinL: [1.5, 0, 0],
  footL: [-0.1, 0, 0],
  thighR: [0.15, 0, -0.1],
  shinR: [0.7, 0, 0],
  footR: [0.4, 0, 0],
});

export const HIT_POSE = pose({
  at: [0, -0.12, -0.05],
  hips: [-0.12, 0.1, 0],
  spine: [-0.28, 0.12, 0.05],
  chest: [-0.25, 0.2, 0.05],
  neck: [0.15, 0, 0],
  head: [0.38, -0.1, -0.15],
  armR: [-0.35, 0, -0.75],
  foreR: [-0.55, 0, 0],
  handR: [1.2, 0, 0],
  armL: [-0.45, 0, 0.85],
  foreL: [-0.7, 0, 0],
  thighL: [-0.45, 0, 0.12],
  shinL: [0.75, 0, 0],
  thighR: [0.1, 0, -0.15],
  shinR: [0.6, 0, 0],
  footR: [-0.4, 0, 0],
});

export const HEAVY_HIT_POSE = pose({
  ...HIT_POSE,
  at: [0, -0.2, -0.08],
  spine: [-0.1, 0.4, 0.15],
  chest: [-0.12, 0.55, 0.12],
  head: [0.1, 0.45, 0.2],
  armL: [0.3, 0, 1.0],
  thighL: [-0.75, 0, 0.12],
  shinL: [1.15, 0, 0],
});

/** 被擊飛：身體後仰、雙腳離地滑行 */
export const LAUNCHED_POSE = pose({
  ...HIT_POSE,
  at: [0, -0.18, -0.1],
  hips: [-0.55, 0, 0],
  spine: [0.3, 0, 0],
  chest: [0.25, 0, 0],
  head: [0.4, 0, 0],
  armR: [-1.3, 0, -0.5],
  armL: [-1.35, 0, 0.5],
  thighL: [-0.7, 0, 0.1],
  shinL: [0.35, 0, 0],
  thighR: [-0.35, 0, -0.1],
  shinR: [0.4, 0, 0],
  footR: [0.2, 0, 0],
});

/** 滑行後低身煞住 */
export const SKID_POSE = pose({
  ...LAND_POSE_BASE,
  armL: [-0.75, 0, 0.35],
  foreL: [-0.2, 0, 0],
});

/** 破防：失去架勢，劍尖垂地 */
export const DAZED_POSE = pose({
  at: [0, -0.2, 0],
  hips: [0.2, -0.1, 0],
  spine: [0.32, 0, 0.06],
  chest: [0.28, 0, 0.05],
  neck: [0.2, 0, 0],
  head: [0.35, 0, 0.12],
  armR: [-0.35, 0, -0.12],
  foreR: [-0.15, 0, 0],
  handR: [0.75, 0, 0],
  armL: [-0.45, 0, 0.1],
  foreL: [-0.2, 0, 0],
  thighL: [-0.95, 0, 0.18],
  shinL: [1.05, 0, 0],
  footL: [-0.3, 0, 0],
  thighR: [-0.45, 0, -0.2],
  shinR: [1.0, 0, 0],
  footR: [-0.75, 0, 0],
});

export const JUMP_POSE = pose({
  at: [0, 0.02, 0],
  hips: [0.08, 0, 0],
  armR: [-0.3, 0, -0.75],
  armL: [-0.5, 0, 0.8],
  thighL: [-1.15, 0, 0.05],
  shinL: [1.35, 0, 0],
  footL: [0.35, 0, 0],
  thighR: [0.15, 0, -0.05],
  shinR: [0.55, 0, 0],
  footR: [0.5, 0, 0],
});

export const FALL_POSE = pose({
  at: [0, 0, 0],
  hips: [0.12, 0, 0],
  armR: [-0.5, 0, -1.25],
  foreR: [-0.35, 0, 0],
  armL: [-0.4, 0, 1.3],
  foreL: [-0.35, 0, 0],
  thighL: [-0.55, 0, 0.08],
  shinL: [0.65, 0, 0],
  footL: [0.3, 0, 0],
  thighR: [-0.1, 0, -0.08],
  shinR: [0.5, 0, 0],
  footR: [0.4, 0, 0],
});

export const LAND_POSE = pose(LAND_POSE_BASE);

export const KNEEL_POSE = pose({
  at: [0, -0.43, 0],
  hips: [0.15, 0, 0],
  spine: [0.35, 0, 0],
  chest: [0.3, 0, 0],
  neck: [0.25, 0, 0],
  head: [0.3, 0, 0],
  armR: [-0.1, 0, -0.3],
  foreR: [-0.3, 0, 0],
  handR: [1.4, 0.4, 0],
  armL: [0, 0, 0.2],
  foreL: [-0.2, 0, 0],
  thighL: [-0.25, 0, 0.12],
  shinL: [1.75, 0, 0],
  footL: [0.7, 0, 0],
  thighR: [-0.2, 0, -0.12],
  shinR: [1.7, 0, 0],
  footR: [0.7, 0, 0],
});

export const FALLEN_POSE = pose({
  at: [0, -0.77, 0.25],
  hips: [1.5, 0, 0.05],
  spine: [0, 0, 0.05],
  chest: [-0.05, 0, 0],
  neck: [-0.1, 0.4, 0],
  head: [-0.05, 0.75, 0],
  armR: [-2.6, 0, -0.45],
  foreR: [-0.2, 0, 0],
  handR: [1.5, 1.2, 0],
  armL: [-0.2, 0, 0.45],
  foreL: [-0.1, 0, 0],
  thighL: [0.05, 0, 0.14],
  shinL: [0.08, 0, 0],
  footL: [1.2, 0, 0],
  thighR: [-0.05, 0, -0.2],
  shinR: [0.35, 0, 0],
  footR: [1.2, 0, 0],
});

/** 左右鏡射：交換左右骨骼並反轉 y、z 旋轉 */
export function mirror(source) {
  const swap = (key) => key.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L'));
  return Object.fromEntries(
    Object.keys(source).map((key) => {
      const [x, y, z] = source[swap(key)];
      return [key, key === 'at' ? [-x, y, z] : [x, -y, -z]];
    }),
  );
}
const mirrorSet = (set) => Object.fromEntries(Object.entries(set).map(([k, v]) => [k, mirror(v)]));
/** 雙匕首的左手段 */
export const DAGGER2 = mirrorSet(ATTACK1);
export const DAGGER4 = mirrorSet(ATTACK2);
const CROSS = pose({
  ...ATTACK1.contact,
  at: [0, -0.2, 0.18],
  hips: [0.35, 0, 0],
  chest: [0.12, 0, 0],
  armR: [-1.45, 0.25, 0],
  foreR: [-0.1, 0, 0],
  handR: [1.45, 0, 0],
  armL: [-1.45, -0.25, 0],
  foreL: [-0.1, 0, 0],
  handL: [1.45, 0, 0],
});
export const DAGGER5 = {
  windup: pose({ ...ATTACK1.windup, hips: [0, 0, 0], chest: [-0.1, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], armR: [0.5, 0, -0.5], foreR: [-1.6, 0, 0], handR: [1, 0, 0], armL: [0.5, 0, 0.5], foreL: [-1.6, 0, 0], handL: [1, 0, 0] }),
  contact: CROSS,
  finish: CROSS,
};

const AIM_LEGS = { thighL: [-0.4, 0.4, 0.1], shinL: [0.4, 0, 0], footL: [-0.02, 0, 0], thighR: [0.28, -0.3, -0.14], shinR: [0.25, 0, 0], footR: [-0.4, 0, 0] };
/** 拉弓：側身，左臂持弓前伸，右手拉至臉側 */
const DRAW = pose({
  ...AIM_LEGS, at: [0, -0.05, 0], hips: [0, -0.6, 0], spine: [0, -0.25, 0], chest: [0, -0.35, 0], neck: [0, 0.5, 0], head: [0, 0.65, 0],
  armL: [-1.52, 1.2, 0], foreL: [-0.04, 0, 0], handL: [0, 0, 0], armR: [-1.45, -0.35, 0], foreR: [-2.1, 0, 0], handR: [0, 0, 0],
});
const LOOSE = pose({ ...DRAW, armR: [-1.4, -1.15, 0], foreR: [-1.2, 0, 0], chest: [0, -0.42, 0] });
export const BOW1 = { windup: DRAW, contact: LOOSE, finish: LOOSE };

/** 手槍：單手平舉射擊，擊發後槍口上揚 */
const AIM = pose({
  ...AIM_LEGS, hips: [0, 0.35, 0], spine: [0, 0.1, 0], chest: [0, 0.2, 0], neck: [0, -0.25, 0], head: [0, -0.35, 0],
  armR: [-1.5, -0.62, 0], foreR: [-0.08, 0, 0], handR: [0, 0, 0], armL: [0.3, 0, 0.45], foreL: [-1.1, 0, 0],
});
export const PISTOL1 = { windup: AIM, contact: pose({ ...AIM, armR: [-1.72, -0.62, 0], foreR: [-0.35, 0, 0], handR: [-0.3, 0, 0] }), finish: AIM };

/** 施法：左手前推 */
const PUSH = pose({
  ...AIM_LEGS, at: [0, -0.08, 0.08], hips: [0.1, -0.45, 0], spine: [0.05, -0.2, 0], chest: [0.05, -0.25, 0], neck: [0, 0.4, 0], head: [0, 0.45, 0],
  armL: [-1.5, 0.85, 0], foreL: [-0.08, 0, 0], handL: [-0.9, 0, 0], armR: [0.35, 0, -0.5],
});
export const CAST = { windup: pose({ ...PUSH, at: [0, -0.06, -0.06], hips: [0, 0.3, 0], chest: [0, 0.3, 0], neck: [0, -0.3, 0], head: [0, -0.35, 0], armL: [-0.8, 0.1, 0.3], foreL: [-1.9, 0, 0] }), contact: PUSH, finish: PUSH };

/** 強化自身：收束後張開雙臂 */
const BURST = pose({ at: [0, -0.02, 0], hips: [-0.05, 0, 0], spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [-0.2, 0, 0], armL: [-0.5, 0, 1.25], foreL: [-0.4, 0, 0], armR: [-0.5, 0, -1.25], foreR: [-0.4, 0, 0], handR: [0.6, 0, 0] });
export const SELF = { windup: pose({ at: [0, -0.16, 0], spine: [0.25, 0, 0], chest: [0.2, 0, 0], armL: [-0.9, -0.5, 0], foreL: [-1.6, 0, 0], armR: [-0.9, 0.5, 0], foreR: [-1.6, 0, 0], thighL: [-0.8, 0, 0.12], shinL: [0.95, 0, 0], thighR: [-0.3, 0, -0.12], shinR: [0.8, 0, 0], footR: [-0.5, 0, 0] }), contact: BURST, finish: BURST };

/** 旋身：持劍手平伸，由片段產生器轉動 hips */
export const SPIN = pose({ at: [0, -0.12, 0], hips: [0.1, 0, 0], armR: [-0.15, 0, -1.45], foreR: [-0.05, 0, 0], handR: [1.4, 0, 0], armL: [-0.15, 0, 1.3], foreL: [-0.3, 0, 0] });
