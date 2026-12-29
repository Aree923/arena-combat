# 架構說明

## 核心原則：模擬與畫面分離

```text
輸入 / AI ──command──▶ BattleSimulation（固定 60 Hz，無 DOM、無 Three.js）
                              │ 事件（hit、evaded、dodged…）＋可讀狀態
                              ▼
            CharacterView / VFXManager / HUD / Camera（每幀內插）
```

- `BattleSimulation` 可直接在 Node 執行。單元測試以此進行，Milestone 7 的伺服器權威判定也可沿用。
- 玩家與 AI 都只能寫入 `Character.command`。冷卻、狀態與命中一律由 `Character` 和 `CombatSystem` 判斷，AI 沒有作弊途徑。
- 表現層只讀取模擬資料，不修改 HP、位置或狀態。

## 模組責任

| 目錄 | 責任 |
|---|---|
| `core/` | 組合根 `Game`、流程狀態 `GameState`、固定步長、事件、單場生命週期 `BattleSession` |
| `combat/` | 戰鬥狀態機、攻擊三階段、連段、韌性、冷卻、命中判定、傷害公式、鎖定、整場模擬 |
| `entities/` | `Character`（模擬）與 `CharacterView`（畫面） |
| `controllers/` | 玩家、AI、鏡頭、輸入 |
| `ai/` | 狀態機與決策參數 |
| `weapons/` | 武器與攻擊定義（資料） |
| `characters/` | 角色資料庫、角色工廠、被動技能 |
| `skills/`、`elements/` | 技能資料、使用條件與能量；屬性資源規則、爆發與通用技能 |
| `physics/` | Rapier 環境碰撞、角色間分離、場地邊界 |
| `models/` | 程序化骨架模型、賽璐璐材質、描邊；`kit/` 是建模工具，`designs/` 是每名角色的專屬造型 |
| `face/` | 臉部比例參數、控制器、臉部網格產生器、量測；與頭髮、服裝、身體無關 |
| `animation/` | 姿勢資料、片段產生、狀態對應動畫 |
| `audio/` | 音效配方（程式合成）、播放與戰鬥事件對應 |
| `effects/` | 固定容量的粒子池、刀光、衝擊環 |
| `scene/`、`ui/`、`config/` | 場景、介面、所有可調數值 |

## 關鍵設計決策

1. **攻擊定義是唯一時間來源。** `windup / active / recovery` 同時產生動畫片段、判定與刀光；一次性動畫的播放時間直接取自模擬時間。命中判定隨劍掃過的角度展開。
2. **角色間碰撞自行解算。** Rapier 的 KinematicCharacterController 以對方上一步的位置查詢，雙方同時衝刺會穿透（測試中實際重現），因此改為雙方移動後對稱分離。Rapier 負責地面與圍牆。
3. **重新開始＝銷毀並重建 session。** 不逐項重置，所以不會殘留投射物、特效或計時器。
4. **狀態轉換表。** 不在表中的轉換一律拒絕，例如 Hit → Attacking。

5. **受擊反應資料化。** 攻擊只指定 `reaction` 名稱與削韌值，時間、滑行與命中停頓都在 `HIT_REACTIONS`。擊退與失衡後有恢復保護，用來保證不會出現無限連段。
6. **冷卻集中於 `CooldownManager`。** 閃避已使用，技能與脫身沿用。

7. **技能就是帶條件的攻擊。** 技能沿用 `AttackAction` 的三階段時間；近戰、範圍、投射物都走 `CombatSystem` 同一條結算流程。
8. **預警範圍即判定範圍。** `SkillVFX` 的大小與位置直接讀取技能定義與模擬狀態。
9. **AI 閃避需要反應時間。** `ThreatSensor` 只看玩家也看得到的資訊，每次攻擊只擲骰一次。

10. **AI 分三層。** `ThreatSensor` 判斷威脅，`AIDecisionSystem` 決定要做什麼，`AIController` 執行狀態流程。`difficultyProfiles` 只有機率與反應時間，測試會檢查其中沒有戰鬥數值。

