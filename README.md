# 雲上試煉（arena-combat）

3D 動漫風即時競技場戰鬥遊戲。**72 名角色全部完成**：6 種屬性 × 6 種武器 × 男女，每人都有自己的連段、閃避、兩個技能、大招、被動、造型與武器。名單與打法見 [角色計畫](docs/CHARACTER_PLAN.md)。
新玩家從 6 名基礎角色開始，在 [試煉](docs/PVE.md) 以困難或極限擊敗 66 名 Boss 解鎖其餘角色；也可以和 AI 練習、和真人一對一。電腦與手機（橫向）都能玩，而且能進同一場。

## 安裝與啟動

需要 Node.js 22 以上，以及支援 WebGL 2 的瀏覽器。

```bash
npm install
npm run dev        # 開發模式，開啟終端機顯示的網址（預設 http://127.0.0.1:5173）
npm run build      # 產生 dist/
npm run preview    # 以 http://127.0.0.1:4173 檢視 dist/
```

`dist/` 必須經由 HTTP 伺服器開啟，直接點兩下 `index.html` 不會運作。

## 真人對戰

```bash
npm run online     # 建置網頁並啟動對戰伺服器，預設 http://localhost:8787
npm run server     # 只啟動伺服器（已有 dist 時）
```

同一個 Wi-Fi 的電腦或手機，用瀏覽器開 `http://這台電腦的區網 IP:8787` 就能一起玩（Windows 防火牆要允許 Node.js）。
流程：真人 1V1 → 公開配對；或私人房間 → 建立房間，把 5 碼代碼給朋友 → 各自選角 → 準備 → 開戰 → 一方倒下立即結束。

網站 <https://aree923.github.io/arena-combat/> 會連到 Render 上的對戰伺服器（免費方案，閒置後第一次連線要等約一分鐘）。架設與更換伺服器見 [部署說明](docs/DEPLOY.md)。

## 測試與自動更新

`.github/workflows/pages.yml` 的流程：

| 工作 | 內容 | 何時執行 |
|---|---|---|
| 單元與整合測試 | `npm test` | 推送到 `main` 或 `ci/**` 分支、Pull Request、手動執行 |
| 建置 | `npm run build`，產生唯一一份 `dist` | 同上 |
| 瀏覽器測試 1/8～8/8 | 安裝 Chromium 與系統函式庫，用上一步的 `dist` 跑 Playwright，分到 8 台機器 | 建置成功後 |
| 不同瀏覽器對戰 | Chrome 對 Firefox、Chrome 對 WebKit（Safari 的核心），連到真正的對戰伺服器 | 同上 |
| 對戰伺服器映像 | 建置 `Dockerfile`、啟動並確認可連線 | 同時進行 |
| 更新 GitHub Pages | 把**測過的同一份** `dist` 放上網站 | 只有 `main`，且以上全部成功 |

- 任何一項失敗或取消，都不會部署，網站保持上一版。瀏覽器測試不自動重試，偶發失敗也算失敗。
- 失敗時到該次執行頁面下載 `e2e-*`，裡面有截圖與結果檔。
- 要先試改動，推到 `ci/` 開頭的分支：會跑完整測試，但不會更新網站。
- 第一次使用要到儲存庫的 Settings → Pages，把 Source 設為 **GitHub Actions**。

## 操作（電腦）

| 按鍵 | 功能 |
|---|---|
| W A S D | 移動；鎖定時以敵人為前方，A / D 為繞行 |
| 滑鼠左鍵（點按） | 普通攻擊；連按接連段，段數與效果依角色而定 |
| 滑鼠左鍵（長按） | 重攻擊；按住蓄力、放開出手，滿蓄力且資源達 50 時觸發屬性爆發 |
| Space | 閃避，有短暫無敵時間；距離、長度與冷卻依角色而定，可取消攻擊後搖 |
| Space（被打中時） | 脫身：掙脫輕擊與重擊的連段，冷卻 7 秒；被擊退或失衡時無效 |
| 閃避後左鍵 | 衝刺攻擊 |
| Q | 主動技能一 |
| E | 主動技能二，與 Q 各自冷卻 |
| 滑鼠右鍵 | 大招，能量滿 100 時可用 |
| Tab | 鎖定／解除鎖定 |
| 滑鼠移動 | 鏡頭 |
| Esc | 暫停並釋放滑鼠 |

