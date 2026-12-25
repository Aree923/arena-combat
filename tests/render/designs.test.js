import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
import { ARENA } from '../../src/config/gameConfig.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { DESIGNS } from '../../src/models/designs/index.js';
import { buildGarden, buildIslands } from '../../src/scene/nature.js';
import { buildBanners, buildStructures } from '../../src/scene/structures.js';

const designed = allChoices().map((choice) => createCharacterConfig(choice).appearance).filter((a) => a.design);
const weaponMeshes = (model) => new Set(Object.values(model.weapons).flatMap((w) => [w, ...w.children]));
const meshes = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
const triangles = (g) => (g.index?.count ?? g.getAttribute('position').count) / 3;
const finite = (g) => Object.values(g.attributes).every((a) => a.array.every(Number.isFinite));

/** 把模型投影成填滿的黑影：正面與側面各一張，每格 2 公分 */
function silhouette(model) {
  const cells = new Set();
  model.group.updateMatrixWorld(true);
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  for (const mesh of meshes(model.group)) {
    if (!mesh.isSkinnedMesh || !mesh.material.isMeshToonMaterial) continue;
    const { index } = mesh.geometry;
    const p = mesh.geometry.getAttribute('position');
    for (let i = 0; i < index.count; i += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(p, index.getX(i + k)));
      for (const axis of ['x', 'z']) {
        const [a, b, c] = v.map((q) => [q[axis] / 0.02, q.y / 0.02]);
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(area) < 1e-9) continue;
        const range = (k) => [Math.ceil(Math.min(a[k], b[k], c[k])), Math.floor(Math.max(a[k], b[k], c[k]))];
        const [[x0, x1], [y0, y1]] = [range(0), range(1)];
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
          const s = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area;
          const t = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area;
          if (s >= 0 && t >= 0 && s + t <= 1) cells.add(`${axis}${x},${y}`);
        }
      }
    }
  }
  return cells;
}

describe('專屬造型', () => {
  it('專屬角色都有設計檔，每個設計檔也都有角色使用', () => {
    expect(designed.map((a) => a.design).sort()).toEqual(Object.keys(DESIGNS).sort());
  });

  it.each(designed.map((a) => [a.design, a]))('%s：面數、骨骼與頂點資料合格，釋放後不留資源', (_, appearance) => {
    const model = createCharacterModel(appearance);
    const weapons = weaponMeshes(model);
    // 描邊與本體共用同一份形狀，因此只計本體
    const body = meshes(model.group).filter((m) => !weapons.has(m) && m.material.isMeshToonMaterial);
    expect(body.reduce((sum, m) => sum + triangles(m.geometry), 0)).toBeLessThanOrEqual(18000);
    for (const m of meshes(model.group)) expect(finite(m.geometry)).toBe(true);
    for (const m of body.filter((x) => x.isSkinnedMesh)) {
      expect(m.skeleton.bones.length).toBeLessThanOrEqual(40);
      const [w, k] = [m.geometry.getAttribute('skinWeight'), m.geometry.getAttribute('skinIndex')];
      for (let i = 0; i < w.count; i++) {
        expect(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1)).toBeLessThan(1e-3);
        expect(Math.max(k.getX(i), k.getY(i), k.getZ(i), k.getW(i))).toBeLessThan(m.skeleton.bones.length);
      }
    }
    for (const { bones } of model.flow) for (const name of bones) expect(model.bones[name]?.isBone).toBe(true);
    const box = new THREE.Box3();
    for (const m of body.filter((x) => x.isSkinnedMesh)) box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position')));
    expect(box.min.y).toBeGreaterThan(-0.01);
    expect(box.min.y).toBeLessThan(0.02);
    const disposed = new Set();
    const all = new Set(meshes(model.group).map((m) => m.geometry));
    for (const g of all) g.addEventListener('dispose', () => disposed.add(g));
    model.dispose();
    expect(disposed.size).toBe(all.size);
  });

  // 正面與側面的黑影重疊率；身體本身就佔了大半面積。同屬性或同武器最容易被拿來比較，標準較嚴
  it('同屬性或同武器的剪影至少兩成不同，其餘任兩人至少 14%', () => {
    const shapes = designed.map((a) => [a.design, silhouette(createCharacterModel(a))]);
    const alike = [];
    const group = Object.fromEntries(allChoices().map((c) => [createCharacterConfig(c).appearance.design, c]));
    for (let i = 0; i < shapes.length; i++) for (let j = i + 1; j < shapes.length; j++) {
      const [[one, p], [two, q]] = [shapes[i], shapes[j]];
      let shared = 0;
      for (const c of p) if (q.has(c)) shared += 1;
      const difference = 1 - shared / (p.size + q.size - shared);
      const [a, b] = [group[one], group[two]];
      const limit = a.element === b.element || a.weapon === b.weapon ? 0.2 : 0.14;
      if (difference <= limit) alike.push(`${one}／${two} ${(difference * 100).toFixed(1)}%`);
    }
    expect(alike).toEqual([]);
  });
});

describe('場景', () => {
  const { kit, flames, banners } = buildStructures(21);
  const parts = { structures: kit, garden: buildGarden(), banners: buildBanners(banners), islands: buildIslands().kit };

  it.each(Object.entries(parts))('%s：頂點資料有效，且戰鬥範圍上方沒有任何障礙物', (_, part) => {
    const { body, shell } = part.build();
    expect(finite(body) && finite(shell)).toBe(true);
    const p = body.getAttribute('position');
    let nearest = Infinity;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.02) nearest = Math.min(nearest, Math.hypot(p.getX(i), p.getZ(i)));
    expect(nearest).toBeGreaterThan(ARENA.radius);
  });

  it('場景面數在預算內，兩名角色連描邊與陰影一起也不超過每幀 200k', () => {
    const scenery = (2 * parts.structures.triangles) + (2 * parts.garden.triangles) + parts.banners.triangles + parts.islands.triangles;
    expect(scenery).toBeLessThan(60000);
    expect(flames.length).toBe(12);
  });
});
