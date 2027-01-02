// 試玩頁專用：預設一定是新版；按鈕顯示「畫面上實際用的模型」，不是設定值
{
  const KEY = 'alder-old';
  const root = document.documentElement;
  let old = window.name === KEY;
  try { old ||= sessionStorage.getItem(KEY) === '1'; sessionStorage.removeItem(KEY); localStorage.removeItem('alder-art'); } catch { /* 不能用儲存空間時只靠視窗名稱 */ }
  if (window.name === KEY) window.name = ''; // 只對這一次重新載入有效，下次打開又是新版
  root.dataset.debug = 'on';
  root.dataset.art = 'old';
  if (!old) { root.dataset.art = 'new'; root.dataset.artWait = '90000'; } // 網路慢也等模型下載完，不要悄悄換成舊的
  const go = (toOld) => { if (toOld) { window.name = KEY; try { sessionStorage.setItem(KEY, '1'); } catch { /* 同上 */ } } location.reload(); };
  addEventListener('DOMContentLoaded', () => {
    const add = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; document.body.append(e); return e; };
    const fps = add('div', 'position:fixed;left:8px;top:8px;z-index:9999;padding:3px 8px;font:600 13px/1.3 ui-monospace,monospace;color:#fff;background:#0009;border-radius:6px;pointer-events:none', 'FPS —');
    let n = 0, from = performance.now();
    const tick = (now) => { n += 1; if (now - from >= 1000) { fps.textContent = `FPS ${Math.round(n * 1000 / (now - from))}`; n = 0; from = now; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const b = add('button', 'position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:9999;padding:8px 14px;font:600 14px/1.3 system-ui,sans-serif;color:#fff;background:#8c1420;border:1px solid #f0b050;border-radius:999px;opacity:.92;cursor:pointer;white-space:nowrap', old ? '載入中…' : '正在下載新模型…');
    // 一打開就是這次要試的角色，還沒解鎖也能用，能量自動補滿（只有這個試玩頁這樣，正式遊戲照舊）
    const TRY = [['白銀・艾莉絲', { element: 'physical', weapon: 'sword', gender: 'female' }]];
    const choose = (who) => { for (const [k, v] of Object.entries(who)) document.querySelector(`input[name="${k}"][value="${v}"]`)?.click(); };
    const pick = add('div', 'position:fixed;top:calc(max(6px,env(safe-area-inset-top)) + 46px);left:50%;transform:translateX(-50%);z-index:9999;display:none;gap:8px', '');
    for (const [name, who] of TRY) { const e = add('button', 'padding:8px 14px;font:600 14px/1.3 system-ui,sans-serif;color:#fff;background:#2b2350;border:1px solid #b9a5ff;border-radius:999px;cursor:pointer;white-space:nowrap', `試 ${name}`); e.onclick = () => choose(who); pick.append(e); }
    // 艾莉絲：按 P 或點按鈕補滿餘墨與冷卻，方便反覆試 Q 與大招
    const ink = add('button', 'position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:9999;display:none;padding:8px 14px;font:600 14px/1.3 system-ui,sans-serif;color:#fff;background:#20242e;border:1px solid #dfe6f5;border-radius:999px;opacity:.92;cursor:pointer;white-space:nowrap', '補滿分身、餘墨與冷卻（點此或按 P）');
    ink.onclick = () => { ink.blur(); const me = window.__arena?.session?.simulation.player; if (!me || ink.style.display === 'none') return; for (const slot of ['skill1', 'skill2']) me.cooldowns.start(slot, 0); for (let i = 0; i < 10; i++) me.status.apply('alice_ink', me); const { clones } = window.__arena.session.simulation; for (let i = 0; i < 4 && clones.of(me).length < 4; i++) clones.drawBeside(me); };
    addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat) ink.onclick(); });
    let act = null, picked = false;
    b.onclick = () => act?.();
    setInterval(() => {
      const g = window.__arena, view = g?.session?.views[0];
      if (!view) return;
      g.account.owns = () => true;
      if (!picked && g.state.current === 'MENU') { picked = true; choose(TRY[0][1]); return; } // 一打開就是這次要試的角色
      pick.style.display = g.state.current === 'MENU' ? 'flex' : 'none';
      const hero = g.session.simulation.player;
      if (g.state.current === 'BATTLE' && !hero.attack) hero.skills.gainEnergy(999);
      ink.style.display = g.state.current === 'BATTLE' && hero.config.appearance.design === 'alice' ? '' : 'none';
      b.style.display = /BATTLE/.test(g.state.current) ? 'none' : '';
      const c = g.session.simulation.player.config, ready = ['alder', 'lise', 'ethan', 'amy', 'dorn', 'leia', 'phil', 'nata', 'elsa', 'kyle', 'alice'].includes(c.appearance.design);
      const [text, next] = old ? ['目前：原本的模型（點此換成新版）', () => go(false)]
        : view.model.createClips ? ['目前：新模型（點此換回原本）', () => go(true)]
          : !ready ? [`${c.name}還沒有新模型，請選艾莉絲、凱爾、艾莎、菲爾、娜塔、蕾雅、多恩、艾米、伊森、莉絲或阿爾`, null]
            : ['新模型沒有載入成功（點此重試）', () => go(false)];
      if (b.textContent !== text) b.textContent = text;
      act = next;
    }, 300);
  });
}
