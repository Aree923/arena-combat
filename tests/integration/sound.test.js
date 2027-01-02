import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { AudioManager } from '../../src/audio/AudioManager.js';
import { SampleBank, packsFor } from '../../src/audio/sampleBank.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { EventBus } from '../../src/core/EventBus.js';

const DIR = new URL('../../src/audio/sfx/', import.meta.url);
const INDEX = JSON.parse(readFileSync(new URL('index.json', DIR)));
const DORN = { element: 'earth', weapon: 'greatsword', gender: 'male' };
const LISE = { element: 'wind', weapon: 'daggers', gender: 'female' };
const MARK = 0.07;
/** 假的解碼結果：脈衝比檔案設計的位置晚，模擬瀏覽器多塞的空白 */
const fakeBuffer = () => { const data = new Float32Array(44100); data[Math.round(MARK * 44100)] = 0.9; return { sampleRate: 44100, getChannelData: () => data }; };

let context;
beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  const sources = [];
  const node = (extra) => ({ connect: (to) => to, disconnect() {}, ...extra });
  context = { currentTime: 10, state: 'running', destination: {}, sources, createGain: () => node({ gain: { value: 1 } }), createDynamicsCompressor: () => node({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }), createBufferSource() { const s = node({ playbackRate: { value: 1 }, start(...a) { s.started = a; }, stop() { s.stopped = true; } }); sources.push(s); return s; } };
  vi.stubGlobal('window', { AudioContext: function () { return context; } });
});
afterEach(() => vi.unstubAllGlobals());

async function battle() {
  const audio = new AudioManager({ bank: new SampleBank({ load: async () => fakeBuffer() }) });
  audio.unlock();
  const events = new EventBus();
  const fighter = (config) => ({ config, weapon: { id: config.weapon }, dodge: { duration: 0.42 }, isAlive: true, attack: null });
  const [dorn, lise] = [fighter(DORN), fighter(LISE)];
  audio.bind({ events, viewer: dorn, characters: [dorn, lise] });
  await new Promise((r) => setTimeout(r));
  const heard = (name) => { const spots = Object.values(INDEX).flatMap((p) => p[name]?.v ?? []); return context.sources.filter((s) => spots.some(([at, length]) => Math.abs(s.started[1] - MARK - at) < 1e-3 && s.started[2] === length)); };
  const swing = (who, windup) => { who.attack = { def: { id: 'x', windup }, elapsed: 0, speed: 1 }; events.emit('attackStarted', { character: who, attack: who.attack }); return who.attack; };
  return { audio, events, dorn, lise, heard, swing };
}

test('每個索引都有檔案，位置不重疊，總量小', () => {
  let total = 0;
  for (const [pack, sounds] of Object.entries(INDEX)) {
    const file = new URL(`${pack}.mp3`, DIR);
    expect(existsSync(file), pack).toBe(true);
    total += statSync(file).size;
    const spans = [...new Map(Object.values(sounds).flatMap((s) => s.v).map((v) => [v[0], v])).values()].sort((a, b) => a[0] - b[0]);
    spans.reduce((end, [at, length]) => { expect(at).toBeGreaterThan(end); return at + length; }, 0);
  }
  expect(readdirSync(DIR).filter((f) => f.endsWith('.mp3'))).toHaveLength(Object.keys(INDEX).length);
  expect(total).toBeLessThan(5_000_000);
});

test('72 名角色的武器、屬性與三招都有音效檔，而且每人的三招都是自己的', () => {
  const seen = new Set();
  for (const id of Object.keys(CHARACTER_DATABASE)) {
    const [element, weapon, gender] = id.split('_');
    const packs = packsFor({ element, weapon, gender });
    expect(packs, id).toHaveLength(3);
    const has = (name) => ['core', ...packs].some((p) => INDEX[p][name]);
    for (const name of [`swing_${weapon}`, `hit_${weapon}`, ...['hit', 'cast', 'impact', 'sustain', 'finale'].map((k) => `${element}_${k}`)]) expect(has(name), `${id} ${name}`).toBe(true);
    for (const key of Object.values(CHARACTER_DATABASE[id].skills)) {
      const { sound } = SKILLS[key];
      expect(INDEX[packs[2]][sound.cast], `${id} ${sound.cast}`).toBeDefined();
      expect(has(sound.impact), `${id} ${sound.impact}`).toBe(true);
      expect(seen.has(sound.cast)).toBe(false);
      seen.add(sound.cast);
    }
  }
  expect(seen.size).toBe(216);
});

