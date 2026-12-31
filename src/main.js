import { allChoices, createCharacterConfig } from './characters/characterFactory.js';
import { DIFFICULTY } from './ai/difficultyProfiles.js';
import { SOUNDS } from './audio/soundDefinitions.js';
import { playRecipe } from './audio/synth.js';
import { AIController } from './controllers/AIController.js';
import { Game } from './core/Game.js';
import { el } from './ui/dom.js';

const ui = document.getElementById('ui');

function fail(error) {
  console.error(error);
  ui.replaceChildren(
    el('section', { class: 'screen error', role: 'alert' }, `無法啟動遊戲：${error.message}。請確認瀏覽器支援 WebGL 2 並已開啟硬體加速。`),
  );
}

async function start() {
  // 新模型、新動作、新畫面試用：網址加上 ?art=new 才會下載與使用，其餘一律維持原本的樣子
  const useArt = new URLSearchParams(location.search).get('art') === 'new' || document.documentElement.dataset.art === 'new'; // 私人試玩頁不能帶網址參數，改用標記
  const fallback = (error) => console.warn(`改用原本的模型或畫面：${error.message}`);
  const models = useArt ? import('./models/artModel.js').then(({ enableArt }) => enableArt({ wait: Number(document.documentElement.dataset.artWait) || undefined })).catch(fallback) : null; // 與場景同時載入
  if (useArt) await import('./scene/richLook.js').then(({ enableRichLook }) => enableRichLook()).catch(fallback);
  const game = new Game({ canvas: document.getElementById('scene'), ui });
  // 供自動化測試與除錯讀取狀態；一般遊玩不會暴露
  if (new URLSearchParams(location.search).has('debug') || document.documentElement.dataset.debug === 'on') {
    window.__arena = game;
    window.__arenaTools = { allChoices, createCharacterConfig, SOUNDS, playRecipe, AIController, DIFFICULTY };
  }
  await models;
  await game.init();
}

start().catch(fail);
