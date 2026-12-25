# 雲上試煉（arena-combat）

3D 動漫風即時競技場戰鬥遊戲。目前進度：72 種組合全部可玩，其中 **17 名已有完整專屬設計（火屬性 12 名全部完成，另有 08 伊森、27 多恩、40 莉絲、53 艾米、72 蕾雅）**，其餘暫用屬性通用技能。詳見 [角色計畫](docs/CHARACTER_PLAN.md)。
玩家可進入競技場、鎖定敵人、移動、閃避、攻擊，並擊敗會主動進攻的 AI。

## 安裝與啟動

需要 Node.js 22 以上，以及支援 WebGL 2 的瀏覽器。

```bash
npm install
npm run dev        # 開發模式，開啟終端機顯示的網址（預設 http://127.0.0.1:5173）
npm run build      # 產生 dist/
npm run preview    # 以 http://127.0.0.1:4173 檢視 dist/
```

`dist/` 必須經由 HTTP 伺服器開啟，直接點兩下 `index.html` 不會運作。

## 操作

| 按鍵 | 功能 |
|---|---|
| W A S D | 移動；鎖定時以敵人為前方，A / D 為繞行 |
| 滑鼠左鍵 | 普通攻擊；連按接連段，段數與效果依武器而定 |
| Space | 閃避，有短暫無敵時間；距離、長度與冷卻依角色而定，可取消攻擊後搖 |
| Space（被打中時） | 脫身：掙脫輕擊與重擊的連段，冷卻 7 秒；被擊退或失衡時無效 |
| 滑鼠右鍵 | 重攻擊；按住蓄力，滿蓄力且資源達 50 時觸發屬性爆發 |
| 閃避後左鍵 | 衝刺攻擊 |
| Q | 主動技能一 |
| E | 主動技能二，與 Q 各自冷卻 |
| R | 終極技能，能量滿 100 時可用 |
| Tab | 鎖定／解除鎖定 |
| 滑鼠移動 | 鏡頭 |
| Esc | 暫停並釋放滑鼠 |

血條下方的黃條是韌性：被打到歸零會失衡，1.3 秒無法行動；2.5 秒沒受擊會開始回復。

閃避成功後 1.4 秒內的下一擊傷害與削韌提高 60%。能量由命中、受傷與閃避成功累積。

## 武器

| 武器 | 特色 |
|---|---|
| 單手劍 | 四段，平衡 |
| 大劍 | 三段，慢而重，範圍大，終結技有霸體 |
| 雙匕首 | 五段，最快，移動最快，距離短 |
| 戰斧 | 三段，橫掃 210 度，終結技震擊四周並有霸體 |
| 弓 | 三箭，射程最遠，移動較慢 |
| 手槍 | 四連射，子彈快，中距離 |

## 屬性資源

| 屬性 | 資源 | 主要累積方式 | 滿蓄力重攻擊的爆發（消耗 50） |
|---|---|---|---|
| 火 | 熱能 | 普攻、整套連段、技能 | 爆炎：傷害提高、燃燒 |
| 風 | 風壓 | 移動、連段 | 疾風：加速、重置閃避 |
| 雷 | 電荷 | 普攻與技能命中 | 放電：高傷害、麻痺 |
| 水 | 潮汐 | 閃避、命中 | 湧泉：回復、減速 |
| 土 | 岩晶 | 重攻擊、受擊 | 裂地：禁錮、削韌 |
| 物理 | 戰意 | 整套連段、閃避、重攻擊 | 破勢：大幅削韌 |

## 難度

在主選單選擇。難度只改變 AI 的反應時間與決策，HP、傷害、冷卻與玩家相同。

| 難度 | 對手行為 |
|---|---|
| 簡單 | 出手慢、多為單段攻擊，很少閃避 |
| 普通 | 會閃避、脫身、反擊，偶爾抓空檔 |
| 困難 | 專抓出招後的空檔，連段接技能，保留大招，劣勢時後撤 |

## 測試

```bash
npm test                          # 單元與整合測試（不需瀏覽器）
npx playwright install chromium   # 第一次執行 E2E 前
npm run test:e2e                  # 真實瀏覽器測試
node tools/balance.mjs 2          # 專屬角色 AI 對戰勝率
node tools/clipAudit.mjs 12 melee fire   # 穿模稽核（可改成其他屬性或 own）
```

已安裝 Chrome 時，可用環境變數 `CHROME_PATH` 指定執行檔。
網址加上 `?debug` 會把遊戲實例掛在 `window.__arena`，供測試與除錯。

## 文件

- [架構說明](docs/ARCHITECTURE.md)
- [角色計畫與進度](docs/CHARACTER_PLAN.md)、[角色規格](docs/CHARACTER_SPEC.md)
- [火屬性全角色測試報告（0.12.0，最新）](docs/TEST_REPORT_FIRE.md)
- [六名角色建模與場景測試報告（0.11.0）](docs/TEST_REPORT_ART.md)
- [六名代表角色測試報告](docs/TEST_REPORT_C3.md)
- [姿勢歪斜修正測試報告](docs/TEST_REPORT_POSE.md)
- [穿模修正測試報告](docs/TEST_REPORT_CLIPPING.md)
- [賽璐璐風格測試報告](docs/TEST_REPORT_CEL.md)
- [臉部系統測試報告](docs/TEST_REPORT_FACE.md)
- [戰鬥規格更新與大招測試報告](docs/TEST_REPORT_C2.md)
- [角色系統階段 1–2 測試報告](docs/TEST_REPORT_C1.md)
- [Milestone 5 測試報告](docs/TEST_REPORT_M5.md)
- [Milestone 4 測試報告](docs/TEST_REPORT_M4.md)
- [Milestone 3 測試報告](docs/TEST_REPORT_M3.md)
- [Milestone 2 測試報告](docs/TEST_REPORT_M2.md)
- [Milestone 1 測試報告](docs/TEST_REPORT_M1.md)
