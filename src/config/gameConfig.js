/** 引擎層設定：時間步長、場地、物理、鏡頭、鎖定。戰鬥數值請見 balanceConfig.js。 */
export const TIME = Object.freeze({
  step: 1 / 60, // 模擬固定步長（秒）
  maxFrame: 0.1, // 單一畫面最多補償的時間，避免卡頓後爆量追趕
});

export const ARENA = Object.freeze({
  radius: 13, // 角色中心可到達的最大半徑
  wallHeight: 6,
  wallSegments: 48,
  spawns: Object.freeze({
    player: Object.freeze({ x: 0, z: -6, yaw: 0 }),
    enemy: Object.freeze({ x: 0, z: 6, yaw: Math.PI }),
  }),
});

export const PHYSICS = Object.freeze({
  gravity: 24,
  capsuleRadius: 0.38,
  capsuleHeight: 1.7, // 含上下半球
  fighterSpacing: 1.02, // 兩名角色中心的最小距離；攻擊姿勢會前傾，只用膠囊半徑會疊在一起
  skin: 0.02,
});

export const CAMERA = Object.freeze({
  fov: 50,
  distance: 4.7,
  height: 1.45, // 注視點相對角色腳底
  shoulder: 1.0, // 鎖定時的側移，避免玩家擋住敵人
  minPitch: -0.12,
  maxPitch: 1.1,
  defaultPitch: 0.27,
  minGroundClearance: 0.35,
  sensitivity: 0.0024,
  positionDamping: 12,
  yawDamping: 7,
  offsetReturn: 1.6, // 鎖定時，滑鼠偏移回正速度
  maxLockOffset: 0.9,
});

export const LOCK_ON = Object.freeze({
  acquireRange: 24,
  breakRange: 30,
});
