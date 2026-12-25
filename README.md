# 雲上試煉（arena-combat）

3D 動漫風即時競技場戰鬥遊戲。目前進度：**Milestone 2（Combat System）**。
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
| Space | 跳躍 |
| Tab | 鎖定／解除鎖定 |
| 滑鼠移動 | 鏡頭 |
| Esc | 暫停並釋放滑鼠 |

血條下方的黃條是韌性：被打到歸零會破防，1.3 秒無法行動；2.5 秒沒受擊會開始回復。

Q / E / R 屬於 Milestone 3，目前沒有功能，畫面上也不顯示。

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
- [Milestone 2 測試報告、已知限制與後續工作](docs/TEST_REPORT_M2.md)
- [Milestone 1 測試報告](docs/TEST_REPORT_M1.md)
