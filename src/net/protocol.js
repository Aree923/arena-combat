import { COMBAT_STATE } from '../combat/CombatState.js';

/**
 * 真人對戰的通訊格式，伺服器與瀏覽器共用。
 * 文字訊息（JSON）用於大廳與房間；二進位訊息用於對戰中的操作與逐步紀錄。
 */
export const PROTOCOL_VERSION = 1;
export const TICK_RATE = 60;
export const SYNC_EVERY = 6; // 每 6 步（0.1 秒）附上一次權威狀態
export const NAME_LIMIT = 12;
export const CODE_LENGTH = 5;
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 沒有容易看錯的 I L O 0 1

export const SIDES = Object.freeze(['player', 'enemy']);

/** 操作：方向、鏡頭角度、按下的按鍵。客戶端能送的只有這些，沒有位置、傷害或 HP */
export const INPUT_BYTES = 5;
const PRESSES = Object.freeze(['attack', 'dodge', 'lock', 'skill1', 'skill2', 'ultimate']);
const HOLD_BIT = 1 << 6;
const YAW_SCALE = 32767 / Math.PI;

export const createInput = () => ({ x: 0, y: 0, yaw: 0, pressed: new Set(), hold: false });

const toByte = (v) => Math.max(-100, Math.min(100, Math.round((Number.isFinite(v) ? v : 0) * 100)));

export function writeInput(view, offset, { x, y, yaw, pressed, hold }) {
  view.setInt8(offset, toByte(x));
  view.setInt8(offset + 1, toByte(y));
  const wrapped = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  view.setInt16(offset + 2, Math.round((Number.isFinite(wrapped) ? wrapped : 0) * YAW_SCALE));
  let bits = hold ? HOLD_BIT : 0;
  PRESSES.forEach((action, i) => pressed.has(action) && (bits |= 1 << i));
  view.setUint8(offset + 4, bits);
}

export function readInput(view, offset) {
  const bits = view.getUint8(offset + 4);
  return {
    x: Math.max(-1, Math.min(1, view.getInt8(offset) / 100)),
    y: Math.max(-1, Math.min(1, view.getInt8(offset + 1) / 100)),
    yaw: view.getInt16(offset + 2) / YAW_SCALE,
    pressed: new Set(PRESSES.filter((_, i) => bits & (1 << i))),
    hold: (bits & HOLD_BIT) !== 0,
  };
}

/** 客戶端 → 伺服器：一份操作 */
export const INPUT_MESSAGE = 1;
export function encodeInput(input) {
  const buffer = new ArrayBuffer(1 + INPUT_BYTES);
  const view = new DataView(buffer);
  view.setUint8(0, INPUT_MESSAGE);
  writeInput(view, 1, input);
  return buffer;
}

/** 權威狀態：伺服器說了算的數值 */
const STATES = Object.values(COMBAT_STATE);
const SYNC_FIELDS = 10;
const SYNC_BYTES = SYNC_FIELDS * 4 + 1;
export function captureState(c) {
  return {
    values: [c.position.x, c.position.y, c.position.z, c.yaw, c.velocity.x, c.velocity.z, c.hp, c.poise, c.skills.energy, c.resource.value],
    state: c.state.current,
  };
}

/**
 * 伺服器 → 客戶端：從 tick 開始的連續紀錄。平常一次一步；重新連線時一次補上整場。
 * 每一步是雙方的操作，tick 為 SYNC_EVERY 的倍數時再加上雙方的權威狀態。
 */
export const TICK_MESSAGE = 2;
export const TICK_HEADER = 5;
export const entryBytes = (tick) => INPUT_BYTES * 2 + (tick % SYNC_EVERY === 0 ? SYNC_BYTES * 2 : 0);

export function encodeEntry(tick, inputs, states) {
  const bytes = new Uint8Array(entryBytes(tick));
  const view = new DataView(bytes.buffer);
  inputs.forEach((input, i) => writeInput(view, i * INPUT_BYTES, input));
  if (states) {
    states.forEach(({ values, state }, i) => {
      const at = INPUT_BYTES * 2 + i * SYNC_BYTES;
      values.forEach((v, k) => view.setFloat32(at + k * 4, v));
      view.setUint8(at + SYNC_FIELDS * 4, STATES.indexOf(state));
    });
  }
  return bytes;
}

export function encodeTicks(first, entries) {
  const size = entries.reduce((n, e) => n + e.length, TICK_HEADER);
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, TICK_MESSAGE);
  view.setUint32(1, first);
  let at = TICK_HEADER;
  for (const entry of entries) {
    bytes.set(entry, at);
    at += entry.length;
  }
  return bytes;
}

/** @returns {{tick:number, inputs:object[], states:object[]|null}[]} */
export function decodeTicks(buffer) {
  const view = new DataView(buffer);
  const list = [];
  let tick = view.getUint32(1);
  for (let at = TICK_HEADER; at < view.byteLength; tick++) {
    const inputs = [readInput(view, at), readInput(view, at + INPUT_BYTES)];
    let states = null;
    if (tick % SYNC_EVERY === 0) {
      states = [0, 1].map((i) => {
        const from = at + INPUT_BYTES * 2 + i * SYNC_BYTES;
        return { values: Array.from({ length: SYNC_FIELDS }, (_, k) => view.getFloat32(from + k * 4)), state: STATES[view.getUint8(from + SYNC_FIELDS * 4)] };
      });
    }
    at += entryBytes(tick);
    list.push({ tick, inputs, states });
  }
  return list;
}

/** 顯示用名稱：去掉控制字元與前後空白，限制長度 */
export function cleanName(name, fallback = '玩家') {
  const text = [...String(name ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LIMIT).join('').trim();
  return text || fallback;
}