test('技能聲的出手瞬間和技能資料一致；改了前搖要重做音效檔', () => {
  for (const [pack, sounds] of Object.entries(INDEX)) if (pack.split('_').length === 3) for (const [name, { lead }] of Object.entries(sounds)) {
    if (name.startsWith('land:')) { expect(SKILLS[name.slice(5)]?.strike, name).toBeDefined(); continue; } // 落地聲由打擊觸發，沒有前搖
    const skill = Object.values(SKILLS).find((s) => s.sound.cast === name && !s.derived);
    if (!/_(cast|impact)$/.test(name)) expect(skill, name).toBeDefined();
    if (!skill || lead === undefined) continue;
    expect(lead, name).toBeCloseTo(Math.max(0.08, skill.windup), 2);
  }
});

test('技能在出手前被打斷就停止；大招收尾重音同一瞬間只響一次', async () => {
  const { events, dorn, lise, heard } = await battle();
  lise.attack = {};
  events.emit('skillStarted', { character: lise, skill: SKILLS.lise_blink });
  lise.attack = null;
  events.emit('hit', { attacker: dorn, target: lise, attack: { id: 'y', reaction: 'light' } });
  expect(heard('mirage_blink')[0].stopped).toBe(true);
  const def = { id: 'other', slot: 'ultimate', reaction: 'knockback', sound: { impact: 'earth_impact', pitch: 1 } };
  events.emit('strikeLanded', { strike: { owner: dorn, def } });
  events.emit('hit', { attacker: dorn, target: lise, attack: def });
  expect(heard('earth_finale')).toHaveLength(1);
});

test('換一場戰鬥會釋放用不到的包，下載失敗時沿用合成音效', async () => {
  const load = vi.fn(async () => fakeBuffer());
  const bank = new SampleBank({ load });
  await bank.use(['dorn']);
  expect(bank.has('mountain_raise')).toBe(true);
  await bank.use(['lise']);
  expect(bank.has('mountain_raise')).toBe(false);
  expect(bank.has('ui_click')).toBe(true);
  expect(load).toHaveBeenCalledTimes(3);
  const broken = new SampleBank({ load: async () => { throw new Error('斷線'); } });
  await broken.use([]);
  expect(broken.take('ui_click')).toBe(null);
});

test('揮擊聲最重的一點對準出手瞬間', async () => {
  const { swing, dorn, lise, heard } = await battle();
  swing(dorn, 0.34); swing(lise, 0.1);
  for (const [name, windup] of [['swing_greatsword', 0.34], ['swing_daggers', 0.1]]) {
    const [s] = heard(name);
    const pack = name.replace('swing', 'weapon');
    expect(s.started[0] + INDEX[pack][name].lead / s.playbackRate.value).toBeCloseTo(10 + windup, 3);
  }
});

test('揮出前被打斷就不出聲；已經揮出或有霸體則照常', async () => {
  const { events, swing, dorn, lise, heard } = await battle();
  const hit = { attacker: dorn, target: lise, attack: { id: 'y', reaction: 'light' } };
  swing(lise, 0.1);
  events.emit('hit', hit); // 仍在同一招（霸體）
  expect(heard('swing_daggers')[0].stopped).toBeUndefined();
  lise.attack = null; events.emit('hit', hit);
  expect(heard('swing_daggers')[0].stopped).toBe(true);
  context.currentTime = 11;
  swing(lise, 0.1); context.currentTime = 11.2; lise.attack = null; events.emit('hit', hit);
  expect(heard('swing_daggers').at(-1).stopped).toBeUndefined();
});

test('大招每一段輪流用不同變化，最後一段用收尾音', async () => {
  const { events, lise, heard } = await battle();
  for (let i = 0; i < 9; i++) {
    context.currentTime += 0.1;
    events.emit('strikeLanded', { strike: { owner: lise, def: { id: 'lise_myriad', waves: { count: 9 }, reaction: i < 8 ? 'flinch' : 'knockback' } } });
  }
  const cuts = heard('land:lise_myriad');
  expect(cuts).toHaveLength(8);
  cuts.slice(1).forEach((s, i) => expect(s.started[1]).not.toBe(cuts[i].started[1]));
  expect(heard('final:lise_myriad')).toHaveLength(1);
});

test('同時播放的音效有上限；音量為 0 時完全不播', async () => {
  const { audio } = await battle();
  for (let i = 0; i < 40; i++) { context.currentTime += 0.05; audio.play('hit_light'); }
  expect(context.sources.filter((s) => !s.stopped)).toHaveLength(24);
  audio.setVolume(0);
  const before = context.sources.length;
  context.currentTime += 1; audio.play('hit_light');
  expect(context.sources).toHaveLength(before);
});
