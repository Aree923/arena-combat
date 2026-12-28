# 試煉、角色收藏、帳號與雲端存檔

## 系統架構

```mermaid
flowchart LR
  subgraph 瀏覽器（GitHub Pages）
    UI[試煉／收藏／玩家資料] --> TM[TrialMode]
    TM --> SB1[StageBattle 本機戰鬥]
    TM -->|操作紀錄| AC[AccountClient]
    OM[OnlineMode 真人 1V1]
  end
  subgraph 遊戲伺服器（Render）
    API["/api：Accounts、Trials"] --> SB2[StageBattle 重打一遍]
    WS["/ws：Lobby、Match"]
    API -->|解鎖通知| WS
  end
  AC -->|HTTPS| API
  OM -->|WebSocket| WS
  API --> DB[(Postgres)]
  WS -->|戰績、角色擁有權| DB
```

| 檔案 | 責任 |
|---|---|
| `src/pve/stages.js` | 六大區域、6 名基礎角色、66 關；由角色資料庫推導 |
| `src/pve/bossProfiles.js` | 三種難度、武器打法、元素傾向（只有 AI 決策參數） |
| `src/pve/StageBattle.js` | 可重現的 Boss 戰，瀏覽器與伺服器共用 |
| `src/pve/TrialMode.js` | 開始、上傳、等待裁定 |
| `src/net/AccountClient.js` | 玩家身分、重試、本機快取 |
| `server/Accounts.js`、`Trials.js`、`api.js` | 帳號規則、勝負裁定、HTTP 介面 |
| `server/store/` | 資料庫連線、版本升級、讀寫；沒有資料庫時用記憶體 |

## Boss 戰如何裁定

```mermaid
sequenceDiagram
  participant C as 瀏覽器
  participant S as 伺服器
  participant D as 資料庫
  C->>S: 開始挑戰（關卡、難度、角色）
  S->>S: 檢查角色是否擁有
  S->>D: 記錄挑戰＋亂數種子
  S-->>C: 挑戰編號、種子
  loop 戰鬥中每 4 秒
    C->>S: 這段時間的操作（每步 5 位元組）
    S->>S: 以同樣的種子與 Boss AI 重打
  end
  S->>S: 重打到分出勝負
  S->>D: 同一個交易：結果、紀錄、解鎖
  S-->>C: 裁定與最新玩家資料
  C->>C: 首次勝利播放解鎖演出
```

- 客戶端只能送操作，沒有「我贏了」這種訊息。亂數種子由伺服器產生，無法事先練好再套用。
- 紀錄不可以比實際經過的時間長；同一場挑戰重送只算一次；`unlocks` 的主鍵保證不會重複發放。
- 斷線或伺服器重新啟動：客戶端從伺服器缺的地方補送。遊戲改版途中的挑戰無法計入，畫面會說明。
- 已知限制：無法分辨操作來自真人或外掛程式，也無法防止用慢動作遊玩。

## 帳號流程

```mermaid
flowchart TD
  A[打開網頁] --> B{本機有憑證？}
  B -->|沒有| C[伺服器建立訪客：Player ID、256 位元憑證、6 名基礎角色]
  B -->|有| D{伺服器認得？}
  D -->|是| E[載入雲端資料]
  D -->|否| C
  C --> E
  E --> F[玩家資料：產生恢復碼]
  F --> G[另一個裝置輸入恢復碼 → 同一個玩家]
```

資料庫只保存憑證與恢復碼的 SHA-256 雜湊，沒有密碼、電子郵件或其他個人資料。玩家編號只供顯示，知道別人的編號不能讀寫別人的資料。

## 資料庫

| 資料表 | 內容 |
|---|---|
| `players` | 編號、名稱、帳號類型、出戰角色、設定、建立時間 |
| `credentials` | 裝置憑證與恢復碼的雜湊 |
| `unlocks` | 玩家擁有的角色、來源（基礎／Boss）、時間 |
| `stage_records` | 每關每難度：挑戰與獲勝次數、首次通關、最佳時間與使用角色 |
| `attempts` | 每次挑戰：種子、版本、結果 |
| `battle_records` | 真人對戰勝敗平 |
| `schema_migrations` | 已執行的資料庫版本 |

