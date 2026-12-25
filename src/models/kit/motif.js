import { even } from './MeshKit.js';

const TAU = Math.PI * 2;

/**
 * 小型紋章：髮飾、胸飾、腰扣與肩飾共用。c 為中心，size 為半徑；
 * face 為朝向：front（+Z）、back（-Z）、left（+X）、right（-X）。
 */
export function motif(kit, kind, c, size, { color = 'metal', core = 'glow', bind = 'chest', face = 'front', turn = 0 } = {}) {
  const [ux, uz, nx, nz] = { front: [1, 0, 0, 1], back: [-1, 0, 0, -1], left: [0, -1, 1, 0], right: [0, 1, -1, 0] }[face];
  const at = (u, v, w = 0) => [c[0] + (ux * u + nx * w) * size, c[1] + v * size, c[2] + (uz * u + nz * w) * size];
  const out = [nx, 0, nz];
  const polar = (a, r, w = 0) => at(Math.sin(a + turn) * r, Math.cos(a + turn) * r, w);
  const line = (points, width, col = color, profile = even, steps = points.length + 1) => kit.strand(points, width * size, 0.16 * size, out, col, bind, { profile, steps, seg: 4 });
  const ball = (r, col = core, u = 0, v = 0) => kit.blob(at(u, v, 0.08), [Math.max(0.35 * r, Math.abs(ux) * r) * size, r * size, Math.max(0.35 * r, Math.abs(uz) * r) * size], col, bind, { seg: 7, rows: 3 });
  const taperOut = (t) => 1.05 - t;
  const ring = (r, width, col = color, n = 10) => line(Array.from({ length: n + 1 }, (_, i) => polar((i / n) * TAU, r)), width, col, even, n);
  const shapes = {
    star: () => { for (let i = 0; i < 5; i++) line([polar((i / 5) * TAU, 0.1), polar((i / 5) * TAU, 0.55), polar((i / 5) * TAU, 1.05)], 0.34, color, taperOut, 2); ball(0.32); },
    spark: () => { for (let i = 0; i < 4; i++) line([polar((i / 4) * TAU, 0.05), polar((i / 4) * TAU, 0.4), polar((i / 4) * TAU, i % 2 ? 0.75 : 1.2)], 0.26, color, taperOut, 2); ball(0.24); },
    moon: () => { line([0.6, 1.4, 2.2, 3.14, 4.08, 4.9, 5.7].map((a) => polar(a, 0.82)), 0.34, color, (t) => Math.sin(t * Math.PI) ** 0.7 + 0.05, 9); ball(0.2, core, 0, 0.12); },
    sun: () => { for (let i = 0; i < 8; i++) line([polar((i / 8) * TAU, 0.5), polar((i / 8) * TAU, 0.75), polar((i / 8) * TAU, i % 2 ? 0.95 : 1.2)], 0.17, color, taperOut, 2); ball(0.5); },
    snow: () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line([polar(a, 0), polar(a, 0.5), polar(a, 1.1)], 0.11, color, (t) => 1.1 - t * 0.7, 2); line([polar(a - 0.4, 0.86), polar(a, 0.6), polar(a + 0.4, 0.86)], 0.09, color, even, 3); } ball(0.22); },
    drop: () => { line([at(0, 1.15), at(0, 0.5), at(0, -0.25), at(0, -0.75)], 0.52, color, (t) => Math.sin(Math.min(1, t * 1.05) ** 1.3 * Math.PI) * 0.95 + 0.06, 6); ball(0.26, core, 0, -0.2); },
    bell: () => { for (const [y, r] of [[0.6, 0.22], [0.2, 0.42], [-0.25, 0.52], [-0.55, 0.72]]) line([at(-r, y), at(0, y), at(r, y)], 0.26, y < -0.5 ? 'metal' : color, even, 2); ball(0.2, core, 0, -0.85); },
    leaf: () => { line([at(-0.5, -0.8), at(-0.15, -0.2), at(0.2, 0.4), at(0.55, 1)], 0.42, color, (t) => Math.sin(t ** 0.8 * Math.PI) + 0.04, 6); line([at(-0.5, -0.8, 0.14), at(0, 0, 0.18), at(0.4, 0.75, 0.12)], 0.07, core, taperOut, 3); },
    gear: () => { ring(0.62, 0.2); for (let i = 0; i < 8; i++) line([polar((i / 8) * TAU, 0.66), polar((i / 8) * TAU, 0.82), polar((i / 8) * TAU, 0.98)], 0.15, color, even, 2); ball(0.28); },
    scope: () => { ring(0.8, 0.12); for (let i = 0; i < 4; i++) line([polar((i / 4) * TAU, 0.45), polar((i / 4) * TAU, 0.8), polar((i / 4) * TAU, 1.15)], 0.09, color, even, 2); ball(0.16); },
    bolt: () => { line([at(0.35, 1.15), at(-0.3, 0.2), at(0.28, 0.12), at(-0.35, -1.15)], 0.28, core, (t) => 0.55 + Math.sin(t * Math.PI) * 0.6 - t * 0.35, 9); },
    wave: () => { for (const [v, k] of [[0.45, 1], [0, 1.15], [-0.45, 0.8]]) line([-1, -0.5, 0, 0.5, 1].map((u, i) => at(u * k, v + (i % 2 ? 0.22 : -0.1))), 0.13, v ? color : core, (t) => 0.4 + Math.sin(t * Math.PI), 8); },
    swirl: () => { line(Array.from({ length: 9 }, (_, i) => polar(i * 0.95, 0.18 + i * 0.105)), 0.2, color, (t) => 0.6 + t * 0.6 - Math.max(0, t - 0.8) * 4.6, 14); ball(0.2); },
    gem: () => { kit.rock(at(0, 0, 0), [Math.max(0.3, Math.abs(ux) * 0.7) * size, size, Math.max(0.3, Math.abs(uz) * 0.7) * size], core, bind, { seg: 6, top: 0.3, bottom: 0.25 }); },
    cross: () => { for (let i = 0; i < 4; i++) line([polar((i / 4) * TAU, 0), polar((i / 4) * TAU, 0.6), polar((i / 4) * TAU, i === 2 ? 1.3 : 0.95)], 0.2, color, (t) => 0.7 + t * 0.6, 2); ball(0.26); },
    peak: () => { for (const [u, h] of [[-0.55, 0.55], [0.5, 0.75], [0, 1.15]]) line([at(u - 0.42, -0.6), at(u, h - 0.2), at(u + 0.42, -0.6)], 0.15, color, even, 4); ball(0.2, core, 0, -0.15); },
    rose: () => { for (let i = 0; i < 6; i++) line([polar((i / 6) * TAU, 0.1), polar((i / 6) * TAU, 0.55), polar((i / 6) * TAU, 0.95)], 0.38, color, (t) => Math.sin(t ** 0.7 * Math.PI) + 0.1, 4); ball(0.3); },
    chevron: () => { for (const v of [0.5, 0, -0.5]) line([at(-0.7, v + 0.3), at(0, v - 0.25), at(0.7, v + 0.3)], 0.17, v ? color : core, even, 4); },
  };
  if (!shapes[kind]) throw new Error(`Unknown motif: ${kind}`);
  shapes[kind]();
}
