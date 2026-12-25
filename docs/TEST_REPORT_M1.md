# Milestone 1 測試報告

環境：Linux 容器、Node 22、Chromium（SwiftShader 軟體渲染，無 GPU）。日期：2026-12-25。

## 結果摘要

| 類別 | 結果 |
|---|---|
| 單元與整合測試（Vitest） | PASS，53 / 53 |
| 瀏覽器端對端測試（Playwright，真實鍵鼠事件） | PASS，6 / 6 |
| Console、Network 與未捕捉例外 | PASS，E2E 全程 0 筆 |

## 項目

| 項目 | 狀態 | 依據 |
|---|---|---|
| 傷害公式、防禦減傷、HP、死亡 | PASS | Vitest |
| 攻擊命中判定、單段只結算一次、前搖無傷害 | PASS | Vitest |
| 閃避無敵時間、冷卻、位移 | PASS | Vitest |
| 角色無法離開場地、不互相穿透 | PASS | Vitest |
| 24 / 30 / 60 / 144 更新率下移動距離一致 | PASS | Vitest |
| AI 狀態切換、遊戲狀態切換 | PASS | Vitest |
| 主選單 → 戰鬥 → 勝利 → 重新開始 | PASS | Playwright |
| AI 主動接近並擊敗不動的玩家 | PASS | Playwright |
| 移動、跳躍、閃避、鎖定切換 | PASS | Playwright |
| Esc 暫停時模擬停止；失去焦點自動暫停 | PASS | Playwright |
| 連續重開 8 次，資源不累積 | PASS | Playwright |
| 真實顯示卡上的 60 FPS | **NOT TESTED** | 測試環境沒有 GPU |
| Firefox、Safari、Edge | **NOT TESTED** | |
| Windows、macOS 實機 | **NOT TESTED** | |
| 玩家手感（靈敏度、節奏） | **NOT TESTED** | 需要真人試玩 |

效能參考（不能取代實機 FPS）：每步模擬約 0.09 ms、角色與特效更新約 0.04 ms；每幀約 20 個 Draw Call、8.7 萬個三角形。

## 發現並修正的問題

1. 雙方同時衝刺會互相穿透：改以 `CollisionManager` 對稱分離。
2. 劍仍在起手位置就命中：判定改為隨揮砍角度展開。
3. 鎖定準星落後一幀：投影前先更新鏡頭矩陣。
4. 連續攻擊可完全壓制 AI：AI 受擊後有 75% 機率立即反擊，否則拉開距離。

模擬對戰（60 場）：只會連打的腳本全勝，平均剩 402 HP；會閃避再反擊的腳本全勝，平均剩 978 HP。目前 AI 屬於入門強度。

## 已知限制

- 普通攻擊只有單段，連段屬於 Milestone 2。
- AI 不會閃避，也沒有難度選擇（Milestone 4）。
- 角色為程序化模型，兩名角色共用同一套體型；男性模型屬於 Milestone 5。
- 沒有音效與音量設定（Milestone 6）。
- 不支援觸控與手把。

## 尚未完成

- M2：攻擊連段、Heavy Hit、Stagger、技能冷卻框架
- M3：女性＋火＋單手劍的 Q / E / R、能量、對應動畫與特效
- M4：AI 閃避、技能決策、三種難度
- M5：六武器、六元素、男女角色、72 種組合（目前完成 0 種元素組合）
- M6：角色選擇、完整設定、音效、實機效能優化
- M7：多人連線架構評估
