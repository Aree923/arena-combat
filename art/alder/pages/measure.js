// 流暢度量測頁：同一場「兩名阿爾電腦對打」，原本與新版輪流各量兩次，最後再量一次新版的「流暢」畫質。
// 每一段都重新載入頁面；進度存在視窗名稱與 sessionStorage。
{
  const STEPS = [['old', '原本'], ['new', '新版'], ['old', '原本'], ['new', '新版'], ['smooth', '新版＋「流暢」畫質']];
  const SECONDS = 20;
  const WARMUP = 5;
  const KEY = 'alder-fps';
  const read = (get) => { try { const s = JSON.parse(get().replace(/^fps:/, '')); return Date.now() - s.at < 600000 ? s : null; } catch { return null; } };
  // 兩個地方都存：有的環境不讓網頁用儲存空間，有的重新載入後會清掉視窗名稱
  const save = (s) => {
    const text = s ? `fps:${JSON.stringify({ ...s, at: Date.now() })}` : '';
    window.name = text;
    try { text ? sessionStorage.setItem(KEY, text) : sessionStorage.removeItem(KEY); } catch { /* 只靠視窗名稱 */ }
  };
  const state = read(() => window.name) ?? read(() => sessionStorage.getItem(KEY));
  const running = state && state.step < STEPS.length;
  if (running) {
    Object.assign(document.documentElement.dataset, { debug: 'on', art: 'old' });
    if (STEPS[state.step][0] !== 'old') Object.assign(document.documentElement.dataset, { art: 'new', artWait: '90000' });
  }

  const stats = (frames) => {
    const sorted = [...frames].sort((a, b) => b - a);
    const slow = sorted.slice(0, Math.max(1, Math.round(sorted.length * 0.01)));
    const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    return { avg: 1000 / mean(frames), low: 1000 / mean(slow) };
  };
  const el = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
  const FONT = 'system-ui,"Noto Sans TC","Microsoft JhengHei",sans-serif';
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  async function measure(note) {
    for (let i = 0; !window.__arena?.session; i++) { if (i > 1200) throw new Error('遊戲沒有啟動'); await wait(100); }
    const g = window.__arena;
    const [kind] = STEPS[state.step];
    const model = g.session.views[0]?.model;
    await wait(500);
    g.input.requestLock = () => {};
    g.scene.setQuality(kind === 'smooth' ? 'smooth' : 'auto');
    g.scene.adaptive = false; // 固定在該畫質的起始解析度，不自動降低，兩邊才能比較
    let seed = 20261231;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (g.state.is('MENU')) g.state.change('CHARACTER_SELECT');
    g.choice = { element: 'fire', weapon: 'sword', gender: 'male' };
    g.rival = { ...g.choice };
    g.startBattle(); g.countdown.finish();
    const { simulation: sim } = g.session;
    const { AIController, DIFFICULTY } = window.__arenaTools;
    sim.controllers[0] = new AIController({ character: sim.player, target: sim.enemy, profile: DIFFICULTY.normal, hazards: sim.combat.hazards });
    for (const c of sim.characters) c.hp = c.stats.maxHp = 1e8;
    if (kind !== 'old' && !g.session.views.every((v) => v.model.createClips)) throw new Error('新模型沒有載入成功，請檢查網路後重試');
    for (let i = 0; g.state.current !== 'BATTLE'; i++) { if (i > 300) throw new Error('對戰沒有開始'); await wait(50); }
    const frames = [];
    let last = 0;
    let start = 0;
    let boost = 0;
    let hidden = document.hidden;
    document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
    return new Promise((done, fail) => {
      const tick = (now) => {
        if (hidden) return fail(new Error('hidden'));
        if (!g.state.is('BATTLE')) return fail(new Error('對戰中斷了，請重新量測'));
        start ||= now;
        const t = (now - start) / 1000;
        if (t > boost) { boost = t + 8; for (const c of sim.characters) c.skills.gainEnergy(1e4); } // 定時補滿大招，讓最吃效能的畫面也量得到
        if (t > WARMUP && last) frames.push(now - last);
        last = now;
        note(`第 ${state.step + 1}／${STEPS.length} 段：${STEPS[state.step][1]}　${t < WARMUP ? '暖身中' : `量測中，剩 ${Math.max(0, Math.ceil(WARMUP + SECONDS - t))} 秒`}`);
        if (t < WARMUP + SECONDS) return requestAnimationFrame(tick);
        const gl = g.scene.renderer.getContext();
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const { width, height } = g.scene.renderer.domElement;
        return done({ kind, frames: frames.map((f) => Math.round(f * 10) / 10), size: `${width}×${height}`, gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '無法讀取' });
      };
      requestAnimationFrame(tick);
    });
  }

  function report(results) {
    const of = (kind) => stats(results.filter((r) => r.kind === kind).flatMap((r) => r.frames));
    const [o, n, s] = ['old', 'new', 'smooth'].map(of);
    const pct = (a, b) => (a / b) * 100;
    const [avg, low] = [pct(n.avg, o.avg), pct(n.low, o.low)];
    const judge = (v, good, bad) => (v >= good ? '合格' : v >= bad ? '勉強' : '不合格');
    const spread = (kind) => results.filter((r) => r.kind === kind).map((r) => stats(r.frames).avg.toFixed(0)).join('、');
    const rows = [
      ['', '平均 FPS', '最慢 1% 的 FPS', '兩次分別'],
      ['原本', o.avg.toFixed(1), o.low.toFixed(1), spread('old')],
      ['新版', n.avg.toFixed(1), n.low.toFixed(1), spread('new')],
      ['新版／原本', `${avg.toFixed(0)}%　${judge(avg, 95, 90)}`, `${low.toFixed(0)}%　${judge(low, 90, 80)}`, ''],
      ['新版＋流暢畫質', s.avg.toFixed(1), s.low.toFixed(1), ''],
    ];
    const box = el('div', 'max-width:760px');
    box.append(el('h1', 'font-size:26px;margin:0 0 6px', '量測完成'), el('p', 'margin:0 0 16px;opacity:.85', '請把這個畫面截圖傳給我。'));
    const table = el('table', 'border-collapse:collapse;width:100%;font-size:17px;font-variant-numeric:tabular-nums');
    rows.forEach((cells, i) => {
      const tr = el('tr', `border-bottom:1px solid #fff3;${i === 3 ? 'font-weight:700;color:#ffd089' : ''}`);
      for (const c of cells) tr.append(el(i ? 'td' : 'th', 'padding:9px 10px;text-align:left;white-space:nowrap', c));
      table.append(tr);
    });
    const wrap = el('div', 'overflow-x:auto');
    wrap.append(table);
    const max = Math.max(o.avg, n.avg);
    box.append(wrap, el('p', 'font-size:14px;line-height:1.7;opacity:.8;margin:16px 0', `顯示卡：${results[0].gpu}\n畫面：${results[0].size}（流暢畫質 ${results.at(-1).size}）　處理器核心：${navigator.hardwareConcurrency ?? '？'}\n合格標準：平均不低於原本的 95%，最慢 1% 不低於原本的 90%。${max > 57 && max < 63 ? '\n兩邊都接近 60，表示都跑滿了螢幕的更新率。' : ''}`));
    box.querySelector('p:last-child').style.whiteSpace = 'pre-line';
    return box;
  }

  addEventListener('DOMContentLoaded', async () => {
    const panel = (...children) => {
      const p = el('div', `position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;overflow:auto;background:#1a1016;color:#fff;font:16px/1.7 ${FONT}`);
      const inner = el('div', 'width:min(760px,100%)');
      inner.append(...children);
      p.append(inner);
      document.body.append(p);
      return p;
    };
    const button = (text, go) => { const b = el('button', `padding:14px 26px;font:700 18px ${FONT};color:#fff;background:#c23a2c;border:1px solid #f0b050;border-radius:10px;cursor:pointer`, text); b.onclick = go; return b; };
    const begin = () => { save({ step: 0, results: [] }); location.reload(); };
    if (!state) {
      panel(el('h1', 'font-size:28px;margin:0 0 10px', '雲上試煉 流暢度量測'), el('p', 'margin:0 0 8px', '按下開始後會自動跑完，大約 3 分鐘。原本的畫面和新版會輪流各跑兩次，讓電腦自己對打。'), el('p', 'margin:0 0 20px;opacity:.85', '過程中請不要切換分頁、不要縮小視窗，也先關掉其他很吃效能的程式。筆電請插著電源。'), button('開始量測', begin));
      return;
    }
    if (!running) {
      panel(report(state.results), button('重新量測', begin));
      save(null);
      return;
    }
    const bar = el('div', `position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;padding:8px 18px;font:600 15px/1.4 ${FONT};color:#fff;background:#000c;border-radius:8px;white-space:nowrap`, '載入中…');
    document.body.append(bar);
    try {
      const result = await measure((text) => { if (bar.textContent !== text) bar.textContent = text; });
      state.results.push(result);
      state.step += 1;
      save(state);
      location.reload();
    } catch (error) {
      const hidden = error.message === 'hidden';
      panel(el('h1', 'font-size:24px;margin:0 0 10px', hidden ? '量測暫停了' : '量測沒有完成'), el('p', 'margin:0 0 20px', hidden ? '剛才切換了分頁或縮小了視窗，數字會不準。按下面的按鈕從這一段繼續。' : error.message), button(hidden ? '繼續' : '重新量測', hidden ? () => location.reload() : begin));
    }
  });
}
