# 72 名角色測試矩陣

由 `tools/characterMatrix.mjs` 依實際測試結果產生，請勿手改。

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
| 普攻整套連段每段都命中 | A | PASS 72 |
| 重攻擊輕放與滿蓄力都命中 | A | PASS 72 |
| 閃避距離與無敵時間 | A | PASS 72 |
| Q、E、大招有傷害或強化 | A | PASS 72 |
| 被動 | A | PASS 72 |
| AI 會用 Q、E、大招、重攻擊、連段終結 | A | PASS 72 |
| 普攻整套、長按重攻擊、閃避、Q、E、右鍵大招 | B | NOT TESTED 72 |
| 被動效果、AI 使用該角色 | B | NOT TESTED 72 |
| 全部項目 | C | NOT TESTED 72（沒有逐角色的真人紀錄） |

B 級測試把雙方血量調高以延長戰鬥，對手為簡單難度；能量、冷卻與傷害照正常規則。「新」為這次補上 B 級測試的 45 名。

## 逐角色

| 編號 | 角色 | 屬性・武器 | A 普攻 | A 重攻擊 | A 閃避 | A Q／E／大招 | A 被動 | A AI | B 鍵鼠自動化 | C 真人 |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | 嵐刃・凱爾 | 風・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 02 | 蒼羽・艾文 | 風・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 03 | 裂風・洛克 | 風・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 04 | 疾影・席恩 | 風・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 05 | 浮空・諾亞 | 風・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 06 | 天裂・格雷 | 風・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 07 | 雷鳴・凜夜 | 雷・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 08 | 雷羽・伊森 | 雷・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 09 | 震雷・布萊恩 | 雷・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 10 | 紫電・凱恩 | 雷・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 11 | 電弧・艾洛 | 雷・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 12 | 雷獄・維克 | 雷・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 13 | 潮汐・亞倫 | 水・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 14 | 鏡湖・西爾 | 水・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 15 | 深海・奧斯 | 水・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 16 | 雨燕・米洛 | 水・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 17 | 雨幕・艾德 | 水・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 18 | 冰河・羅恩 | 水・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 19 | 焰心・阿爾 | 火・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 20 | 赤羽・索恩 | 火・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 21 | 熔岩・德洛 | 火・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 22 | 燼影・卡洛 | 火・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 23 | 日耀・雷恩 | 火・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 24 | 炎獄・布魯克 | 火・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 25 | 磐石・奎恩 | 土・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 26 | 晶羽・艾瑟 | 土・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 27 | 山嶽・多恩 | 土・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 28 | 地脈・凱 | 土・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 29 | 金砂・奧利 | 土・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 30 | 崩山・塔洛 | 土・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 31 | 無雙・亞瑟 | 物理・單手劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 32 | 白隼・艾里斯 | 物理・弓・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 33 | 破軍・霍爾 | 物理・大劍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 34 | 殘月・西洛 | 物理・雙匕首・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 35 | 準星・諾爾 | 物理・手槍・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 36 | 戰意・格倫 | 物理・戰斧・男 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 37 | 風鈴・艾莉亞 | 風・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 38 | 翠羽・菲娜 | 風・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 39 | 風暴・薇拉 | 風・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 40 | 幻風・莉絲 | 風・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 41 | 浮羽・諾薇 | 風・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 42 | 颶風・蕾娜 | 風・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 43 | 紫雷・伊芙 | 雷・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 44 | 雷羽・希雅 | 雷・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 45 | 雷煌・露娜 | 雷・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 46 | 電光・米雅 | 雷・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 47 | 星弧・艾琳 | 雷・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 48 | 雷霆・芙蕾 | 雷・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 49 | 月潮・莉雅 | 水・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 50 | 水鏡・艾莎 | 水・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 51 | 深淵・娜塔 | 水・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 52 | 水影・希露 | 水・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 53 | 雨星・艾米 | 水・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 54 | 冰晶・瑟琳 | 水・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 55 | 赤焰・艾娜 | 火・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 56 | 鳳羽・菲爾 | 火・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 57 | 熾陽・薇恩 | 火・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 58 | 焰舞・莉娜 | 火・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 59 | 日炎・艾薇 | 火・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 60 | 火山・芮卡 | 火・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 61 | 大地・艾蓮 | 土・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 62 | 晶羽・薇琪 | 土・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 63 | 山靈・塔莉 | 土・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 64 | 地脈・莉可 | 土・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 65 | 金砂・艾妲 | 土・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 66 | 崩岩・瑪格 | 土・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 67 | 白銀・艾莉絲 | 物理・單手劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 68 | 蒼隼・薇妮 | 物理・弓・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 69 | 破曉・凱莉 | 物理・大劍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 70 | 殘月・米蕾 | 物理・雙匕首・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 71 | 星瞳・艾可 | 物理・手槍・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED（新） | NOT TESTED |
| 72 | 戰歌・蕾雅 | 物理・戰斧・女 | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
