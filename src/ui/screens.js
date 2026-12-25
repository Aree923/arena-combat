import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../ai/difficultyProfiles.js';
import { button, el, keyList } from './dom.js';

function createDifficultyPicker(onChange) {
  const summary = el('p', { class: 'summary', role: 'status' });
  const select = (profile) => {
    summary.textContent = profile.summary;
    onChange(profile.id);
  };
  const options = Object.values(DIFFICULTY).map((profile) =>
    el(
      'label',
      {},
      el('input', { type: 'radio', name: 'difficulty', value: profile.id, checked: profile.id === DEFAULT_DIFFICULTY, onchange: () => select(profile) }),
      el('span', {}, profile.name),
    ),
  );
  select(DIFFICULTY[DEFAULT_DIFFICULTY]);
  return el('fieldset', { class: 'difficulty' }, el('legend', {}, '對手難度'), el('div', { class: 'options' }, ...options), summary);
}

export function createMainMenu({ onStart, onDifficulty }) {
  const keys = el('div', { hidden: true }, keyList());
  const toggle = button('操作說明', () => (keys.hidden = !keys.hidden));
  const root = el(
    'section',
    { class: 'screen menu' },
    el(
      'div',
      { class: 'panel' },
      el('h1', {}, '雲上試煉'),
      el('p', {}, '在浮空競技場與暮衛一對一。閃過對手的攻擊，下一擊就會強化；被連段時按閃避可以脫身。'),
      createDifficultyPicker(onDifficulty),
      el('div', { class: 'stack' }, button('開始對戰', onStart, true), toggle),
      keys,
    ),
  );
  return { root };
}

export function createPauseMenu({ onResume, onRestart, onQuit, onSensitivity }) {
  const slider = el('input', {
    type: 'range', id: 'sensitivity', min: '0.3', max: '2.5', step: '0.1', value: '1',
    oninput: (e) => onSensitivity(Number(e.target.value)),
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
        el('label', {}, '滑鼠靈敏度', slider),
      ),
      keyList(),
    ),
  );
  return { root };
}

const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export function createResultScreen({ onRestart, onQuit }) {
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
      el('div', { class: 'stack' }, button('再戰一場', onRestart, true), button('返回主選單', onQuit)),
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
