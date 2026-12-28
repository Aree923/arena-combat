import { el } from '../dom.js';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 播放一次性的回饋動畫；重複觸發時從頭開始，不必重建節點 */
export function play(node, frames, options) {
  if (calm()) return;
  node.getAnimations().forEach((a) => a.id === 'fx' && a.cancel());
  node.animate(frames, { easing: 'ease-out', id: 'fx', ...options });
}

/** 血條、韌性、資源共用的橫條：前層立刻縮短，後層延遲跟上，看得出這一下扣了多少 */
export function createMeter(className = '') {
  const ghost = el('i', { class: 'ghost' });
  const fill = el('i', { class: 'fill' });
  let last = null;
  return {
    root: el('div', { class: `meter ${className}` }, ghost, fill),
    /** 新的一場：直接到位，不播放上一場殘留的動畫 */
    reset(ratio) {
      last = null;
      ghost.style.transition = fill.style.transition = 'none';
      this.set(ratio);
      void fill.offsetWidth;
      ghost.style.transition = fill.style.transition = '';
    },
    set(ratio) {
      if (ratio === last) return; // 避免每幀寫入 DOM
      last = ratio;
      fill.style.transform = ghost.style.transform = `scaleX(${ratio})`;
    },
  };
}

/** 有些回復是最大 HP 的百分比，會有小數；顯示時進位成整數，還活著就不會顯示 0 */
export const wholeHp = (hp) => String(Math.ceil(hp - 1e-6));

/** 只在文字真的改變時寫入 */
export const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/** 狀態效果的小標籤 */
export function createChips(effects) {
  const root = el('div', { class: 'chips' });
  let shown = '';
  return {
    root,
    update({ status }) {
      const names = status.ids.map((id) => effects[id].name + (effects[id].maxStacks ? ` ${status.stacks(id)}` : '')).join('|');
      if (names === shown) return;
      shown = names;
      root.replaceChildren(...(names ? names.split('|') : []).map((n) => el('span', {}, n)));
    },
  };
}