### 手機（橫向）

| 位置 | 功能 |
|---|---|
| 左下搖桿 | 移動；可一邊移動一邊按右側按鈕 |
| 普攻（大顆） | 點按為普通攻擊，長按為重攻擊 |
| 技能1、技能2 | 主動技能，按鈕上顯示剩餘冷卻 |
| 大招 | 顯示能量百分比，滿 100% 才能按 |
| 閃避（最右下角） | 與電腦版相同，被打中時為脫身 |
| 右半邊空白處拖曳 | 轉動鏡頭 |
| 右上角選單 | 單人模式會暫停；真人對戰不會暫停 |

用手指就顯示觸控版面，用滑鼠或鍵盤就切回電腦版面。兩者走同一套戰鬥規則，數值沒有差別。

血條下方的黃條是韌性：被打到歸零會失衡，1.3 秒無法行動；2.5 秒沒受擊會開始回復。

閃避成功後 1.4 秒內的下一擊傷害與削韌提高 60%。能量由命中、受傷與閃避成功累積。

## 武器

武器決定大方向，實際的段數、節奏與距離由角色決定。

| 武器 | 特色 |
|---|---|
| 單手劍 | 平衡，連段流暢 |
| 大劍 | 慢而重，範圍大，削韌快 |
| 雙匕首 | 出手與移動最快，距離短 |
| 戰斧 | 大角度橫掃，單擊重 |
| 弓 | 射程最遠，被貼身時吃虧 |
| 手槍 | 子彈快，中距離，可邊走邊打 |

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
node tools/balance.mjs 12         # 72 名角色的 AI 對戰勝率（每人抽 12 名對手）
node tools/tune.mjs 12 wind_      # 反覆對戰，建議能力值要調多少（只輸出，不改檔）
node tools/perfAudit.mjs skills   # 效能稽核：skills 每招面數、scenes 三種場景、fps 即時幀率（加 --gpu 用自己的顯示卡）
node tools/vfxSheet.mjs             # 六種元素的特效對照表；加 --gray 做灰階測試
node tools/skillSheet.mjs           # 72 名角色每一招的起手與出手截圖
node tools/clipAudit.mjs 12 melee fire   # 穿模稽核（可改成其他屬性或 own）
```

已安裝 Chrome 時，可用環境變數 `CHROME_PATH` 指定執行檔。
網址加上 `?debug` 會把遊戲實例掛在 `window.__arena`，供測試與除錯。

## 文件

- [試煉、角色收藏、帳號與雲端存檔](docs/PVE.md)：裁定方式、資料庫、66 名 Boss 對照表、環境變數（0.20.0，最新）
- [架構說明](docs/ARCHITECTURE.md)、[對戰伺服器部署說明](docs/DEPLOY.md)
- [手機操作與真人對戰測試報告（0.14.0）](docs/TEST_REPORT_ONLINE.md)
- [戰鬥 HUD](docs/HUD.md)：頭頂名牌、玩家資訊、72 名角色的技能圖標、鎖定標記與擴充方式（0.18.0）
- [技能美術規範](docs/SKILL_ART_GUIDE.md)：六種元素與 72 名角色的專屬徽記、編排、姿勢、驗收方法與測試結果（0.16.0）
- [角色計畫與進度](docs/CHARACTER_PLAN.md)、[角色規格](docs/CHARACTER_SPEC.md)
- [工程品質報告（CI、角色測試、效能）](docs/QUALITY_REPORT.md)
- [72 名角色測試矩陣](docs/CHARACTER_TESTS.md)、[真人試玩清單](docs/HUMAN_CHECKLIST.md)
- [效能稽核與優化方案](docs/PERFORMANCE_AUDIT.md)
- [72 名角色測試報告（0.13.0）](docs/TEST_REPORT_ROSTER.md)
- [火屬性全角色測試報告（0.12.0）](docs/TEST_REPORT_FIRE.md)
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
