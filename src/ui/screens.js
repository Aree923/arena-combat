import { formatTime, nameOf } from './characterInfo.js';
import { SENSITIVITY, VOLUME, slider } from './ProfileScreen.js';
import { fullscreenButton, musicSetting, qualityChoice } from './DisplayOptions.js';
import { button, el, keyList } from './dom.js';

export function createMainMenu({ onSelect, onOnline, onRooms, onTrials, onCollection, onProfile, onSettings, fullscreen, onInstallHelp }) {
  const keys = el('div', { hidden: true }, keyList());
  const toggle = button('操作說明', () => (keys.hidden = !keys.hidden));
  const who = el('b');
  const progress = el('span');
  const root = el(
    'section',
    { class: 'screen menu' },
    el(
      'div',
      { class: 'panel' },
      el('h1', {}, '雲上試煉'),
      el('p', {}, '走進六大元素領域，擊敗 66 名 Boss，把他們變成你的夥伴。閃過攻擊，下一擊就會強化；累積屬性資源，再用蓄滿的重攻擊引爆。'),
      el('div', { class: 'player-chip' }, who, progress),
      el('nav', { class: 'menu-list', 'aria-label': '主選單' }, button('PVE 試煉', onTrials, true), button('真人 1V1', onOnline), button('AI 練習', onSelect), button('私人房間', onRooms), button('角色收藏', onCollection), button('玩家資料', onProfile), button('遊戲設定', onSettings), toggle, fullscreenButton(fullscreen, onInstallHelp)),
      keys,
    ),
    el('p', { class: 'version' }, `版本 ${__APP_VERSION__}`),
  );
  return {
    root,
    update(account, { owned, total }) {
      who.textContent = account.profile?.name ?? '訪客';
      progress.textContent = account.status === 'none' ? '單機遊玩' : account.profile ? `角色 ${owned}／${total}` : '連線中…';
    },
  };
}

export function createPauseMenu({ onResume, onRestart, onQuit, onTrials, onSensitivity, onVolume, onMusic, onMusicVolume, onQuality, fullscreen, onInstallHelp }) {
  const bosses = button('返回試煉', onTrials);
  const root = el(
    'section',
    { class: 'screen dialog pause' },
    el(
      'div',
      { class: 'panel' },
      el('h2', {}, '暫停'),
      el(
        'div',
        { class: 'stack' },
        button('繼續戰鬥', onResume, true),
        button('重新開始', onRestart),
        bosses,
        fullscreenButton(fullscreen, onInstallHelp),
        button('返回主選單', onQuit),
      ),
      el(
        'div',
        { class: 'pause-settings' },
        el('label', {}, '音效', slider('volume', 'volume', VOLUME, onVolume)),
        musicSetting('music', { onMusic, onMusicVolume }),
        el('label', {}, '鏡頭靈敏度', slider('sensitivity', 'sensitivity', SENSITIVITY, onSensitivity)),
        qualityChoice('pause-quality', onQuality),
      ),
      keyList(),
    ),
  );
  /** 試煉中離開可以直接回到 Boss 清單 */
  return { root, setTrial: (on) => { bosses.hidden = !on; } };
}

