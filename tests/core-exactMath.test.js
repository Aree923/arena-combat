import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { asin, atan2, cos, exp, hypot, sin, tan } from '../src/core/exactMath.js';
import { createRng } from '../src/core/math.js';

it('與內建函式的差距在 1e-14 以內，含邊界與各象限', () => {
  const random = createRng(5);
  const near = (a, b) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-14 * Math.max(1, Math.abs(b)));
  for (let i = 0; i < 20000; i++) {
    const x = (random() - 0.5) * 60;
    const y = (random() - 0.5) * 60;
    near(sin(x), Math.sin(x));
    near(cos(x), Math.cos(x));
    near(atan2(y, x), Math.atan2(y, x));
    near(hypot(x, y), Math.hypot(x, y));
    near(exp(x / 6), Math.exp(x / 6));
    near(asin(x / 30), Math.asin(x / 30));
    near(tan(x / 40), Math.tan(x / 40));
  }
  for (const [y, x] of [[0, 1], [0, -1], [-0, -1], [1, 0], [-1, 0], [0, 0], [1, 1], [1e-300, 1], [5, -1e-9]]) near(atan2(y, x), Math.atan2(y, x));
  expect([sin(0), cos(0), exp(0), asin(1)]).toEqual([0, 1, 1, Math.PI / 2]);
});

it('戰鬥模擬不使用各瀏覽器結果可能不同的函式', () => {
  const offenders = [];
  const scan = (path) => {
    if (!path.endsWith('.js')) {
      for (const name of readdirSync(path)) scan(`${path}/${name}`);
      return;
    }
    const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');
    if (/Math\.(sin|cos|tan|a?sinh?|a?cosh?|a?tanh?|atan2|hypot|pow|exp|expm1|log\w*|cbrt)\b|\*\*/.test(code)) offenders.push(path);
  };
  for (const part of ['characters', 'combat', 'config', 'controllers/PlayerController.js', 'core/math.js', 'core/exactMath.js', 'elements', 'entities/Character.js', 'net/playerStreams.js', 'physics', 'skills', 'weapons']) scan(`src/${part}`);
  expect(offenders).toEqual([]);
});
