# 雲上試煉（arena-combat）

3D 動漫風即時競技場戰鬥遊戲。目前進度：**Milestone 4（AI System）**。
玩家可進入競技場、鎖定敵人、移動、跳躍、閃避、攻擊，並擊敗會主動進攻的 AI。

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
| 滑鼠左鍵 | 普通攻擊；連按為三段連擊，第三段會擊退對手 |
| Shift | 閃避，0.03–0.30 秒無敵，冷卻 0.9 秒；可取消攻擊後搖 |
| Shift（被打中時） | 脫身：掙脫輕擊與重擊的連段，冷卻 7 秒；被擊退或破防時無效 |
| Q | 焰突：向前突進斬擊，附加燃燒，冷卻 7 秒 |
| E | 熾環：周圍範圍擊退，留下 4 秒地面火焰，冷卻 12 秒 |
| R | 緋焰天墜：能量滿 100 時可用，蓄力有霸體，放出直線火浪 |
| Space | 跳躍（可避開熾環的地面衝擊） |
| Tab | 鎖定／解除鎖定 |
| 滑鼠移動 | 鏡頭 |
| Esc | 暫停並釋放滑鼠 |

血條下方的黃條是韌性：被打到歸零會破防，1.3 秒無法行動；2.5 秒沒受擊會開始回復。

閃避成功後 1.4 秒內的下一擊傷害與削韌提高 60%。能量由命中、受傷與閃避成功累積。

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
```

已安裝 Chrome 時，可用環境變數 `CHROME_PATH` 指定執行檔。
網址加上 `?debug` 會把遊戲實例掛在 `window.__arena`，供測試與除錯。

## 文件

- [架構說明](docs/ARCHITECTURE.md)
- [Milestone 4 測試報告、已知限制與後續工作](docs/TEST_REPORT_M4.md)
- [Milestone 3 測試報告](docs/TEST_REPORT_M3.md)
- [Milestone 2 測試報告](docs/TEST_REPORT_M2.md)
- [Milestone 1 測試報告](docs/TEST_REPORT_M1.md)
