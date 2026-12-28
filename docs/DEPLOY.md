# 對戰伺服器部署說明

GitHub Pages 只能提供網頁檔案，不能執行伺服器程式，所以真人對戰需要另外一個地方執行 `server/index.js`。
這支程式同時提供網頁，因此**只部署它一個就能玩**，GitHub Pages 可以繼續當單人版入口。

## 方式一：同一個 Wi-Fi（不用帳號）

1. `npm install`，再執行 `npm run online`。
2. 用 `ipconfig` 查這台電腦的 IPv4 位址，例如 `192.168.1.20`。
3. 其他裝置開 `http://192.168.1.20:8787`。

## 方式二：Render（免費方案可用，有新加坡機房）

1. 用 GitHub 帳號登入 Render，選 **New → Blueprint**，選擇 `arena-combat` 儲存庫。設定都在 `render.yaml`。
2. 建立完成後會得到一個 `https://….onrender.com` 網址，直接把它給朋友就能玩。
3. GitHub Pages 的網站會連到 `src/net/serverUrl.js` 裡的 `PUBLIC_SERVER`，目前是 `arena-combat-server.onrender.com`。換伺服器時改那一行，或在儲存庫的 Actions 變數設定 `GAME_SERVER_URL`。

免費方案閒置 15 分鐘會休眠，下一位玩家要等約一分鐘才連得上；每月有使用時數上限。以 Render 官方文件為準：<https://render.com/docs/free>

## 方式三：自己的主機或虛擬機

```bash
docker build -t arena . && docker run -d --restart unless-stopped -p 8787:8787 arena
```

沒有 Docker 時：`npm ci && npm run build && npm run server`。
從 `https://` 的網頁（例如 GitHub Pages）連線時，瀏覽器要求伺服器也要有 HTTPS，需要在前面加反向代理（Nginx、Caddy）與憑證，並轉送 WebSocket。

## 讓玩家進度永久保存（資料庫）

Render 免費方案的硬碟在重新啟動後會清空，所以帳號與解鎖要放在外部的 Postgres。以 Neon 免費方案為例：

1. 到 <https://neon.com> 登入，建立一個 Project，區域選離伺服器最近的（新加坡）。
2. 在 Project 頁面按 **Connect**，複製 `postgresql://` 開頭的連線字串。它等同資料庫的密碼，不要貼到聊天、截圖或 GitHub。
3. 到 Render 的 `arena-combat-server` → **Environment** → 新增 `DATABASE_URL`，貼上後儲存，Render 會自動重新部署。
4. 開 `https://arena-combat-server.onrender.com/health`，看到 `"saves":"database"` 就完成了。資料表會自動建立。

其他 Postgres 供應商也可以用同樣的方式。

## 設定

| 環境變數 | 用途 |
|---|---|
| `DATABASE_URL` | Postgres 連線字串；空白時進度只留在記憶體，角色全部開放 |
| `PORT` | 連接埠，預設 8787 |
| `RECONNECT_SECONDS` | 對戰中斷線等多久，預設 30；同一人整場累計上限為三倍 |
| `ALLOWED_ORIGINS` | 只允許這些網站連線，以逗號分隔；空白表示不限制 |

`/health` 會回傳版本、線上人數與房間數。網頁加上 `?server=網址` 可以臨時指定伺服器。

## 更新時

網頁與伺服器的戰鬥程式必須是同一版，不同時會提示重新整理。伺服器更新會中斷進行中的對戰。

## 用量（在開發環境實測）

一場對戰平均占單一 CPU 核心 0.3%（最高 0.5%），待機記憶體約 90 MB，每人下載約 1.7 KB/s（不含封包標頭）。長時間連續對戰約 290 MB（已限制 Node.js 記憶體）。