改結構時在 `server/store/migrations.js` **新增**一個版本，啟動時自動升級；每個版本在一個交易內完成，失敗會完整還原。

備份：`DATABASE_URL=… npm run backup -- 檔名.json.gz`；還原到空資料庫：`npm run restore -- 檔名.json.gz`。

## 部署

| 環境變數 | 必要 | 說明 |
|---|---|---|
| `DATABASE_URL` | 要永久保存就必須 | Postgres 連線字串。只在 Render 後台輸入，不可放進程式碼 |
| `ALLOWED_ORIGINS` | 選用 | 允許使用這台伺服器的網站，以逗號分隔 |
| `PORT`、`RECONNECT_SECONDS` | 選用 | 連接埠；真人對戰斷線可以等幾秒 |

沒有設定 `DATABASE_URL` 時：試煉可以玩，進度只保留到伺服器重新啟動，72 名角色全部開放，畫面會寫明。有設定但連不上時，伺服器不會啟動，避免玩家以為進度不見了。`/health` 的 `saves` 會顯示 `database` 或 `memory`。

本機開發：`npm run server` 開伺服器、`npm run dev` 開網頁。想在本機保存進度，可用 `DATABASE_URL=file:./data npm run server`。

## 測試結果（0.19.x，2026-12-28）

操作者都是自動化程式，不是真人。

| 項目 | 結果 |
|---|---|
| 單元與伺服器測試（含真正的 Postgres 17、嵌入式 Postgres、記憶體三種保存） | PASS |
| 瀏覽器完整循環：打贏 → 裁定 → 解鎖演出 → 立刻可用 → 重新整理仍在 → 另一裝置找回 | PASS |
| 落敗不解鎖、重新挑戰、暫停、離線、手機觸控 | PASS |
| Firefox、Safari 核心（WebKit）打 Boss，與伺服器重打的步數與勝負相同，各 3 次 | PASS |
| 線上網站＋Render：完整打一場並解鎖，裁定在結束後 0.2 秒回來 | PASS |
| 40 場同時補送整場紀錄：結果全部一致，對戰迴圈平均間隔 4.2 毫秒、最長 68 毫秒 | PASS（開發機） |
| 正式的 Neon 資料庫 | NOT TESTED（尚未設定） |
| 真人遊玩手感、三種難度的感受、真正的手機 | NOT TESTED |

自動操作（困難 AI 扮演玩家）打普通難度的平均勝率：莉絲 92%、多恩 77%、阿爾 74%、伊森 74%、蕾雅 67%、艾米 63%。只能看相對強弱，不代表真人。

## 72 名角色分類

| 區域 | 基礎角色（永久開放） | Boss（擊敗後解鎖） | 合計 |
|---|---|---:|---:|
| 風之領域 | 幻風・莉絲（雙匕首・女） | 11 | 12 |
| 雷之領域 | 雷羽・伊森（弓・男） | 11 | 12 |
| 水之領域 | 雨星・艾米（手槍・女） | 11 | 12 |
| 火之領域 | 焰心・阿爾（單手劍・男） | 11 | 12 |
| 土之領域 | 山嶽・多恩（大劍・男） | 11 | 12 |
| 物理領域 | 戰歌・蕾雅（戰斧・女） | 11 | 12 |
| 合計 | 6 | 66 | 72 |

## 66 名 Boss 對照表

關卡 ID 就是角色 ID；解鎖的也是同一名角色。打法＝武器風格・元素傾向，只影響 AI 的決策。

### 風之領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `wind_sword_male` | 1 | 嵐刃・凱爾 | 單手劍 | 男 | 攻守均衡・游走 |
| 2 | `wind_bow_male` | 2 | 蒼羽・艾文 | 弓 | 男 | 遠射牽制・游走 |
| 3 | `wind_greatsword_male` | 3 | 裂風・洛克 | 大劍 | 男 | 伺機重擊・游走 |
| 4 | `wind_daggers_male` | 4 | 疾影・席恩 | 雙匕首 | 男 | 高速突襲・游走 |
| 5 | `wind_pistol_male` | 5 | 浮空・諾亞 | 手槍 | 男 | 走位射擊・游走 |
| 6 | `wind_axe_male` | 6 | 天裂・格雷 | 戰斧 | 男 | 強攻壓制・游走 |
| 7 | `wind_sword_female` | 37 | 風鈴・艾莉亞 | 單手劍 | 女 | 攻守均衡・游走 |
| 8 | `wind_bow_female` | 38 | 翠羽・菲娜 | 弓 | 女 | 遠射牽制・游走 |
| 9 | `wind_greatsword_female` | 39 | 風暴・薇拉 | 大劍 | 女 | 伺機重擊・游走 |
| 10 | `wind_pistol_female` | 41 | 浮羽・諾薇 | 手槍 | 女 | 走位射擊・游走 |
| 11 | `wind_axe_female` | 42 | 颶風・蕾娜 | 戰斧 | 女 | 強攻壓制・游走 |