export function createResultScreen({ onRestart, onSelect, onQuit, onLobby, onTrials }) {
  const solo = el('div', { class: 'stack' }, button('再戰一場', onRestart, true), button('更換角色', onSelect), button('返回主選單', onQuit));
  const online = el('div', { class: 'stack', hidden: true }, button('返回大廳', onLobby, true), button('返回主選單', onQuit));
  const trial = el('div', { class: 'stack', hidden: true }, button('再次挑戰', onRestart, true), button('選擇其他 Boss', onTrials), button('返回主選單', onQuit));
  const show = (stack) => [solo, online, trial].forEach((s) => { s.hidden = s !== stack; });
  const verdict = el('p', { class: 'verdict', role: 'status', hidden: true });
  const title = el('h2');
  const stats = el('dl', { class: 'stats' });
  const root = el(
    'section',
    { class: 'screen result' },
    el(
      'div',
      { class: 'panel' },
      title,
      el('div', { class: 'result-main' }, verdict, stats),
      solo,
      online,
      trial,
    ),
  );
  const TITLES = { victory: '勝利', defeat: '落敗', draw: '平手' };
  const REASONS = { left: '有玩家離開', disconnect: '有玩家斷線太久', abandoned: '雙方都離線' };
  return {
    root,
    /** 真人對戰的結果：誰贏、誰輸 */
    showOnline({ outcome, reason, names, player, enemy, elapsed, report }) {
      show(online);
      verdict.hidden = true;
      root.dataset.outcome = outcome;
      title.replaceChildren(el('small', {}, { victory: 'Victory', defeat: 'Defeat', draw: 'Draw' }[outcome]), TITLES[outcome]);
      const me = `${names.local}（${player.name}）`;
      const foe = `${names.foe}（${enemy.name}）`;
      const rows = [
        ...(outcome === 'draw' ? [['平手', `${me}、${foe}`]] : [['勝利者', outcome === 'victory' ? me : foe], ['失敗者', outcome === 'victory' ? foe : me]]),
        ...(REASONS[reason] ? [['結束原因', REASONS[reason]]] : []),
        ['戰鬥時間', formatTime(elapsed)], ['造成傷害', Math.round(report.damageDealt)], ['受到傷害', Math.round(report.damageTaken)], ['閃避成功', `${report.evades} 次`],
      ];
      stats.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, String(v))]));
    },
    /** Boss 挑戰的結果。伺服器的裁定可能晚一點到，到了再呼叫一次 updateVerdict */
    showTrial({ victory, player, enemy, steps, report, difficulty, attempt }) {
      show(trial);
      root.dataset.outcome = victory ? 'victory' : 'defeat';
      title.replaceChildren(el('small', {}, victory ? 'Victory' : 'Defeat'), victory ? '勝利' : '落敗');
      const rows = [['使用角色', player.name], ['Boss', `${enemy.name}（${enemy.title}）`], ['難度', difficulty.name], ['挑戰時間', formatTime(steps / 60)], ['造成傷害', Math.round(report.damageDealt)], ['受到傷害', Math.round(report.damageTaken)], ['閃避成功', `${report.evades} 次`]];
      stats.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, String(v))]));
      this.updateVerdict(attempt);
    },
    updateVerdict({ status, message, verdict: v, options, account }) {
      const owned = account.collected(options.stageId);
      verdict.hidden = false;
      verdict.dataset.status = status;
      if (status === 'failed') verdict.textContent = `這一場沒有計入：${message}。`;
      else if (status === 'pending') verdict.textContent = message || '伺服器確認中…';
      else if (v.outcome === 'defeat') verdict.textContent = root.dataset.outcome === 'victory' ? '伺服器重打的結果是落敗，以伺服器為準。' : '挑戰已記錄，隨時可以再來。';
      else verdict.textContent = `伺服器已確認勝利。${v.unlocked ? `「${nameOf(options.stageId)}」加入了你的角色。` : owned ? '' : `打贏困難或極限，就能取得「${nameOf(options.stageId)}」。`}${v.best ? '刷新最佳時間！' : ''}`;
    },
    show({ victory, player, enemy, elapsed, report, difficulty }) {
      show(solo);
      verdict.hidden = true;
      root.dataset.outcome = victory ? 'victory' : 'defeat';
      title.replaceChildren(el('small', {}, victory ? 'Victory' : 'Defeat'), victory ? '勝利' : '落敗');
      const rows = [
        ['使用角色', `${player.name}（${player.title}）`],
        ['對手', `${enemy.name}（${enemy.title}）`],
        ['難度', difficulty.name],
        ['戰鬥時間', formatTime(elapsed)],
        ['造成傷害', Math.round(report.damageDealt)],
        ['受到傷害', Math.round(report.damageTaken)],
        ['閃避成功', `${report.evades} 次`],
      ];
      stats.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, String(v))]));
    },
  };
}
