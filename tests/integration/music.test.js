import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MusicPlayer, musicFor } from '../../src/audio/MusicPlayer.js';
import { PLAYLISTS } from '../../src/audio/tracks.js';
import { GAME_STATE } from '../../src/core/GameState.js';

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } });
function fakeContext() {
  const sources = [];
  const node = (extra) => ({ connect: (to) => to, disconnect() {}, ...extra });
  return { currentTime: 0, destination: {}, sources, createGain: () => node({ gain: param() }), createBufferSource() { const s = node({ start(at) { s.at = at; }, stop(at) { s.stopAt = at; } }); sources.push(s); return s; } };
}
const flush = () => new Promise((r) => setTimeout(r));
let store; let context; let load; let music;
beforeEach(() => {
  store = {};
  vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } });
  context = fakeContext();
  load = vi.fn(async (_, url) => ({ url }));
  music = new MusicPlayer({ context }, { load });
});
afterEach(() => vi.unstubAllGlobals());
const alive = () => context.sources.filter((s) => s.stopAt === undefined);

test('點擊前不下載，點擊後開始', async () => {
  const audio = { context: null };
  const player = new MusicPlayer(audio, { load });
  player.cue('menu'); await flush();
  expect(load).not.toHaveBeenCalled();
  audio.context = context;
  player.start(); player.start(); await flush();
  expect(load).toHaveBeenCalledTimes(1);
  expect(player.current.title).toBe('雲海之上');
});

test('每次回到同一場面都換下一首，任何時候只有一首在播', async () => {
  const heard = [];
  for (const list of ['menu', 'battle', 'menu', 'battle', 'menu']) { music.cue(list); await flush(); heard.push(music.current.title); expect(alive()).toHaveLength(1); }
  expect(heard).toEqual(['雲海之上', '破雲一戰', '雲間午後', '疾電穿雲', '雲海之上']);
  const again = new MusicPlayer({ context }, { load }); // 重新開遊戲接著輪
  again.cue('menu'); await flush();
  expect(again.current.title).toBe('雲間午後');
});

test('播滿兩次後自動接下一首，正好在曲尾淡入', async () => {
  music.cue('battle'); await flush();
  const { length } = music.current;
  context.currentTime = length; music.update(); await flush();
  expect(music.current.title).toBe('破雲一戰');
  context.currentTime = length * 2 - 10; music.update(); await flush();
  expect(music.current.title).toBe('疾電穿雲');
  expect(context.sources[1].at).toBeCloseTo(length * 2 - 4, 3);
});

test('載入途中換場面，舊的結果不會播出來', async () => {
  const done = {};
  load.mockImplementation((_, url) => new Promise((r) => { done[url] = () => r({ url }); }));
  music.cue('menu'); music.cue('battle');
  done[PLAYLISTS.battle[0].url](); await flush();
  done[PLAYLISTS.menu[0].url](); await flush();
  expect(music.current.title).toBe('破雲一戰');
  expect(context.sources).toHaveLength(1);
});

test('關閉後停止且不再下載，再開會恢復；設定會記住', async () => {
  music.cue('menu'); await flush();
  music.setOn(false);
  expect(alive()).toHaveLength(0);
  music.cue('battle'); await flush();
  expect(load).toHaveBeenCalledTimes(1);
  expect(new MusicPlayer({ context }, { load }).on).toBe(false);
  music.setVolume(0.8); await flush();
  expect(music.on).toBe(true);
  expect(alive()).toHaveLength(1);
  music.setVolume(0);
  expect(music.audible).toBe(false);
  expect(alive()).toHaveLength(0);
});

test('載入途中關閉音樂，之後不會冒出來', async () => {
  music.cue('menu'); music.setOn(false); await flush();
  expect(context.sources).toHaveLength(0);
  music.setOn(true); await flush();
  expect(alive()).toHaveLength(1);
});

test('下載失敗不拋錯，下次換場面會再試', async () => {
  load.mockRejectedValueOnce(new Error('offline'));
  music.cue('menu'); await flush();
  expect(music.current).toBe(null);
  music.start(); await flush();
  expect(music.current.title).toBe('雲海之上');
});

test('每個畫面都有對應的音樂；同一場戰鬥不換歌', () => {
  for (const state of Object.values(GAME_STATE)) expect(PLAYLISTS[musicFor(state)[0]], state).toBeDefined();
  expect(musicFor('LOADING')).toEqual(['battle', { restart: true }]);
  for (const state of ['BATTLE', 'PAUSED', 'VICTORY']) expect(musicFor(state)[1]?.restart, state).toBeFalsy();
});

test('音檔都在且每首不超過 1.8 MB', () => {
  for (const { url } of Object.values(PLAYLISTS).flat()) expect(statSync(fileURLToPath(url)).size).toBeLessThan(1.8e6);
});