### 雷之領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `thunder_sword_male` | 7 | 雷鳴・凜夜 | 單手劍 | 男 | 攻守均衡・連招 |
| 2 | `thunder_greatsword_male` | 9 | 震雷・布萊恩 | 大劍 | 男 | 伺機重擊・連招 |
| 3 | `thunder_daggers_male` | 10 | 紫電・凱恩 | 雙匕首 | 男 | 高速突襲・連招 |
| 4 | `thunder_pistol_male` | 11 | 電弧・艾洛 | 手槍 | 男 | 走位射擊・連招 |
| 5 | `thunder_axe_male` | 12 | 雷獄・維克 | 戰斧 | 男 | 強攻壓制・連招 |
| 6 | `thunder_sword_female` | 43 | 紫雷・伊芙 | 單手劍 | 女 | 攻守均衡・連招 |
| 7 | `thunder_bow_female` | 44 | 雷羽・希雅 | 弓 | 女 | 遠射牽制・連招 |
| 8 | `thunder_greatsword_female` | 45 | 雷煌・露娜 | 大劍 | 女 | 伺機重擊・連招 |
| 9 | `thunder_daggers_female` | 46 | 電光・米雅 | 雙匕首 | 女 | 高速突襲・連招 |
| 10 | `thunder_pistol_female` | 47 | 星弧・艾琳 | 手槍 | 女 | 走位射擊・連招 |
| 11 | `thunder_axe_female` | 48 | 雷霆・芙蕾 | 戰斧 | 女 | 強攻壓制・連招 |

### 水之領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `water_sword_male` | 13 | 潮汐・亞倫 | 單手劍 | 男 | 攻守均衡・消耗 |
| 2 | `water_bow_male` | 14 | 鏡湖・西爾 | 弓 | 男 | 遠射牽制・消耗 |
| 3 | `water_greatsword_male` | 15 | 深海・奧斯 | 大劍 | 男 | 伺機重擊・消耗 |
| 4 | `water_daggers_male` | 16 | 雨燕・米洛 | 雙匕首 | 男 | 高速突襲・消耗 |
| 5 | `water_pistol_male` | 17 | 雨幕・艾德 | 手槍 | 男 | 走位射擊・消耗 |
| 6 | `water_axe_male` | 18 | 冰河・羅恩 | 戰斧 | 男 | 強攻壓制・消耗 |
| 7 | `water_sword_female` | 49 | 月潮・莉雅 | 單手劍 | 女 | 攻守均衡・消耗 |
| 8 | `water_bow_female` | 50 | 水鏡・艾莎 | 弓 | 女 | 遠射牽制・消耗 |
| 9 | `water_greatsword_female` | 51 | 深淵・娜塔 | 大劍 | 女 | 伺機重擊・消耗 |
| 10 | `water_daggers_female` | 52 | 水影・希露 | 雙匕首 | 女 | 高速突襲・消耗 |
| 11 | `water_axe_female` | 54 | 冰晶・瑟琳 | 戰斧 | 女 | 強攻壓制・消耗 |

