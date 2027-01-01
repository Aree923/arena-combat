import { QUALITIES } from '../scene/ResolutionScaler.js';
import { button, el } from './dom.js';

/** 全螢幕按鈕：同一個開關會出現在主選單、設定與暫停畫面 */
export function fullscreenButton(fullscreen, onInstallHelp) {
  const root = button('全螢幕', () => (fullscreen.supported ? fullscreen.toggle() : onInstallHelp()));
  root.classList.add('fullscreen-toggle');
  root.hidden = !fullscreen.supported && !fullscreen.install;
  const update = () => { root.textContent = fullscreen.active ? '離開全螢幕' : '全螢幕'; };
  fullscreen.onChange(update);
  update();
  return root;
}

/** 畫質三選一。name 讓不同畫面的單選鈕互不干擾，數值由 UIManager 同步 */
export function qualityChoice(name, onQuality) {
  const text = el('p', { class: 'quality-text' });
  return el('fieldset', { class: 'levels quality' }, el('legend', {}, '畫質'),
    ...QUALITIES.map((q) => el('label', {}, el('input', { type: 'radio', name, value: q.id, 'data-quality': '', onchange: () => onQuality(q.id) }), el('span', {}, q.name))), text);
}

/** 音樂的開關與音量；滑桿拉到 0 等於關閉 */
export function musicSetting(id, { onMusic, onMusicVolume }) {
  const toggle = el('button', { type: 'button', class: 'music-toggle', 'aria-pressed': 'true', onclick: () => onMusic(toggle.getAttribute('aria-pressed') !== 'true') }, '開');
  return el('div', { class: 'setting music-setting' }, el('div', {}, el('label', { for: id }, '音樂'), toggle), el('input', { type: 'range', id, min: '0', max: '1', step: '0.05', 'data-setting': 'music', oninput: (e) => onMusicVolume(Number(e.target.value)) }));
}

export function syncMusic(container, on) {
  for (const toggle of container.querySelectorAll('.music-toggle')) {
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? '關閉音樂' : '開啟音樂');
    toggle.textContent = on ? '開' : '關';
  }
}

export function syncQuality(container, id) {
  for (const input of container.querySelectorAll('input[data-quality]')) input.checked = input.value === id;
  for (const text of container.querySelectorAll('.quality-text')) text.textContent = QUALITIES.find((q) => q.id === id).summary;
}

/** iPhone 的全螢幕做法 */
export function createInstallHelp() {
  const root = el('section', { class: 'screen dialog install', role: 'dialog', 'aria-label': 'iPhone 全螢幕', hidden: true },
    el('div', { class: 'panel' },
      el('h2', {}, 'iPhone 全螢幕'),
      el('div', { class: 'install-text' },
        el('p', {}, 'iPhone 的瀏覽器不開放網頁直接全螢幕，加入主畫面後從圖示開啟就會是全螢幕。'),
        el('ol', {},
          el('li', {}, '點瀏覽器的「分享」（方框加向上箭頭，有些版本收在「⋯」裡）。'),
          el('li', {}, '選「加入主畫面」。若看到「以網頁 App 開啟」，保持開啟。'),
          el('li', {}, '回到主畫面，點「雲上試煉」的圖示。')),
        el('p', { class: 'install-warn' }, '從圖示開啟時會是一位新的訪客。想接續現在的進度，請先到「玩家資料」產生恢復碼，再到新開的遊戲裡輸入。')),
      el('div', { class: 'stack' }, button('知道了', () => { root.hidden = true; }, true))));
  return root;
}
