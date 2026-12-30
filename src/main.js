import { allChoices, createCharacterConfig } from './characters/characterFactory.js';
import { DIFFICULTY } from './ai/difficultyProfiles.js';
import { SOUNDS } from './audio/soundDefinitions.js';
import { playRecipe } from './audio/synth.js';
import { AIController } from './controllers/AIController.js';
import { Game } from './core/Game.js';
import { loadForged } from './models/forgedModel.js';
import { el } from './ui/dom.js';

const ui = document.getElementById('ui');

function fail(error) {
  console.error(error);
  ui.replaceChildren(
    el('section', { class: 'screen error', role: 'alert' }, `無法啟動遊戲：${error.message}。請確認瀏覽器支援 WebGL 2 並已開啟硬體加速。`),
  );
}

try {
  const game = new Game({ canvas: document.getElementById('scene'), ui });
  // 供自動化測試與除錯讀取狀態；一般遊玩不會暴露
  if (new URLSearchParams(location.search).has('debug')) {
    window.__arena = game;
    window.__arenaTools = { allChoices, createCharacterConfig, SOUNDS, playRecipe, AIController, DIFFICULTY };
  }
  // 精緻模型試作：網址加上 ?art=new 才會使用，其餘一律維持原本的模型
  const art = new URLSearchParams(location.search).get('art') === 'new' ? loadForged('alder').catch((error) => console.warn(error.message)) : null;
  Promise.resolve(art).then(() => game.init()).catch(fail);
} catch (error) {
  fail(error);
}
