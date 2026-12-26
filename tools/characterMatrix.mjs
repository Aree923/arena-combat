/**
 * 由實際測試結果產生 docs/CHARACTER_TESTS.md 與 docs/HUMAN_CHECKLIST.md，不手填。
 * 用法：
 *   npx vitest run --reporter=json --outputFile=test-results/unit.json
 *   npx playwright test roster | tee test-results/e2e.txt     （或下載 CI 各分片的文字紀錄）
 *   node tools/characterMatrix.mjs test-results/unit.json test-results/e2e.txt [更多紀錄…]
 * 找不到對應測試的項目一律寫 NOT TESTED。
 */
import fs from 'node:fs';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { SKILLS } from '../src/skills/skillDefinitions.js';

const [unitFile, ...logs] = process.argv.slice(2);
const unit = JSON.parse(fs.readFileSync(unitFile, 'utf8')).testResults.flatMap((f) => f.assertionResults);
const e2e = logs.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n')).map((line) => /([✓✘]).*roster\.spec\.js.*› (\d\d) (.+?)：/.exec(line)).filter(Boolean);

const verdict = (tests) => (tests.length === 0 ? 'NOT TESTED' : tests.every((t) => t.status === 'passed') ? 'PASS' : 'FAIL');
const find = (test) => verdict(unit.filter((t) => test(t.fullName, t.title)));
const pad = (n) => String(n).padStart(2, '0');
const ELEMENT = { fire: '火', wind: '風', thunder: '雷', water: '水', earth: '土', physical: '物理' };
const WEAPON = { sword: '單手劍', greatsword: '大劍', daggers: '雙匕首', axe: '戰斧', bow: '弓', pistol: '手槍' };

const rows = Object.values(CHARACTER_DATABASE).sort((a, b) => a.number - b.number).map((c) => {
  const [element, weapon, gender] = c.id.split('_');
  const tag = `${pad(c.number)} ${c.name}`;
  const input = e2e.filter((m) => +m[2] === c.number);
  return {
    c, tag, kind: `${ELEMENT[element]}・${WEAPON[weapon]}・${gender === 'male' ? '男' : '女'}`,
    attack: find((_, t) => t.startsWith(`${c.name}：整套連段`)),
    heavy: find((_, t) => t.startsWith(`${tag}｜重攻擊`)),
    dodge: find((_, t) => t.startsWith(`${tag}｜閃避`)),
    skills: find((_, t) => t.startsWith(`${tag}｜Q、E、大招`)),
    passive: find((full, t) => t.startsWith(`${c.name}「`) || (full.startsWith(tag) && t.includes('被動')) || (c.number === 19 && t.startsWith('被動：連續命中時'))),
    ai: find((_, t) => t.startsWith(`${c.name}：AI`)),
    input: input.length === 0 ? 'NOT TESTED' : input.at(-1)[1] === '✓' ? 'PASS' : 'FAIL',
  };
});
const tally = (key) => ['PASS', 'FAIL', 'NOT TESTED'].map((v) => [v, rows.filter((r) => r[key] === v).length]).filter(([, n]) => n).map(([v, n]) => `${v} ${n}`).join('、');

/** 0.13.0 時已有瀏覽器自動化鍵鼠測試的 27 名；其餘 45 名是這次補上的 */
const EARLIER = new Set([19, 8, 27, 40, 53, 72, 20, 21, 22, 23, 24, 55, 56, 57, 58, 59, 60, 6, 38, 7, 45, 18, 51, 25, 64, 35, 67]);