11. **角色由資料庫與工廠組成。** 72 名角色都有專屬技能、被動與能力值。屬性通用技能只留給測試當固定基準（`generic: true`），遊戲中不會出現。
12. **被動是事件掛勾。** `PassiveSystem` 把命中、受擊、閃避、失衡、出招事件轉給各角色的被動，新增角色不必修改核心戰鬥程式。

13. **沒有防禦機制。** 傷害只等於攻擊力 × 倍率；`tests/characters/roster.test.js` 會檢查資料中不得出現防禦欄位。
14. **技能用範本加差異描述。** `skills/kitFactory.js` 的 `kit()` 提供突進、橫掃、落擊、投射物、結界、箭雨等範本；角色檔只寫與範本不同的數值，衍生打擊一併寫在同一處。
15. **左鍵點按與長按。** 按下時先出普攻；按住超過 0.2 秒才在普攻的前搖中換成重攻擊蓄力，所以點按沒有延遲。
16. **往兩側張開的弧線一定會匯合。** 發射時依距離決定一次轉向速率（上限為原本的四倍），近距離不會從兩旁飛過；發射後不再加強追蹤，仍可閃避。

## 賽璐璐畫面

- `models/toonMaterials.js`：`TOON_RAMPS` 定義身體與臉部的三階明暗，`createToonRamp()` 以 Canvas 畫成硬邊色帶再轉成 `DataTexture`。環境光攤平，畫面上只有這三階。
- 描邊是反向外殼。`INK` 設定粗細倍率與上下限，粗細隨鏡頭距離調整。沒有使用 `OutlineEffect`，因為它同樣要把每個網格再畫一次，卻無法依身體、臉、武器分開設定。
- `animation/ClothFlow.js`：依移動速度往後揚起，後面的骨節延遲反應，波浪由根部傳到末端。`FLOW` 是全部手感參數。遊戲的馬尾、衣襬與飄帶，以及展示頁的裙襬都用它。
- 衣襬骨鏈為 `tail → tail2 → tail3`，左右各三節。

## 專屬造型

- `appearance.design` 有值時，`createCharacterModel()` 改用 `createDesignedModel()`；兩者介面相同，戰鬥、動畫與特效不需要知道差別。
- 設計檔只描述形狀：`shoulder / scale / bones / flow / weapons / hair / body`。貼圖、材質、描邊、骨架與釋放都在 `designedModel.js`。
- 形狀在瀏覽器中產生並快取，不需下載 GLB。預算：每名角色本體（不含武器與描邊）18,000 面以內、骨骼 40 根以內。
- `kit/wear.js` 是衣服、下襬、羽毛、甲片與頭髮的共用零件。`kit/hairdo.js`（髮型）、`headgear.js`（頭飾）、`outfit.js` 與 `parts.js`（服裝與背部機件）、`arsenal.js`（武器）是可組合的零件庫。
- 每種屬性的造型寫在 `designs/<屬性>Set.js`，一名角色一段；早期 17 名各自一檔。
- `flow` 的骨鏈由 `ClothFlow` 驅動，並由 `BodyClearance` 避開身體。

## 場景

- `sceneKit.js` 把同一類靜態物件合併成一個網格，顏色存在頂點；描邊另存一份平滑法線。`structures.js` 是建築，`nature.js` 是樹與浮島，`Arena.js` 負責組合與著色器。
- 所有裝飾都在圍界外，戰鬥範圍內沒有障礙物（有測試檢查）。場景不影響碰撞。
- 地平線的雲在開場時畫成一張貼圖，不逐幀計算；雲海與天空最後才畫，被擋住的像素不必計算。

## 元素特效

`elementStyles.js` 定義六種元素的粒子形狀與運動，`ElementEmitter` 依此噴出粒子，`elementShaders.js` 為刀光、命中、飛行攻擊與持續區域各準備六段圖形，由 `mode` 選擇。顏色來自角色，形狀來自元素。規範見 [技能美術規範](SKILL_ART_GUIDE.md)。

