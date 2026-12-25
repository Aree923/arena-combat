import { button, el, keyList } from './dom.js';

export function createMainMenu({ onSelect }) {
  const keys = el('div', { hidden: true }, keyList());
  const toggle = button('操作說明', () => (keys.hidden = !keys.hidden));
  const root = el(
    'section',
    { class: 'screen menu' },
    el(
      'div',
      { class: 'panel' },
      el('h1', {}, '雲上試煉'),
      el('p', {}, '六種武器、六種元素，在浮空競技場與暮衛一對一。閃過對手的攻擊，下一擊就會強化；累積屬性資源，再用整套連段的最後一擊引爆。'),
      el('div', { class: 'stack' }, button('選擇角色', onSelect, true), toggle),
      keys,
    ),
  );
  return { root };
}

export function createPauseMenu({ onResume, onRestart, onQuit, onSensitivity, onVolume, volume }) {
  const slider = el('input', {
    type: 'range', id: 'sensitivity', min: '0.3', max: '2.5', step: '0.1', value: '1',
    oninput: (e) => onSensitivity(Number(e.target.value)),
  });
  const volumeSlider = el('input', {
    type: 'range', id: 'volume', min: '0', max: '1', step: '0.05', value: String(volume),
    oninput: (e) => onVolume(Number(e.target.value)),
  });
  const root = el(
    'section',
    { class: 'screen dialog' },
    el(
      'div',
      { class: 'panel' },
      el('h2', {}, '暫停'),
      el(
        'div',
        { class: 'stack' },
        button('繼續戰鬥', onResume, true),
        button('重新開始', onRestart),
        button('返回主選單', onQuit),
        el('label', {}, '音量', volumeSlider),
        el('label', {}, '滑鼠靈敏度', slider),
      ),
      keyList(),
    ),
  );
  return { root };
}

const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export function createResultScreen({ onRestart, onSelect, onQuit }) {
  const title = el('h2');
  const stats = el('dl', { class: 'stats' });
  const root = el(
    'section',
    { class: 'screen result' },
    el(
      'div',
      { class: 'panel' },
      title,
      stats,
      el('div', { class: 'stack' }, button('再戰一場', onRestart, true), button('更換角色', onSelect), button('返回主選單', onQuit)),
    ),
  );
  return {
    root,
    show({ victory, player, enemy, elapsed, report, difficulty }) {
      root.dataset.outcome = victory ? 'victory' : 'defeat';
      title.replaceChildren(el('small', {}, victory ? 'Victory' : 'Defeat'), victory ? '勝利' : '落敗');
      const rows = [
        ['使用角色', `${player.name}（${player.title}）`],
        ['對手', `${enemy.name}（${enemy.title}）`],
        ['難度', difficulty.name],
        ['戰鬥時間', formatTime(elapsed)],
        ['造成傷害', report.damageDealt],
        ['受到傷害', report.damageTaken],
        ['閃避成功', `${report.evades} 次`],
      ];
      stats.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, String(v))]));
    },
  };
}