fs.writeFileSync('docs/CHARACTER_TESTS.md', `# 72 名角色測試矩陣

由 \`tools/characterMatrix.mjs\` 依實際測試結果產生，請勿手改。

## 三種測試不可混為一談

| 級別 | 做法 | 能證明什麼 | 不能證明什麼 |
|---|---|---|---|
| A 程式指令 | 直接對模擬下指令，沒有鍵盤、滑鼠與畫面 | 招式會出、會命中、數值與被動正確 | 按鍵接得對不對、畫面、手感 |
| B 鍵鼠自動化 | Playwright 在 Chromium 送出鍵盤與滑鼠事件 | 從按鍵到出招的完整路徑、頁面沒有錯誤、重開後資源釋放 | 手感、好不好躲、看不看得清楚 |
| C 真人 | 人坐在電腦前用鍵盤與滑鼠玩 | 手感、平衡、可讀性 | — |

**B 不是真人測試。** 0.13.0 報告寫的「以真實鍵鼠」27 名其實是 B 級，這份文件更正這個說法。

## 統計

| 項目 | 級別 | 結果（72 名） |
|---|---|---|
| 普攻整套連段每段都命中 | A | ${tally('attack')} |
| 重攻擊輕放與滿蓄力都命中 | A | ${tally('heavy')} |
| 閃避距離與無敵時間 | A | ${tally('dodge')} |
| Q、E、大招有傷害或強化 | A | ${tally('skills')} |
| 被動 | A | ${tally('passive')} |
| AI 會用 Q、E、大招、重攻擊、連段終結 | A | ${tally('ai')} |
| 普攻整套、長按重攻擊、閃避、Q、E、右鍵大招 | B | ${tally('input')} |
| 被動效果、AI 使用該角色 | B | NOT TESTED 72 |
| 全部項目 | C | NOT TESTED 72（沒有逐角色的真人紀錄） |

B 級測試把雙方血量調高以延長戰鬥，對手為簡單難度；能量、冷卻與傷害照正常規則。「新」為這次補上 B 級測試的 45 名。

## 逐角色

| 編號 | 角色 | 屬性・武器 | A 普攻 | A 重攻擊 | A 閃避 | A Q／E／大招 | A 被動 | A AI | B 鍵鼠自動化 | C 真人 |
|---|---|---|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${pad(r.c.number)} | ${r.c.name} | ${r.kind} | ${r.attack} | ${r.heavy} | ${r.dodge} | ${r.skills} | ${r.passive} | ${r.ai} | ${r.input}${EARLIER.has(r.c.number) ? '' : '（新）'} | NOT TESTED |`).join('\n')}
`);

const card = ({ c, kind }) => `### ${pad(c.number)} ${c.name}（${kind}）

- [ ] 普攻：左鍵連點，${c.combo.length} 段都接得順
- [ ] 重攻擊：長按左鍵蓄力，放開才出手；點按不會誤觸
- [ ] 閃避「${c.dodge.name}」：Space 能躲過對手的攻擊
- [ ] Q「${SKILLS[c.skills.skill1].name}」：${SKILLS[c.skills.skill1].summary}
- [ ] E「${SKILLS[c.skills.skill2].name}」：${SKILLS[c.skills.skill2].summary}
- [ ] 大招「${SKILLS[c.skills.ultimate].name}」（右鍵）：${SKILLS[c.skills.ultimate].summary}
- [ ] 被動「${c.passive.name}」：${c.passive.description}
- [ ] 當對手：選別的角色和他打一場，AI 會用 Q、E、大招
- 太強／太弱／卡頓／看不清楚：
`;
fs.writeFileSync('docs/HUMAN_CHECKLIST.md', `# 真人試玩清單

給真人用鍵盤與滑鼠試玩時勾選。**自動化測試不可以代勾**；沒有真人玩過就保持空白，視為 NOT TESTED。
每名角色建議普通難度打兩場：一場自己用、一場當對手。勾選後請在角色標題後面寫上日期與電腦型號。

## 第一批：先前連鍵鼠自動化都沒做過的 45 名

${rows.filter((r) => !EARLIER.has(r.c.number)).map(card).join('\n')}
## 第二批：其餘 27 名

${rows.filter((r) => EARLIER.has(r.c.number)).map(card).join('\n')}`);
console.log(rows.length, '名；', Object.fromEntries(['attack', 'heavy', 'dodge', 'skills', 'passive', 'ai', 'input'].map((k) => [k, tally(k)])), rows.filter((r) => Object.values(r).includes('FAIL') || r.passive !== 'PASS').map((r) => r.tag));
