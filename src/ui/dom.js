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
  [['右鍵'], '重攻擊，按住蓄力'],
  [['E'], '按住防禦，抓準瞬間可彈開'],
  [['Space'], '閃避；被打中時可脫身'],
  [['Q'], '技能'],
  [['R'], '大招（能量滿時）'],
  [['Tab'], '鎖定／解除鎖定'],
  [['滑鼠'], '轉動鏡頭'],
  [['Esc'], '暫停並釋放滑鼠'],
];

export function keyList(limit = BINDINGS.length) {
  return el(
    'dl',
    { class: 'keys' },
    ...BINDINGS.slice(0, limit).flatMap(([keys, text]) => [
      el('dt', {}, ...keys.map((k) => el('kbd', {}, k))),
      el('dd', {}, text),
    ]),
  );
}

export const button = (text, onclick, primary = false) =>
  el('button', { type: 'button', class: primary ? 'btn primary' : 'btn', onclick }, text);