### 火之領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `fire_bow_male` | 20 | 赤羽・索恩 | 弓 | 男 | 遠射牽制・猛攻 |
| 2 | `fire_greatsword_male` | 21 | 熔岩・德洛 | 大劍 | 男 | 伺機重擊・猛攻 |
| 3 | `fire_daggers_male` | 22 | 燼影・卡洛 | 雙匕首 | 男 | 高速突襲・猛攻 |
| 4 | `fire_pistol_male` | 23 | 日耀・雷恩 | 手槍 | 男 | 走位射擊・猛攻 |
| 5 | `fire_axe_male` | 24 | 炎獄・布魯克 | 戰斧 | 男 | 強攻壓制・猛攻 |
| 6 | `fire_sword_female` | 55 | 赤焰・艾娜 | 單手劍 | 女 | 攻守均衡・猛攻 |
| 7 | `fire_bow_female` | 56 | 鳳羽・菲爾 | 弓 | 女 | 遠射牽制・猛攻 |
| 8 | `fire_greatsword_female` | 57 | 熾陽・薇恩 | 大劍 | 女 | 伺機重擊・猛攻 |
| 9 | `fire_daggers_female` | 58 | 焰舞・莉娜 | 雙匕首 | 女 | 高速突襲・猛攻 |
| 10 | `fire_pistol_female` | 59 | 日炎・艾薇 | 手槍 | 女 | 走位射擊・猛攻 |
| 11 | `fire_axe_female` | 60 | 火山・芮卡 | 戰斧 | 女 | 強攻壓制・猛攻 |

### 土之領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `earth_sword_male` | 25 | 磐石・奎恩 | 單手劍 | 男 | 攻守均衡・後發制人 |
| 2 | `earth_bow_male` | 26 | 晶羽・艾瑟 | 弓 | 男 | 遠射牽制・後發制人 |
| 3 | `earth_daggers_male` | 28 | 地脈・凱 | 雙匕首 | 男 | 高速突襲・後發制人 |
| 4 | `earth_pistol_male` | 29 | 金砂・奧利 | 手槍 | 男 | 走位射擊・後發制人 |
| 5 | `earth_axe_male` | 30 | 崩山・塔洛 | 戰斧 | 男 | 強攻壓制・後發制人 |
| 6 | `earth_sword_female` | 61 | 大地・艾蓮 | 單手劍 | 女 | 攻守均衡・後發制人 |
| 7 | `earth_bow_female` | 62 | 晶羽・薇琪 | 弓 | 女 | 遠射牽制・後發制人 |
| 8 | `earth_greatsword_female` | 63 | 山靈・塔莉 | 大劍 | 女 | 伺機重擊・後發制人 |
| 9 | `earth_daggers_female` | 64 | 地脈・莉可 | 雙匕首 | 女 | 高速突襲・後發制人 |
| 10 | `earth_pistol_female` | 65 | 金砂・艾妲 | 手槍 | 女 | 走位射擊・後發制人 |
| 11 | `earth_axe_female` | 66 | 崩岩・瑪格 | 戰斧 | 女 | 強攻壓制・後發制人 |

### 物理領域

| 順序 | 關卡／角色 ID | 編號 | 名稱 | 武器 | 性別 | 打法 |
|---:|---|---:|---|---|---|---|
| 1 | `physical_sword_male` | 31 | 無雙・亞瑟 | 單手劍 | 男 | 攻守均衡・搶攻 |
| 2 | `physical_bow_male` | 32 | 白隼・艾里斯 | 弓 | 男 | 遠射牽制・搶攻 |
| 3 | `physical_greatsword_male` | 33 | 破軍・霍爾 | 大劍 | 男 | 伺機重擊・搶攻 |
| 4 | `physical_daggers_male` | 34 | 殘月・西洛 | 雙匕首 | 男 | 高速突襲・搶攻 |
| 5 | `physical_pistol_male` | 35 | 準星・諾爾 | 手槍 | 男 | 走位射擊・搶攻 |
| 6 | `physical_axe_male` | 36 | 戰意・格倫 | 戰斧 | 男 | 強攻壓制・搶攻 |
| 7 | `physical_sword_female` | 67 | 白銀・艾莉絲 | 單手劍 | 女 | 攻守均衡・搶攻 |
| 8 | `physical_bow_female` | 68 | 蒼隼・薇妮 | 弓 | 女 | 遠射牽制・搶攻 |
| 9 | `physical_greatsword_female` | 69 | 破曉・凱莉 | 大劍 | 女 | 伺機重擊・搶攻 |
| 10 | `physical_daggers_female` | 70 | 殘月・米蕾 | 雙匕首 | 女 | 高速突襲・搶攻 |
| 11 | `physical_pistol_female` | 71 | 星瞳・艾可 | 手槍 | 女 | 走位射擊・搶攻 |