`skillLooks.js` 為每名角色定義徽記與三招的編排，由 `SkillSignature` 在起手、施放、命中時播放；`IMPACT_FORMS` 決定命中與落點的輪廓。大招姿勢在 `AnimationController` 建立動作時依角色替換，技能定義不變，所以不影響模擬與連線版本。

開戰時 `SceneManager.prepare()` 先編譯場上所有材質。新增特效時，逐個顏色的欄位與幾何欄位要在建立時就備齊，否則會在戰鬥中產生新的著色器（E2E 會擋下）。

## 專屬特效

- `CharacterVFX.js`：殘影、石柱與熔岩尖刺、飛斧、雲雨。`FireVFX.js`：火鳥、鳳凰、火羽、小太陽、熾鏈、浮游光核。`NatureVFX.js`：龍捲、岩球、地面裂縫。
- 岩柱、冰柱與晶柱沿外圈向外竄起、中間留空，不會擋住站在裡面的人。
- 三者都只讀取模擬狀態，且只為場上角色會用到的部分建立物件。
- 雙方同屬性時，對手的特效改為洋紅色；只有同一名角色對打才會換成銀髮深衣。

## 動畫之後的姿勢修正

`AnimationController` 每幀的順序是：還原上一幀的純動畫姿勢 → 混合器 → 保存純動畫姿勢 → 下半身轉向 → 布料 → 防穿模。
`AnimationMixer` 在數值沒變時不會寫入骨骼，少了還原，任何以相乘方式加上的修正都會逐幀累積。
下半身轉向的角度不取最短方向，一律經過正面，才不會累積成整圈。

## 避免穿模

- 模擬端：`PHYSICS.fighterSpacing` 是兩人中心的最小距離，由 `separateCharacters()` 執行，瞬移落地時也會套用。命中判定仍用膠囊半徑，不受影響。
- 畫面端：`models/bodyVolumes.js` 以骨骼膠囊表示身體。`BodyClearance` 在動畫之後把低於地面的腳抬回地面（兩節骨反向運動學），並讓手臂、武器與衣襬繞開自己的身體；`FighterSpacing` 依當下姿勢把兩個模型稍微推開，並讓沒有出招的武器避開對手。兩者都不改模擬資料。
- 稽核：`node tools/clipAudit.mjs 20 melee` 以真實對戰逐幀量測穿入深度。

## 臉部系統

臉部原點是頭部中心與左右中線的交點，X 向角色左側、Y 向上、Z 向前，單位公尺。`faceParams.js` 只描述左半臉，右半臉一律由 `faceGenerator.js` 鏡射，所以沒有任何左右分開的欄位。

- `FacialProportionController`：`set / reset / range / values / onChange`。超出範圍會夾住，會互相重疊的組合會自動調整並回報在 `adjusted`。
- `generateFace(params, expression)`：同一組參數永遠產生同樣的拓樸，因此閉眼與微笑可以直接當 morph target。
- `createFace()`：回傳可掛到頭骨的臉。`appearance` 只提供膚色、瞳色與髮色。
- `inspectFace(params)`：九項量測。`tests/face/face.test.js` 會對全部 72 名角色執行，任何一名不合格就失敗。
- 每名角色的比例由三層疊加：男女基礎 → 屬性氣質 → `characterDatabase.js` 的 `look.face`。

## 擴充方式

- **換成真正的 3D 臉部模型：** 以 `registerFaceProvider(name, create)` 註冊，`create` 回傳與 `createFace()` 相同介面的物件；角色其他部分不用改。

