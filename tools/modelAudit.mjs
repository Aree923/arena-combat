/**
 * 模型稽核：用同一套算法量所有角色，只讀取、不修改。
 * 用法：node tools/modelAudit.mjs [輸出.json]
 * 名詞：本體＝身體＋臉（不含武器、描邊、陰影）；送繪＝本體與武器 + 描邊 + 陰影（半透明雙面再加一次），等於引擎 renderer.info 的計法。
 */
import fs from 'node:fs';
import * as THREE from 'three';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { createCharacterModel } from '../src/models/characterModel.js';
import { createClips } from '../src/animation/animationClips.js';
import { BONE_NAMES } from '../src/models/skeleton.js';

const tris = (g) => (g.index ? Math.min(g.drawRange.count, g.index.count) : g.attributes.position.count) / 3;
export function measure(model) {
  const held = new Set(Object.values(model.weapons).filter(Boolean));
  const out = { 本體: 0, 武器: 0, 描邊: 0, 陰影: 0, 雙面: 0, 繪製: 0, 陰影繪製: 0, 頂點: 0, 材質: new Set(), 骨骼: Object.keys(model.bones).length, 最大影響: 0 };
  const walk = (o, weapon) => {
    const w = weapon || held.has(o);
    if (o.isMesh) {
      const n = tris(o.geometry);
      const shell = o.material.side === THREE.BackSide;
      out[shell ? '描邊' : w ? '武器' : '本體'] += n;
      if (!shell) out.頂點 += o.geometry.attributes.position.count;
      out.繪製 += 1;
      if (o.material.transparent && o.material.side === THREE.DoubleSide && !o.material.forceSinglePass) { out.雙面 += n; out.繪製 += 1; } // 引擎會把半透明雙面材質畫兩次
      out.材質.add(o.material);
      if (o.castShadow) { out.陰影 += n; out.陰影繪製 += 1; }
      const s = o.geometry.attributes.skinWeight;
      if (s && !shell) for (let i = 0; i < s.count; i++) { let k = 0; for (let c = 0; c < 4; c++) if (s.getComponent(i, c) > 1e-3) k += 1; out.最大影響 = Math.max(out.最大影響, k); }
    }
    o.children.forEach((c) => walk(c, w));
  };
  walk(model.group, false);
  out.材質 = out.材質.size;
  out.送繪 = out.本體 + out.武器 + out.描邊 + out.陰影 + out.雙面;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = Object.entries(CHARACTER_DATABASE).map(([id, c]) => {
    const [element, weapon, gender] = id.split('_');
    const config = createCharacterConfig({ element, weapon, gender });
    const model = createCharacterModel(config.appearance, weapon);
    model.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.group);
    return { id, 編號: c.number, 名稱: c.name, ...measure(model), 專屬骨: Object.keys(model.bones).filter((b) => !BONE_NAMES.includes(b)), 縮放: model.group.scale.x, 最低點: +box.min.y.toFixed(3) };
  }).sort((a, b) => a.編號 - b.編號);
  const { attacks } = { attacks: [] };
  const clips = createClips(attacks, { duration: 0.4 });
  const animated = [...new Set(clips.flatMap((c) => c.tracks.map((t) => t.name)))];
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ rows, clips: clips.map((c) => [c.name, c.duration, c.tracks.length]), animated }, null, 1));
  for (const k of ['本體', '武器', '描邊', '陰影', '送繪', '繪製', '陰影繪製', '材質', '骨骼', '最大影響', '頂點']) { const v = rows.map((r) => r[k]).sort((a, b) => a - b); console.log(k, '最少', v[0], '中位', v[36], '最多', v.at(-1)); }
  const n = rows.filter((r) => r.本體 >= 14000 && r.本體 <= 18000).length;
  console.log('本體在 14k–18k：', n, '低於：', rows.filter((r) => r.本體 < 14000).length, '高於：', rows.filter((r) => r.本體 > 18000).length);
  console.log('骨骼超過 40：', rows.filter((r) => r.骨骼 > 40).map((r) => r.名稱));
  console.log('片段', clips.map((c) => c.name).join());
  console.log('動畫軌', animated.join());
}
