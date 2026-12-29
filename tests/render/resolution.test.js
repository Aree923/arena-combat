import { describe, expect, it } from 'vitest';
import { QUALITIES, ResolutionScaler, qualityLimits } from '../../src/scene/ResolutionScaler.js';

const PHONE = { density: 3, coarse: true };
/** 用假的顯示卡跑一段時間。cost(ratio) 是這個解析度畫一幀要幾秒；螢幕只能在固定的更新時刻換畫面 */
function run(scaler, seconds, cost, refresh = 1 / 60) {
  const seen = [];
  for (let t = 0; t < seconds;) {
    const delta = Math.max(1, Math.ceil(cost(scaler.ratio) / refresh - 1e-6)) * refresh;
    scaler.push(delta);
    seen.push(scaler.ratio);
    t += delta;
  }
  return seen;
}
const phone = (id = 'auto') => new ResolutionScaler(qualityLimits(id, PHONE));

describe('畫面解析度', () => {
  it('手機一開始就用清晰的畫面，而且不會低於下限', () => {
    const { min, start, max } = qualityLimits('auto', PHONE);
    expect(start).toBeGreaterThanOrEqual(2);
    expect(max).toBeGreaterThan(start);
    expect(min).toBeGreaterThanOrEqual(1.4);
    const hopeless = run(phone(), 60, () => 0.2);
    expect(Math.min(...hopeless)).toBeGreaterThanOrEqual(1.4);
  });

  it('不會超過螢幕實際的像素密度', () => {
    for (const { id } of QUALITIES) for (const coarse of [true, false]) for (const density of [1, 1.5, 2, 3]) {
      const l = qualityLimits(id, { density, coarse });
      expect(l.max, `${id} ${density}`).toBeLessThanOrEqual(density);
      expect(l.min).toBeLessThanOrEqual(l.start);
      expect(l.start).toBeLessThanOrEqual(l.max);
    }
  });

  it('夠快的手機會再提高到上限並停在那裡', () => {
    const s = phone();
    run(s, 40, () => 0.008);
    expect(s.ratio).toBeCloseTo(2.5);
  });

  it('顯示晶片真的不夠快：降到跑得順的解析度', () => {
    const s = phone();
    run(s, 30, (r) => 0.0055 * r * r); // ratio 2 → 22 毫秒；1.7 以下才進得了 16.7 毫秒
    expect(s.ratio).toBeLessThan(1.75);
    expect(s.ratio).toBeGreaterThanOrEqual(1.4);
  });

  it('省電模式鎖 30 FPS：降低解析度沒有用，就恢復清晰，不會一路糊下去', () => {
    const s = phone();
    const seen = run(s, 120, () => 0.001, 1 / 30);
    expect(s.ratio).toBeCloseTo(2);
    expect(seen.filter((r) => r < 2).length / seen.length).toBeLessThan(0.15);
  });

  it('偶發的停頓、載入與切換分頁都不會讓畫面變糊', () => {
    const s = phone();
    s.settle(2);
    for (let i = 0; i < 6; i++) s.push(0.2);
    for (let i = 0; i < 3000; i++) s.push(i % 40 === 0 ? 0.12 : i % 700 === 0 ? 3 : 1 / 60);
    expect(s.ratio).toBeGreaterThanOrEqual(2);
  });

  it('提高後變慢就退回，不會來回跳動', () => {
    const s = phone();
    const seen = run(s, 90, (r) => (r > 2.05 ? 0.02 : 0.012));
    expect(s.ratio).toBeCloseTo(2);
    let changes = 0;
    seen.forEach((r, i) => { if (i && r !== seen[i - 1]) changes++; });
    expect(changes).toBeLessThanOrEqual(4);
  });

  it('「清晰」固定在最高解析度，再慢也不降', () => {
    const s = phone('sharp');
    run(s, 30, () => 0.1);
    expect(s.ratio).toBe(3);
  });
});
