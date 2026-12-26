/** 建立元素的小工具；文字一律以 textContent 寫入 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

const BINDINGS = [
  [['W', 'A', 'S', 'D'], '移動（鎖定時繞行敵人）'],
  [['左鍵'], '普通攻擊，連按接連段'],
  [['長按左鍵'], '重攻擊，按越久越重'],
  [['右鍵'], '大招（能量滿時）'],
  [['Space'], '閃避；被打中時可脫身'],
  [['Q'], '技能一'],
  [['E'], '技能二'],
  [['Tab'], '鎖定／解除鎖定'],
  [['滑鼠'], '轉動鏡頭'],
  [['Esc'], '暫停並釋放滑鼠'],
];

const TOUCH_BINDINGS = [
  [['左側搖桿'], '移動；推越滿越快'],
  [['普攻'], '點按接連段；長按蓄力，放開出重攻擊'],
  [['閃避'], '朝移動方向閃避；被打中時可脫身'],
  [['技能1', '技能2'], '角色的兩個技能'],
  [['大招'], '能量滿時可用'],
  [['滑動空白處'], '暫時轉動鏡頭'],
  [['選單'], '右上角，暫停或離開'],
];

const list = (bindings, className) =>
  el('dl', { class: `keys ${className}` }, ...bindings.flatMap(([keys, text]) => [el('dt', {}, ...keys.map((k) => el('kbd', {}, k))), el('dd', {}, text)]));

/** 鍵盤滑鼠與觸控兩份說明；依目前的操作方式只顯示一份（見 touch.css） */
export function keyList(limit = BINDINGS.length) {
  return el('div', { class: 'key-lists' }, list(BINDINGS.slice(0, limit), 'for-mouse'), list(TOUCH_BINDINGS, 'for-touch'));
}

/** 按鍵名稱：滑鼠與觸控各有一個說法 */
export const keyName = (mouse, touch) => el('span', { class: 'key-name' }, el('kbd', { class: 'for-mouse' }, mouse), el('kbd', { class: 'for-touch' }, touch));

export const button = (text, onclick, primary = false) =>
  el('button', { type: 'button', class: primary ? 'btn primary' : 'btn', onclick }, text);
