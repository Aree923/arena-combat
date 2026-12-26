import RAPIER from '@dimforge/rapier3d-compat';
import { ARENA, PHYSICS, TIME } from '../config/gameConfig.js';
import { clampToArena } from './CollisionManager.js';
import { cos, sin, tan } from '../core/exactMath.js';

// 碰撞群組：高 16 位元為所屬群組，低 16 位元為可碰撞的群組
const GROUP_ENVIRONMENT = 0x0001;
const GROUP_CHARACTER = 0x0002;
const ENVIRONMENT_GROUPS = (GROUP_ENVIRONMENT << 16) | GROUP_CHARACTER;
const CHARACTER_GROUPS = (GROUP_CHARACTER << 16) | GROUP_ENVIRONMENT;

let ready = null;
/** WASM 只需初始化一次 */
export function initPhysics() {
  ready ??= RAPIER.init();
  return ready;
}

/**
 * Rapier 世界：地板、環形圍牆與角色膠囊。
 * 角色採 kinematic 控制，與環境的碰撞由 KinematicCharacterController 計算；
 * 角色之間的分離見 CollisionManager。
 */
export class PhysicsWorld {
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -PHYSICS.gravity, z: 0 });
    this.world.timestep = TIME.step;
    this.controller = this.world.createCharacterController(PHYSICS.skin);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.enableSnapToGround(0.15);
    this.bodies = new Map();
    this.#createGround();
    this.#createWalls();
  }

  #createGround() {
    const extent = ARENA.radius + 6;
    this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.5, extent).setTranslation(0, -0.5, 0).setCollisionGroups(ENVIRONMENT_GROUPS),
    );
  }

  #createWalls() {
    const thickness = 0.5;
    const inner = ARENA.radius + PHYSICS.capsuleRadius;
    const half = tan(Math.PI / ARENA.wallSegments) * (inner + thickness * 2) + 0.05;
    for (let i = 0; i < ARENA.wallSegments; i++) {
      const angle = (i / ARENA.wallSegments) * Math.PI * 2;
      const r = inner + thickness;
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(half, ARENA.wallHeight / 2, thickness)
          .setTranslation(sin(angle) * r, ARENA.wallHeight / 2, cos(angle) * r)
          .setRotation({ x: 0, y: sin(angle / 2), z: 0, w: cos(angle / 2) })
          .setCollisionGroups(ENVIRONMENT_GROUPS),
      );
    }
  }

  addCharacter(id, position) {
    const { capsuleRadius: r, capsuleHeight: h } = PHYSICS;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x, position.y + h / 2, position.z),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(h / 2 - r, r).setCollisionGroups(CHARACTER_GROUPS),
      body,
    );
    this.bodies.set(id, { body, collider });
  }

  /**
   * 依碰撞修正位移並更新 position（腳底座標）。
   * @returns {boolean} 是否著地
   */
  moveCharacter(id, position, delta) {
    const { collider } = this.bodies.get(id);
    this.controller.computeColliderMovement(collider, delta, undefined, CHARACTER_GROUPS);
    const moved = this.controller.computedMovement();
    position.x += moved.x;
    position.y += moved.y;
    position.z += moved.z;
    clampToArena(position);
    return this.controller.computedGrounded();
  }

  /** 將最終位置寫回剛體，供下一步查詢 */
  syncCharacter(id, position) {
    const { body } = this.bodies.get(id);
    const center = { x: position.x, y: position.y + PHYSICS.capsuleHeight / 2, z: position.z };
    body.setTranslation(center, true);
    body.setNextKinematicTranslation(center);
  }

  step() {
    this.world.step();
  }

  dispose() {
    this.bodies.clear();
    this.world.removeCharacterController(this.controller);
    this.world.free();
    this.world = null;
  }
}