- **新武器：** 在 `weaponDefinitions.js` 加入攻擊資料，在 `weaponModels.js` 加入模型；需要新動作時在 `poses.js` 加姿勢並於 `animationClips.js` 登記。
- **GLB 模型：** 提供與 `createCharacterModel()` 相同的介面（`group / bones / weapons / setFlash / dispose`），並重新對應動畫片段的骨骼名稱。
- **元素與技能：** 新元素在 `elementDefinitions.js` 登記，並在 `skillDefinitions.js` 加入三筆技能資料；`pose` 選用現成動作。
- **多目標：** `LockOnSystem` 已接受候選清單並可循環切換。`BattleSimulation` 目前固定為 1 對 1。

## 觸控（0.14.0）

`TouchControls` 把搖桿與按鈕轉成 `InputController` 的同一組動作（`press / release / setStick / addLook`），之後的流程與鍵盤滑鼠完全相同，所以沒有觸控專用的戰鬥規則。`Game` 依最近一次輸入設定 `#ui[data-input]`，樣式據此切換版面；電腦版樣式在 `styles.css`，觸控樣式在 `touch.css`，互不覆蓋。

## 畫面解析度與全螢幕（0.21.0）

- `scene/ResolutionScaler.js`（純邏輯，可單獨測試）每 1.5 秒取影格時間的中位數。不順就降一階並比較前後；每幀時間沒有縮短一成以上，就退回原本的解析度，並隔更久才再試。`SceneManager` 在繪製**之前**套用新大小，避免閃一幀空白。
- `core/Fullscreen.js` 判斷裝置屬於可直接全螢幕、只能加入主畫面、或兩者皆非；`ui/DisplayOptions.js` 是各畫面共用的按鈕與畫質選項。

## 真人對戰（0.14.0）

```
瀏覽器甲 ──操作──▶ 伺服器 Match（60 Hz 權威模擬）◀──操作── 瀏覽器乙
        ◀─ 每一步：雙方操作；每 6 步：權威狀態；最後：結果 ─▶
```

- **客戶端只能送操作**（方向、鏡頭角度、按鍵，共 5 bytes）。協定裡沒有 HP、傷害、位置或勝負的欄位，伺服器也不接受。
- **伺服器執行同一份 `BattleSimulation`**，距離、冷卻、能量、傷害、死亡都在這裡算，並套用單人模式的 `PlayerController`。
- **雙方重現同一份紀錄**（`OnlinePlayback`）：同樣的程式加上同樣的操作會得到同樣的戰鬥，所以動作、特效、受擊都一致，流量每人每秒約 1.7 KB。不同瀏覽器的浮點誤差由每 0.1 秒一次的權威狀態修正。
- **死亡由伺服器裁定**：畫面端的角色最低停在 1 HP，直到收到結果。
- **平滑**：保留 1～9 步緩衝並微調播放速度；斷糧時停在原地，不猜測對手動作。代價是自己的操作要等一次來回（延遲＋約 30～100 毫秒）才會看到，沒有做本機預測。
- **斷線**：對戰暫停，最多等 30 秒（每人整場累計 90 秒），逾時判負。重連時補送從第一步起的完整紀錄。紀錄有缺口時客戶端會主動重新同步。
- **版本**：伺服器與網頁各自計算戰鬥程式的雜湊，不同就拒絕連線並要求重新整理。
- **限制**：單一程序、狀態只在記憶體；伺服器重新啟動時，進行中的對戰會消失。帳號與戰績見 [試煉與帳號](PVE.md)；沒有排名或好友。
- **角色驗證**：有資料庫時，伺服器依帳號確認雙方選的角色都已解鎖。

| 檔案 | 職責 |
|---|---|
| `server/index.js` | HTTP、WebSocket、心跳、主迴圈 |
| `server/Lobby.js` | 身分、配對、房間、準備、斷線計時、流量限制 |
| `server/Match.js` | 一場對戰的權威模擬與紀錄 |
| `src/net/protocol.js` | 雙方共用的格式 |
| `src/net/OnlineClient.js` | 連線、重試、心跳 |
| `src/net/OnlinePlayback.js` | 緩衝、重現、修正、操作取樣 |
| `src/net/OnlineMode.js` | 大廳 → 房間 → 對戰 → 結果的流程 |
